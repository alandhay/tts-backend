import { TTSRequest, VoiceParameters, OutputParameters } from '../types';
export declare class TTSRequestBuilder {
    private request;
    setText(text: string): TTSRequestBuilder;
    setVoice(voice: VoiceParameters): TTSRequestBuilder;
    setOutput(output: OutputParameters): TTSRequestBuilder;
    build(): TTSRequest;
}
export declare class VoiceFactory {
    static createNeuralFemale(tone?: VoiceParameters['tone']): VoiceParameters;
    static createNeuralMale(tone?: VoiceParameters['tone']): VoiceParameters;
    static createStandardVoice(gender: VoiceParameters['gender'], quality?: VoiceParameters['quality']): VoiceParameters;
    static createEmotionalVoice(emotion: VoiceParameters['emotion'], gender?: VoiceParameters['gender']): VoiceParameters;
}
export declare class OutputFactory {
    static createHighQualityLink(): OutputParameters;
    static createStreamingOutput(format?: OutputParameters['format']): OutputParameters;
    static createCompressedOutput(): OutputParameters;
    static createCustomOutput(format: OutputParameters['format'], delivery: OutputParameters['delivery'], quality: OutputParameters['quality']): OutputParameters;
}
export declare class RequestNormalizer {
    static normalize(request: TTSRequest): TTSRequest;
    static toCacheKey(request: TTSRequest): string;
    static estimateComplexity(request: TTSRequest): 'low' | 'medium' | 'high';
}
export declare class RequestValidator {
    static validateOrThrow(request: any): asserts request is TTSRequest;
    static isCacheable(request: TTSRequest): boolean;
    static estimateCost(request: TTSRequest): number;
}
export declare class ValidationError extends Error {
    readonly validationErrors: Array<{
        field: string;
        message: string;
        value?: any;
        allowedValues?: any[];
    }>;
    constructor(message: string, validationErrors: Array<{
        field: string;
        message: string;
        value?: any;
        allowedValues?: any[];
    }>);
}
//# sourceMappingURL=request.d.ts.map