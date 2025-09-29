import { GetObjectCommandOutput } from '@aws-sdk/client-s3';
export interface S3StorageConfig {
    bucketName: string;
    region: string;
    accessKeyId?: string;
    secretAccessKey?: string;
    urlExpirationSeconds?: number;
}
export interface AudioFileMetadata {
    originalText: string;
    voiceParameters: string;
    format: string;
    duration?: number;
    createdAt: string;
    contentType: string;
}
export interface UploadResult {
    key: string;
    url: string;
    bucket: string;
    metadata: AudioFileMetadata;
}
export interface RetrievalResult {
    url: string;
    metadata: AudioFileMetadata;
    exists: boolean;
}
export declare class S3StorageService {
    private s3Client;
    private config;
    constructor(config: S3StorageConfig);
    private generateFileKey;
    uploadAudioFile(audioBuffer: Buffer, text: string, voiceParams: any, format: string, duration?: number): Promise<UploadResult>;
    retrieveAudioFile(key: string): Promise<RetrievalResult>;
    fileExists(key: string): Promise<boolean>;
    deleteAudioFile(key: string): Promise<void>;
    getAudioStream(key: string): Promise<GetObjectCommandOutput>;
    generateCacheKey(text: string, voiceParams: any, format: string): string;
    configureBucketLifecycle(): Promise<void>;
    private getContentType;
    getBucketName(): string;
    getRegion(): string;
    generateCloudFrontUrl(key: string, cloudFrontDomain?: string): string;
}
export default S3StorageService;
//# sourceMappingURL=s3-storage.d.ts.map