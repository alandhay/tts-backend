/**
 * Tests for core type definitions
 */

import {
  TTSRequest,
  VoiceParameters,
  CacheEntry,
  TTSResponse,
} from './index';

describe('Type Definitions', () => {
  test('TTSRequest interface should be properly structured', () => {
    const request: TTSRequest = {
      text: 'Hello world',
      voice: {
        type: 'neural',
        gender: 'female',
        quality: 'high',
        tone: 'friendly',
        emotion: 'neutral',
      },
      output: {
        format: 'mp3',
        delivery: 'link',
        quality: '22kHz',
      },
    };

    expect(request.text).toBe('Hello world');
    expect(request.voice.type).toBe('neural');
    expect(request.output.format).toBe('mp3');
  });

  test('VoiceParameters should accept valid values', () => {
    const voice: VoiceParameters = {
      type: 'standard',
      gender: 'male',
      quality: 'medium',
      tone: 'professional',
      emotion: 'calm',
    };

    expect(voice.type).toBe('standard');
    expect(voice.gender).toBe('male');
  });

  test('CacheEntry should have proper structure', () => {
    const cacheEntry: CacheEntry = {
      audioUrl: 'https://example.com/audio.mp3',
      duration: 5.2,
      format: 'mp3',
      createdAt: new Date(),
      accessCount: 1,
      lastAccessed: new Date(),
    };

    expect(cacheEntry.audioUrl).toContain('https://');
    expect(typeof cacheEntry.duration).toBe('number');
  });

  test('TTSResponse should support both success and error states', () => {
    const successResponse: TTSResponse = {
      success: true,
      audio_url: 'https://example.com/audio.mp3',
      duration: 3.5,
      cache_hit: false,
      processing_time: 1.2,
    };

    const errorResponse: TTSResponse = {
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid input',
      },
      request_id: 'req-123',
    };

    expect(successResponse.success).toBe(true);
    expect(errorResponse.success).toBe(false);
    expect(errorResponse.error?.code).toBe('VALIDATION_ERROR');
  });
});