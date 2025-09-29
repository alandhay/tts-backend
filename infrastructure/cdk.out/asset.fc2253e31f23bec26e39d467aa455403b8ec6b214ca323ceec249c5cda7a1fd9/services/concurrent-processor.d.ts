import { TTSRequest, TTSResponse } from '../types';
import { TTSPipelineConfig } from './tts-pipeline';
import { MetricsCollector } from '../monitoring/metrics';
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
export declare class ConcurrentProcessor {
    private config;
    private pipelinePool;
    private activeRequests;
    private requestQueue;
    private metricsCollector;
    private stats;
    private processingTimes;
    constructor(pipelineConfig: TTSPipelineConfig, processorConfig?: Partial<ConcurrentProcessorConfig>, metricsCollector?: MetricsCollector);
    processRequest(request: TTSRequest, requestId?: string): Promise<TTSResponse>;
    private processImmediately;
    private queueRequest;
    private processNextQueued;
    private getAvailablePipeline;
    private removeFromQueue;
    private updateProcessingStats;
    private recordProcessingMetrics;
    private recordQueueFullMetrics;
    private calculateRequestsPerSecond;
    private generateRequestId;
    getStats(): ProcessorStats;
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
    };
    updateConfig(newConfig: Partial<ConcurrentProcessorConfig>): void;
    cleanup(): Promise<void>;
}
//# sourceMappingURL=concurrent-processor.d.ts.map