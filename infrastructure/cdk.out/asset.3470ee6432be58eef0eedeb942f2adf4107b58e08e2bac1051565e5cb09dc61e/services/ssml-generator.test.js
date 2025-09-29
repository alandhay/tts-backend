"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const ssml_generator_1 = require("./ssml-generator");
describe('SSML Generator Service', () => {
    const mockNeuralVoice = {
        voiceId: 'Joanna',
        engine: 'neural',
        language: 'en-US',
        gender: 'female',
        supportedEngines: ['neural', 'standard'],
        toneCharacteristics: {
            formal: 7,
            casual: 9,
            friendly: 10,
            professional: 8,
        },
        emotionSupport: {
            neutral: true,
            happy: true,
            sad: true,
            excited: true,
            calm: true,
        },
    };
    const mockStandardVoice = {
        voiceId: 'Amy',
        engine: 'standard',
        language: 'en-GB',
        gender: 'female',
        supportedEngines: ['standard'],
        toneCharacteristics: {
            formal: 8,
            casual: 5,
            friendly: 7,
            professional: 9,
        },
        emotionSupport: {
            neutral: true,
            happy: false,
            sad: false,
            excited: false,
            calm: true,
        },
    };
    describe('generateSSML', () => {
        test('should wrap text in speak tags', () => {
            const voiceParams = {
                type: 'neural',
                gender: 'female',
                quality: 'high',
                tone: 'neutral',
                emotion: 'neutral',
            };
            const result = ssml_generator_1.SSMLGenerator.generateSSML('Hello world', voiceParams, mockNeuralVoice);
            expect(result).toMatch(/^<speak>.*<\/speak>$/);
        });
        test('should add emotion tags for neural voices', () => {
            const voiceParams = {
                type: 'neural',
                gender: 'female',
                quality: 'high',
                tone: 'friendly',
                emotion: 'happy',
            };
            const result = ssml_generator_1.SSMLGenerator.generateSSML('Hello world', voiceParams, mockNeuralVoice);
            expect(result).toContain('amazon:emotion');
            expect(result).toContain('excited');
        });
        test('should not add emotion tags for standard voices', () => {
            const voiceParams = {
                type: 'standard',
                gender: 'female',
                quality: 'medium',
                tone: 'friendly',
                emotion: 'happy',
            };
            const result = ssml_generator_1.SSMLGenerator.generateSSML('Hello world', voiceParams, mockStandardVoice);
            expect(result).not.toContain('amazon:emotion');
        });
        test('should add prosody tags for tone adjustments', () => {
            const voiceParams = {
                type: 'neural',
                gender: 'female',
                quality: 'high',
                tone: 'casual',
                emotion: 'neutral',
            };
            const result = ssml_generator_1.SSMLGenerator.generateSSML('Hello world', voiceParams, mockNeuralVoice);
            expect(result).toContain('prosody');
            expect(result).toContain('rate="fast"');
        });
        test('should add natural breaks', () => {
            const text = 'Hello, world. How are you? Great!';
            const voiceParams = {
                type: 'neural',
                gender: 'female',
                quality: 'high',
                tone: 'friendly',
                emotion: 'neutral',
            };
            const result = ssml_generator_1.SSMLGenerator.generateSSML(text, voiceParams, mockNeuralVoice);
            expect(result).toContain('break time=');
        });
        test('should add emphasis for special formatting', () => {
            const text = 'This is *important* and this is _emphasized_';
            const voiceParams = {
                type: 'neural',
                gender: 'female',
                quality: 'high',
                tone: 'friendly',
                emotion: 'neutral',
            };
            const result = ssml_generator_1.SSMLGenerator.generateSSML(text, voiceParams, mockNeuralVoice);
            expect(result).toContain('emphasis');
        });
        test('should handle different emotions correctly', () => {
            const emotions = ['happy', 'sad', 'excited', 'calm'];
            emotions.forEach(emotion => {
                const voiceParams = {
                    type: 'neural',
                    gender: 'female',
                    quality: 'high',
                    tone: 'friendly',
                    emotion,
                };
                const result = ssml_generator_1.SSMLGenerator.generateSSML('Hello world', voiceParams, mockNeuralVoice);
                expect(result).toMatch(/^<speak>.*<\/speak>$/);
                if (emotion !== 'neutral') {
                    expect(result.length).toBeGreaterThan('<speak>Hello world</speak>'.length);
                }
            });
        });
        test('should respect configuration options', () => {
            const voiceParams = {
                type: 'neural',
                gender: 'female',
                quality: 'high',
                tone: 'friendly',
                emotion: 'happy',
            };
            const config = {
                useEmotions: false,
                useProsody: false,
                useBreaks: false,
                useEmphasis: false,
            };
            const result = ssml_generator_1.SSMLGenerator.generateSSML('Hello, world!', voiceParams, mockNeuralVoice, config);
            expect(result).toBe('<speak>Hello, world!</speak>');
        });
    });
    describe('generateUseCaseSSML', () => {
        const voiceParams = {
            type: 'neural',
            gender: 'female',
            quality: 'high',
            tone: 'friendly',
            emotion: 'neutral',
        };
        test('should generate announcement SSML', () => {
            const result = ssml_generator_1.SSMLGenerator.generateUseCaseSSML('Important announcement', 'announcement', voiceParams, mockNeuralVoice);
            expect(result).toMatch(/^<speak>.*<\/speak>$/);
            expect(result).not.toContain('amazon:emotion');
        });
        test('should generate conversation SSML', () => {
            const result = ssml_generator_1.SSMLGenerator.generateUseCaseSSML('How are you today?', 'conversation', voiceParams, mockNeuralVoice);
            expect(result).toMatch(/^<speak>.*<\/speak>$/);
            expect(result).not.toContain('break time=');
        });
        test('should generate narration SSML', () => {
            const result = ssml_generator_1.SSMLGenerator.generateUseCaseSSML('Once upon a time, in a land far away.', 'narration', voiceParams, mockNeuralVoice);
            expect(result).toMatch(/^<speak>.*<\/speak>$/);
            expect(result).toContain('break time=');
        });
        test('should generate advertisement SSML', () => {
            const result = ssml_generator_1.SSMLGenerator.generateUseCaseSSML('Buy now and save 50%!', 'advertisement', voiceParams, mockNeuralVoice);
            expect(result).toMatch(/^<speak>.*<\/speak>$/);
            expect(result).not.toContain('break time=');
        });
    });
    describe('validateSSML', () => {
        test('should validate correct SSML', () => {
            const validSSML = '<speak>Hello world</speak>';
            const result = ssml_generator_1.SSMLGenerator.validateSSML(validSSML);
            expect(result.isValid).toBe(true);
            expect(result.errors).toHaveLength(0);
        });
        test('should detect missing speak tags', () => {
            const invalidSSML = 'Hello world';
            const result = ssml_generator_1.SSMLGenerator.validateSSML(invalidSSML);
            expect(result.isValid).toBe(false);
            expect(result.errors).toContain('SSML must be wrapped in <speak> tags');
        });
        test('should detect unclosed tags', () => {
            const invalidSSML = '<speak><prosody rate="fast">Hello world</speak>';
            const result = ssml_generator_1.SSMLGenerator.validateSSML(invalidSSML);
            expect(result.isValid).toBe(false);
            expect(result.errors.some(e => e.includes('Unclosed'))).toBe(true);
        });
        test('should detect unescaped special characters', () => {
            const invalidSSML = '<speak>Hello & world < test</speak>';
            const result = ssml_generator_1.SSMLGenerator.validateSSML(invalidSSML);
            expect(result.isValid).toBe(false);
            expect(result.errors.some(e => e.includes('unescaped special characters'))).toBe(true);
        });
        test('should validate complex SSML', () => {
            const complexSSML = '<speak><prosody rate="fast"><emphasis level="strong">Hello</emphasis></prosody> world</speak>';
            const result = ssml_generator_1.SSMLGenerator.validateSSML(complexSSML);
            expect(result.isValid).toBe(true);
            expect(result.errors).toHaveLength(0);
        });
    });
    describe('escapeSSMLText', () => {
        test('should escape special characters', () => {
            const text = 'Hello & world < test > "quote" \'apostrophe\'';
            const escaped = ssml_generator_1.SSMLGenerator.escapeSSMLText(text);
            expect(escaped).toBe('Hello &amp; world &lt; test &gt; &quot;quote&quot; &apos;apostrophe&apos;');
        });
        test('should handle empty string', () => {
            const escaped = ssml_generator_1.SSMLGenerator.escapeSSMLText('');
            expect(escaped).toBe('');
        });
        test('should handle text without special characters', () => {
            const text = 'Hello world';
            const escaped = ssml_generator_1.SSMLGenerator.escapeSSMLText(text);
            expect(escaped).toBe('Hello world');
        });
    });
    describe('stripSSMLTags', () => {
        test('should remove all SSML tags', () => {
            const ssml = '<speak><prosody rate="fast">Hello</prosody> <emphasis>world</emphasis></speak>';
            const stripped = ssml_generator_1.SSMLGenerator.stripSSMLTags(ssml);
            expect(stripped).toBe('Hello world');
        });
        test('should handle text without tags', () => {
            const text = 'Hello world';
            const stripped = ssml_generator_1.SSMLGenerator.stripSSMLTags(text);
            expect(stripped).toBe('Hello world');
        });
        test('should handle empty string', () => {
            const stripped = ssml_generator_1.SSMLGenerator.stripSSMLTags('');
            expect(stripped).toBe('');
        });
        test('should handle self-closing tags', () => {
            const ssml = '<speak>Hello<break time="500ms"/>world</speak>';
            const stripped = ssml_generator_1.SSMLGenerator.stripSSMLTags(ssml);
            expect(stripped).toBe('Helloworld');
        });
    });
    describe('emotion handling', () => {
        test('should handle calm emotion with prosody', () => {
            const voiceParams = {
                type: 'neural',
                gender: 'female',
                quality: 'high',
                tone: 'friendly',
                emotion: 'calm',
            };
            const result = ssml_generator_1.SSMLGenerator.generateSSML('Hello world', voiceParams, mockNeuralVoice);
            expect(result).toContain('prosody');
            expect(result).toContain('rate="slow"');
            expect(result).toContain('volume="soft"');
        });
        test('should skip unsupported emotions', () => {
            const voiceParams = {
                type: 'standard',
                gender: 'female',
                quality: 'medium',
                tone: 'friendly',
                emotion: 'happy',
            };
            const result = ssml_generator_1.SSMLGenerator.generateSSML('Hello world', voiceParams, mockStandardVoice);
            expect(result).not.toContain('amazon:emotion');
        });
    });
    describe('number and date handling', () => {
        test('should format numbers correctly', () => {
            const text = 'The price is 123 dollars';
            const voiceParams = {
                type: 'neural',
                gender: 'female',
                quality: 'high',
                tone: 'friendly',
                emotion: 'neutral',
            };
            const result = ssml_generator_1.SSMLGenerator.generateSSML(text, voiceParams, mockNeuralVoice);
            expect(result).toContain('say-as interpret-as="number"');
        });
        test('should format dates correctly', () => {
            const text = 'The date is 12/25/2023';
            const voiceParams = {
                type: 'neural',
                gender: 'female',
                quality: 'high',
                tone: 'friendly',
                emotion: 'neutral',
            };
            const result = ssml_generator_1.SSMLGenerator.generateSSML(text, voiceParams, mockNeuralVoice);
            expect(result).toContain('say-as interpret-as="date"');
        });
        test('should format times correctly', () => {
            const text = 'The time is 3:30 PM';
            const voiceParams = {
                type: 'neural',
                gender: 'female',
                quality: 'high',
                tone: 'friendly',
                emotion: 'neutral',
            };
            const result = ssml_generator_1.SSMLGenerator.generateSSML(text, voiceParams, mockNeuralVoice);
            expect(result).toContain('say-as interpret-as="time"');
        });
    });
});
//# sourceMappingURL=ssml-generator.test.js.map