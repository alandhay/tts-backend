/**
 * Concurrent request processor with resource management
 * Handles multiple TTS requests efficiently with proper resource limits
 */

import { TTSRequest, TTSResponse } from '../types';
import { TTSPipeline, TTSPipelineConfig } from './tts-pipeline';
import { MetricsCollector, PerformanceMonitor } from '../monitoring/metrics';
import { logger } from '../monitoring/logger';

export interface ConcurrentProcessorConfig {
  maxConcurrentRequests: number;
  maxQueueSize: number;
  requestTimeoutMs: number;
  resourcePoolSize: number;
  enableMetrics: boolean;
}

export interface QueuedRequest {
  id: string;
  request: TTSRequest;
  resolve: (response: TTSResponse) => void;
  reject: (error: Error) => void;
  queuedAt: Date;
  timeoutHandle?: NodeJS.Timeout;
}

export interface ProcessorStats {
  activeRequests: number;
  queuedRequests: number;
  totalProcessed: number;
  totalErrors: number;
  averageProcessingTime: number;
  resourceUtilization: number;
}

/**
 * Concurrent processor for handling multiple TTS requests
 */
export class ConcurrentProcessor {
  private config: ConcurrentProcessorConfig;
  private pipelinePool: TTSPipeline[];
  private activeRequests: Set<string> = new Set();
  private requestQueue: QueuedRequest[] = [];
  private metricsCollector: MetricsCollector;
  private stats: ProcessorStats;
  private processingTimes: number[] = [];

  constructor(
    pipelineConfig: TTSPipelineConfig,
    processorConfig: Partial<ConcurrentProcessorConfig> = {},
    metricsCollector?: MetricsCollector
  ) {
    this.config = {
      maxConcurrentRequests: 10,
      maxQueueSize: 50,
      requestTimeoutMs: 30000, // 30 seconds
      resourcePoolSize: 5,
      enableMetrics: true,
      ...processorConfig,
    };

    this.metricsCollector = metricsCollector || new MetricsCollector();
    
    // Initialize pipeline pool
    this.pipelinePool = Array.from(
      { length: this.config.resourcePoolSize },
      () => new TTSPipeline(pipelineConfig)
    );

    this.stats = {
      activeRequests: 0,
      queuedRequests: 0,
      totalProcessed: 0,
      totalErrors: 0,
      averageProcessingTime: 0,
      resourceUtilization: 0,
    };

    logger.info('ConcurrentProcessor initialized', {
      maxConcurrentRequests: this.config.maxConcurrentRequests,
      maxQueueSize: this.config.maxQueueSize,
      resourcePoolSize: this.config.resourcePoolSize,
    });
  }

  /**
   * Process a TTS request with concurrency control
   */
  async processRequest(request: TTSRequest, requestId?: string): Promise<TTSResponse> {
    const id = requestId || this.generateRequestId();
    const monitor = new PerformanceMonitor('ConcurrentProcess', id, this.metricsCollector);

    try {
      // Check if we can process immediately
      if (this.activeRequests.size < this.config.maxConcurrentRequests) {
        return await this.processImmediately(request, id, monitor);
      }

      // Check queue capacity
      if (this.requestQueue.length >= this.config.maxQueueSize) {
        await this.recordQueueFullMetrics(id);
        throw new Error('Request queue is full. Please try again later.');
      }

      // Queue the request
      return await this.queueRequest(request, id, monitor);

    } catch (error) {
      this.stats.totalErrors++;
      await this.metricsCollector.recordErrorMetrics({
        errorCode: 'CONCURRENT_PROCESSING_ERROR',
        errorType: 'ProcessingError',
        count: 1,
        service: 'ConcurrentProcessor',
        timestamp: new Date(),
      });

      throw error;
    } finally {
      await monitor.end({
        ActiveRequests: this.activeRequests.size.toString(),
        QueuedRequests: this.requestQueue.length.toString(),
      });
    }
  }

  /**
   * Process request immediately
   */
  private async processImmediately(
    request: TTSRequest,
    requestId: string,
    monitor: PerformanceMonitor
  ): Promise<TTSResponse> {
    monitor.checkpoint('immediate_start');
    
    this.activeRequests.add(requestId);
    this.stats.activeRequests = this.activeRequests.size;

    try {
      const pipeline = this.getAvailablePipeline();
      const startTime = Date.now();
      
      monitor.checkpoint('pipeline_acquired');
      const response = await pipeline.process(request, requestId);
      
      const processingTime = Date.now() - startTime;
      this.updateProcessingStats(processingTime);
      
      monitor.checkpoint('processing_complete');
      
      if (this.config.enableMetrics) {
        await this.recordProcessingMetrics(processingTime, false, requestId);
      }

      return response;

    } finally {
      this.activeRequests.delete(requestId);
      this.stats.activeRequests = this.activeRequests.size;
      this.stats.totalProcessed++;
      
      // Process next queued request if any
      this.processNextQueued();
    }
  }

  /**
   * Queue request for later processing
   */
  private async queueRequest(
    request: TTSRequest,
    requestId: string,
    monitor: PerformanceMonitor
  ): Promise<TTSResponse> {
    monitor.checkpoint('queued');
    
    return new Promise<TTSResponse>((resolve, reject) => {
      const queuedRequest: QueuedRequest = {
        id: requestId,
        request,
        resolve,
        reject,
        queuedAt: new Date(),
      };

      // Set timeout
      queuedRequest.timeoutHandle = setTimeout(() => {
        this.removeFromQueue(requestId);
        reject(new Error('Request timeout while queued'));
      }, this.config.requestTimeoutMs);

      this.requestQueue.push(queuedRequest);
      this.stats.queuedRequests = this.requestQueue.length;

      if (this.config.enableMetrics) {
        this.metricsCollector.recordMetric('RequestQueued', 1, 'Count', {
          QueueLength: this.requestQueue.length.toString(),
        }, requestId);
      }

      logger.debug('Request queued', {
        requestId,
        queueLength: this.requestQueue.length,
        activeRequests: this.activeRequests.size,
      });
    });
  }

