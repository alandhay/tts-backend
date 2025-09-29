"use strict";
/**
 * Voice parameter mapping service for AWS Polly
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.VoiceResolver = exports.FORMAT_MAPPING = exports.QUALITY_SAMPLE_RATE_MAPPING = exports.POLLY_VOICE_MAPPINGS = void 0;
/**
 * Comprehensive voice mapping configuration
 */
exports.POLLY_VOICE_MAPPINGS = {
    // Neural Female Voices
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
    // Neural Male Voices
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
    // Standard Female Voices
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
    // Standard Male Voices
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
    // Neutral Voices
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
/**
 * Quality to sample rate mapping
 */
exports.QUALITY_SAMPLE_RATE_MAPPING = {
    '8kHz': '8000',
    '16kHz': '16000',
    '22kHz': '22050',
    '44kHz': '44100',
};
/**
 * Format to Polly output format mapping
 */
exports.FORMAT_MAPPING = {
    mp3: 'mp3',
    wav: 'pcm',
    ogg: 'ogg_vorbis',
};
/**
 * Vo
ice resolution service
 */
class VoiceResolver {
    /**
     * Resolves voice parameters to the best matching Polly voice configuration
     */
    static resolveVoice(voiceParams) {
        const candidates = this.getCandidateVoices(voiceParams);
        if (candidates.length === 0) {
            throw new Error(`No suitable voice found for parameters: ${JSON.stringify(voiceParams)}`);
        }
        // Score each candidate and return the best match
        const scoredCandidates = candidates.map(candidate => ({
            voice: candidate,
            score: this.scoreVoiceMatch(candidate, voiceParams),
        }));
        // Sort by score (highest first) and return the best match
        scoredCandidates.sort((a, b) => b.score - a.score);
        return scoredCandidates[0].voice;
    }
    /**
     * Gets candidate voices that match basic criteria
     */
    static getCandidateVoices(voiceParams) {
        return Object.values(exports.POLLY_VOICE_MAPPINGS).filter(voice => {
            // Must match gender
            if (voice.gender !== voiceParams.gender) {
                return false;
            }
            // Must support the requested engine type
            if (!voice.supportedEngines.includes(voiceParams.type)) {
                return false;
            }
            // Must support the requested emotion (if not neutral)
            if (voiceParams.emotion !== 'neutral' && !voice.emotionSupport[voiceParams.emotion]) {
                return false;
            }
            return true;
        });
    }
    /**
     * Scores how well a voice matches the requested parameters
     */
    static scoreVoiceMatch(voice, voiceParams) {
        let score = 0;
        // Base score for engine type preference
        if (voice.engine === voiceParams.type) {
            score += 100;
        }
        // Tone matching score (0-10 scale, multiply by 10 for weight)
        const toneScore = voice.toneCharacteristics[voiceParams.tone] || 5;
        score += toneScore * 10;
        // Quality preference (neural voices get bonus for high quality)
        if (voiceParams.quality === 'high' && voice.engine === 'neural') {
            score += 50;
        }
        else if (voiceParams.quality === 'low' && voice.engine === 'standard') {
            score += 30;
        }
        // Emotion support bonus
        if (voiceParams.emotion !== 'neutral' && voice.emotionSupport[voiceParams.emotion]) {
            score += 25;
        }
        // Prefer voices that support both engines (more flexible)
        if (voice.supportedEngines.length > 1) {
            score += 10;
        }
        return score;
    }
    /**
     * Converts voice parameters to Polly configuration
     */
    static toPollyConfig(voiceParams, outputFormat, outputQuality) {
        const voice = this.resolveVoice(voiceParams);
        return {
            region: process.env.AWS_REGION || 'us-east-1',
            voiceId: voice.voiceId,
            engine: voice.engine,
            outputFormat: exports.FORMAT_MAPPING[outputFormat] || 'mp3',
            sampleRate: exports.QUALITY_SAMPLE_RATE_MAPPING[outputQuality] || '22050',
            textType: 'text',
            // ssmlTags: this.generateSSMLTags(voiceParams, voice), // Removed - not part of PollyConfig
        };
    }
    /**
     * Generates SSML tags for enhanced voice control
     */
    static generateSSMLTags(voiceParams, voice) {
        const tags = [];
        // Add emotion tags for neural voices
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
        // Add tone-specific prosody adjustments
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
    /**
     * Gets all available voices for a given gender and engine type
     */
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
    /**
     * Validates if a voice configuration is supported
     */
    static isVoiceConfigurationSupported(voiceParams) {
        try {
            this.resolveVoice(voiceParams);
            return true;
        }
        catch {
            return false;
        }
    }
    /**
     * Gets voice recommendations based on use case
     */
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
