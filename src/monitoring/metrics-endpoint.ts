/**
 * Metrics endpoint handler for exposing system metrics
 */

import { logger } from './logger';
import { MetricsCollector, defaultMetricsCollector } from './metrics';
import { defaultHealthCheckService } from './health-check';

export interface SystemMetrics {
  timestamp: string;
  uptime: number;
  version: string;
  environment: string;
  lambda: LambdaMetrics;
  performance: PerformanceMetrics;
  services: ServiceMetrics;
  errors: ErrorMetrics;
  cache: CacheMetrics;
  requests: RequestMetrics;
}

export interface LambdaMetrics {
  requestId: string;
  remainingTime: number;
  memoryLimit: number;
  memoryUsed?: number;
  coldStart: boolean;
  invocationCount: number;
  errorCount: number;
  averageDuration: number;
}

export interface PerformanceMetrics {
  averageLatency: number;
  p95Latency: number;
  p99Latency: number;
  throughput: number;
  concurrentRequests: number;
  queueLength: number;
}

export interface ServiceMetrics {
  polly: ServiceStatus;
  s3: ServiceStatus;
  cache: ServiceStatus;
  cloudfront: ServiceStatus;
}

export interface ServiceStatus {
  healthy: boolean;
  responseTime: number;
  errorRate: number;
  requestCount: number;
  lastError?: string;
}

export interface ErrorMetrics {
  totalErrors: number;
  errorRate: number;
  errorsByType: Record<string, number>;
  errorsByService: Record<string, number>;
  recentErrors: Array<{
    timestamp: string;
    type: string;
    message: string;
    service?: string;
  }>;
}

export interface CacheMetrics {
  hitRate: number;
  missRate: number;
  totalRequests: number;
  averageResponseTime: number;
  keyCount: number;
  memoryUsage: string;
}

export interface RequestMetrics {
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  averageProcessingTime: number;
  requestsPerSecond: number;
  peakRequestsPerSecond: number;
}

/**
 * Metrics endpoint service
 */
export class MetricsEndpointService {
  private metricsCollector: MetricsCollector;
  private startTime: number = Date.now();
  private requestCounters = {
    total: 0,
    successful: 0,
    failed: 0,
    errors: new Map<string, number>(),
    services: new Map<string, { requests: number; errors: number; totalTime: number }>(),
    latencies: [] as number[],
    recentErrors: [] as Array<{ timestamp: string; type: string; message: string; service?: string }>,
  };

  constructor(metricsCollector?: MetricsCollector) {
    this.metricsCollector = metricsCollector || defaultMetricsCollector;
  }

  /**
   * Get comprehensive system metrics
   */
  async getSystemMetrics(requestId: string, context?: any): Promise<SystemMetrics> {
    const timestamp = new Date().toISOString();
    const uptime = Date.now() - this.startTime;

    // Get health check data for service metrics
    const healthCheck = await defaultHealthCheckService.performHealthCheck(requestId);
    const serviceStats = defaultHealthCheckService.getServiceStats();

    const metrics: SystemMetrics = {
      timestamp,
      uptime,
      version: process.env.SERVICE_VERSION || '1.0.0',
      environment: process.env.ENVIRONMENT || 'development',
      lambda: this.getLambdaMetrics(requestId, context),
      performance: this.getPerformanceMetrics(),
      services: this.getServiceMetrics(healthCheck.services, serviceStats),
      errors: this.getErrorMetrics(),
      cache: this.getCacheMetrics(),
      requests: this.getRequestMetrics(),
    };

    // Record metrics collection
    await this.metricsCollector.recordMetric(
      'MetricsEndpoint.Request',
      1,
      'Count',
      { RequestId: requestId }
    );

    await logger.info('System metrics collected', {
      requestId,
      uptime,
      totalRequests: this.requestCounters.total,
      errorCount: this.requestCounters.failed,
    });

    return metrics;
  }

  /**
   * Get Lambda-specific metrics
   */
  private getLambdaMetrics(requestId: string, context?: any): LambdaMetrics {
    const memoryUsed = process.memoryUsage();
    
    return {
      requestId,
      remainingTime: context?.getRemainingTimeInMillis?.() || 0,
      memoryLimit: context?.memoryLimitInMB || 0,
      memoryUsed: Math.round(memoryUsed.heapUsed / 1024 / 1024), // MB
      coldStart: this.requestCounters.total === 0,
      invocationCount: this.requestCounters.total,
      errorCount: this.requestCounters.failed,
      averageDuration: this.calculateAverageLatency(),
    };
  }

  /**
   * Get performance metrics
   */
  private getPerformanceMetrics(): PerformanceMetrics {
    const latencies = this.requestCounters.latencies.slice(-1000); // Last 1000 requests
    const sortedLatencies = [...latencies].sort((a, b) => a - b);
    
    const p95Index = Math.floor(sortedLatencies.length * 0.95);
    const p99Index = Math.floor(sortedLatencies.length * 0.99);

    const now = Date.now();
    const recentRequests = this.requestCounters.latencies.filter(
      (_, index) => index >= this.requestCounters.latencies.length - 60 // Last 60 requests as proxy for recent
    );

    return {
      averageLatency: this.calculateAverageLatency(),
      p95Latency: sortedLatencies[p95Index] || 0,
      p99Latency: sortedLatencies[p99Index] || 0,
      throughput: recentRequests.length, // Simplified throughput calculation
      concurrentRequests: 0, // Would need more sophisticated tracking
      queueLength: 0, // Would need queue implementation
    };
  }

