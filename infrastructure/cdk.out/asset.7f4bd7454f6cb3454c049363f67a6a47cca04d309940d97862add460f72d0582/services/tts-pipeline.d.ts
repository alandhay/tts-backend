import { TTSRequest, TTSResponse } from '../types';
export interface TTSPipelineConfig {
    s3Config: {
        bucketName: string;
        region: string;
        accessKeyId?: string;
        secretAccessKey?: string;
    };
    redisUrl?: string;
    enableCaching?: boolean;
    enableS3Storage?: boolean;
    cloudFrontDomain?: string;
}
export interface ProcessingMetrics {
    startTime: number;
    cacheCheckTime?: number;
    pollyTime?: number;
    s3UploadTime?: number;
    totalTime: number;
    cacheHit: boolean;
}
export declare class TTSPipeline {
    private pollyService;
    private s3Service;
    private cacheService;
    private config;
    constructor(config: TTSPipelineConfig);
    process(request: TTSRequest, requestId?: string): Promise<TTSResponse>;
    private checkCache;
    private synthesizeSpeech;
    private storeAudioFile;
    private handleDirectDelivery;
    private updateCache;
    private generateFinalUrl;
    private createSuccessResponse;
    private createErrorResponse;
    getHealthStatus(): Promise<{
        healthy: boolean;
        services: {
            polly: boolean;
            s3: boolean;
            cache: boolean;
        };
        lastCheck: Date;
    }>;
    private checkS3Health;
    private checkCacheHealth;
    getMetrics(): Promise<{
        cache: {
            keys: number;
            memory: string;
        } | null;
        s3: {
            bucket: string;
            region: string;
        };
        polly: {
            region: string;
        };
    }>;
    cleanup(): Promise<void>;
}
export declare const createTTSPipeline: (config: TTSPipelineConfig) => TTSPipeline;
//# sourceMappingURL=tts-pipeline.d.ts.map