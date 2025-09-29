import { VoiceParameters } from '../types';
import { PollyVoiceMapping } from './voice-mapping';
export interface SSMLConfig {
    useEmotions: boolean;
    useProsody: boolean;
    useBreaks: boolean;
    useEmphasis: boolean;
}
export declare class SSMLGenerator {
    static generateSSML(text: string, voiceParams: VoiceParameters, voice: PollyVoiceMapping, config?: SSMLConfig): string;
    private static wrapWithEmotion;
    private static wrapWithProsody;
    private static addNaturalBreaks;
    private static addEmphasis;
    static generateUseCaseSSML(text: string, useCase: 'announcement' | 'conversation' | 'narration' | 'advertisement', voiceParams: VoiceParameters, voice: PollyVoiceMapping): string;
    static validateSSML(ssml: string): {
        isValid: boolean;
        errors: string[];
    };
    static escapeSSMLText(text: string): string;
    static stripSSMLTags(ssml: string): string;
}
//# sourceMappingURL=ssml-generator.d.ts.map