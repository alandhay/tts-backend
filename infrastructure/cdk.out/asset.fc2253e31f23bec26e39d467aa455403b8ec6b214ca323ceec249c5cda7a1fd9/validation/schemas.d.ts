export declare const TTSRequestSchema: {
    readonly type: "object";
    readonly required: readonly ["text", "voice", "output"];
    readonly properties: {
        readonly text: {
            readonly type: "string";
            readonly minLength: 1;
            readonly maxLength: 3000;
            readonly pattern: "^[\\s\\S]*$";
        };
        readonly voice: {
            readonly type: "object";
            readonly required: readonly ["type", "gender", "quality", "tone", "emotion"];
            readonly properties: {
                readonly type: {
                    readonly type: "string";
                    readonly enum: readonly ["neural", "standard"];
                };
                readonly gender: {
                    readonly type: "string";
                    readonly enum: readonly ["male", "female", "neutral"];
                };
                readonly quality: {
                    readonly type: "string";
                    readonly enum: readonly ["low", "medium", "high"];
                };
                readonly tone: {
                    readonly type: "string";
                    readonly enum: readonly ["formal", "casual", "friendly", "professional"];
                };
                readonly emotion: {
                    readonly type: "string";
                    readonly enum: readonly ["neutral", "happy", "sad", "excited", "calm"];
                };
            };
            readonly additionalProperties: false;
        };
        readonly output: {
            readonly type: "object";
            readonly required: readonly ["format", "delivery", "quality"];
            readonly properties: {
                readonly format: {
                    readonly type: "string";
                    readonly enum: readonly ["mp3", "wav", "ogg"];
                };
                readonly delivery: {
                    readonly type: "string";
                    readonly enum: readonly ["link", "stream"];
                };
                readonly quality: {
                    readonly type: "string";
                    readonly enum: readonly ["8kHz", "16kHz", "22kHz", "44kHz"];
                };
            };
            readonly additionalProperties: false;
        };
    };
    readonly additionalProperties: false;
};
export declare const VoiceParametersSchema: {
    readonly type: "object";
    readonly required: readonly ["type", "gender", "quality", "tone", "emotion"];
    readonly properties: {
        readonly type: {
            readonly type: "string";
            readonly enum: readonly ["neural", "standard"];
        };
        readonly gender: {
            readonly type: "string";
            readonly enum: readonly ["male", "female", "neutral"];
        };
        readonly quality: {
            readonly type: "string";
            readonly enum: readonly ["low", "medium", "high"];
        };
        readonly tone: {
            readonly type: "string";
            readonly enum: readonly ["formal", "casual", "friendly", "professional"];
        };
        readonly emotion: {
            readonly type: "string";
            readonly enum: readonly ["neutral", "happy", "sad", "excited", "calm"];
        };
    };
    readonly additionalProperties: false;
};
export declare const OutputParametersSchema: {
    readonly type: "object";
    readonly required: readonly ["format", "delivery", "quality"];
    readonly properties: {
        readonly format: {
            readonly type: "string";
            readonly enum: readonly ["mp3", "wav", "ogg"];
        };
        readonly delivery: {
            readonly type: "string";
            readonly enum: readonly ["link", "stream"];
        };
        readonly quality: {
            readonly type: "string";
            readonly enum: readonly ["8kHz", "16kHz", "22kHz", "44kHz"];
        };
    };
    readonly additionalProperties: false;
};
//# sourceMappingURL=schemas.d.ts.map