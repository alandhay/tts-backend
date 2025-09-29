import { Readable } from 'stream';
export interface DeliveryOptions {
    format: 'mp3' | 'wav' | 'ogg';
    delivery: 'link' | 'stream';
    quality: '8kHz' | '16kHz' | '22kHz' | '44kHz';
    compression?: 'low' | 'medium' | 'high';
}
export interface AudioFile {
    buffer: Buffer;
    contentType: string;
    size: number;
    duration?: number;
}
export interface DeliveryResult {
    success: boolean;
    deliveryType: 'link' | 'stream';
    url?: string;
    stream?: Readable;
    contentType: string;
    size: number;
    duration?: number;
    compressed?: boolean;
    error?: string;
}
export interface CloudFrontConfig {
    domain: string;
    keyPairId?: string;
    privateKey?: string;
    ttl?: number;
}
export declare class DeliveryService {
    private cloudFrontConfig?;
    constructor(cloudFrontConfig?: CloudFrontConfig);
    deliverAudio(audioFile: AudioFile, s3Key: string, s3BucketName: string, options: DeliveryOptions): Promise<DeliveryResult>;
    private deliverStream;
    private deliverLink;
    generateCloudFrontUrl(s3Key: string, config: CloudFrontConfig): string;
    private generateSignedCloudFrontUrl;
    private generateS3Url;
    private compressAudio;
    private getContentType;
    validateDeliveryOptions(options: DeliveryOptions): {
        isValid: boolean;
        errors: string[];
    };
    getOptimalCompression(options: DeliveryOptions): 'low' | 'medium' | 'high' | undefined;
    estimateDeliveryTime(_audioFile: AudioFile, options: DeliveryOptions): number;
    getDeliveryStats(): {
        supportedFormats: string[];
        supportedDeliveryModes: string[];
        supportedQualities: string[];
        compressionLevels: string[];
        cloudFrontEnabled: boolean;
    };
}
export declare const createDeliveryService: (cloudFrontConfig?: CloudFrontConfig) => DeliveryService;
//# sourceMappingURL=delivery.d.ts.map