/**
 * Tests for request models and utilities
 */

import {
  TTSRequestBuilder,
  VoiceFactory,
  OutputFactory,
  RequestNormalizer,
  RequestValidator,
  ValidationError,
} from './request';
import { TTSRequest } from '../types';

describe('Request Models', () => {
  describe('TTSRequestBuilder', () => {
    test('should build a valid TTS request', () => {
      const request = new TTSRequestBuilder()
        .setText('Hello, world!')
        .setVoice(VoiceFactory.createNeuralFemale())
        .setOutput(OutputFactory.createHighQualityLink())
        .build();

      expect(request.text).toBe('Hello, world!');
      expect(request.voice.type).toBe('neural');
      expect(request.output.format).toBe('mp3');
    });

    test('should sanitize text when building', () => {
      const request = new TTSRequestBuilder()
        .setText('  Hello,   world!  ')
        .setVoice(VoiceFactory.createNeuralFemale())
        .setOutput(OutputFactory.createHighQualityLink())
        .build();

      expect(request.text).toBe('Hello, world!');
    });

    test('should throw error for invalid request', () => {
      expect(() => {
        new TTSRequestBuilder()
          .setText('') // Empty text is invalid
          .setVoice(VoiceFactory.createNeuralFemale())
          .setOutput(OutputFactory.createHighQualityLink())
          .build();
      }).toThrow('Invalid TTS request');
    });

    test('should throw error for incomplete request', () => {
      expect(() => {
        new TTSRequestBuilder()
          .setText('Hello, world!')
          // Missing voice and output
          .build();
      }).toThrow('Invalid TTS request');
    });
  });

  describe('VoiceFactory', () => {
    test('should create neural female voice', () => {
      const voice = VoiceFactory.createNeuralFemale('friendly');
      
      expect(voice.type).toBe('neural');
      expect(voice.gender).toBe('female');
      expect(voice.quality).toBe('high');
      expect(voice.tone).toBe('friendly');
      expect(voice.emotion).toBe('neutral');
    });

    test('should create neural male voice', () => {
      const voice = VoiceFactory.createNeuralMale('professional');
      
      expect(voice.type).toBe('neural');
      expect(voice.gender).toBe('male');
      expect(voice.quality).toBe('high');
      expect(voice.tone).toBe('professional');
      expect(voice.emotion).toBe('neutral');
    });

    test('should create standard voice', () => {
      const voice = VoiceFactory.createStandardVoice('male', 'medium');
      
      expect(voice.type).toBe('standard');
      expect(voice.gender).toBe('male');
      expect(voice.quality).toBe('medium');
      expect(voice.tone).toBe('formal');
      expect(voice.emotion).toBe('neutral');
    });

    test('should create emotional voice', () => {
      const voice = VoiceFactory.createEmotionalVoice('happy', 'female');
      
      expect(voice.type).toBe('neural');
      expect(voice.gender).toBe('female');
      expect(voice.quality).toBe('high');
      expect(voice.tone).toBe('friendly');
      expect(voice.emotion).toBe('happy');
    });
  });

  describe('OutputFactory', () => {
    test('should create high quality link output', () => {
      const output = OutputFactory.createHighQualityLink();
      
      expect(output.format).toBe('mp3');
      expect(output.delivery).toBe('link');
      expect(output.quality).toBe('44kHz');
    });

    test('should create streaming output', () => {
      const output = OutputFactory.createStreamingOutput('wav');
      
      expect(output.format).toBe('wav');
      expect(output.delivery).toBe('stream');
      expect(output.quality).toBe('22kHz');
    });

    test('should create compressed output', () => {
      const output = OutputFactory.createCompressedOutput();
      
      expect(output.format).toBe('mp3');
      expect(output.delivery).toBe('link');
      expect(output.quality).toBe('16kHz');
    });

    test('should create custom output', () => {
      const output = OutputFactory.createCustomOutput('ogg', 'stream', '8kHz');
      
      expect(output.format).toBe('ogg');
      expect(output.delivery).toBe('stream');
      expect(output.quality).toBe('8kHz');
    });
  });

  describe('RequestNormalizer', () => {
    const sampleRequest: TTSRequest = {
      text: '  Hello,   world!  ',
      voice: VoiceFactory.createNeuralFemale(),
      output: OutputFactory.createHighQualityLink(),
    };

    test('should normalize request text', () => {
      const normalized = RequestNormalizer.normalize(sampleRequest);
      expect(normalized.text).toBe('Hello, world!');
    });

    test('should create consistent cache key', () => {
      const key1 = RequestNormalizer.toCacheKey(sampleRequest);
      const key2 = RequestNormalizer.toCacheKey({
        ...sampleRequest,
        text: '  HELLO,   WORLD!  ', // Different case and spacing
      });
      
      expect(key1).toBe(key2); // Should be the same after normalization
    });

    test('should estimate complexity correctly', () => {
      const shortStandard: TTSRequest = {
        text: 'Hello',
        voice: VoiceFactory.createStandardVoice('male', 'low'),
        output: OutputFactory.createCompressedOutput(),
      };
      
      const longNeural: TTSRequest = {
        text: 'a'.repeat(1500),
        voice: VoiceFactory.createNeuralFemale(),
        output: OutputFactory.createHighQualityLink(),
      };
      
      const mediumRequest: TTSRequest = {
        text: 'a'.repeat(600),
        voice: VoiceFactory.createStandardVoice('female', 'medium'),
        output: OutputFactory.createHighQualityLink(),
      };

      expect(RequestNormalizer.estimateComplexity(shortStandard)).toBe('low');
      expect(RequestNormalizer.estimateComplexity(longNeural)).toBe('high');
      expect(RequestNormalizer.estimateComplexity(mediumRequest)).toBe('medium');
    });
  });

  describe('RequestValidator', () => {
    const validRequest: TTSRequest = {
      text: 'Hello, world!',
      voice: VoiceFactory.createNeuralFemale(),
      output: OutputFactory.createHighQualityLink(),
    };

    test('should validate correct request without throwing', () => {
      expect(() => {
        RequestValidator.validateOrThrow(validRequest);
      }).not.toThrow();
    });

    test('should throw ValidationError for invalid request', () => {
      const invalidRequest = { text: '' }; // Missing required fields
      
      expect(() => {
        RequestValidator.validateOrThrow(invalidRequest);
      }).toThrow(ValidationError);
    });

    test('should determine cacheability correctly', () => {
      const cacheableRequest: TTSRequest = {
        text: 'Short text',
        voice: VoiceFactory.createNeuralFemale(),
        output: OutputFactory.createHighQualityLink(),
      };
      
      const nonCacheableRequest: TTSRequest = {
        text: 'a'.repeat(1500), // Too long
        voice: VoiceFactory.createNeuralFemale(),
        output: OutputFactory.createStreamingOutput(),
      };

      expect(RequestValidator.isCacheable(cacheableRequest)).toBe(true);
      expect(RequestValidator.isCacheable(nonCacheableRequest)).toBe(false);
    });

    test('should estimate cost correctly', () => {
      const standardRequest: TTSRequest = {
        text: 'Hello', // 5 characters
        voice: VoiceFactory.createStandardVoice('male'),
        output: OutputFactory.createCompressedOutput(),
      };
      
      const neuralRequest: TTSRequest = {
        text: 'Hello', // 5 characters
        voice: VoiceFactory.createNeuralFemale(),
        output: OutputFactory.createHighQualityLink(),
      };

      const standardCost = RequestValidator.estimateCost(standardRequest);
      const neuralCost = RequestValidator.estimateCost(neuralRequest);

      expect(neuralCost).toBeGreaterThan(standardCost);
      expect(standardCost).toBe(0.000004 * 5 * 1); // 5 chars * base cost * standard multiplier
      expect(neuralCost).toBe(0.000004 * 5 * 8); // 5 chars * base cost * neural multiplier
    });
  });

  describe('ValidationError', () => {
    test('should create validation error with details', () => {
      const errors = [
        { field: 'text', message: 'Text is required' },
        { field: 'voice', message: 'Voice is required' },
      ];
      
      const error = new ValidationError('Validation failed', errors);
      
      expect(error.name).toBe('ValidationError');
      expect(error.message).toBe('Validation failed');
      expect(error.validationErrors).toEqual(errors);
    });
  });
});