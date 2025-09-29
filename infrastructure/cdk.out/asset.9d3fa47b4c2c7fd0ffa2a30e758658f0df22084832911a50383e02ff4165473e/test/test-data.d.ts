export declare const testTexts: {
    short: string;
    medium: string;
    long: string;
    withSSML: string;
    specialCharacters: string;
    multiLanguage: string;
    empty: string;
    maxLength: string;
};
export declare const testVoiceParameters: {
    basic: {
        type: "neural";
        gender: "female";
        quality: "high";
        tone: "friendly";
        emotion: "neutral";
    };
    male: {
        type: "standard";
        gender: "male";
        quality: "medium";
        tone: "professional";
        emotion: "calm";
    };
    emotional: {
        type: "neural";
        gender: "female";
        quality: "high";
        tone: "casual";
        emotion: "happy";
    };
};
export declare const testOutputParameters: {
    mp3Link: {
        format: "mp3";
        delivery: "link";
        quality: "22kHz";
    };
    wavStream: {
        format: "wav";
        delivery: "stream";
        quality: "44kHz";
    };
    oggLowQuality: {
        format: "ogg";
        delivery: "link";
        quality: "8kHz";
    };
};
export declare const validTTSRequests: ({
    text: string;
    voice: {
        type: "neural";
        gender: "female";
        quality: "high";
        tone: "friendly";
        emotion: "neutral";
    };
    output: {
        format: "mp3";
        delivery: "link";
        quality: "22kHz";
    };
} | {
    text: string;
    voice: {
        type: "standard";
        gender: "male";
        quality: "medium";
        tone: "professional";
        emotion: "calm";
    };
    output: {
        format: "wav";
        delivery: "stream";
        quality: "44kHz";
    };
} | {
    text: string;
    voice: {
        type: "neural";
        gender: "female";
        quality: "high";
        tone: "casual";
        emotion: "happy";
    };
    output: {
        format: "ogg";
        delivery: "link";
        quality: "8kHz";
    };
})[];
export declare const invalidTTSRequests: ({
    voice: {
        type: "neural";
        gender: "female";
        quality: "high";
        tone: "friendly";
        emotion: "neutral";
    };
    output: {
        format: "mp3";
        delivery: "link";
        quality: "22kHz";
    };
    text?: undefined;
} | {
    text: string;
    output: {
        format: "mp3";
        delivery: "link";
        quality: "22kHz";
    };
    voice?: undefined;
} | {
    text: string;
    voice: {
        type: "neural";
        gender: "female";
        quality: "high";
        tone: "friendly";
        emotion: "neutral";
    };
    output?: undefined;
} | {
    text: string;
    voice: {
        type: any;
        gender: "female";
        quality: "high";
        tone: "friendly";
        emotion: "neutral";
    };
    output: {
        format: "mp3";
        delivery: "link";
        quality: "22kHz";
    };
})[];
export declare const performanceTestData: {
    concurrentRequests: {
        text: string;
        voice: {
            type: "neural";
            gender: "female";
            quality: "high";
            tone: "friendly";
            emotion: "neutral";
        };
        output: {
            format: "mp3";
            delivery: "link";
            quality: "22kHz";
        };
    }[];
    latencyTestTexts: string[];
};
//# sourceMappingURL=test-data.d.ts.map