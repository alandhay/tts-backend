/**
 * Main entry point for TTS API Service
 */

export * from './types';
export { validateTTSRequest, ValidationResult } from './validation/validator';
export * from './validation/schemas';
export { TTSRequestBuilder, VoiceFactory, OutputFactory, RequestNormalizer, RequestValidator } from './models/request';
export * from './services/voice-mapping';
export * from './services/ssml-generator';
export * from './services/s3-storage';

// Placeholder for main application logic
console.log('TTS API Service initialized');