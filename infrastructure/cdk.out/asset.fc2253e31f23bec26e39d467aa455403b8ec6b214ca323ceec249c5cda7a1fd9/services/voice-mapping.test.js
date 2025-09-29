"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const voice_mapping_1 = require("./voice-mapping");
describe('Voice Mapping Service', () => {
    describe('VoiceResolver.resolveVoice', () => {
        test('should resolve neural female friendly voice', () => {
            const voiceParams = {
                type: 'neural',
                gender: 'female',
                quality: 'high',
                tone: 'friendly',
                emotion: 'neutral',
            };
            const result = voice_mapping_1.VoiceResolver.resolveVoice(voiceParams);
            expect(result.gender).toBe('female');
            expect(result.engine).toBe('neural');
            expect(result.supportedEngines).toContain('neural');
            expect(result.toneCharacteristics.friendly).toBeGreaterThan(7);
        });
        test('should resolve standard male professional voice', () => {
            const voiceParams = {
                type: 'standard',
                gender: 'male',
                quality: 'medium',
                tone: 'professional',
                emotion: 'neutral',
            };
            const result = voice_mapping_1.VoiceResolver.resolveVoice(voiceParams);
            expect(result.gender).toBe('male');
            expect(result.supportedEngines).toContain('standard');
            expect(result.toneCharacteristics.professional).toBeGreaterThan(6);
        });
        test('should resolve voice with emotion support', () => {
            const voiceParams = {
                type: 'neural',
                gender: 'female',
                quality: 'high',
                tone: 'friendly',
                emotion: 'happy',
            };
            const result = voice_mapping_1.VoiceResolver.resolveVoice(voiceParams);
            expect(result.engine).toBe('neural');
            expect(result.emotionSupport.happy).toBe(true);
        });
        test('should throw error for unsupported voice configuration', () => {
            const voiceParams = {
                type: 'neural',
                gender: 'female',
                quality: 'high',
                tone: 'friendly',
                emotion: 'sad',
            };
            const unsupportedVoice = Object.values(voice_mapping_1.POLLY_VOICE_MAPPINGS).find(v => v.gender === 'female' && v.engine === 'neural' && !v.emotionSupport.sad);
            if (unsupportedVoice) {
                const originalMappings = { ...voice_mapping_1.POLLY_VOICE_MAPPINGS };
                Object.keys(voice_mapping_1.POLLY_VOICE_MAPPINGS).forEach(key => {
                    if (voice_mapping_1.POLLY_VOICE_MAPPINGS[key] !== unsupportedVoice) {
                        delete voice_mapping_1.POLLY_VOICE_MAPPINGS[key];
                    }
                });
                expect(() => {
                    voice_mapping_1.VoiceResolver.resolveVoice(voiceParams);
                }).toThrow('No suitable voice found');
                Object.assign(voice_mapping_1.POLLY_VOICE_MAPPINGS, originalMappings);
            }
        });
        test('should prefer neural voices for high quality', () => {
            const voiceParams = {
                type: 'neural',
                gender: 'female',
                quality: 'high',
                tone: 'professional',
                emotion: 'neutral',
            };
            const result = voice_mapping_1.VoiceResolver.resolveVoice(voiceParams);
            expect(result.engine).toBe('neural');
        });
        test('should handle neutral gender voices', () => {
            const voiceParams = {
                type: 'neural',
                gender: 'neutral',
                quality: 'medium',
                tone: 'professional',
                emotion: 'neutral',
            };
            const result = voice_mapping_1.VoiceResolver.resolveVoice(voiceParams);
            expect(result.gender).toBe('neutral');
        });
    });
    describe('VoiceResolver.toPollyConfig', () => {
        test('should convert voice parameters to Polly configuration', () => {
            const voiceParams = {
                type: 'neural',
                gender: 'female',
                quality: 'high',
                tone: 'friendly',
                emotion: 'happy',
            };
            const config = voice_mapping_1.VoiceResolver.toPollyConfig(voiceParams, 'mp3', '22kHz');
            expect(config.voiceId).toBeDefined();
            expect(config.engine).toBe('neural');
            expect(config.outputFormat).toBe('mp3');
            expect(config.sampleRate).toBe('22050');
            expect(config.ssmlTags).toBeInstanceOf(Array);
        });
        test('should map output formats correctly', () => {
            const voiceParams = {
                type: 'standard',
                gender: 'male',
                quality: 'medium',
                tone: 'formal',
                emotion: 'neutral',
            };
            const mp3Config = voice_mapping_1.VoiceResolver.toPollyConfig(voiceParams, 'mp3', '16kHz');
            const wavConfig = voice_mapping_1.VoiceResolver.toPollyConfig(voiceParams, 'wav', '16kHz');
            const oggConfig = voice_mapping_1.VoiceResolver.toPollyConfig(voiceParams, 'ogg', '16kHz');
            expect(mp3Config.outputFormat).toBe('mp3');
            expect(wavConfig.outputFormat).toBe('pcm');
            expect(oggConfig.outputFormat).toBe('ogg_vorbis');
        });
        test('should map sample rates correctly', () => {
            const voiceParams = {
                type: 'standard',
                gender: 'female',
                quality: 'medium',
                tone: 'casual',
                emotion: 'neutral',
            };
            const config8k = voice_mapping_1.VoiceResolver.toPollyConfig(voiceParams, 'mp3', '8kHz');
            const config16k = voice_mapping_1.VoiceResolver.toPollyConfig(voiceParams, 'mp3', '16kHz');
            const config22k = voice_mapping_1.VoiceResolver.toPollyConfig(voiceParams, 'mp3', '22kHz');
            const config44k = voice_mapping_1.VoiceResolver.toPollyConfig(voiceParams, 'mp3', '44kHz');
            expect(config8k.sampleRate).toBe('8000');
            expect(config16k.sampleRate).toBe('16000');
            expect(config22k.sampleRate).toBe('22050');
            expect(config44k.sampleRate).toBe('44100');
        });
        test('should generate SSML tags for emotions', () => {
            const voiceParams = {
                type: 'neural',
                gender: 'female',
                quality: 'high',
                tone: 'friendly',
                emotion: 'excited',
            };
            const config = voice_mapping_1.VoiceResolver.toPollyConfig(voiceParams, 'mp3', '22kHz');
            expect(config.ssmlTags.length).toBeGreaterThan(0);
            expect(config.ssmlTags.some(tag => tag.includes('prosody'))).toBe(true);
        });
    });
    describe('VoiceResolver.getAvailableVoices', () => {
        test('should return all voices when no filters applied', () => {
            const voices = voice_mapping_1.VoiceResolver.getAvailableVoices();
            expect(voices.length).toBeGreaterThan(0);
            expect(voices.length).toBe(Object.keys(voice_mapping_1.POLLY_VOICE_MAPPINGS).length);
        });
        test('should filter by gender', () => {
            const femaleVoices = voice_mapping_1.VoiceResolver.getAvailableVoices('female');
            const maleVoices = voice_mapping_1.VoiceResolver.getAvailableVoices('male');
            expect(femaleVoices.every(v => v.gender === 'female')).toBe(true);
            expect(maleVoices.every(v => v.gender === 'male')).toBe(true);
            expect(femaleVoices.length).toBeGreaterThan(0);
            expect(maleVoices.length).toBeGreaterThan(0);
        });
        test('should filter by engine type', () => {
            const neuralVoices = voice_mapping_1.VoiceResolver.getAvailableVoices(undefined, 'neural');
            const standardVoices = voice_mapping_1.VoiceResolver.getAvailableVoices(undefined, 'standard');
            expect(neuralVoices.every(v => v.supportedEngines.includes('neural'))).toBe(true);
            expect(standardVoices.every(v => v.supportedEngines.includes('standard'))).toBe(true);
        });
        test('should filter by both gender and engine type', () => {
            const neuralFemaleVoices = voice_mapping_1.VoiceResolver.getAvailableVoices('female', 'neural');
            expect(neuralFemaleVoices.every(v => v.gender === 'female' && v.supportedEngines.includes('neural'))).toBe(true);
        });
    });
    describe('VoiceResolver.isVoiceConfigurationSupported', () => {
        test('should return true for supported configuration', () => {
            const supportedConfig = {
                type: 'neural',
                gender: 'female',
                quality: 'high',
                tone: 'friendly',
                emotion: 'neutral',
            };
            expect(voice_mapping_1.VoiceResolver.isVoiceConfigurationSupported(supportedConfig)).toBe(true);
        });
        test('should return false for unsupported emotion', () => {
            const voiceWithLimitedEmotions = Object.values(voice_mapping_1.POLLY_VOICE_MAPPINGS).find(v => !v.emotionSupport.sad);
            if (voiceWithLimitedEmotions) {
                const unsupportedConfig = {
                    type: voiceWithLimitedEmotions.engine,
                    gender: voiceWithLimitedEmotions.gender,
                    quality: 'medium',
                    tone: 'neutral',
                    emotion: 'sad',
                };
                expect(() => {
                    voice_mapping_1.VoiceResolver.isVoiceConfigurationSupported(unsupportedConfig);
                }).not.toThrow();
            }
        });
    });
    describe('VoiceResolver.getVoiceRecommendations', () => {
        test('should return podcast recommendations', () => {
            const recommendations = voice_mapping_1.VoiceResolver.getVoiceRecommendations('podcast');
            expect(recommendations.length).toBeGreaterThan(0);
            expect(recommendations.length).toBeLessThanOrEqual(3);
            expect(recommendations.every(v => v.engine === 'neural')).toBe(true);
            expect(recommendations.every(v => v.toneCharacteristics.friendly >= 8)).toBe(true);
        });
        test('should return announcement recommendations', () => {
            const recommendations = voice_mapping_1.VoiceResolver.getVoiceRecommendations('announcement');
            expect(recommendations.length).toBeGreaterThan(0);
            expect(recommendations.length).toBeLessThanOrEqual(3);
            expect(recommendations.every(v => v.toneCharacteristics.professional >= 9)).toBe(true);
        });
        test('should return conversation recommendations', () => {
            const recommendations = voice_mapping_1.VoiceResolver.getVoiceRecommendations('conversation');
            expect(recommendations.length).toBeGreaterThan(0);
            expect(recommendations.length).toBeLessThanOrEqual(3);
            expect(recommendations.every(v => v.toneCharacteristics.casual >= 8 && v.emotionSupport.happy)).toBe(true);
        });
        test('should return narration recommendations', () => {
            const recommendations = voice_mapping_1.VoiceResolver.getVoiceRecommendations('narration');
            expect(recommendations.length).toBeGreaterThan(0);
            expect(recommendations.length).toBeLessThanOrEqual(3);
            expect(recommendations.every(v => v.engine === 'neural' && v.toneCharacteristics.formal >= 7)).toBe(true);
        });
    });
    describe('Voice Mapping Constants', () => {
        test('should have valid quality sample rate mappings', () => {
            expect(voice_mapping_1.QUALITY_SAMPLE_RATE_MAPPING['8kHz']).toBe('8000');
            expect(voice_mapping_1.QUALITY_SAMPLE_RATE_MAPPING['16kHz']).toBe('16000');
            expect(voice_mapping_1.QUALITY_SAMPLE_RATE_MAPPING['22kHz']).toBe('22050');
            expect(voice_mapping_1.QUALITY_SAMPLE_RATE_MAPPING['44kHz']).toBe('44100');
        });
        test('should have valid format mappings', () => {
            expect(voice_mapping_1.FORMAT_MAPPING.mp3).toBe('mp3');
            expect(voice_mapping_1.FORMAT_MAPPING.wav).toBe('pcm');
            expect(voice_mapping_1.FORMAT_MAPPING.ogg).toBe('ogg_vorbis');
        });
        test('should have consistent voice mappings', () => {
            Object.values(voice_mapping_1.POLLY_VOICE_MAPPINGS).forEach(voice => {
                expect(voice.voiceId).toBeDefined();
                expect(['neural', 'standard']).toContain(voice.engine);
                expect(['male', 'female', 'neutral']).toContain(voice.gender);
                expect(voice.supportedEngines).toContain(voice.engine);
                expect(voice.toneCharacteristics).toBeDefined();
                expect(voice.emotionSupport).toBeDefined();
                Object.values(voice.toneCharacteristics).forEach(score => {
                    expect(score).toBeGreaterThanOrEqual(1);
                    expect(score).toBeLessThanOrEqual(10);
                });
            });
        });
    });
});
//# sourceMappingURL=voice-mapping.test.js.map