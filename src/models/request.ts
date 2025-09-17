/**
 * Request models and utilities for TTS API
 */

import { TTSRequest, VoiceParameters, OutputParameters } from '../types';
import { validateTTSRequest, sanitizeText } from '../validation/validator';

/**
 * Request builder class for creating TTS requests
 */
export class TTSRequestBuilder {
  private request: Partial<TTSRequest> = {};

  setText(text: string): TTSRequestBuilder {
    this.request.text = sanitizeText(text);
    return this;
  }

  setVoice(voice: VoiceParameters): TTSRequestBuilder {
    this.request.voice = voice;
    return this;
  }

  setOutput(output: OutputParameters): TTSRequestBuilder {
    this.request.output = output;
    return this;
  }

  build(): TTSRequest {
    const validation = validateTTSRequest(this.request);
    if (!validation.isValid) {
      throw new Error(`Invalid TTS request: ${validation.errors.map(e => e.message).join(', ')}`);
    }
    return this.request as TTSRequest;
  }
}

/**
 * Factory functions for creating common voice configurations
 */
export class VoiceFactory {
  static createNeuralFemale(tone: VoiceParameters['tone'] = 'friendly'): VoiceParameters {
    return {
      type: 'neural',
      gender: 'female',
      quality: 'high',
      tone,
      emotion: 'neutral',
    };
  }

  static createNeuralMale(tone: VoiceParameters['tone'] = 'professional'): VoiceParameters {
    return {
      type: 'neural',
      gender: 'male',
      quality: 'high',
      tone,
      emotion: 'neutral',
    };
  }

  static createStandardVoice(
    gender: VoiceParameters['gender'],
    quality: VoiceParameters['quality'] = 'medium'
  ): VoiceParameters {
    return {
      type: 'standard',
      gender,
      quality,
      tone: 'formal',
      emotion: 'neutral',
    };
  }

  static createEmotionalVoice(
    emotion: VoiceParameters['emotion'],
    gender: VoiceParameters['gender'] = 'female'
  ): VoiceParameters {
    return {
      type: 'neural',
      gender,
      quality: 'high',
      tone: 'friendly',
      emotion,
    };
  }
}

/**
 * Factory functions for creating output configurations
 */
export class OutputFactory {
  static createHighQualityLink(): OutputParameters {
    return {
      format: 'mp3',
      delivery: 'link',
      quality: '44kHz',
    };
  }

  static createStreamingOutput(format: OutputParameters['format'] = 'mp3'): OutputParameters {
    return {
      format,
      delivery: 'stream',
      quality: '22kHz',
    };
  }

  static createCompressedOutput(): OutputParameters {
    return {
      format: 'mp3',
      delivery: 'link',
      quality: '16kHz',
    };
  }

  static createCustomOutput(
    format: OutputParameters['format'],
    delivery: OutputParameters['delivery'],
    quality: OutputParameters['quality']
  ): OutputParameters {
    return { format, delivery, quality };
  }
}

/**
 * Request normalization utilities
 */
export class RequestNormalizer {
  /**
   * Normalizes a TTS request by sanitizing text and applying defaults
   */
  static normalize(request: TTSRequest): TTSRequest {
    return {
      text: sanitizeText(request.text),
      voice: { ...request.voice },
      output: { ...request.output },
    };
  }

  /**
   * Creates a cache-friendly version of the request
   */
  static toCacheKey(request: TTSRequest): string {
    const normalized = this.normalize(request);
    const keyData = {
      text: normalized.text.toLowerCase(),
      voice: normalized.voice,
      output: normalized.output,
    };
    return JSON.stringify(keyData);
  }

  /**
   * Estimates the processing complexity of a request
   */
  static estimateComplexity(request: TTSRequest): 'low' | 'medium' | 'high' {
    const textLength = request.text.length;
    const isNeural = request.voice.type === 'neural';
    const isHighQuality = request.voice.quality === 'high';

    if (textLength > 1000 && isNeural && isHighQuality) {
      return 'high';
    } else if (textLength > 500 || isNeural || isHighQuality) {
      return 'medium';
    } else {
      return 'low';
    }
  }
}

/**
 * Request validation utilities
 */
export class RequestValidator {
  /**
   * Validates and throws detailed error for invalid requests
   */
  static validateOrThrow(request: any): asserts request is TTSRequest {
    const validation = validateTTSRequest(request);
    if (!validation.isValid) {
      const errorMessage = validation.errors
        .map(error => `${error.field}: ${error.message}`)
        .join('; ');
      throw new ValidationError(`Request validation failed: ${errorMessage}`, validation.errors);
    }
  }

  /**
   * Checks if a request is suitable for caching
   */
  static isCacheable(request: TTSRequest): boolean {
    // Don't cache very long texts or streaming requests
    return request.text.length <= 1000 && request.output.delivery === 'link';
  }

  /**
   * Estimates the cost of processing a request
   */
  static estimateCost(request: TTSRequest): number {
    const baseCharacterCost = 0.000004; // AWS Polly pricing per character
    const neuralMultiplier = request.voice.type === 'neural' ? 8 : 1;
    const characterCount = request.text.length;
    
    return baseCharacterCost * characterCount * neuralMultiplier;
  }
}

/**
 * Custom validation error class
 */
export class ValidationError extends Error {
  constructor(
    message: string,
    public readonly validationErrors: Array<{
      field: string;
      message: string;
      value?: any;
      allowedValues?: any[];
    }>
  ) {
    super(message);
    this.name = 'ValidationError';
  }
}