/**
 * Metrics collection and monitoring system
 */

import { logger } from './logger';

export interface MetricData {
  name: string;
  value: number;
  unit: string;
  timestamp: Date;
  dimensions?: Record<string, string>;
  requestId?: string;
}

export interface PerformanceMetrics {
  requestDuration: number;
  cacheCheckDuration?: number;
  pollyDuration?: number;
  s3UploadDuration?: number;
  totalProcessingTime: number;
  cacheHit: boolean;
  audioSize?: number;
  textLength: number;
  requestId: string;
}

export interface ServiceHealthMetrics {
  service: string;
  healthy: boolean;
  responseTime: number;
  lastCheck: Date;
  errorCount: number;
  successCount: number;
}

export interface ErrorMetrics {
  errorCode: string;
  errorType: string;
  count: number;
  service?: string;
  operation?: string;
  timestamp: Date;
}

/**
 * Metrics collector with CloudWatch integration
 */
export class MetricsCollector {
  private cloudWatchClient?: any;
  private enableCloudWatch: boolean;
  private metricsBuffer: MetricData[] = [];
  private flushInterval: NodeJS.Timeout | null = null;

  constructor(config: {
    namespace?: string;
    region?: string;
    enableCloudWatch?: boolean;
    flushIntervalMs?: number;
  } = {}) {
    this.enableCloudWatch = config.enableCloudWatch || process.env.ENABLE_CLOUDWATCH_METRICS === 'true';

    if (this.enableCloudWatch) {
      this.initializeCloudWatch();
    }

    // Set up periodic flush
    const flushInterval = config.flushIntervalMs || 60000; // 1 minute
    this.flushInterval = setInterval(() => {
      this.flushMetrics().catch(err => 
        logger.error('Failed to flush metrics', err)
      );
    }, flushInterval);
  }

  /**
   * Initialize CloudWatch client
   */
  private async initializeCloudWatch(): Promise<void> {
    try {
      // CloudWatch packages not available in current setup
      console.warn('CloudWatch metrics packages not available, disabling CloudWatch metrics');
      this.enableCloudWatch = false;
    } catch (error) {
      logger.error('Failed to initialize CloudWatch metrics client', error as Error);
      this.enableCloudWatch = false;
    }
  }

  /**
   * Record a metric
   */
  async recordMetric(
    name: string,
    value: number,
    unit: string = 'Count',
    dimensions?: Record<string, string>,
    requestId?: string
  ): Promise<void> {
    const metric: MetricData = {
      name,
      value,
      unit,
      timestamp: new Date(),
      dimensions,
      requestId,
    };

    // Add to buffer
    this.metricsBuffer.push(metric);

    // Log metric
    await logger.debug(`Metric recorded: ${name}`, {
      metric: name,
      value,
      unit,
      dimensions,
      requestId,
    });

    // Flush if buffer is getting large
    if (this.metricsBuffer.length >= 20) {
      await this.flushMetrics();
    }
  }

  /**
   * Record performance metrics
   */
  async recordPerformanceMetrics(metrics: PerformanceMetrics): Promise<void> {
    const dimensions = {
      CacheHit: metrics.cacheHit.toString(),
    };

    // Record individual timing metrics
    await this.recordMetric('RequestDuration', metrics.requestDuration, 'Milliseconds', dimensions, metrics.requestId);
    await this.recordMetric('TotalProcessingTime', metrics.totalProcessingTime, 'Milliseconds', dimensions, metrics.requestId);
    
    if (metrics.cacheCheckDuration !== undefined) {
      await this.recordMetric('CacheCheckDuration', metrics.cacheCheckDuration, 'Milliseconds', dimensions, metrics.requestId);
    }
    
    if (metrics.pollyDuration !== undefined) {
      await this.recordMetric('PollyDuration', metrics.pollyDuration, 'Milliseconds', dimensions, metrics.requestId);
    }
    
    if (metrics.s3UploadDuration !== undefined) {
      await this.recordMetric('S3UploadDuration', metrics.s3UploadDuration, 'Milliseconds', dimensions, metrics.requestId);
    }

    // Record size metrics
    await this.recordMetric('TextLength', metrics.textLength, 'Count', dimensions, metrics.requestId);
    
    if (metrics.audioSize !== undefined) {
      await this.recordMetric('AudioSize', metrics.audioSize, 'Bytes', dimensions, metrics.requestId);
    }

    // Record cache hit/miss
    await this.recordMetric('CacheHit', metrics.cacheHit ? 1 : 0, 'Count', undefined, metrics.requestId);
    await this.recordMetric('CacheMiss', metrics.cacheHit ? 0 : 1, 'Count', undefined, metrics.requestId);

    // Record request count
    await this.recordMetric('RequestCount', 1, 'Count', dimensions, metrics.requestId);
  }

  /**
   * Record error metrics
   */
  async recordErrorMetrics(errorMetrics: ErrorMetrics): Promise<void> {
    const dimensions: Record<string, string> = {
      ErrorCode: errorMetrics.errorCode,
      ErrorType: errorMetrics.errorType,
    };

    if (errorMetrics.service) {
      dimensions.Service = errorMetrics.service;
    }

    if (errorMetrics.operation) {
      dimensions.Operation = errorMetrics.operation;
    }

    await this.recordMetric('ErrorCount', errorMetrics.count, 'Count', dimensions);
    await this.recordMetric(`Error.${errorMetrics.errorCode}`, errorMetrics.count, 'Count', dimensions);
  }

