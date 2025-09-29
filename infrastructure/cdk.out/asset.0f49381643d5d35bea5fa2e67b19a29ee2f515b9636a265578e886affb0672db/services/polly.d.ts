import { TTSRequest } from '../types';
export interface PollySynthesisResult {
    audioStream: Uint8Array;
    contentType: string;
    requestCharacters: number;
    duration?: number;
}
export interface PollyServiceConfig {
    region?: string;
    maxRetries?: number;
    timeout?: number;
    enableSSML?: boolean;
}
export declare class PollyService {
    private client;
    private config;
    constructor(config?: PollyServiceConfig);
    synthesizeSpeech(request: TTSRequest): Promise<PollySynthesisResult>;
    private generateSSMLText;
    private buildSynthesizeSpeechInput;
    private executeWithRetries;
    private isRetryableError;
    private calculateRetryDelay;
    private sleep;
    private streamToUint8Array;
    private estimateAudioDuration;
    private getContentType;
    private getLanguageCode;
    private handlePollyError;
    getHealthStatus(): Promise<{
        healthy: boolean;
        region: string;
        lastCheck: Date;
    }>;
    getConfig(): Required<PollyServiceConfig>;
}
export declare const pollyService: PollyService;
//# sourceMappingURL=polly.d.ts.map