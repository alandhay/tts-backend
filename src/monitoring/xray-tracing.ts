/**
 * X-Ray tracing integration for distributed request tracking
 */

import { logger } from './logger';

export interface TraceSegment {
  id: string;
  name: string;
  startTime: number;
  endTime?: number;
  parentId?: string;
  annotations?: Record<string, string | number | boolean>;
  metadata?: Record<string, any>;
  error?: boolean;
  fault?: boolean;
  throttle?: boolean;
  subsegments?: TraceSegment[];
}

export interface XRayConfig {
  serviceName: string;
  enableTracing: boolean;
  sampleRate: number;
  enableSubsegments: boolean;
}

/**
 * X-Ray tracing service
 */
export class XRayTracer {
  private config: XRayConfig;
  private activeSegments: Map<string, TraceSegment> = new Map();
  private xrayClient?: any; // AWS X-Ray SDK client

  constructor(config: Partial<XRayConfig> = {}) {
    this.config = {
      serviceName: config.serviceName || 'tts-api-service',
      enableTracing: config.enableTracing !== false && process.env.AWS_XRAY_TRACING_NAME !== undefined,
      sampleRate: config.sampleRate || 0.1, // 10% sampling by default
      enableSubsegments: config.enableSubsegments !== false,
    };

    if (this.config.enableTracing) {
      this.initializeXRay();
    }
  }

  /**
   * Initialize X-Ray SDK
   */
  private initializeXRay(): void {
    try {
      // In a real implementation, you would import and configure the AWS X-Ray SDK
      // For now, we'll simulate the functionality
      console.log('X-Ray tracing initialized for service:', this.config.serviceName);
      
      // Example of what real initialization would look like:
      // const AWSXRay = require('aws-xray-sdk-core');
      // AWSXRay.config([AWSXRay.plugins.ECSPlugin, AWSXRay.plugins.EC2Plugin]);
      // this.xrayClient = AWSXRay;
      
    } catch (error) {
      console.warn('Failed to initialize X-Ray SDK, tracing disabled:', error);
      this.config.enableTracing = false;
    }
  }

  /**
   * Start a new trace segment
   */
  startSegment(
    name: string,
    requestId: string,
    parentId?: string,
    annotations?: Record<string, string | number | boolean>
  ): string {
    if (!this.config.enableTracing) {
      return requestId; // Return requestId as segment ID when tracing is disabled
    }

    // Check if we should sample this trace
    if (Math.random() > this.config.sampleRate && !parentId) {
      return requestId;
    }

    const segmentId = this.generateSegmentId();
    const segment: TraceSegment = {
      id: segmentId,
      name,
      startTime: Date.now(),
      parentId,
      annotations,
      subsegments: [],
    };

    this.activeSegments.set(segmentId, segment);

    // Log trace start
    logger.debug('X-Ray segment started', {
      segmentId,
      name,
      parentId,
      annotations,
      requestId,
    });

    return segmentId;
  }

  /**
   * End a trace segment
   */
  async endSegment(
    segmentId: string,
    metadata?: Record<string, any>,
    error?: Error
  ): Promise<void> {
    if (!this.config.enableTracing) return;

    const segment = this.activeSegments.get(segmentId);
    if (!segment) {
      logger.warn('Attempted to end non-existent segment', { segmentId });
      return;
    }

    segment.endTime = Date.now();
    segment.metadata = metadata;

    if (error) {
      segment.error = true;
      segment.fault = error.name === 'ServiceError';
      segment.throttle = error.name === 'ThrottleError';
    }

    // Send segment to X-Ray
    await this.sendSegmentToXRay(segment);

    // Remove from active segments
    this.activeSegments.delete(segmentId);

    // Log trace end
    logger.debug('X-Ray segment ended', {
      segmentId,
      name: segment.name,
      duration: segment.endTime - segment.startTime,
      error: !!error,
      metadata: Object.keys(metadata || {}),
    });
  }

  /**
   * Add annotation to segment
   */
  addAnnotation(
    segmentId: string,
    key: string,
    value: string | number | boolean
  ): void {
    if (!this.config.enableTracing) return;

    const segment = this.activeSegments.get(segmentId);
    if (!segment) return;

    if (!segment.annotations) {
      segment.annotations = {};
    }

    segment.annotations[key] = value;
  }

  /**
   * Add metadata to segment
   */
  addMetadata(
    segmentId: string,
    namespace: string,
    data: Record<string, any>
  ): void {
    if (!this.config.enableTracing) return;

    const segment = this.activeSegments.get(segmentId);
    if (!segment) return;

    if (!segment.metadata) {
      segment.metadata = {};
    }

    segment.metadata[namespace] = data;
  }

