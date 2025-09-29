"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const s3_storage_1 = require("./s3-storage");
const mockSend = jest.fn();
jest.mock('@aws-sdk/client-s3', () => ({
    S3Client: jest.fn().mockImplementation(() => ({
        send: mockSend,
    })),
    PutObjectCommand: jest.fn(),
    GetObjectCommand: jest.fn(),
    HeadObjectCommand: jest.fn(),
    DeleteObjectCommand: jest.fn(),
    PutBucketLifecycleConfigurationCommand: jest.fn(),
}));
describe('S3StorageService', () => {
    let s3Service;
    let config;
    beforeEach(() => {
        jest.clearAllMocks();
        config = {
            bucketName: 'test-tts-bucket',
            region: 'us-east-1',
            accessKeyId: 'test-key',
            secretAccessKey: 'test-secret',
            urlExpirationSeconds: 3600,
        };
        s3Service = new s3_storage_1.S3StorageService(config);
        mockSend.mockResolvedValue({});
    });
    describe('uploadAudioFile', () => {
        it('should upload audio file with correct metadata', async () => {
            const audioBuffer = Buffer.from('fake audio data');
            const text = 'Hello world';
            const voiceParams = { type: 'neural', gender: 'female' };
            const format = 'mp3';
            const duration = 2.5;
            const result = await s3Service.uploadAudioFile(audioBuffer, text, voiceParams, format, duration);
            expect(result.key).toMatch(/^audio\/\d{4}\/\d{2}\/[a-f0-9]{32}\.mp3$/);
            expect(result.bucket).toBe(config.bucketName);
            expect(result.url).toContain(`https://${config.bucketName}.s3.${config.region}.amazonaws.com/`);
            expect(result.metadata.originalText).toBe(text);
            expect(result.metadata.format).toBe(format);
            expect(result.metadata.duration).toBe(duration);
            expect(mockSend).toHaveBeenCalledTimes(1);
        });
        it('should handle long text by truncating metadata', async () => {
            const longText = 'A'.repeat(600);
            const audioBuffer = Buffer.from('fake audio data');
            const voiceParams = { type: 'standard' };
            const format = 'wav';
            const result = await s3Service.uploadAudioFile(audioBuffer, longText, voiceParams, format);
            expect(result.metadata.originalText).toHaveLength(500);
            expect(result.metadata.originalText).toBe(longText.substring(0, 500));
        });
    });
    describe('retrieveAudioFile', () => {
        it('should retrieve existing audio file with metadata', async () => {
            const key = 'audio/2024/01/test123.mp3';
            const mockMetadata = {
                'original-text': 'Hello world',
                'voice-parameters': '{"type":"neural"}',
                'format': 'mp3',
                'duration': '2.5',
                'created-at': '2024-01-01T00:00:00.000Z',
            };
            mockSend.mockResolvedValueOnce({
                Metadata: mockMetadata,
                ContentType: 'audio/mpeg',
            });
            const result = await s3Service.retrieveAudioFile(key);
            expect(result.exists).toBe(true);
            expect(result.url).toContain(`https://${config.bucketName}.s3.${config.region}.amazonaws.com/`);
            expect(result.metadata.originalText).toBe('Hello world');
            expect(result.metadata.format).toBe('mp3');
            expect(result.metadata.duration).toBe(2.5);
        });
        it('should handle non-existent files', async () => {
            const key = 'audio/2024/01/nonexistent.mp3';
            mockSend.mockRejectedValueOnce({
                name: 'NotFound',
                $metadata: { httpStatusCode: 404 },
            });
            const result = await s3Service.retrieveAudioFile(key);
            expect(result.exists).toBe(false);
            expect(result.url).toBe('');
        });
        it('should propagate non-404 errors', async () => {
            const key = 'audio/2024/01/error.mp3';
            mockSend.mockRejectedValueOnce({
                name: 'AccessDenied',
                $metadata: { httpStatusCode: 403 },
            });
            await expect(s3Service.retrieveAudioFile(key)).rejects.toMatchObject({
                name: 'AccessDenied',
            });
        });
    });
    describe('fileExists', () => {
        it('should return true for existing files', async () => {
            const key = 'audio/2024/01/exists.mp3';
            mockSend.mockResolvedValueOnce({});
            const exists = await s3Service.fileExists(key);
            expect(exists).toBe(true);
        });
        it('should return false for non-existent files', async () => {
            const key = 'audio/2024/01/notfound.mp3';
            mockSend.mockRejectedValueOnce({
                name: 'NotFound',
                $metadata: { httpStatusCode: 404 },
            });
            const exists = await s3Service.fileExists(key);
            expect(exists).toBe(false);
        });
    });
    describe('deleteAudioFile', () => {
        it('should delete audio file', async () => {
            const key = 'audio/2024/01/delete.mp3';
            mockSend.mockResolvedValueOnce({});
            await s3Service.deleteAudioFile(key);
            expect(mockSend).toHaveBeenCalledTimes(1);
        });
    });
    describe('getAudioStream', () => {
        it('should get audio stream', async () => {
            const key = 'audio/2024/01/stream.mp3';
            const mockStream = { Body: 'mock stream data' };
            mockSend.mockResolvedValueOnce(mockStream);
            const result = await s3Service.getAudioStream(key);
            expect(result).toEqual(mockStream);
            expect(mockSend).toHaveBeenCalledTimes(1);
        });
    });
    describe('generateCacheKey', () => {
        it('should generate consistent cache keys', () => {
            const text = 'Hello world';
            const voiceParams = { type: 'neural', gender: 'female' };
            const format = 'mp3';
            const key1 = s3Service.generateCacheKey(text, voiceParams, format);
            const key2 = s3Service.generateCacheKey(text, voiceParams, format);
            expect(key1).toBe(key2);
            expect(key1).toMatch(/^audio\/\d{4}\/\d{2}\/[a-f0-9]{32}\.mp3$/);
        });
        it('should generate different keys for different inputs', () => {
            const text1 = 'Hello world';
            const text2 = 'Goodbye world';
            const voiceParams = { type: 'neural' };
            const format = 'mp3';
            const key1 = s3Service.generateCacheKey(text1, voiceParams, format);
            const key2 = s3Service.generateCacheKey(text2, voiceParams, format);
            expect(key1).not.toBe(key2);
        });
    });
    describe('configureBucketLifecycle', () => {
        it('should configure bucket lifecycle policy', async () => {
            mockSend.mockResolvedValueOnce({});
            await s3Service.configureBucketLifecycle();
            expect(mockSend).toHaveBeenCalledTimes(1);
        });
    });
    describe('utility methods', () => {
        it('should return bucket configuration', () => {
            expect(s3Service.getBucketName()).toBe(config.bucketName);
            expect(s3Service.getRegion()).toBe(config.region);
        });
        it('should generate CloudFront URLs', () => {
            const key = 'audio/2024/01/test.mp3';
            const cloudFrontDomain = 'd123456789.cloudfront.net';
            const cloudFrontUrl = s3Service.generateCloudFrontUrl(key, cloudFrontDomain);
            expect(cloudFrontUrl).toBe(`https://${cloudFrontDomain}/${key}`);
            const s3Url = s3Service.generateCloudFrontUrl(key);
            expect(s3Url).toBe(`https://${config.bucketName}.s3.${config.region}.amazonaws.com/${key}`);
        });
    });
    describe('error handling', () => {
        it('should handle S3 upload errors', async () => {
            const audioBuffer = Buffer.from('fake audio data');
            const text = 'Hello world';
            const voiceParams = { type: 'neural' };
            const format = 'mp3';
            mockSend.mockRejectedValueOnce(new Error('S3 Upload Failed'));
            await expect(s3Service.uploadAudioFile(audioBuffer, text, voiceParams, format)).rejects.toThrow('S3 Upload Failed');
        });
        it('should handle missing metadata gracefully', async () => {
            const key = 'audio/2024/01/minimal.mp3';
            mockSend.mockResolvedValueOnce({
                Metadata: {},
                ContentType: 'audio/mpeg',
            });
            const result = await s3Service.retrieveAudioFile(key);
            expect(result.exists).toBe(true);
            expect(result.metadata.originalText).toBe('');
            expect(result.metadata.voiceParameters).toBe('{}');
            expect(result.metadata.format).toBe('');
            expect(result.metadata.duration).toBe(0);
        });
    });
});
//# sourceMappingURL=s3-storage.test.js.map