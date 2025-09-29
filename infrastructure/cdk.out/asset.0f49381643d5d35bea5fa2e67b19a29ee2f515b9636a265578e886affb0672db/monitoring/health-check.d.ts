import { MetricsCollector } from './metrics';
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
export declare class HealthCheckService {
    private config;
    private metricsCollector;
    private serviceCounters;
    private startTime;
    constructor(config?: Partial<HealthCheckConfig>, metricsCollector?: MetricsCollector);
    performHealthCheck(requestId?: string): Promise<HealthCheckResult>;
    private checkPollyService;
    private checkS3Service;
    private checkCacheService;
    private checkCloudFrontService;
    private simulateServiceCheck;
    private getServiceCounters;
    resetCounters(): void;
    getServiceStats(): Record<string, {
        errors: number;
        successes: number;
        total: number;
        successRate: number;
    }>;
}
export declare const defaultHealthCheckService: HealthCheckService;
//# sourceMappingURL=health-check.d.ts.map