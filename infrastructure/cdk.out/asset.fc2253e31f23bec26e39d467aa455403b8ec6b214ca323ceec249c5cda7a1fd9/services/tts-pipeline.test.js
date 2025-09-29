"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const tts_pipeline_1 = require("./tts-pipeline");
const polly_1 = require("./polly");
const s3_storage_1 = require("./s3-storage");
const cache_1 = require("./cache");
jest.mock('./polly');
jest.mock('./s3-storage');
jest.mock('./cache');
jest.mock('../validation/validator');
const MockedPollyService = polly_1.PollyService;
const MockedS3StorageService = s3_storage_1.S3StorageService;
const MockedCacheService = cache_1.CacheService;
describe('TTSPipeline', () => {
    let pipeline;
    let mockPollyService;
    let mockS3Service;
    let mockCacheService;
    const mockConfig = {
        s3Config: {
            bucketName: 'test-bucket',
            region: 'us-east-1',
        },
        redisUrl: 'redis://localhost:6379',
        enableCaching: true,
        enableS3Storage: true,
    };
    const mockRequest = {
        text: 'Hello, this is a test.',
        voice: {
            type: 'neural',
            gender: 'female',
            quality: 'high',
            tone: 'friendly',
            emotion: 'happy',
        },
        output: {
            format: 'mp3',
            delivery: 'link',
            quality: '22kHz',
        },
    };
    beforeEach(() => {
        jest.clearAllMocks();
        mockPollyService = {
            synthesizeSpeech: jest.fn(),
            getHealthStatus: jest.fn(),
            getConfig: jest.fn(),
        };
        mockS3Service = {
            uploadAudioFile: jest.fn(),
            generateCloudFrontUrl: jest.fn(),
            getBucketName: jest.fn(),
            getRegion: jest.fn(),
            fileExists: jest.fn(),
        };
        mockCacheService = {
            get: jest.fn(),
            set: jest.fn(),
            isAvailable: jest.fn(),
            getStats: jest.fn(),
            disconnect: jest.fn(),
        };
        MockedPollyService.mockImplementation(() => mockPollyService);
        MockedS3StorageService.mockImplementation(() => mockS3Service);
        MockedCacheService.mockImplementation(() => mockCacheService);
        pipeline = new tts_pipeline_1.TTSPipeline(mockConfig);
    });
    describe('process', () => {
        beforeEach(() => {
            const { validateTTSRequest } = require('../validation/validator');
            validateTTSRequest.mockReturnValue({ isValid: true, errors: [] });
        });
        it('should return cached result when cache hit occurs', async () => {
            const mockCacheEntry = {
                audioUrl: 'https://example.com/cached-audio.mp3',
                duration: 3.5,
                format: 'mp3',
                createdAt: new Date(),
                accessCount: 1,
                lastAccessed: new Date(),
            };
            mockCacheService.get.mockResolvedValue(mockCacheEntry);
            const result = await pipeline.process(mockRequest, 'test-request-id');
            expect(result.success).toBe(true);
            expect(result.audio_url).toBe(mockCacheEntry.audioUrl);
            expect(result.duration).toBe(mockCacheEntry.duration);
            expect(result.cache_hit).toBe(true);
            expect(mockPollyService.synthesizeSpeech).not.toHaveBeenCalled();
            expect(mockS3Service.uploadAudioFile).not.toHaveBeenCalled();
        });
        it('should process complete workflow when cache miss occurs', async () => {
            const mockSynthesisResult = {
                audioStream: new Uint8Array([1, 2, 3, 4]),
                contentType: 'audio/mpeg',
                requestCharacters: 23,
                duration: 2.1,
            };
            const mockUploadResult = {
                key: 'audio/2024/01/abc123.mp3',
                url: 'https://test-bucket.s3.us-east-1.amazonaws.com/audio/2024/01/abc123.mp3',
                bucket: 'test-bucket',
                metadata: {},
            };
            mockCacheService.get.mockResolvedValue(null);
            mockPollyService.synthesizeSpeech.mockResolvedValue(mockSynthesisResult);
            mockS3Service.uploadAudioFile.mockResolvedValue(mockUploadResult);
            mockS3Service.getBucketName.mockReturnValue('test-bucket');
            mockS3Service.getRegion.mockReturnValue('us-east-1');
            const result = await pipeline.process(mockRequest, 'test-request-id');
            expect(result.success).toBe(true);
            expect(result.audio_url).toContain('abc123.mp3');
            expect(result.duration).toBe(2.1);
            expect(result.cache_hit).toBe(false);
            expect(result.processing_time).toBeGreaterThanOrEqual(0);
            expect(mockCacheService.get).toHaveBeenCalledWith(mockRequest);
            expect(mockPollyService.synthesizeSpeech).toHaveBeenCalledWith(mockRequest);
            expect(mockS3Service.uploadAudioFile).toHaveBeenCalledWith(expect.any(Buffer), mockRequest.text, mockRequest.voice, mockRequest.output.format, mockSynthesisResult.duration);
            expect(mockCacheService.set).toHaveBeenCalled();
        });
        it('should handle validation errors', async () => {
            const { validateTTSRequest } = require('../validation/validator');
            validateTTSRequest.mockReturnValue({
                isValid: false,
                errors: [{ field: 'text', message: 'Text is required' }],
            });
            const result = await pipeline.process({}, 'test-request-id');
            expect(result.success).toBe(false);
            expect(result.error?.code).toBe('VALIDATION_ERROR');
            expect(result.error?.message).toBe('Invalid request parameters');
            expect(result.error?.details).toEqual([{ field: 'text', message: 'Text is required' }]);
        });
        it('should handle Polly synthesis errors', async () => {
            mockCacheService.get.mockResolvedValue(null);
            mockPollyService.synthesizeSpeech.mockRejectedValue(new Error('Polly service unavailable'));
            const result = await pipeline.process(mockRequest, 'test-request-id');
            expect(result.success).toBe(false);
            expect(result.error?.code).toBe('PROCESSING_ERROR');
            expect(result.error?.message).toContain('Speech synthesis failed');
        });
        it('should handle S3 upload errors', async () => {
            const mockSynthesisResult = {
                audioStream: new Uint8Array([1, 2, 3, 4]),
                contentType: 'audio/mpeg',
                requestCharacters: 23,
                duration: 2.1,
            };
            mockCacheService.get.mockResolvedValue(null);
            mockPollyService.synthesizeSpeech.mockResolvedValue(mockSynthesisResult);
            mockS3Service.uploadAudioFile.mockRejectedValue(new Error('S3 upload failed'));
            const result = await pipeline.process(mockRequest, 'test-request-id');
            expect(result.success).toBe(false);
            expect(result.error?.code).toBe('PROCESSING_ERROR');
            expect(result.error?.message).toContain('Audio storage failed');
        });
        it('should handle streaming delivery when S3 is disabled', async () => {
            const streamingPipeline = new tts_pipeline_1.TTSPipeline({
                ...mockConfig,
                enableS3Storage: false,
            });
            const mockSynthesisResult = {
                audioStream: new Uint8Array([1, 2, 3, 4]),
                contentType: 'audio/mpeg',
                requestCharacters: 23,
                duration: 2.1,
            };
            const streamingRequest = {
                ...mockRequest,
                output: { ...mockRequest.output, delivery: 'stream' },
            };
            mockCacheService.get.mockResolvedValue(null);
            mockPollyService.synthesizeSpeech.mockResolvedValue(mockSynthesisResult);
            const result = await streamingPipeline.process(streamingRequest, 'test-request-id');
            expect(result.success).toBe(true);
            expect(result.audio_url).toMatch(/^data:audio\/mpeg;base64,/);
            expect(mockS3Service.uploadAudioFile).not.toHaveBeenCalled();
        });
        it('should gracefully handle cache failures', async () => {
            const mockSynthesisResult = {
                audioStream: new Uint8Array([1, 2, 3, 4]),
                contentType: 'audio/mpeg',
                requestCharacters: 23,
                duration: 2.1,
            };
            const mockUploadResult = {
                key: 'audio/2024/01/abc123.mp3',
                url: 'https://test-bucket.s3.us-east-1.amazonaws.com/audio/2024/01/abc123.mp3',
                bucket: 'test-bucket',
                metadata: {},
            };
            mockCacheService.get.mockRejectedValue(new Error('Cache unavailable'));
            mockPollyService.synthesizeSpeech.mockResolvedValue(mockSynthesisResult);
            mockS3Service.uploadAudioFile.mockResolvedValue(mockUploadResult);
            mockS3Service.getBucketName.mockReturnValue('test-bucket');
            mockS3Service.getRegion.mockReturnValue('us-east-1');
            mockCacheService.set.mockRejectedValue(new Error('Cache set failed'));
            const result = await pipeline.process(mockRequest, 'test-request-id');
            expect(result.success).toBe(true);
            expect(result.cache_hit).toBe(false);
            expect(mockPollyService.synthesizeSpeech).toHaveBeenCalled();
        });
        it('should use CloudFront URL when configured', async () => {
            const cloudFrontPipeline = new tts_pipeline_1.TTSPipeline({
                ...mockConfig,
                cloudFrontDomain: 'cdn.example.com',
            });
            const mockSynthesisResult = {
                audioStream: new Uint8Array([1, 2, 3, 4]),
                contentType: 'audio/mpeg',
                requestCharacters: 23,
                duration: 2.1,
            };
            const mockUploadResult = {
                key: 'audio/2024/01/abc123.mp3',
                url: 'https://test-bucket.s3.us-east-1.amazonaws.com/audio/2024/01/abc123.mp3',
                bucket: 'test-bucket',
                metadata: {},
            };
            mockCacheService.get.mockResolvedValue(null);
            mockPollyService.synthesizeSpeech.mockResolvedValue(mockSynthesisResult);
            mockS3Service.uploadAudioFile.mockResolvedValue(mockUploadResult);
            mockS3Service.generateCloudFrontUrl.mockReturnValue('https://cdn.example.com/audio/2024/01/abc123.mp3');
            const result = await cloudFrontPipeline.process(mockRequest, 'test-request-id');
            expect(result.success).toBe(true);
            expect(mockS3Service.generateCloudFrontUrl).toHaveBeenCalledWith(mockUploadResult.key, 'cdn.example.com');
        });
    });
    describe('getHealthStatus', () => {
        it('should return healthy status when all services are healthy', async () => {
            mockPollyService.getHealthStatus.mockResolvedValue({ healthy: true, region: 'us-east-1', lastCheck: new Date() });
            mockS3Service.fileExists.mockResolvedValue(false);
            mockCacheService.isAvailable.mockReturnValue(true);
            const health = await pipeline.getHealthStatus();
            expect(health.healthy).toBe(true);
            expect(health.services.polly).toBe(true);
            expect(health.services.s3).toBe(true);
            expect(health.services.cache).toBe(true);
        });
        it('should return unhealthy status when any service fails', async () => {
            mockPollyService.getHealthStatus.mockResolvedValue({ healthy: true, region: 'us-east-1', lastCheck: new Date() });
            mockS3Service.fileExists.mockRejectedValue(new Error('S3 error'));
            mockCacheService.isAvailable.mockReturnValue(false);
            const health = await pipeline.getHealthStatus();
            expect(health.healthy).toBe(false);
            expect(health.services.polly).toBe(true);
            expect(health.services.s3).toBe(false);
            expect(health.services.cache).toBe(false);
        });
    });
    describe('getMetrics', () => {
        it('should return metrics from all services', async () => {
            const mockCacheStats = { keys: 100, memory: '10MB' };
            mockCacheService.getStats.mockResolvedValue(mockCacheStats);
            mockS3Service.getBucketName.mockReturnValue('test-bucket');
            mockS3Service.getRegion.mockReturnValue('us-east-1');
            mockPollyService.getConfig.mockReturnValue({ region: 'us-east-1', maxRetries: 3, timeout: 30000, enableSSML: true });
            const metrics = await pipeline.getMetrics();
            expect(metrics.cache).toEqual(mockCacheStats);
            expect(metrics.s3.bucket).toBe('test-bucket');
            expect(metrics.s3.region).toBe('us-east-1');
            expect(metrics.polly.region).toBe('us-east-1');
        });
        it('should handle cache stats failure gracefully', async () => {
            mockCacheService.getStats.mockResolvedValue(null);
            mockS3Service.getBucketName.mockReturnValue('test-bucket');
            mockS3Service.getRegion.mockReturnValue('us-east-1');
            mockPollyService.getConfig.mockReturnValue({ region: 'us-east-1', maxRetries: 3, timeout: 30000, enableSSML: true });
            const metrics = await pipeline.getMetrics();
            expect(metrics.cache).toBeNull();
            expect(metrics.s3.bucket).toBe('test-bucket');
        });
    });
    describe('cleanup', () => {
        it('should disconnect cache service', async () => {
            await pipeline.cleanup();
            expect(mockCacheService.disconnect).toHaveBeenCalled();
        });
    });
    describe('error handling', () => {
        beforeEach(() => {
            const { validateTTSRequest } = require('../validation/validator');
            validateTTSRequest.mockReturnValue({ isValid: true, errors: [] });
        });
        it('should handle unknown errors gracefully', async () => {
            mockCacheService.get.mockResolvedValue(null);
            mockPollyService.synthesizeSpeech.mockRejectedValue('Unknown error type');
            const result = await pipeline.process(mockRequest, 'test-request-id');
            expect(result.success).toBe(false);
            expect(result.error?.code).toBe('PROCESSING_ERROR');
            expect(result.error?.message).toContain('Speech synthesis failed');
        });
        it('should include processing metrics in error responses', async () => {
            mockCacheService.get.mockResolvedValue(null);
            mockPollyService.synthesizeSpeech.mockRejectedValue(new Error('Test error'));
            const result = await pipeline.process(mockRequest, 'test-request-id');
            expect(result.success).toBe(false);
            expect(result.error?.details).toHaveProperty('metrics');
            expect(result.error?.details?.metrics).toHaveProperty('totalTime');
            expect(result.error?.details?.metrics).toHaveProperty('cacheHit', false);
        });
    });
    describe('configuration options', () => {
        it('should work with caching disabled', async () => {
            const noCachePipeline = new tts_pipeline_1.TTSPipeline({
                ...mockConfig,
                enableCaching: false,
            });
            const mockSynthesisResult = {
                audioStream: new Uint8Array([1, 2, 3, 4]),
                contentType: 'audio/mpeg',
                requestCharacters: 23,
                duration: 2.1,
            };
            const mockUploadResult = {
                key: 'audio/2024/01/abc123.mp3',
                url: 'https://test-bucket.s3.us-east-1.amazonaws.com/audio/2024/01/abc123.mp3',
                bucket: 'test-bucket',
                metadata: {},
            };
            mockPollyService.synthesizeSpeech.mockResolvedValue(mockSynthesisResult);
            mockS3Service.uploadAudioFile.mockResolvedValue(mockUploadResult);
            mockS3Service.getBucketName.mockReturnValue('test-bucket');
            mockS3Service.getRegion.mockReturnValue('us-east-1');
            const result = await noCachePipeline.process(mockRequest, 'test-request-id');
            expect(result.success).toBe(true);
            expect(result.cache_hit).toBe(false);
            expect(mockCacheService.get).not.toHaveBeenCalled();
            expect(mockCacheService.set).not.toHaveBeenCalled();
        });
    });
});
//# sourceMappingURL=tts-pipeline.test.js.map