"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.performanceTestData = exports.invalidTTSRequests = exports.validTTSRequests = exports.testOutputParameters = exports.testVoiceParameters = exports.testTexts = void 0;
exports.testTexts = {
    short: "Hello world",
    medium: "This is a medium length text for testing text-to-speech functionality with various voice parameters.",
    long: "This is a much longer text that will be used to test the performance and handling of larger text inputs. ".repeat(10),
    withSSML: '<speak>Hello <break time="1s"/> world!</speak>',
    specialCharacters: "Hello! How are you? I'm fine, thanks. 123 & symbols @#$%",
    multiLanguage: "Hello world. Bonjour le monde. Hola mundo.",
    empty: "",
    maxLength: "a".repeat(3000)
};
exports.testVoiceParameters = {
    basic: {
        type: 'neural',
        gender: 'female',
        quality: 'high',
        tone: 'friendly',
        emotion: 'neutral'
    },
    male: {
        type: 'standard',
        gender: 'male',
        quality: 'medium',
        tone: 'professional',
        emotion: 'calm'
    },
    emotional: {
        type: 'neural',
        gender: 'female',
        quality: 'high',
        tone: 'casual',
        emotion: 'happy'
    }
};
exports.testOutputParameters = {
    mp3Link: {
        format: 'mp3',
        delivery: 'link',
        quality: '22kHz'
    },
    wavStream: {
        format: 'wav',
        delivery: 'stream',
        quality: '44kHz'
    },
    oggLowQuality: {
        format: 'ogg',
        delivery: 'link',
        quality: '8kHz'
    }
};
exports.validTTSRequests = [
    {
        text: exports.testTexts.short,
        voice: exports.testVoiceParameters.basic,
        output: exports.testOutputParameters.mp3Link
    },
    {
        text: exports.testTexts.medium,
        voice: exports.testVoiceParameters.male,
        output: exports.testOutputParameters.wavStream
    },
    {
        text: exports.testTexts.long,
        voice: exports.testVoiceParameters.emotional,
        output: exports.testOutputParameters.oggLowQuality
    }
];
exports.invalidTTSRequests = [
    {
        voice: exports.testVoiceParameters.basic,
        output: exports.testOutputParameters.mp3Link
    },
    {
        text: exports.testTexts.short,
        output: exports.testOutputParameters.mp3Link
    },
    {
        text: exports.testTexts.short,
        voice: exports.testVoiceParameters.basic
    },
    {
        text: "",
        voice: exports.testVoiceParameters.basic,
        output: exports.testOutputParameters.mp3Link
    },
    {
        text: exports.testTexts.short,
        voice: {
            ...exports.testVoiceParameters.basic,
            type: 'invalid'
        },
        output: exports.testOutputParameters.mp3Link
    }
];
exports.performanceTestData = {
    concurrentRequests: Array.from({ length: 10 }, (_, i) => ({
        text: `Test request number ${i + 1}`,
        voice: exports.testVoiceParameters.basic,
        output: exports.testOutputParameters.mp3Link
    })),
    latencyTestTexts: [
        exports.testTexts.short,
        exports.testTexts.medium,
        exports.testTexts.long.substring(0, 500)
    ]
};
//# sourceMappingURL=test-data.js.map