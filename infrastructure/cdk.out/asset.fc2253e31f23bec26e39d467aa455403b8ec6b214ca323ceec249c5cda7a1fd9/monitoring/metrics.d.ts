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
export declare class MetricsCollector {
    private cloudWatchClient?;
    private enableCloudWatch;
    private metricsBuffer;
    private flushInterval;
    constructor(config?: {
        namespace?: string;
        region?: string;
        enableCloudWatch?: boolean;
        flushIntervalMs?: number;
    });
    private initializeCloudWatch;
    recordMetric(name: string, value: number, unit?: string, dimensions?: Record<string, string>, requestId?: string): Promise<void>;
    recordPerformanceMetrics(metrics: PerformanceMetrics): Promise<void>;
    recordErrorMetrics(errorMetrics: ErrorMetrics): Promise<void>;
    recordServiceHealthMetrics(healthMetrics: ServiceHealthMetrics): Promise<void>;
    recordThroughputMetrics(requestsPerSecond: number, concurrentRequests: number, queueLength?: number): Promise<void>;
    flushMetrics(): Promise<void>;
    private sendMetricsToCloudWatch;
    getBufferSize(): number;
    clearBuffer(): void;
    cleanup(): Promise<void>;
}
export declare class PerformanceMonitor {
    private startTime;
    private checkpoints;
    private operation;
    private requestId;
    private metricsCollector;
    constructor(operation: string, requestId: string, metricsCollector?: MetricsCollector);
    checkpoint(name: string): void;
    getDuration(fromCheckpoint?: string): number;
    getCheckpointDuration(from: string, to: string): number;
    end(metadata?: Record<string, any>): Promise<number>;
}
export declare const defaultMetricsCollector: MetricsCollector;
export declare class MetricsUtils {
    static createPerformanceMonitor(operation: string, requestId: string, metricsCollector?: MetricsCollector): PerformanceMonitor;
    static recordCounter(name: string, value?: number, dimensions?: Record<string, string>, requestId?: string): Promise<void>;
    static recordTiming(name: string, durationMs: number, dimensions?: Record<string, string>, requestId?: string): Promise<void>;
    static recordSize(name: string, sizeBytes: number, dimensions?: Record<string, string>, requestId?: string): Promise<void>;
}
//# sourceMappingURL=metrics.d.ts.map