  /**
   * Record service health metrics
   */
  async recordServiceHealthMetrics(healthMetrics: ServiceHealthMetrics): Promise<void> {
    const dimensions = {
      Service: healthMetrics.service,
    };

    await this.recordMetric('ServiceHealth', healthMetrics.healthy ? 1 : 0, 'Count', dimensions);
    await this.recordMetric('ServiceResponseTime', healthMetrics.responseTime, 'Milliseconds', dimensions);
    await this.recordMetric('ServiceErrorCount', healthMetrics.errorCount, 'Count', dimensions);
    await this.recordMetric('ServiceSuccessCount', healthMetrics.successCount, 'Count', dimensions);
  }

  /**
   * Record throughput metrics
   */
  async recordThroughputMetrics(
    requestsPerSecond: number,
    concurrentRequests: number,
    queueLength?: number
  ): Promise<void> {
    await this.recordMetric('RequestsPerSecond', requestsPerSecond, 'Count/Second');
    await this.recordMetric('ConcurrentRequests', concurrentRequests, 'Count');
    
    if (queueLength !== undefined) {
      await this.recordMetric('QueueLength', queueLength, 'Count');
    }
  }

  /**
   * Flush metrics to CloudWatch
   */
  async flushMetrics(): Promise<void> {
    if (this.metricsBuffer.length === 0) return;

    if (this.enableCloudWatch && this.cloudWatchClient) {
      await this.sendMetricsToCloudWatch();
    }

    // Clear buffer
    this.metricsBuffer = [];
  }

  /**
   * Send metrics to CloudWatch
   */
  private async sendMetricsToCloudWatch(): Promise<void> {
    // CloudWatch functionality disabled
    return;
  }



  /**
   * Get current metrics buffer size
   */
  getBufferSize(): number {
    return this.metricsBuffer.length;
  }

  /**
   * Clear metrics buffer
   */
  clearBuffer(): void {
    this.metricsBuffer = [];
  }

  /**
   * Cleanup resources
   */
  async cleanup(): Promise<void> {
    if (this.flushInterval) {
      clearInterval(this.flushInterval);
      this.flushInterval = null;
    }

    // Flush any remaining metrics
    await this.flushMetrics();
  }
}

/**
 * Performance monitor for tracking operation performance
 */
export class PerformanceMonitor {
  private startTime: number;
  private checkpoints: Map<string, number> = new Map();
  private operation: string;
  private requestId: string;
  private metricsCollector: MetricsCollector;

  constructor(
    operation: string,
    requestId: string,
    metricsCollector?: MetricsCollector
  ) {
    this.operation = operation;
    this.requestId = requestId;
    this.startTime = Date.now();
    this.metricsCollector = metricsCollector || defaultMetricsCollector;
  }

  /**
   * Mark a checkpoint
   */
  checkpoint(name: string): void {
    this.checkpoints.set(name, Date.now());
  }

  /**
   * Get duration since start or checkpoint
   */
  getDuration(fromCheckpoint?: string): number {
    const startTime = fromCheckpoint ? 
      this.checkpoints.get(fromCheckpoint) || this.startTime : 
      this.startTime;
    return Date.now() - startTime;
  }

  /**
   * Get duration between checkpoints
   */
  getCheckpointDuration(from: string, to: string): number {
    const fromTime = this.checkpoints.get(from);
    const toTime = this.checkpoints.get(to);
    
    if (!fromTime || !toTime) {
      throw new Error(`Checkpoint not found: ${!fromTime ? from : to}`);
    }
    
    return toTime - fromTime;
  }

  /**
   * End monitoring and record metrics
   */
  async end(metadata?: Record<string, any>): Promise<number> {
    const totalDuration = this.getDuration();

    // Record performance metric
    await this.metricsCollector.recordMetric(
      `${this.operation}.Duration`,
      totalDuration,
      'Milliseconds',
      metadata ? { Operation: this.operation, ...metadata } : { Operation: this.operation },
      this.requestId
    );

    // Record checkpoint durations
    for (const [checkpoint, time] of Array.from(this.checkpoints.entries())) {
      const duration = time - this.startTime;
      await this.metricsCollector.recordMetric(
        `${this.operation}.${checkpoint}.Duration`,
        duration,
        'Milliseconds',
        { Operation: this.operation, Checkpoint: checkpoint },
        this.requestId
      );
    }

    return totalDuration;
  }
}

/**
 * Default metrics collector instance
 */
export const defaultMetricsCollector = new MetricsCollector({
  namespace: process.env.CLOUDWATCH_NAMESPACE || 'TTS/API',
  region: process.env.AWS_REGION,
  enableCloudWatch: process.env.ENABLE_CLOUDWATCH_METRICS === 'true',
});

/**
 * Utility functions for common metrics
 */
export class MetricsUtils {
  /**
   * Create performance monitor
   */
  static createPerformanceMonitor(
    operation: string,
    requestId: string,
    metricsCollector?: MetricsCollector
  ): PerformanceMonitor {
    return new PerformanceMonitor(operation, requestId, metricsCollector);
  }

  /**
   * Record simple counter metric
   */
  static async recordCounter(
    name: string,
    value: number = 1,
    dimensions?: Record<string, string>,
    requestId?: string
  ): Promise<void> {
    await defaultMetricsCollector.recordMetric(name, value, 'Count', dimensions, requestId);
  }

  /**
   * Record timing metric
   */
  static async recordTiming(
    name: string,
    durationMs: number,
    dimensions?: Record<string, string>,
    requestId?: string
  ): Promise<void> {
    await defaultMetricsCollector.recordMetric(name, durationMs, 'Milliseconds', dimensions, requestId);
  }

  /**
   * Record size metric
   */
  static async recordSize(
    name: string,
    sizeBytes: number,
    dimensions?: Record<string, string>,
    requestId?: string
  ): Promise<void> {
    await defaultMetricsCollector.recordMetric(name, sizeBytes, 'Bytes', dimensions, requestId);
  }
}