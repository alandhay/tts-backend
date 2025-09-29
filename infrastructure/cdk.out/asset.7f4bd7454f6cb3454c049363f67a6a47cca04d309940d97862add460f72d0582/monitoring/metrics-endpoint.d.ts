import { MetricsCollector } from './metrics';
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
export declare class MetricsEndpointService {
    private metricsCollector;
    private startTime;
    private requestCounters;
    constructor(metricsCollector?: MetricsCollector);
    getSystemMetrics(requestId: string, context?: any): Promise<SystemMetrics>;
    private getLambdaMetrics;
    private getPerformanceMetrics;
    private getServiceMetrics;
    private getErrorMetrics;
    private getCacheMetrics;
    private getRequestMetrics;
    recordRequest(duration: number, success: boolean, errorType?: string, service?: string): void;
    private calculateAverageLatency;
    resetCounters(): void;
    getMetricsBufferSize(): number;
}
export declare const defaultMetricsEndpointService: MetricsEndpointService;
//# sourceMappingURL=metrics-endpoint.d.ts.map