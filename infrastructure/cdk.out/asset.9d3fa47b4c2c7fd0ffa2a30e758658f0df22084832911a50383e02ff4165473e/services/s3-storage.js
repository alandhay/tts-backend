"use strict";
/**
 * S3 Storage Service for TTS Audio Files
 * Handles upload, retrieval, and lifecycle management of audio files
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.S3StorageService = void 0;
const client_s3_1 = require("@aws-sdk/client-s3");
// Note: getSignedUrl would be imported from '@aws-sdk/s3-request-presigner' in production
const crypto_1 = require("crypto");
class S3StorageService {
    constructor(config) {
        this.config = {
            urlExpirationSeconds: 3600, // 1 hour default
            ...config,
        };
        this.s3Client = new client_s3_1.S3Client({
            region: this.config.region,
            credentials: this.config.accessKeyId && this.config.secretAccessKey
                ? {
                    accessKeyId: this.config.accessKeyId,
                    secretAccessKey: this.config.secretAccessKey,
                }
                : undefined,
        });
    } /**
  
 * Generate a unique key for audio file storage
   * Format: audio/{year}/{month}/{hash}.{format}
   */
    generateFileKey(text, voiceParams, format) {
        const hash = (0, crypto_1.createHash)('md5')
            .update(text + JSON.stringify(voiceParams) + format)
            .digest('hex');
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        return `audio/${year}/${month}/${hash}.${format}`;
    }
    /**
     * Upload audio file to S3 with metadata
     */
    async uploadAudioFile(audioBuffer, text, voiceParams, format, duration) {
        const key = this.generateFileKey(text, voiceParams, format);
        const contentType = this.getContentType(format);
        const metadata = {
            originalText: text.substring(0, 500), // Truncate for metadata limits
            voiceParameters: JSON.stringify(voiceParams),
            format,
            duration: duration || 0,
            createdAt: new Date().toISOString(),
            contentType,
        };
        const command = new client_s3_1.PutObjectCommand({
            Bucket: this.config.bucketName,
            Key: key,
            Body: audioBuffer,
            ContentType: contentType,
            Metadata: {
                'original-text': metadata.originalText,
                'voice-parameters': metadata.voiceParameters,
                'format': metadata.format,
                'duration': (metadata.duration || 0).toString(),
                'created-at': metadata.createdAt,
            },
            ServerSideEncryption: 'AES256',
        });
        await this.s3Client.send(command);
        // Generate public URL (in production, use getSignedUrl for private buckets)
        const url = `https://${this.config.bucketName}.s3.${this.config.region}.amazonaws.com/${key}`;
        return {
            key,
            url,
            bucket: this.config.bucketName,
            metadata,
        };
    } /**

   * Retrieve audio file from S3
   */
    async retrieveAudioFile(key) {
        try {
            // Check if file exists and get metadata
            const headCommand = new client_s3_1.HeadObjectCommand({
                Bucket: this.config.bucketName,
                Key: key,
            });
            const headResult = await this.s3Client.send(headCommand);
            const metadata = {
                originalText: headResult.Metadata?.['original-text'] || '',
                voiceParameters: headResult.Metadata?.['voice-parameters'] || '{}',
                format: headResult.Metadata?.['format'] || '',
                duration: parseFloat(headResult.Metadata?.['duration'] || '0'),
                createdAt: headResult.Metadata?.['created-at'] || new Date().toISOString(),
                contentType: headResult.ContentType || 'audio/mpeg',
            };
            // Generate public URL (in production, use getSignedUrl for private buckets)
            const url = `https://${this.config.bucketName}.s3.${this.config.region}.amazonaws.com/${key}`;
            return {
                url,
                metadata,
                exists: true,
            };
        }
        catch (error) {
            if (error.name === 'NotFound' || error.$metadata?.httpStatusCode === 404) {
                return {
                    url: '',
                    metadata: {},
                    exists: false,
                };
            }
            throw error;
        }
    }
    /**
     * Check if audio file exists in S3
     */
    async fileExists(key) {
        try {
            const command = new client_s3_1.HeadObjectCommand({
                Bucket: this.config.bucketName,
                Key: key,
            });
            await this.s3Client.send(command);
            return true;
        }
        catch (error) {
            if (error.name === 'NotFound' || error.$metadata?.httpStatusCode === 404) {
                return false;
            }
            throw error;
        }
    } /**
  
 * Delete audio file from S3
   */
    async deleteAudioFile(key) {
        const command = new client_s3_1.DeleteObjectCommand({
            Bucket: this.config.bucketName,
            Key: key,
        });
        await this.s3Client.send(command);
    }
    /**
     * Get audio file stream from S3
     */
    async getAudioStream(key) {
        const command = new client_s3_1.GetObjectCommand({
            Bucket: this.config.bucketName,
            Key: key,
        });
        return await this.s3Client.send(command);
    }
    /**
     * Generate file key for cache lookup
     */
    generateCacheKey(text, voiceParams, format) {
        return this.generateFileKey(text, voiceParams, format);
    }
    /**
     * Configure S3 bucket lifecycle policy for cost optimization
     */
    async configureBucketLifecycle() {
        const lifecycleConfig = {
            Rules: [
                {
                    ID: 'tts-audio-lifecycle',
                    Status: 'Enabled',
                    Filter: {
                        Prefix: 'audio/',
                    },
                    Transitions: [
                        {
                            Days: 30,
                            StorageClass: 'STANDARD_IA', // Move to Infrequent Access after 30 days
                        },
                        {
                            Days: 90,
                            StorageClass: 'GLACIER', // Move to Glacier after 90 days
                        },
                        {
                            Days: 365,
                            StorageClass: 'DEEP_ARCHIVE', // Move to Deep Archive after 1 year
                        },
                    ],
                    Expiration: {
                        Days: 2555, // Delete after 7 years
                    },
                },
                {
                    ID: 'incomplete-multipart-uploads',
                    Status: 'Enabled',
                    Filter: {},
                    AbortIncompleteMultipartUpload: {
                        DaysAfterInitiation: 7,
                    },
                },
            ],
        };
        const command = new client_s3_1.PutBucketLifecycleConfigurationCommand({
            Bucket: this.config.bucketName,
            LifecycleConfiguration: lifecycleConfig,
        });
        await this.s3Client.send(command);
    } /**
  
 * Get content type based on audio format
   */
    getContentType(format) {
        const contentTypes = {
            mp3: 'audio/mpeg',
            wav: 'audio/wav',
            ogg: 'audio/ogg',
        };
        return contentTypes[format.toLowerCase()] || 'audio/mpeg';
    }
    /**
     * Get bucket name for external access
     */
    getBucketName() {
        return this.config.bucketName;
    }
    /**
     * Get region for external access
     */
    getRegion() {
        return this.config.region;
    }
    /**
     * Generate CloudFront URL if CDN is configured
     */
    generateCloudFrontUrl(key, cloudFrontDomain) {
        if (cloudFrontDomain) {
            return `https://${cloudFrontDomain}/${key}`;
        }
        return `https://${this.config.bucketName}.s3.${this.config.region}.amazonaws.com/${key}`;
    }
}
exports.S3StorageService = S3StorageService;
exports.default = S3StorageService;
