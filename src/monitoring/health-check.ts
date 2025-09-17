/**
 * Health check service for monitoring system status
 */

import { logger } from './logger';
import { MetricsCollector, ServiceHealthMetrics } from './metrics';

export interface HealthCheckResult {
  healthy: boolean;
  services: Record<string, ServiceStatus>;
  timestamp: string;
  version?: string;
  uptime?: number;
  environment?: string;
}

export interface ServiceStatus {
  healthy: boolean;
  responseTime: number;
  lastCheck: string;
  errorCount: number;
  successCount: number;
  details?: Record<string, any>;
}

export interface HealthCheckConfig {
  timeout: number;
  enableDetailedChecks: boolean;
  services: {
    polly: boolean;
    s3: boolean;
    cache: boolean;
    cloudfront: boolean;
  };
}

/**
 * Health check service
 */
export class HealthCheckService {
  private config: HealthCheckConfig;
  private metricsCollector: MetricsCollector;
  private serviceCounters: Map<string, { errors: number; successes: number }> = new Map();
  private startTime: number = Date.now();

  constructor(config: Partial<HealthCheckConfig> = {}, metricsCollector?: MetricsCollector) {
    this.config = {
      timeout: config.timeout || 5000,
      enableDetailedChecks: config.enableDetailedChecks !== false,
      services: {
        polly: config.services?.polly !== false,
        s3: config.services?.s3 !== false,
        cache: config.services?.cache !== false,
        cloudfront: config.services?.cloudfront !== false,
      },
    };

    this.metricsCollector = metricsCollector || new MetricsCollector();
  }

  /**
   * Perform comprehensive health check
   */
  async performHealthCheck(requestId?: string): Promise<HealthCheckResult> {
    const startTime = Date.now();
    
    await logger.info('Starting health check', { requestId });

    const services: Record<string, ServiceStatus> = {};
    let overallHealthy = true;

    // Check each service
    if (this.config.services.polly) {
      services.polly = await this.checkPollyService();
      if (!services.polly.healthy) overallHealthy = false;
    }

    if (this.config.services.s3) {
      services.s3 = await this.checkS3Service();
      if (!services.s3.healthy) overallHealthy = false;
    }

    if (this.config.services.cache) {
      services.cache = await this.checkCacheService();
      if (!services.cache.healthy) overallHealthy = false;
    }

    if (this.config.services.cloudfront) {
      services.cloudfront = await this.checkCloudFrontService();
      if (!services.cloudfront.healthy) overallHealthy = false;
    }

    const result: HealthCheckResult = {
      healthy: overallHealthy,
      services,
      timestamp: new Date().toISOString(),
      version: process.env.SERVICE_VERSION || '1.0.0',
      uptime: Date.now() - this.startTime,
      environment: process.env.ENVIRONMENT || 'development',
    };

    const duration = Date.now() - startTime;

    // Record health check metrics
    await this.metricsCollector.recordMetric(
      'HealthCheck.Duration',
      duration,
      'Milliseconds',
      { Overall: overallHealthy.toString() },
      requestId
    );

    await this.metricsCollector.recordMetric(
      'HealthCheck.Status',
      overallHealthy ? 1 : 0,
      'Count',
      undefined,
      requestId
    );

    // Record individual service health metrics
    for (const [serviceName, status] of Object.entries(services)) {
      const healthMetrics: ServiceHealthMetrics = {
        service: serviceName,
        healthy: status.healthy,
        responseTime: status.responseTime,
        lastCheck: new Date(status.lastCheck),
        errorCount: status.errorCount,
        successCount: status.successCount,
      };

      await this.metricsCollector.recordServiceHealthMetrics(healthMetrics);
    }

    await logger.info('Health check completed', {
      healthy: overallHealthy,
      duration,
      services: Object.keys(services),
      requestId,
    });

    return result;
  }

  /**
   * Check AWS Polly service health
   */
  private async checkPollyService(): Promise<ServiceStatus> {
    const serviceName = 'polly';
    const startTime = Date.now();
    
    try {
      // In a real implementation, this would make an actual Polly API call
      // For now, simulate the check
      await this.simulateServiceCheck(serviceName, 200, 0.95);

      const responseTime = Date.now() - startTime;
      const counters = this.getServiceCounters(serviceName);
      counters.successes++;

      return {
        healthy: true,
        responseTime,
        lastCheck: new Date().toISOString(),
        errorCount: counters.errors,
        successCount: counters.successes,
        details: {
          region: process.env.AWS_REGION || 'us-east-1',
          service: 'AWS Polly',
        },
      };

    } catch (error) {
      const responseTime = Date.now() - startTime;
      const counters = this.getServiceCounters(serviceName);
      counters.errors++;

      await logger.warn('Polly health check failed', { error: error instanceof Error ? error.message : 'Unknown error' });

      return {
        healthy: false,
        responseTime,
        lastCheck: new Date().toISOString(),
        errorCount: counters.errors,
        successCount: counters.successes,
        details: {
          error: error instanceof Error ? error.message : 'Unknown error',
          region: process.env.AWS_REGION || 'us-east-1',
        },
      };
    }
  }