  /**
   * Create a subsegment
   */
  startSubsegment(
    parentSegmentId: string,
    name: string,
    annotations?: Record<string, string | number | boolean>
  ): string {
    if (!this.config.enableTracing || !this.config.enableSubsegments) {
      return parentSegmentId;
    }

    const parentSegment = this.activeSegments.get(parentSegmentId);
    if (!parentSegment) {
      logger.warn('Attempted to create subsegment for non-existent parent', { parentSegmentId });
      return parentSegmentId;
    }

    const subsegmentId = this.generateSegmentId();
    const subsegment: TraceSegment = {
      id: subsegmentId,
      name,
      startTime: Date.now(),
      parentId: parentSegmentId,
      annotations,
    };

    this.activeSegments.set(subsegmentId, subsegment);
    parentSegment.subsegments = parentSegment.subsegments || [];
    parentSegment.subsegments.push(subsegment);

    return subsegmentId;
  }

  /**
   * Trace an async operation
   */
  async traceOperation<T>(
    name: string,
    operation: () => Promise<T>,
    requestId: string,
    parentSegmentId?: string,
    annotations?: Record<string, string | number | boolean>
  ): Promise<T> {
    const segmentId = this.startSegment(name, requestId, parentSegmentId, annotations);
    
    try {
      const result = await operation();
      await this.endSegment(segmentId, { success: true });
      return result;
    } catch (error) {
      await this.endSegment(segmentId, { success: false }, error as Error);
      throw error;
    }
  }

  /**
   * Trace a synchronous operation
   */
  traceSync<T>(
    name: string,
    operation: () => T,
    requestId: string,
    parentSegmentId?: string,
    annotations?: Record<string, string | number | boolean>
  ): T {
    const segmentId = this.startSegment(name, requestId, parentSegmentId, annotations);
    
    try {
      const result = operation();
      this.endSegment(segmentId, { success: true });
      return result;
    } catch (error) {
      this.endSegment(segmentId, { success: false }, error as Error);
      throw error;
    }
  }

  /**
   * Get active segment count
   */
  getActiveSegmentCount(): number {
    return this.activeSegments.size;
  }

  /**
   * Get segment information
   */
  getSegmentInfo(segmentId: string): TraceSegment | undefined {
    return this.activeSegments.get(segmentId);
  }

  /**
   * Generate unique segment ID
   */
  private generateSegmentId(): string {
    return `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Send segment to X-Ray service
   */
  private async sendSegmentToXRay(segment: TraceSegment): Promise<void> {
    try {
      // In a real implementation, this would send the segment to X-Ray
      // For now, we'll just log it
      
      const traceDocument = {
        trace_id: this.generateTraceId(),
        id: segment.id,
        name: segment.name,
        start_time: segment.startTime / 1000, // X-Ray expects seconds
        end_time: segment.endTime ? segment.endTime / 1000 : undefined,
        parent_id: segment.parentId,
        annotations: segment.annotations,
        metadata: segment.metadata,
        error: segment.error,
        fault: segment.fault,
        throttle: segment.throttle,
        subsegments: segment.subsegments,
      };

      // Real implementation would use:
      // await this.xrayClient.putTraceSegments({
      //   TraceSegmentDocuments: [JSON.stringify(traceDocument)]
      // }).promise();

      logger.debug('X-Ray trace document created', {
        traceId: traceDocument.trace_id,
        segmentId: segment.id,
        name: segment.name,
        duration: segment.endTime ? segment.endTime - segment.startTime : undefined,
      });

    } catch (error) {
      logger.error('Failed to send segment to X-Ray', error as Error, {
        segmentId: segment.id,
        name: segment.name,
      });
    }
  }

  /**
   * Generate X-Ray trace ID
   */
  private generateTraceId(): string {
    const timestamp = Math.floor(Date.now() / 1000).toString(16);
    const randomPart = Math.random().toString(16).substr(2, 24);
    return `1-${timestamp}-${randomPart}`;
  }

  /**
   * Cleanup resources
   */
  async cleanup(): Promise<void> {
    // End any remaining active segments
    for (const [segmentId, segment] of this.activeSegments.entries()) {
      logger.warn('Cleaning up active segment', { segmentId, name: segment.name });
      await this.endSegment(segmentId, { cleanup: true });
    }

    this.activeSegments.clear();
  }
}

/**
 * Decorator for tracing methods
 */
export function trace(name?: string) {
  return function (target: any, propertyKey: string, descriptor: PropertyDescriptor) {
    const originalMethod = descriptor.value;
    const traceName = name || `${target.constructor.name}.${propertyKey}`;

    descriptor.value = async function (...args: any[]) {
      const tracer = defaultXRayTracer;
      const requestId = args.find(arg => typeof arg === 'string' && arg.includes('-')) || 'unknown';
      
      return tracer.traceOperation(
        traceName,
        () => originalMethod.apply(this, args),
        requestId
      );
    };

    return descriptor;
  };
}

/**
 * Default X-Ray tracer instance
 */
export const defaultXRayTracer = new XRayTracer({
  serviceName: process.env.SERVICE_NAME || 'tts-api-service',
  enableTracing: process.env.ENABLE_XRAY_TRACING !== 'false',
  sampleRate: parseFloat(process.env.XRAY_SAMPLE_RATE || '0.1'),
});