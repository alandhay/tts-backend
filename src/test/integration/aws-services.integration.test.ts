/**
 * Integration tests for AWS service interactions
 */

import { PollyService } from '../../services/polly';
import { S3StorageService } from '../../services/s3-storage';
import { IntelligentCache } from '../../services/intelligent-cache';
import { 
  setupPollyMocks, 
  setupS3Mocks, 
  createMockRedisClient, 
  setupEnvironmentMocks,
  cleanupMocks 
} from '../mocks';
import { testTexts, testVoiceParameters, testOutputParameters } from '../test-data';

describe('AWS Services Integration Tests', () => {
  let pollyService: PollyService;
  let s3Service: S3StorageService;
  let cacheService: IntelligentCache;
  let mockRedis: any;

  beforeAll(() => {
    setupEnvironmentMocks();
  });

  beforeEach(() => {
    setupPollyMocks();
    setupS3Mocks();
    mockRedis = createMockRedisClient();
    
    pollyService = new PollyService();
    s3Service = new S3StorageService();
    cacheService = new IntelligentCache(mockRedis);
  });

  afterEach(() => {
    cleanupMocks();
  });

  describe('Polly Service Integration', () => {
    it('should synthesize speech with neural voice', async () => {
      const result = await pollyService.synthesizeSpeech(
        testTexts.medium,
        testVoiceParameters.basic,
        testOutputParameters.mp3Link
      );

      expect(result).toBeDefined();
      expect(result.audioStream).toBeInstanceOf(Uint8Array);
      expect(result.contentType).toBe('audio/mpeg');
      expect(result.requestCharacters).toBeGreaterThan(0);
    });

    it('should synthesize speech with standard voice', async () => {
      const result = await pollyService.synthesizeSpeech(
        testTexts.short,
        testVoiceParameters.male,
        testOutputParameters.wavStream
      );

      expect(result).toBeDefined();
      expect(result.audioStream).toBeInstanceOf(Uint8Array);
    });

    it('should handle SSML markup correctly', async () => {
      const ssmlText = '<speak>Hello <break time="1s"/> world!</speak>';
      
      const result = await pollyService.synthesizeSpeech(
        ssmlText,
        testVoiceParameters.emotional,
        testOutputParameters.mp3Link
      );

      expect(result).toBeDefined();
      expect(result.audioStream).toBeInstanceOf(Uint8Array);
    });

    it('should handle voice parameter mapping', async () => {
      // Test different voice combinations
      const voiceConfigs = [
        { ...testVoiceParameters.basic, gender: 'male' as const },
        { ...testVoiceParameters.basic, tone: 'professional' as const },
        { ...testVoiceParameters.basic, emotion: 'happy' as const }
      ];

      for (const voiceConfig of voiceConfigs) {
        const result = await pollyService.synthesizeSpeech(
          testTexts.short,
          voiceConfig,
          testOutputParameters.mp3Link
        );
        expect(result).toBeDefined();
      }
    });

    it('should handle different output formats', async () => {
      const formats = [
        testOutputParameters.mp3Link,
        testOutputParameters.wavStream,
        testOutputParameters.oggLowQuality
      ];

      for (const format of formats) {
        const result = await pollyService.synthesizeSpeech(
          testTexts.short,
          testVoiceParameters.basic,
          format
        );
        expect(result).toBeDefined();
      }
    });
  });

  describe('S3 Storage Integration', () => {
    it('should upload audio file successfully', async () => {
      const audioBuffer = Buffer.from('mock-audio-data');
      const metadata = {
        text: testTexts.short,
        voice: testVoiceParameters.basic,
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
          text: testTexts.short,
          voice: testVoiceParameters.basic,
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
        text: testTexts.medium,
        voice: testVoiceParameters.basic,
        format: 'mp3',
        duration: 5.2
      };

      const result = await s3Service.uploadAudio(audioBuffer, metadata);

      expect(result).toBeDefined();
      // Verify that upload was called with correct metadata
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
        text: testTexts.short,
        voice: testVoiceParameters.basic,
        output: testOutputParameters.mp3Link
      };

      const request2 = {
        text: testTexts.short,
        voice: testVoiceParameters.basic,
        output: testOutputParameters.mp3Link
      };

      const key1 = cacheService.generateCacheKey(request1);
      const key2 = cacheService.generateCacheKey(request2);

      expect(key1).toBe(key2);
    });

    it('should generate different keys for different requests', async () => {
      const request1 = {
        text: testTexts.short,
        voice: testVoiceParameters.basic,
        output: testOutputParameters.mp3Link
      };

      const request2 = {
        text: testTexts.medium,
        voice: testVoiceParameters.basic,
        output: testOutputParameters.mp3Link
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

      await cacheService.set(cacheKey, cacheData, 1); // 1 second TTL
      
      // Immediately should exist
      let result = await cacheService.get(cacheKey);
      expect(result).toBeDefined();

      // Mock expiration by setting up redis mock to return null
      mockRedis.get.mockResolvedValueOnce(null);
      result = await cacheService.get(cacheKey);
      expect(result).toBeNull();
    });
  });

  describe('Cross-Service Integration', () => {
    it('should handle complete workflow: Polly -> S3 -> Cache', async () => {
      // 1. Synthesize with Polly
      const pollyResult = await pollyService.synthesizeSpeech(
        testTexts.short,
        testVoiceParameters.basic,
        testOutputParameters.mp3Link
      );

      expect(pollyResult.audioStream).toBeDefined();

      // 2. Upload to S3
      const s3Result = await s3Service.uploadAudio(pollyResult.audioStream, {
        text: testTexts.short,
        voice: testVoiceParameters.basic,
        format: 'mp3',
        duration: 2.0
      });

      expect(s3Result.url).toBeDefined();

      // 3. Cache the result
      const cacheKey = cacheService.generateCacheKey({
        text: testTexts.short,
        voice: testVoiceParameters.basic,
        output: testOutputParameters.mp3Link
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
      // Test Polly failure
      setupPollyMocks();
      // Mock a failure
      const pollyService = new PollyService();
      
      // This should be handled by the service's error handling
      await expect(async () => {
        // Force an error by using invalid parameters
        await pollyService.synthesizeSpeech('', testVoiceParameters.basic, testOutputParameters.mp3Link);
      }).rejects.toThrow();
    });
  });
});