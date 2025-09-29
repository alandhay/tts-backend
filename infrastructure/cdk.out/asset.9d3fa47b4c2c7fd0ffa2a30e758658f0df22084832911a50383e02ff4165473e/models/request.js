"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ValidationError = exports.RequestValidator = exports.RequestNormalizer = exports.OutputFactory = exports.VoiceFactory = exports.TTSRequestBuilder = void 0;
const validator_1 = require("../validation/validator");
class TTSRequestBuilder {
    constructor() {
        this.request = {};
    }
    setText(text) {
        this.request.text = (0, validator_1.sanitizeText)(text);
        return this;
    }
    setVoice(voice) {
        this.request.voice = voice;
        return this;
    }
    setOutput(output) {
        this.request.output = output;
        return this;
    }
    build() {
        const validation = (0, validator_1.validateTTSRequest)(this.request);
        if (!validation.isValid) {
            throw new Error(`Invalid TTS request: ${validation.errors.map(e => e.message).join(', ')}`);
        }
        return this.request;
    }
}
exports.TTSRequestBuilder = TTSRequestBuilder;
class VoiceFactory {
    static createNeuralFemale(tone = 'friendly') {
        return {
            type: 'neural',
            gender: 'female',
            quality: 'high',
            tone,
            emotion: 'neutral',
        };
    }
    static createNeuralMale(tone = 'professional') {
        return {
            type: 'neural',
            gender: 'male',
            quality: 'high',
            tone,
            emotion: 'neutral',
        };
    }
    static createStandardVoice(gender, quality = 'medium') {
        return {
            type: 'standard',
            gender,
            quality,
            tone: 'formal',
            emotion: 'neutral',
        };
    }
    static createEmotionalVoice(emotion, gender = 'female') {
        return {
            type: 'neural',
            gender,
            quality: 'high',
            tone: 'friendly',
            emotion,
        };
    }
}
exports.VoiceFactory = VoiceFactory;
class OutputFactory {
    static createHighQualityLink() {
        return {
            format: 'mp3',
            delivery: 'link',
            quality: '44kHz',
        };
    }
    static createStreamingOutput(format = 'mp3') {
        return {
            format,
            delivery: 'stream',
            quality: '22kHz',
        };
    }
    static createCompressedOutput() {
        return {
            format: 'mp3',
            delivery: 'link',
            quality: '16kHz',
        };
    }
    static createCustomOutput(format, delivery, quality) {
        return { format, delivery, quality };
    }
}
exports.OutputFactory = OutputFactory;
class RequestNormalizer {
    static normalize(request) {
        return {
            text: (0, validator_1.sanitizeText)(request.text),
            voice: { ...request.voice },
            output: { ...request.output },
        };
    }
    static toCacheKey(request) {
        const normalized = this.normalize(request);
        const keyData = {
            text: normalized.text.toLowerCase(),
            voice: normalized.voice,
            output: normalized.output,
        };
        return JSON.stringify(keyData);
    }
    static estimateComplexity(request) {
        const textLength = request.text.length;
        const isNeural = request.voice.type === 'neural';
        const isHighQuality = request.voice.quality === 'high';
        if (textLength > 1000 && isNeural && isHighQuality) {
            return 'high';
        }
        else if (textLength > 500 || isNeural || isHighQuality) {
            return 'medium';
        }
        else {
            return 'low';
        }
    }
}
exports.RequestNormalizer = RequestNormalizer;
class RequestValidator {
    static validateOrThrow(request) {
        const validation = (0, validator_1.validateTTSRequest)(request);
        if (!validation.isValid) {
            const errorMessage = validation.errors
                .map(error => `${error.field}: ${error.message}`)
                .join('; ');
            throw new ValidationError(`Request validation failed: ${errorMessage}`, validation.errors);
        }
    }
    static isCacheable(request) {
        return request.text.length <= 1000 && request.output.delivery === 'link';
    }
    static estimateCost(request) {
        const baseCharacterCost = 0.000004;
        const neuralMultiplier = request.voice.type === 'neural' ? 8 : 1;
        const characterCount = request.text.length;
        return baseCharacterCost * characterCount * neuralMultiplier;
    }
}
exports.RequestValidator = RequestValidator;
class ValidationError extends Error {
    constructor(message, validationErrors) {
        super(message);
        this.validationErrors = validationErrors;
        this.name = 'ValidationError';
    }
}
exports.ValidationError = ValidationError;
//# sourceMappingURL=request.js.map