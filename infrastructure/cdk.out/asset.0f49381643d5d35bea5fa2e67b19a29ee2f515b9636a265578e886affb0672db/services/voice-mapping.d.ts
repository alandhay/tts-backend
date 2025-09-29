import { VoiceParameters, PollyConfig } from '../types';
export interface PollyVoiceMapping {
    voiceId: string;
    engine: 'neural' | 'standard';
    language: string;
    gender: 'male' | 'female' | 'neutral';
    supportedEngines: ('neural' | 'standard')[];
    toneCharacteristics: {
        formal: number;
        casual: number;
        friendly: number;
        professional: number;
    };
    emotionSupport: {
        neutral: boolean;
        happy: boolean;
        sad: boolean;
        excited: boolean;
        calm: boolean;
    };
}
export declare const POLLY_VOICE_MAPPINGS: Record<string, PollyVoiceMapping>;
export declare const QUALITY_SAMPLE_RATE_MAPPING: Record<string, string>;
export declare const FORMAT_MAPPING: Record<string, string>;
export declare class VoiceResolver {
    static resolveVoice(voiceParams: VoiceParameters): PollyVoiceMapping;
    private static getCandidateVoices;
    private static scoreVoiceMatch;
    static toPollyConfig(voiceParams: VoiceParameters, outputFormat: string, outputQuality: string): PollyConfig;
    private static generateSSMLTags;
    static getAvailableVoices(gender?: VoiceParameters['gender'], engineType?: VoiceParameters['type']): PollyVoiceMapping[];
    static isVoiceConfigurationSupported(voiceParams: VoiceParameters): boolean;
    static getVoiceRecommendations(useCase: 'podcast' | 'announcement' | 'conversation' | 'narration'): PollyVoiceMapping[];
}
//# sourceMappingURL=voice-mapping.d.ts.map