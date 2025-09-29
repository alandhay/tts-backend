"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const polly_1 = require("../../services/polly");
const s3_storage_1 = require("../../services/s3-storage");
const intelligent_cache_1 = require("../../services/intelligent-cache");
const mocks_1 = require("../mocks");
const test_data_1 = require("../test-data");
describe('AWS Services Integration Tests', () => {
    let pollyService;
    let s3Service;
    let cacheService;
    let mockRedis;
    beforeAll(() => {
        (0, mocks_1.setupEnvironmentMocks)();
    });
    beforeEach(() => {
        (0, mocks_1.setupPollyMocks)();
        (0, mocks_1.setupS3Mocks)();
        mockRedis = (0, mocks_1.createMockRedisClient)();
        pollyService = new polly_1.PollyService();
        s3Service = new s3_storage_1.S3StorageService();
        cacheService = new intelligent_cache_1.IntelligentCache(mockRedis);
    });
    afterEach(() => {
        (0, mocks_1.cleanupMocks)();
    });
    describe('Polly Service Integration', () => {
        it('should synthesize speech with neural voice', async () => {
            const result = await pollyService.synthesizeSpeech(test_data_1.testTexts.medium, test_data_1.testVoiceParameters.basic, test_data_1.testOutputParameters.mp3Link);
            expect(result).toBeDefined();
            expect(result.audioStream).toBeInstanceOf(Uint8Array);
            expect(result.contentType).toBe('audio/mpeg');
            expect(result.requestCharacters).toBeGreaterThan(0);
        });
        it('should synthesize speech with standard voice', async () => {
            const result = await pollyService.synthesizeSpeech(test_data_1.testTexts.short, test_data_1.testVoiceParameters.male, test_data_1.testOutputParameters.wavStream);
            expect(result).toBeDefined();
            expect(result.audioStream).toBeInstanceOf(Uint8Array);
        });
        it('should handle SSML markup correctly', async () => {
            const ssmlText = '<speak>Hello <break time="1s"/> world!</speak>';
            const result = await pollyService.synthesizeSpeech(ssmlText, test_data_1.testVoiceParameters.emotional, test_data_1.testOutputParameters.mp3Link);
            expect(result).toBeDefined();
            expect(result.audioStream).toBeInstanceOf(Uint8Array);
        });
        it('should handle voice parameter mapping', async () => {
            const voiceConfigs = [
                { ...test_data_1.testVoiceParameters.basic, gender: 'male' },
                { ...test_data_1.testVoiceParameters.basic, tone: 'professional' },
                { ...test_data_1.testVoiceParameters.basic, emotion: 'happy' }
            ];
            for (const voiceConfig of voiceConfigs) {
                const result = await pollyService.synthesizeSpeech(test_data_1.testTexts.short, voiceConfig, test_data_1.testOutputParameters.mp3Link);
                expect(result).toBeDefined();
            }
        });
        it('should handle different output formats', async () => {
            const formats = [
                test_data_1.testOutputParameters.mp3Link,
                test_data_1.testOutputParameters.wavStream,
                test_data_1.testOutputParameters.oggLowQuality
            ];
            for (const format of formats) {
                const result = await pollyService.synthesizeSpeech(test_data_1.testTexts.short, test_data_1.testVoiceParameters.basic, format);
                expect(result).toBeDefined();
            }
        });
    });
    describe('S3 Storage Integration', () => {
        it('should upload audio file successfully', async () => {
            const audioBuffer = Buffer.from('mock-audio-data');
            const metadata = {
                text: test_data_1.testTexts.short,
                voice: test_data_1.testVoiceParameters.basic,
                format: 'mp3',
                duration: 2.5
            };
            const result = await s3Service.uploadAudio(audioBuffer, metadata);
            expect(result).toBeDefined();
            expect(result.url).toContain('s3.amazonaws.com');
            expect(result.key).toBeDefined();
        });
        it('should generate presigned URLs', async () => {
            const key = 'audio/test-123.mp3';
            const url = await s3Service.getPresignedUrl(key);
            expect(url).toBeDefined();
            expect(url).toContain('amazonaws.com');
        });
        it('should handle different audio formats', async () => {
            const audioBuffer = Buffer.from('mock-audio-data');
            const formats = ['mp3', 'wav', 'ogg'];
            for (const format of formats) {
                const metadata = {
                    text: test_data_1.testTexts.short,
                    voice: test_data_1.testVoiceParameters.basic,
                    format,
                    duration: 2.5
                };
                const result = await s3Service.uploadAudio(audioBuffer, metadata);
                expect(result.key).toContain(`.${format}`);
            }
        });
        it('should set appropriate metadata and tags', async () => {
            const audioBuffer = Buffer.from('mock-audio-data');
            const metadata = {
                text: test_data_1.testTexts.medium,
                voice: test_data_1.testVoiceParameters.basic,
                format: 'mp3',
                duration: 5.2
            };
            const result = await s3Service.uploadAudio(audioBuffer, metadata);
            expect(result).toBeDefined();
            expect(result.url).toBeDefined();
        });
    });
    describe('Cache Service Integration', () => {
        it('should store and retrieve cache entries', async () => {
            const cacheKey = 'test-cache-key';
            const cacheData = {
                audioUrl: 'https://example.com/audio.mp3',
                duration: 3.0,
                format: 'mp3',
                createdAt: new Date(),
                accessCount: 1,
                lastAccessed: new Date()
            };
            await cacheService.set(cacheKey, cacheData, 3600);
            const retrieved = await cacheService.get(cacheKey);
            expect(retrieved).toEqual(expect.objectContaining({
                audioUrl: cacheData.audioUrl,
                duration: cacheData.duration,
                format: cacheData.format
            }));
        });
        it('should handle cache misses gracefully', async () => {
            const result = await cacheService.get('non-existent-key');
            expect(result).toBeNull();
        });
        it('should generate consistent cache keys', async () => {
            const request1 = {
                text: test_data_1.testTexts.short,
                voice: test_data_1.testVoiceParameters.basic,
                output: test_data_1.testOutputParameters.mp3Link
            };
            const request2 = {
                text: test_data_1.testTexts.short,
                voice: test_data_1.testVoiceParameters.basic,
                output: test_data_1.testOutputParameters.mp3Link
            };
            const key1 = cacheService.generateCacheKey(request1);
            const key2 = cacheService.generateCacheKey(request2);
            expect(key1).toBe(key2);
        });
        it('should generate different keys for different requests', async () => {
            const request1 = {
                text: test_data_1.testTexts.short,
                voice: test_data_1.testVoiceParameters.basic,
                output: test_data_1.testOutputParameters.mp3Link
            };
            const request2 = {
                text: test_data_1.testTexts.medium,
                voice: test_data_1.testVoiceParameters.basic,
                output: test_data_1.testOutputParameters.mp3Link
            };
            const key1 = cacheService.generateCacheKey(request1);
            const key2 = cacheService.generateCacheKey(request2);
            expect(key1).not.toBe(key2);
        });
        it('should handle cache expiration', async () => {
            const cacheKey = 'expiring-key';
            const cacheData = {
                audioUrl: 'https://example.com/audio.mp3',
                duration: 2.0,
                format: 'mp3',
                createdAt: new Date(),
                accessCount: 1,
                lastAccessed: new Date()
            };
            await cacheService.set(cacheKey, cacheData, 1);
            let result = await cacheService.get(cacheKey);
            expect(result).toBeDefined();
            mockRedis.get.mockResolvedValueOnce(null);
            result = await cacheService.get(cacheKey);
            expect(result).toBeNull();
        });
    });
    describe('Cross-Service Integration', () => {
        it('should handle complete workflow: Polly -> S3 -> Cache', async () => {
            const pollyResult = await pollyService.synthesizeSpeech(test_data_1.testTexts.short, test_data_1.testVoiceParameters.basic, test_data_1.testOutputParameters.mp3Link);
            expect(pollyResult.audioStream).toBeDefined();
            const s3Result = await s3Service.uploadAudio(pollyResult.audioStream, {
                text: test_data_1.testTexts.short,
                voice: test_data_1.testVoiceParameters.basic,
                format: 'mp3',
                duration: 2.0
            });
            expect(s3Result.url).toBeDefined();
            const cacheKey = cacheService.generateCacheKey({
                text: test_data_1.testTexts.short,
                voice: test_data_1.testVoiceParameters.basic,
                output: test_data_1.testOutputParameters.mp3Link
            });
            await cacheService.set(cacheKey, {
                audioUrl: s3Result.url,
                duration: 2.0,
                format: 'mp3',
                createdAt: new Date(),
                accessCount: 1,
                lastAccessed: new Date()
            }, 3600);
            const cachedResult = await cacheService.get(cacheKey);
            expect(cachedResult?.audioUrl).toBe(s3Result.url);
        });
        it('should handle service failures gracefully', async () => {
            (0, mocks_1.setupPollyMocks)();
            const pollyService = new polly_1.PollyService();
            await expect(async () => {
                await pollyService.synthesizeSpeech('', test_data_1.testVoiceParameters.basic, test_data_1.testOutputParameters.mp3Link);
            }).rejects.toThrow();
        });
    });
});
//# sourceMappingURL=aws-services.integration.test.js.map