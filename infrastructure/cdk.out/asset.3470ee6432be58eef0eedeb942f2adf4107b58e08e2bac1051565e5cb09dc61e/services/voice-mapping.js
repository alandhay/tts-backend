"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.VoiceResolver = exports.FORMAT_MAPPING = exports.QUALITY_SAMPLE_RATE_MAPPING = exports.POLLY_VOICE_MAPPINGS = void 0;
exports.POLLY_VOICE_MAPPINGS = {
    'joanna-neural': {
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
    },
    'amy-neural': {
        voiceId: 'Amy',
        engine: 'neural',
        language: 'en-GB',
        gender: 'female',
        supportedEngines: ['neural', 'standard'],
        toneCharacteristics: {
            formal: 9,
            casual: 6,
            friendly: 8,
            professional: 10,
        },
        emotionSupport: {
            neutral: true,
            happy: true,
            sad: false,
            excited: true,
            calm: true,
        },
    },
    'emma-neural': {
        voiceId: 'Emma',
        engine: 'neural',
        language: 'en-GB',
        gender: 'female',
        supportedEngines: ['neural'],
        toneCharacteristics: {
            formal: 8,
            casual: 7,
            friendly: 9,
            professional: 9,
        },
        emotionSupport: {
            neutral: true,
            happy: true,
            sad: true,
            excited: false,
            calm: true,
        },
    },
    'matthew-neural': {
        voiceId: 'Matthew',
        engine: 'neural',
        language: 'en-US',
        gender: 'male',
        supportedEngines: ['neural', 'standard'],
        toneCharacteristics: {
            formal: 8,
            casual: 7,
            friendly: 8,
            professional: 10,
        },
        emotionSupport: {
            neutral: true,
            happy: true,
            sad: true,
            excited: true,
            calm: true,
        },
    },
    'brian-neural': {
        voiceId: 'Brian',
        engine: 'neural',
        language: 'en-GB',
        gender: 'male',
        supportedEngines: ['neural', 'standard'],
        toneCharacteristics: {
            formal: 10,
            casual: 5,
            friendly: 7,
            professional: 10,
        },
        emotionSupport: {
            neutral: true,
            happy: false,
            sad: true,
            excited: false,
            calm: true,
        },
    },
    'joanna-standard': {
        voiceId: 'Joanna',
        engine: 'standard',
        language: 'en-US',
        gender: 'female',
        supportedEngines: ['neural', 'standard'],
        toneCharacteristics: {
            formal: 6,
            casual: 8,
            friendly: 9,
            professional: 7,
        },
        emotionSupport: {
            neutral: true,
            happy: false,
            sad: false,
            excited: false,
            calm: true,
        },
    },
    'amy-standard': {
        voiceId: 'Amy',
        engine: 'standard',
        language: 'en-GB',
        gender: 'female',
        supportedEngines: ['neural', 'standard'],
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
    },
    'salli-standard': {
        voiceId: 'Salli',
        engine: 'standard',
        language: 'en-US',
        gender: 'female',
        supportedEngines: ['standard'],
        toneCharacteristics: {
            formal: 7,
            casual: 9,
            friendly: 8,
            professional: 6,
        },
        emotionSupport: {
            neutral: true,
            happy: false,
            sad: false,
            excited: false,
            calm: false,
        },
    },
    'matthew-standard': {
        voiceId: 'Matthew',
        engine: 'standard',
        language: 'en-US',
        gender: 'male',
        supportedEngines: ['neural', 'standard'],
        toneCharacteristics: {
            formal: 7,
            casual: 6,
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
    },
    'brian-standard': {
        voiceId: 'Brian',
        engine: 'standard',
        language: 'en-GB',
        gender: 'male',
        supportedEngines: ['neural', 'standard'],
        toneCharacteristics: {
            formal: 9,
            casual: 4,
            friendly: 6,
            professional: 10,
        },
        emotionSupport: {
            neutral: true,
            happy: false,
            sad: false,
            excited: false,
            calm: true,
        },
    },
    'joey-standard': {
        voiceId: 'Joey',
        engine: 'standard',
        language: 'en-US',
        gender: 'male',
        supportedEngines: ['standard'],
        toneCharacteristics: {
            formal: 5,
            casual: 10,
            friendly: 9,
            professional: 4,
        },
        emotionSupport: {
            neutral: true,
            happy: false,
            sad: false,
            excited: false,
            calm: false,
        },
    },
    'kendra-neural': {
        voiceId: 'Kendra',
        engine: 'neural',
        language: 'en-US',
        gender: 'neutral',
        supportedEngines: ['neural', 'standard'],
        toneCharacteristics: {
            formal: 8,
            casual: 8,
            friendly: 8,
            professional: 9,
        },
        emotionSupport: {
            neutral: true,
            happy: true,
            sad: true,
            excited: false,
            calm: true,
        },
    },
};
exports.QUALITY_SAMPLE_RATE_MAPPING = {
    '8kHz': '8000',
    '16kHz': '16000',
    '22kHz': '22050',
    '44kHz': '44100',
};
exports.FORMAT_MAPPING = {
    mp3: 'mp3',
    wav: 'pcm',
    ogg: 'ogg_vorbis',
};
class VoiceResolver {
    static resolveVoice(voiceParams) {
        const candidates = this.getCandidateVoices(voiceParams);
        if (candidates.length === 0) {
            throw new Error(`No suitable voice found for parameters: ${JSON.stringify(voiceParams)}`);
        }
        const scoredCandidates = candidates.map(candidate => ({
            voice: candidate,
            score: this.scoreVoiceMatch(candidate, voiceParams),
        }));
        scoredCandidates.sort((a, b) => b.score - a.score);
        return scoredCandidates[0].voice;
    }
    static getCandidateVoices(voiceParams) {
        return Object.values(exports.POLLY_VOICE_MAPPINGS).filter(voice => {
            if (voice.gender !== voiceParams.gender) {
                return false;
            }
            if (!voice.supportedEngines.includes(voiceParams.type)) {
                return false;
            }
            if (voiceParams.emotion !== 'neutral' && !voice.emotionSupport[voiceParams.emotion]) {
                return false;
            }
            return true;
        });
    }
    static scoreVoiceMatch(voice, voiceParams) {
        let score = 0;
        if (voice.engine === voiceParams.type) {
            score += 100;
        }
        const toneScore = voice.toneCharacteristics[voiceParams.tone] || 5;
        score += toneScore * 10;
        if (voiceParams.quality === 'high' && voice.engine === 'neural') {
            score += 50;
        }
        else if (voiceParams.quality === 'low' && voice.engine === 'standard') {
            score += 30;
        }
        if (voiceParams.emotion !== 'neutral' && voice.emotionSupport[voiceParams.emotion]) {
            score += 25;
        }
        if (voice.supportedEngines.length > 1) {
            score += 10;
        }
        return score;
    }
    static toPollyConfig(voiceParams, outputFormat, outputQuality) {
        const voice = this.resolveVoice(voiceParams);
        return {
            voiceId: voice.voiceId,
            engine: voice.engine,
            outputFormat: exports.FORMAT_MAPPING[outputFormat] || 'mp3',
            sampleRate: exports.QUALITY_SAMPLE_RATE_MAPPING[outputQuality] || '22050',
            ssmlTags: this.generateSSMLTags(voiceParams, voice),
        };
    }
    static generateSSMLTags(voiceParams, voice) {
        const tags = [];
        if (voice.engine === 'neural' && voiceParams.emotion !== 'neutral') {
            if (voice.emotionSupport[voiceParams.emotion]) {
                switch (voiceParams.emotion) {
                    case 'happy':
                        tags.push('<amazon:emotion name="excited" intensity="medium">');
                        break;
                    case 'sad':
                        tags.push('<amazon:emotion name="disappointed" intensity="medium">');
                        break;
                    case 'excited':
                        tags.push('<amazon:emotion name="excited" intensity="high">');
                        break;
                    case 'calm':
                        tags.push('<prosody rate="slow" volume="soft">');
                        break;
                }
            }
        }
        switch (voiceParams.tone) {
            case 'formal':
                tags.push('<prosody rate="medium" pitch="medium">');
                break;
            case 'casual':
                tags.push('<prosody rate="fast" pitch="+10%">');
                break;
            case 'friendly':
                tags.push('<prosody rate="medium" pitch="+5%" volume="medium">');
                break;
            case 'professional':
                tags.push('<prosody rate="medium" pitch="medium" volume="medium">');
                break;
        }
        return tags;
    }
    static getAvailableVoices(gender, engineType) {
        return Object.values(exports.POLLY_VOICE_MAPPINGS).filter(voice => {
            if (gender && voice.gender !== gender) {
                return false;
            }
            if (engineType && !voice.supportedEngines.includes(engineType)) {
                return false;
            }
            return true;
        });
    }
    static isVoiceConfigurationSupported(voiceParams) {
        try {
            this.resolveVoice(voiceParams);
            return true;
        }
        catch {
            return false;
        }
    }
    static getVoiceRecommendations(useCase) {
        const allVoices = Object.values(exports.POLLY_VOICE_MAPPINGS);
        switch (useCase) {
            case 'podcast':
                return allVoices
                    .filter(v => v.engine === 'neural' && v.toneCharacteristics.friendly >= 8)
                    .slice(0, 3);
            case 'announcement':
                return allVoices
                    .filter(v => v.toneCharacteristics.professional >= 9)
                    .slice(0, 3);
            case 'conversation':
                return allVoices
                    .filter(v => v.toneCharacteristics.casual >= 8 && v.emotionSupport.happy)
                    .slice(0, 3);
            case 'narration':
                return allVoices
                    .filter(v => v.engine === 'neural' && v.toneCharacteristics.formal >= 7)
                    .slice(0, 3);
            default:
                return allVoices.slice(0, 5);
        }
    }
}
exports.VoiceResolver = VoiceResolver;
//# sourceMappingURL=voice-mapping.js.map