  /**
   * Get service metrics
   */
  private getServiceMetrics(
    healthServices: Record<string, any>,
    serviceStats: Record<string, any>
  ): ServiceMetrics {
    const createServiceStatus = (serviceName: string): ServiceStatus => {
      const health = healthServices[serviceName];
      const stats = serviceStats[serviceName];
      const serviceCounters = this.requestCounters.services.get(serviceName);

      return {
        healthy: health?.healthy || false,
        responseTime: health?.responseTime || 0,
        errorRate: stats?.successRate ? 1 - stats.successRate : 0,
        requestCount: stats?.total || 0,
        lastError: serviceCounters ? undefined : 'No recent activity',
      };
    };

    return {
      polly: createServiceStatus('polly'),
      s3: createServiceStatus('s3'),
      cache: createServiceStatus('cache'),
      cloudfront: createServiceStatus('cloudfront'),
    };
  }

  /**
   * Get error metrics
   */
  private getErrorMetrics(): ErrorMetrics {
    const totalErrors = this.requestCounters.failed;
    const totalRequests = this.requestCounters.total;
    const errorRate = totalRequests > 0 ? totalErrors / totalRequests : 0;

    const errorsByType: Record<string, number> = {};
    for (const [type, count] of this.requestCounters.errors.entries()) {
      errorsByType[type] = count;
    }

    const errorsByService: Record<string, number> = {};
    for (const [service, counters] of this.requestCounters.services.entries()) {
      if (counters.errors > 0) {
        errorsByService[service] = counters.errors;
      }
    }

    return {
      totalErrors,
      errorRate,
      errorsByType,
      errorsByService,
      recentErrors: this.requestCounters.recentErrors.slice(-10), // Last 10 errors
    };
  }

  /**
   * Get cache metrics
   */
  private getCacheMetrics(): CacheMetrics {
    // In a real implementation, these would come from actual cache statistics
    const totalRequests = Math.max(this.requestCounters.total, 1);
    const estimatedHits = Math.floor(totalRequests * 0.7); // Simulate 70% hit rate
    
    return {
      hitRate: estimatedHits / totalRequests,
      missRate: (totalRequests - estimatedHits) / totalRequests,
      totalRequests,
      averageResponseTime: 50, // Simulated cache response time
      keyCount: Math.floor(totalRequests * 0.3), // Estimate unique keys
      memoryUsage: '10MB', // Simulated memory usage
    };
  }

  /**
   * Get request metrics
   */
  private getRequestMetrics(): RequestMetrics {
    const totalRequests = this.requestCounters.total;
    const successfulRequests = this.requestCounters.successful;
    const failedRequests = this.requestCounters.failed;
    const uptime = (Date.now() - this.startTime) / 1000; // seconds
    
    return {
      totalRequests,
      successfulRequests,
      failedRequests,
      averageProcessingTime: this.calculateAverageLatency(),
      requestsPerSecond: uptime > 0 ? totalRequests / uptime : 0,
      peakRequestsPerSecond: 0, // Would need more sophisticated tracking
    };
  }

  /**
   * Record request metrics
   */
  recordRequest(
    duration: number,
    success: boolean,
    errorType?: string,
    service?: string
  ): void {
    this.requestCounters.total++;
    this.requestCounters.latencies.push(duration);

    // Keep only last 1000 latencies to prevent memory growth
    if (this.requestCounters.latencies.length > 1000) {
      this.requestCounters.latencies = this.requestCounters.latencies.slice(-1000);
    }

    if (success) {
      this.requestCounters.successful++;
    } else {
      this.requestCounters.failed++;
      
      if (errorType) {
        const currentCount = this.requestCounters.errors.get(errorType) || 0;
        this.requestCounters.errors.set(errorType, currentCount + 1);

        // Add to recent errors
        this.requestCounters.recentErrors.push({
          timestamp: new Date().toISOString(),
          type: errorType,
          message: `Error of type ${errorType}`,
          service,
        });

        // Keep only last 50 errors
        if (this.requestCounters.recentErrors.length > 50) {
          this.requestCounters.recentErrors = this.requestCounters.recentErrors.slice(-50);
        }
      }
    }

    // Record service-specific metrics
    if (service) {
      const serviceCounters = this.requestCounters.services.get(service) || {
        requests: 0,
        errors: 0,
        totalTime: 0,
      };

      serviceCounters.requests++;
      serviceCounters.totalTime += duration;
      
      if (!success) {
        serviceCounters.errors++;
      }

      this.requestCounters.services.set(service, serviceCounters);
    }
  }

  /**
   * Calculate average latency
   */
  private calculateAverageLatency(): number {
    if (this.requestCounters.latencies.length === 0) return 0;
    
    const sum = this.requestCounters.latencies.reduce((acc, latency) => acc + latency, 0);
    return sum / this.requestCounters.latencies.length;
  }

  /**
   * Reset metrics counters
   */
  resetCounters(): void {
    this.requestCounters = {
      total: 0,
      successful: 0,
      failed: 0,
      errors: new Map(),
      services: new Map(),
      latencies: [],
      recentErrors: [],
    };
    this.startTime = Date.now();
  }

  /**
   * Get metrics buffer size
   */
  getMetricsBufferSize(): number {
    return this.metricsCollector.getBufferSize();
  }
}

/**
 * Default metrics endpoint service instance
 */
export const defaultMetricsEndpointService = new MetricsEndpointService();