  /**
   * Check S3 service health
   */
  private async checkS3Service(): Promise<ServiceStatus> {
    const serviceName = 's3';
    const startTime = Date.now();
    
    try {
      // In a real implementation, this would make an actual S3 API call
      // For now, simulate the check
      await this.simulateServiceCheck(serviceName, 150, 0.98);

      const responseTime = Date.now() - startTime;
      const counters = this.getServiceCounters(serviceName);
      counters.successes++;

      return {
        healthy: true,
        responseTime,
        lastCheck: new Date().toISOString(),
        errorCount: counters.errors,
        successCount: counters.successes,
        details: {
          bucket: process.env.AUDIO_BUCKET_NAME || 'tts-audio-files',
          region: process.env.AWS_REGION || 'us-east-1',
        },
      };

    } catch (error) {
      const responseTime = Date.now() - startTime;
      const counters = this.getServiceCounters(serviceName);
      counters.errors++;

      await logger.warn('S3 health check failed', { error: error instanceof Error ? error.message : 'Unknown error' });

      return {
        healthy: false,
        responseTime,
        lastCheck: new Date().toISOString(),
        errorCount: counters.errors,
        successCount: counters.successes,
        details: {
          error: error instanceof Error ? error.message : 'Unknown error',
          bucket: process.env.AUDIO_BUCKET_NAME || 'tts-audio-files',
        },
      };
    }
  }

  /**
   * Check cache service health
   */
  private async checkCacheService(): Promise<ServiceStatus> {
    const serviceName = 'cache';
    const startTime = Date.now();
    
    try {
      // In a real implementation, this would make an actual Redis call
      // For now, simulate the check
      await this.simulateServiceCheck(serviceName, 50, 0.92);

      const responseTime = Date.now() - startTime;
      const counters = this.getServiceCounters(serviceName);
      counters.successes++;

      return {
        healthy: true,
        responseTime,
        lastCheck: new Date().toISOString(),
        errorCount: counters.errors,
        successCount: counters.successes,
        details: {
          endpoint: process.env.REDIS_ENDPOINT || 'localhost',
          port: process.env.REDIS_PORT || '6379',
          type: 'Redis',
        },
      };

    } catch (error) {
      const responseTime = Date.now() - startTime;
      const counters = this.getServiceCounters(serviceName);
      counters.errors++;

      await logger.warn('Cache health check failed', { error: error instanceof Error ? error.message : 'Unknown error' });

      return {
        healthy: false,
        responseTime,
        lastCheck: new Date().toISOString(),
        errorCount: counters.errors,
        successCount: counters.successes,
        details: {
          error: error instanceof Error ? error.message : 'Unknown error',
          endpoint: process.env.REDIS_ENDPOINT || 'localhost',
        },
      };
    }
  }

  /**
   * Check CloudFront service health
   */
  private async checkCloudFrontService(): Promise<ServiceStatus> {
    const serviceName = 'cloudfront';
    const startTime = Date.now();
    
    try {
      // In a real implementation, this would make an actual CloudFront API call
      // For now, simulate the check
      await this.simulateServiceCheck(serviceName, 300, 0.99);

      const responseTime = Date.now() - startTime;
      const counters = this.getServiceCounters(serviceName);
      counters.successes++;

      return {
        healthy: true,
        responseTime,
        lastCheck: new Date().toISOString(),
        errorCount: counters.errors,
        successCount: counters.successes,
        details: {
          domain: process.env.CLOUDFRONT_DOMAIN || 'example.cloudfront.net',
          service: 'AWS CloudFront',
        },
      };

    } catch (error) {
      const responseTime = Date.now() - startTime;
      const counters = this.getServiceCounters(serviceName);
      counters.errors++;

      await logger.warn('CloudFront health check failed', { error: error instanceof Error ? error.message : 'Unknown error' });

      return {
        healthy: false,
        responseTime,
        lastCheck: new Date().toISOString(),
        errorCount: counters.errors,
        successCount: counters.successes,
        details: {
          error: error instanceof Error ? error.message : 'Unknown error',
          domain: process.env.CLOUDFRONT_DOMAIN || 'example.cloudfront.net',
        },
      };
    }
  }

  /**
   * Simulate service check with configurable failure rate
   */
  private async simulateServiceCheck(
    serviceName: string,
    baseLatency: number,
    successRate: number
  ): Promise<void> {
    // Add some random latency
    const latency = baseLatency + Math.random() * 100;
    await new Promise(resolve => setTimeout(resolve, latency));

    // Simulate failures based on success rate
    if (Math.random() > successRate) {
      throw new Error(`${serviceName} service check failed`);
    }
  }

  /**
   * Get or create service counters
   */
  private getServiceCounters(serviceName: string): { errors: number; successes: number } {
    if (!this.serviceCounters.has(serviceName)) {
      this.serviceCounters.set(serviceName, { errors: 0, successes: 0 });
    }
    return this.serviceCounters.get(serviceName)!;
  }

  /**
   * Reset service counters
   */
  resetCounters(): void {
    this.serviceCounters.clear();
  }

  /**
   * Get service statistics
   */
  getServiceStats(): Record<string, { errors: number; successes: number; total: number; successRate: number }> {
    const stats: Record<string, any> = {};
    
    for (const [serviceName, counters] of this.serviceCounters.entries()) {
      const total = counters.errors + counters.successes;
      stats[serviceName] = {
        errors: counters.errors,
        successes: counters.successes,
        total,
        successRate: total > 0 ? counters.successes / total : 0,
      };
    }

    return stats;
  }
}

/**
 * Default health check service instance
 */
export const defaultHealthCheckService = new HealthCheckService();