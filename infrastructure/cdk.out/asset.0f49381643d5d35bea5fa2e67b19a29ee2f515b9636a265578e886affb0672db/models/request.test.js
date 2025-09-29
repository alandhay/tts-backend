"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const request_1 = require("./request");
describe('Request Models', () => {
    describe('TTSRequestBuilder', () => {
        test('should build a valid TTS request', () => {
            const request = new request_1.TTSRequestBuilder()
                .setText('Hello, world!')
                .setVoice(request_1.VoiceFactory.createNeuralFemale())
                .setOutput(request_1.OutputFactory.createHighQualityLink())
                .build();
            expect(request.text).toBe('Hello, world!');
            expect(request.voice.type).toBe('neural');
            expect(request.output.format).toBe('mp3');
        });
        test('should sanitize text when building', () => {
            const request = new request_1.TTSRequestBuilder()
                .setText('  Hello,   world!  ')
                .setVoice(request_1.VoiceFactory.createNeuralFemale())
                .setOutput(request_1.OutputFactory.createHighQualityLink())
                .build();
            expect(request.text).toBe('Hello, world!');
        });
        test('should throw error for invalid request', () => {
            expect(() => {
                new request_1.TTSRequestBuilder()
                    .setText('')
                    .setVoice(request_1.VoiceFactory.createNeuralFemale())
                    .setOutput(request_1.OutputFactory.createHighQualityLink())
                    .build();
            }).toThrow('Invalid TTS request');
        });
        test('should throw error for incomplete request', () => {
            expect(() => {
                new request_1.TTSRequestBuilder()
                    .setText('Hello, world!')
                    .build();
            }).toThrow('Invalid TTS request');
        });
    });
    describe('VoiceFactory', () => {
        test('should create neural female voice', () => {
            const voice = request_1.VoiceFactory.createNeuralFemale('friendly');
            expect(voice.type).toBe('neural');
            expect(voice.gender).toBe('female');
            expect(voice.quality).toBe('high');
            expect(voice.tone).toBe('friendly');
            expect(voice.emotion).toBe('neutral');
        });
        test('should create neural male voice', () => {
            const voice = request_1.VoiceFactory.createNeuralMale('professional');
            expect(voice.type).toBe('neural');
            expect(voice.gender).toBe('male');
            expect(voice.quality).toBe('high');
            expect(voice.tone).toBe('professional');
            expect(voice.emotion).toBe('neutral');
        });
        test('should create standard voice', () => {
            const voice = request_1.VoiceFactory.createStandardVoice('male', 'medium');
            expect(voice.type).toBe('standard');
            expect(voice.gender).toBe('male');
            expect(voice.quality).toBe('medium');
            expect(voice.tone).toBe('formal');
            expect(voice.emotion).toBe('neutral');
        });
        test('should create emotional voice', () => {
            const voice = request_1.VoiceFactory.createEmotionalVoice('happy', 'female');
            expect(voice.type).toBe('neural');
            expect(voice.gender).toBe('female');
            expect(voice.quality).toBe('high');
            expect(voice.tone).toBe('friendly');
            expect(voice.emotion).toBe('happy');
        });
    });
    describe('OutputFactory', () => {
        test('should create high quality link output', () => {
            const output = request_1.OutputFactory.createHighQualityLink();
            expect(output.format).toBe('mp3');
            expect(output.delivery).toBe('link');
            expect(output.quality).toBe('44kHz');
        });
        test('should create streaming output', () => {
            const output = request_1.OutputFactory.createStreamingOutput('wav');
            expect(output.format).toBe('wav');
            expect(output.delivery).toBe('stream');
            expect(output.quality).toBe('22kHz');
        });
        test('should create compressed output', () => {
            const output = request_1.OutputFactory.createCompressedOutput();
            expect(output.format).toBe('mp3');
            expect(output.delivery).toBe('link');
            expect(output.quality).toBe('16kHz');
        });
        test('should create custom output', () => {
            const output = request_1.OutputFactory.createCustomOutput('ogg', 'stream', '8kHz');
            expect(output.format).toBe('ogg');
            expect(output.delivery).toBe('stream');
            expect(output.quality).toBe('8kHz');
        });
    });
    describe('RequestNormalizer', () => {
        const sampleRequest = {
            text: '  Hello,   world!  ',
            voice: request_1.VoiceFactory.createNeuralFemale(),
            output: request_1.OutputFactory.createHighQualityLink(),
        };
        test('should normalize request text', () => {
            const normalized = request_1.RequestNormalizer.normalize(sampleRequest);
            expect(normalized.text).toBe('Hello, world!');
        });
        test('should create consistent cache key', () => {
            const key1 = request_1.RequestNormalizer.toCacheKey(sampleRequest);
            const key2 = request_1.RequestNormalizer.toCacheKey({
                ...sampleRequest,
                text: '  HELLO,   WORLD!  ',
            });
            expect(key1).toBe(key2);
        });
        test('should estimate complexity correctly', () => {
            const shortStandard = {
                text: 'Hello',
                voice: request_1.VoiceFactory.createStandardVoice('male', 'low'),
                output: request_1.OutputFactory.createCompressedOutput(),
            };
            const longNeural = {
                text: 'a'.repeat(1500),
                voice: request_1.VoiceFactory.createNeuralFemale(),
                output: request_1.OutputFactory.createHighQualityLink(),
            };
            const mediumRequest = {
                text: 'a'.repeat(600),
                voice: request_1.VoiceFactory.createStandardVoice('female', 'medium'),
                output: request_1.OutputFactory.createHighQualityLink(),
            };
            expect(request_1.RequestNormalizer.estimateComplexity(shortStandard)).toBe('low');
            expect(request_1.RequestNormalizer.estimateComplexity(longNeural)).toBe('high');
            expect(request_1.RequestNormalizer.estimateComplexity(mediumRequest)).toBe('medium');
        });
    });
    describe('RequestValidator', () => {
        const validRequest = {
            text: 'Hello, world!',
            voice: request_1.VoiceFactory.createNeuralFemale(),
            output: request_1.OutputFactory.createHighQualityLink(),
        };
        test('should validate correct request without throwing', () => {
            expect(() => {
                request_1.RequestValidator.validateOrThrow(validRequest);
            }).not.toThrow();
        });
        test('should throw ValidationError for invalid request', () => {
            const invalidRequest = { text: '' };
            expect(() => {
                request_1.RequestValidator.validateOrThrow(invalidRequest);
            }).toThrow(request_1.ValidationError);
        });
        test('should determine cacheability correctly', () => {
            const cacheableRequest = {
                text: 'Short text',
                voice: request_1.VoiceFactory.createNeuralFemale(),
                output: request_1.OutputFactory.createHighQualityLink(),
            };
            const nonCacheableRequest = {
                text: 'a'.repeat(1500),
                voice: request_1.VoiceFactory.createNeuralFemale(),
                output: request_1.OutputFactory.createStreamingOutput(),
            };
            expect(request_1.RequestValidator.isCacheable(cacheableRequest)).toBe(true);
            expect(request_1.RequestValidator.isCacheable(nonCacheableRequest)).toBe(false);
        });
        test('should estimate cost correctly', () => {
            const standardRequest = {
                text: 'Hello',
                voice: request_1.VoiceFactory.createStandardVoice('male'),
                output: request_1.OutputFactory.createCompressedOutput(),
            };
            const neuralRequest = {
                text: 'Hello',
                voice: request_1.VoiceFactory.createNeuralFemale(),
                output: request_1.OutputFactory.createHighQualityLink(),
            };
            const standardCost = request_1.RequestValidator.estimateCost(standardRequest);
            const neuralCost = request_1.RequestValidator.estimateCost(neuralRequest);
            expect(neuralCost).toBeGreaterThan(standardCost);
            expect(standardCost).toBe(0.000004 * 5 * 1);
            expect(neuralCost).toBe(0.000004 * 5 * 8);
        });
    });
    describe('ValidationError', () => {
        test('should create validation error with details', () => {
            const errors = [
                { field: 'text', message: 'Text is required' },
                { field: 'voice', message: 'Voice is required' },
            ];
            const error = new request_1.ValidationError('Validation failed', errors);
            expect(error.name).toBe('ValidationError');
            expect(error.message).toBe('Validation failed');
            expect(error.validationErrors).toEqual(errors);
        });
    });
});
//# sourceMappingURL=request.test.js.map