  /**
   * Process next queued request
   */
  private processNextQueued(): void {
    if (this.requestQueue.length === 0 || 
        this.activeRequests.size >= this.config.maxConcurrentRequests) {
      return;
    }

    const queuedRequest = this.requestQueue.shift();
    if (!queuedRequest) return;

    this.stats.queuedRequests = this.requestQueue.length;

    // Clear timeout
    if (queuedRequest.timeoutHandle) {
      clearTimeout(queuedRequest.timeoutHandle);
    }

    // Process the queued request
    const monitor = new PerformanceMonitor('QueuedProcess', queuedRequest.id, this.metricsCollector);
    const queueWaitTime = Date.now() - queuedRequest.queuedAt.getTime();
    
    monitor.checkpoint('dequeued');

    this.processImmediately(queuedRequest.request, queuedRequest.id, monitor)
      .then(response => {
        if (this.config.enableMetrics) {
          this.metricsCollector.recordMetric('QueueWaitTime', queueWaitTime, 'Milliseconds', {}, queuedRequest.id);
          this.recordProcessingMetrics(0, true, queuedRequest.id);
        }
        queuedRequest.resolve(response);
      })
      .catch(error => {
        queuedRequest.reject(error);
      });
  }

  /**
   * Get available pipeline from pool
   */
  private getAvailablePipeline(): TTSPipeline {
    // Simple round-robin selection
    // In a more sophisticated implementation, we could track pipeline usage
    const index = this.stats.totalProcessed % this.pipelinePool.length;
    return this.pipelinePool[index];
  }

  /**
   * Remove request from queue
   */
  private removeFromQueue(requestId: string): void {
    const index = this.requestQueue.findIndex(req => req.id === requestId);
    if (index !== -1) {
      const removed = this.requestQueue.splice(index, 1)[0];
      if (removed.timeoutHandle) {
        clearTimeout(removed.timeoutHandle);
      }
      this.stats.queuedRequests = this.requestQueue.length;
    }
  }

  /**
   * Update processing statistics
   */
  private updateProcessingStats(processingTime: number): void {
    this.processingTimes.push(processingTime);
    
    // Keep only last 100 processing times for rolling average
    if (this.processingTimes.length > 100) {
      this.processingTimes.shift();
    }

    this.stats.averageProcessingTime = 
      this.processingTimes.reduce((sum, time) => sum + time, 0) / this.processingTimes.length;
    
    this.stats.resourceUtilization = 
      (this.activeRequests.size / this.config.maxConcurrentRequests) * 100;
  }

  /**
   * Record processing metrics
   */
  private async recordProcessingMetrics(
    processingTime: number,
    wasQueued: boolean,
    requestId: string
  ): Promise<void> {
    await this.metricsCollector.recordMetric('ProcessingTime', processingTime, 'Milliseconds', {
      WasQueued: wasQueued.toString(),
    }, requestId);

    await this.metricsCollector.recordThroughputMetrics(
      this.calculateRequestsPerSecond(),
      this.activeRequests.size,
      this.requestQueue.length
    );
  }

  /**
   * Record queue full metrics
   */
  private async recordQueueFullMetrics(requestId: string): Promise<void> {
    await this.metricsCollector.recordMetric('QueueFull', 1, 'Count', {
      MaxQueueSize: this.config.maxQueueSize.toString(),
    }, requestId);
  }

  /**
   * Calculate requests per second
   */
  private calculateRequestsPerSecond(): number {
    if (this.processingTimes.length === 0) return 0;
    
    const avgProcessingTime = this.stats.averageProcessingTime;
    return avgProcessingTime > 0 ? 1000 / avgProcessingTime : 0;
  }

  /**
   * Generate unique request ID
   */
  private generateRequestId(): string {
    return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Get current processor statistics
   */
  getStats(): ProcessorStats {
    return { ...this.stats };
  }

  /**
   * Get detailed status
   */
  getDetailedStatus(): {
    stats: ProcessorStats;
    config: ConcurrentProcessorConfig;
    queueDetails: {
      requests: Array<{
        id: string;
        queuedAt: Date;
        waitTime: number;
      }>;
    };
  } {
    const now = new Date();
    
    return {
      stats: this.getStats(),
      config: this.config,
      queueDetails: {
        requests: this.requestQueue.map(req => ({
          id: req.id,
          queuedAt: req.queuedAt,
          waitTime: now.getTime() - req.queuedAt.getTime(),
        })),
      },
    };
  }

  /**
   * Update configuration
   */
  updateConfig(newConfig: Partial<ConcurrentProcessorConfig>): void {
    this.config = { ...this.config, ...newConfig };
    
    logger.info('ConcurrentProcessor configuration updated', {
      newConfig: this.config,
    });
  }

  /**
   * Cleanup resources
   */
  async cleanup(): Promise<void> {
    // Clear all timeouts
    this.requestQueue.forEach(req => {
      if (req.timeoutHandle) {
        clearTimeout(req.timeoutHandle);
      }
    });

    this.requestQueue = [];
    this.activeRequests.clear();

    // Cleanup pipeline pool
    await Promise.all(this.pipelinePool.map(pipeline => pipeline.cleanup()));

    await this.metricsCollector.cleanup();

    logger.info('ConcurrentProcessor cleanup completed');
  }
}