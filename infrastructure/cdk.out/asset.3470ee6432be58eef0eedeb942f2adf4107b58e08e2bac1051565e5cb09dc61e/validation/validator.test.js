"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const validator_1 = require("./validator");
describe('TTS Request Validation', () => {
    const validRequest = {
        text: 'Hello, this is a test message.',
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
    describe('validateTTSRequest', () => {
        test('should validate a correct TTS request', () => {
            const result = (0, validator_1.validateTTSRequest)(validRequest);
            expect(result.isValid).toBe(true);
            expect(result.errors).toHaveLength(0);
        });
        test('should reject null or undefined request', () => {
            const result1 = (0, validator_1.validateTTSRequest)(null);
            expect(result1.isValid).toBe(false);
            expect(result1.errors[0].field).toBe('root');
            const result2 = (0, validator_1.validateTTSRequest)(undefined);
            expect(result2.isValid).toBe(false);
            expect(result2.errors[0].field).toBe('root');
        });
        test('should reject non-object request', () => {
            const result = (0, validator_1.validateTTSRequest)('invalid');
            expect(result.isValid).toBe(false);
            expect(result.errors[0].message).toContain('valid JSON object');
        });
        test('should reject request without text', () => {
            const invalidRequest = { ...validRequest };
            delete invalidRequest.text;
            const result = (0, validator_1.validateTTSRequest)(invalidRequest);
            expect(result.isValid).toBe(false);
            expect(result.errors.some(e => e.field === 'text')).toBe(true);
        });
        test('should reject empty text', () => {
            const invalidRequest = { ...validRequest, text: '' };
            const result = (0, validator_1.validateTTSRequest)(invalidRequest);
            expect(result.isValid).toBe(false);
            expect(result.errors.some(e => e.field === 'text' && e.message.includes('required'))).toBe(true);
        });
        test('should reject text that is too long', () => {
            const longText = 'a'.repeat(3001);
            const invalidRequest = { ...validRequest, text: longText };
            const result = (0, validator_1.validateTTSRequest)(invalidRequest);
            expect(result.isValid).toBe(false);
            expect(result.errors.some(e => e.field === 'text' && e.message.includes('maximum length'))).toBe(true);
        });
        test('should reject request without voice parameters', () => {
            const invalidRequest = { ...validRequest };
            delete invalidRequest.voice;
            const result = (0, validator_1.validateTTSRequest)(invalidRequest);
            expect(result.isValid).toBe(false);
            expect(result.errors.some(e => e.field === 'voice')).toBe(true);
        });
        test('should reject request without output parameters', () => {
            const invalidRequest = { ...validRequest };
            delete invalidRequest.output;
            const result = (0, validator_1.validateTTSRequest)(invalidRequest);
            expect(result.isValid).toBe(false);
            expect(result.errors.some(e => e.field === 'output')).toBe(true);
        });
        test('should reject request with extra fields', () => {
            const invalidRequest = { ...validRequest, extraField: 'value' };
            const result = (0, validator_1.validateTTSRequest)(invalidRequest);
            expect(result.isValid).toBe(false);
            expect(result.errors.some(e => e.message.includes('Unexpected fields'))).toBe(true);
        });
    });
    describe('validateVoiceParameters', () => {
        const validVoice = validRequest.voice;
        test('should validate correct voice parameters', () => {
            const result = (0, validator_1.validateVoiceParameters)(validVoice);
            expect(result.isValid).toBe(true);
            expect(result.errors).toHaveLength(0);
        });
        test('should reject null or non-object voice', () => {
            const result1 = (0, validator_1.validateVoiceParameters)(null);
            expect(result1.isValid).toBe(false);
            const result2 = (0, validator_1.validateVoiceParameters)('invalid');
            expect(result2.isValid).toBe(false);
        });
        test('should reject invalid voice type', () => {
            const invalidVoice = { ...validVoice, type: 'invalid' };
            const result = (0, validator_1.validateVoiceParameters)(invalidVoice);
            expect(result.isValid).toBe(false);
            expect(result.errors.some(e => e.field === 'voice.type')).toBe(true);
        });
        test('should reject invalid voice gender', () => {
            const invalidVoice = { ...validVoice, gender: 'invalid' };
            const result = (0, validator_1.validateVoiceParameters)(invalidVoice);
            expect(result.isValid).toBe(false);
            expect(result.errors.some(e => e.field === 'voice.gender')).toBe(true);
        });
        test('should reject invalid voice quality', () => {
            const invalidVoice = { ...validVoice, quality: 'invalid' };
            const result = (0, validator_1.validateVoiceParameters)(invalidVoice);
            expect(result.isValid).toBe(false);
            expect(result.errors.some(e => e.field === 'voice.quality')).toBe(true);
        });
        test('should reject invalid voice tone', () => {
            const invalidVoice = { ...validVoice, tone: 'invalid' };
            const result = (0, validator_1.validateVoiceParameters)(invalidVoice);
            expect(result.isValid).toBe(false);
            expect(result.errors.some(e => e.field === 'voice.tone')).toBe(true);
        });
        test('should reject invalid voice emotion', () => {
            const invalidVoice = { ...validVoice, emotion: 'invalid' };
            const result = (0, validator_1.validateVoiceParameters)(invalidVoice);
            expect(result.isValid).toBe(false);
            expect(result.errors.some(e => e.field === 'voice.emotion')).toBe(true);
        });
        test('should reject missing required fields', () => {
            const incompleteVoice = { type: 'neural' };
            const result = (0, validator_1.validateVoiceParameters)(incompleteVoice);
            expect(result.isValid).toBe(false);
            expect(result.errors.length).toBeGreaterThan(0);
        });
        test('should reject extra fields', () => {
            const invalidVoice = { ...validVoice, extraField: 'value' };
            const result = (0, validator_1.validateVoiceParameters)(invalidVoice);
            expect(result.isValid).toBe(false);
            expect(result.errors.some(e => e.message.includes('Unexpected voice fields'))).toBe(true);
        });
    });
    describe('validateOutputParameters', () => {
        const validOutput = validRequest.output;
        test('should validate correct output parameters', () => {
            const result = (0, validator_1.validateOutputParameters)(validOutput);
            expect(result.isValid).toBe(true);
            expect(result.errors).toHaveLength(0);
        });
        test('should reject null or non-object output', () => {
            const result1 = (0, validator_1.validateOutputParameters)(null);
            expect(result1.isValid).toBe(false);
            const result2 = (0, validator_1.validateOutputParameters)('invalid');
            expect(result2.isValid).toBe(false);
        });
        test('should reject invalid output format', () => {
            const invalidOutput = { ...validOutput, format: 'invalid' };
            const result = (0, validator_1.validateOutputParameters)(invalidOutput);
            expect(result.isValid).toBe(false);
            expect(result.errors.some(e => e.field === 'output.format')).toBe(true);
        });
        test('should reject invalid delivery method', () => {
            const invalidOutput = { ...validOutput, delivery: 'invalid' };
            const result = (0, validator_1.validateOutputParameters)(invalidOutput);
            expect(result.isValid).toBe(false);
            expect(result.errors.some(e => e.field === 'output.delivery')).toBe(true);
        });
        test('should reject invalid output quality', () => {
            const invalidOutput = { ...validOutput, quality: 'invalid' };
            const result = (0, validator_1.validateOutputParameters)(invalidOutput);
            expect(result.isValid).toBe(false);
            expect(result.errors.some(e => e.field === 'output.quality')).toBe(true);
        });
        test('should reject missing required fields', () => {
            const incompleteOutput = { format: 'mp3' };
            const result = (0, validator_1.validateOutputParameters)(incompleteOutput);
            expect(result.isValid).toBe(false);
            expect(result.errors.length).toBeGreaterThan(0);
        });
        test('should reject extra fields', () => {
            const invalidOutput = { ...validOutput, extraField: 'value' };
            const result = (0, validator_1.validateOutputParameters)(invalidOutput);
            expect(result.isValid).toBe(false);
            expect(result.errors.some(e => e.message.includes('Unexpected output fields'))).toBe(true);
        });
    });
    describe('isTTSRequest type guard', () => {
        test('should return true for valid request', () => {
            expect((0, validator_1.isTTSRequest)(validRequest)).toBe(true);
        });
        test('should return false for invalid request', () => {
            expect((0, validator_1.isTTSRequest)(null)).toBe(false);
            expect((0, validator_1.isTTSRequest)({ text: 'hello' })).toBe(false);
            expect((0, validator_1.isTTSRequest)('invalid')).toBe(false);
        });
    });
    describe('sanitizeText', () => {
        test('should trim whitespace', () => {
            expect((0, validator_1.sanitizeText)('  hello world  ')).toBe('hello world');
        });
        test('should normalize multiple spaces', () => {
            expect((0, validator_1.sanitizeText)('hello    world')).toBe('hello world');
        });
        test('should handle newlines and tabs', () => {
            expect((0, validator_1.sanitizeText)('hello\n\n\tworld')).toBe('hello world');
        });
        test('should handle empty string', () => {
            expect((0, validator_1.sanitizeText)('')).toBe('');
        });
    });
    describe('validateTextContent', () => {
        test('should validate normal text', () => {
            const result = (0, validator_1.validateTextContent)('Hello, this is a test message.');
            expect(result.isValid).toBe(true);
            expect(result.errors).toHaveLength(0);
        });
        test('should reject empty text', () => {
            const result = (0, validator_1.validateTextContent)('');
            expect(result.isValid).toBe(false);
            expect(result.errors[0].message).toContain('empty');
        });
        test('should reject text that is too long', () => {
            const longText = 'a'.repeat(3001);
            const result = (0, validator_1.validateTextContent)(longText);
            expect(result.isValid).toBe(false);
            expect(result.errors[0].message).toContain('maximum length');
        });
        test('should warn about excessive special characters', () => {
            const specialText = '!@#$%^&*()!@#$%^&*()!@#$%^&*()';
            const result = (0, validator_1.validateTextContent)(specialText);
            expect(result.isValid).toBe(false);
            expect(result.errors[0].message).toContain('special characters');
        });
        test('should allow reasonable special characters', () => {
            const normalText = 'Hello, world! How are you? (I\'m fine)';
            const result = (0, validator_1.validateTextContent)(normalText);
            expect(result.isValid).toBe(true);
        });
    });
});
//# sourceMappingURL=validator.test.js.map