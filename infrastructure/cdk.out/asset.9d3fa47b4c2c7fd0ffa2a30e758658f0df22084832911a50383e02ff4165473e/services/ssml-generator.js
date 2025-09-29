"use strict";
/**
 * SSML (Speech Synthesis Markup Language) generation service
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.SSMLGenerator = void 0;
/**
 * SSML generation service
 */
class SSMLGenerator {
    /**
     * Generates complete SSML markup for text with voice parameters
     */
    static generateSSML(text, voiceParams, voice, config = {
        useEmotions: true,
        useProsody: true,
        useBreaks: true,
        useEmphasis: true,
    }) {
        let ssml = text;
        // Apply emotion tags (neural voices only)
        if (config.useEmotions && voice.engine === 'neural') {
            ssml = this.wrapWithEmotion(ssml, voiceParams.emotion, voice);
        }
        // Apply prosody adjustments
        if (config.useProsody) {
            ssml = this.wrapWithProsody(ssml, voiceParams);
        }
        // Add natural breaks
        if (config.useBreaks) {
            ssml = this.addNaturalBreaks(ssml);
        }
        // Add emphasis for important words
        if (config.useEmphasis) {
            ssml = this.addEmphasis(ssml);
        }
        // Wrap in speak tags
        return `<speak>${ssml}</speak>`;
    }
    /**
     * Wraps text with emotion tags for neural voices
     */
    static wrapWithEmotion(text, emotion, voice) {
        if (emotion === 'neutral' || !voice.emotionSupport[emotion]) {
            return text;
        }
        switch (emotion) {
            case 'happy':
                return `<amazon:emotion name="excited" intensity="medium">${text}</amazon:emotion>`;
            case 'sad':
                return `<amazon:emotion name="disappointed" intensity="medium">${text}</amazon:emotion>`;
            case 'excited':
                return `<amazon:emotion name="excited" intensity="high">${text}</amazon:emotion>`;
            case 'calm':
                // Use prosody for calm emotion as it's not directly supported
                return `<prosody rate="slow" volume="soft">${text}</prosody>`;
            default:
                return text;
        }
    }
    /**
     * Wraps text with prosody adjustments based on tone
     */
    static wrapWithProsody(text, voiceParams) {
        const prosodyAttributes = [];
        // Rate adjustments based on tone
        switch (voiceParams.tone) {
            case 'formal':
                prosodyAttributes.push('rate="medium"');
                break;
            case 'casual':
                prosodyAttributes.push('rate="fast"');
                break;
            case 'friendly':
                prosodyAttributes.push('rate="medium"');
                break;
            case 'professional':
                prosodyAttributes.push('rate="medium"');
                break;
        }
        // Pitch adjustments
        switch (voiceParams.tone) {
            case 'casual':
                prosodyAttributes.push('pitch="+10%"');
                break;
            case 'friendly':
                prosodyAttributes.push('pitch="+5%"');
                break;
            case 'formal':
            case 'professional':
                prosodyAttributes.push('pitch="medium"');
                break;
        }
        // Volume adjustments based on quality and tone
        if (voiceParams.quality === 'high') {
            prosodyAttributes.push('volume="medium"');
        }
        if (prosodyAttributes.length === 0) {
            return text;
        }
        return `<prosody ${prosodyAttributes.join(' ')}>${text}</prosody>`;
    }
    /**
     * Adds natural breaks to text for better speech flow
     */
    static addNaturalBreaks(text) {
        let processedText = text;
        // Add short breaks after commas
        processedText = processedText.replace(/,(\s+)/g, ',<break time="300ms"/>$1');
        // Add medium breaks after periods
        processedText = processedText.replace(/\.(\s+)/g, '.<break time="500ms"/>$1');
        // Add longer breaks after exclamation marks and question marks
        processedText = processedText.replace(/[!?](\s+)/g, (match, space) => {
            return match.charAt(0) + '<break time="700ms"/>' + space;
        });
        // Add breaks after colons and semicolons
        processedText = processedText.replace(/[:;](\s+)/g, (match, space) => {
            return match.charAt(0) + '<break time="400ms"/>' + space;
        });
        return processedText;
    }
    /**
     * Adds emphasis to important words and phrases
     */
    static addEmphasis(text) {
        let processedText = text;
        // Emphasize words in ALL CAPS
        processedText = processedText.replace(/\b[A-Z]{2,}\b/g, (match) => {
            return `<emphasis level="strong">${match.toLowerCase()}</emphasis>`;
        });
        // Emphasize words with asterisks (markdown-style)
        processedText = processedText.replace(/\*([^*]+)\*/g, '<emphasis level="moderate">$1</emphasis>');
        // Emphasize words with underscores
        processedText = processedText.replace(/_([^_]+)_/g, '<emphasis level="moderate">$1</emphasis>');
        // Handle dates first (before numbers)
        processedText = processedText.replace(/\b\d{1,2}\/\d{1,2}\/\d{4}\b/g, '<say-as interpret-as="date" format="mdy">$&</say-as>');
        // Handle times (before numbers)
        processedText = processedText.replace(/\b\d{1,2}:\d{2}(?:\s*[AaPp][Mm])?\b/g, '<say-as interpret-as="time">$&</say-as>');
        // Emphasize remaining numbers for better pronunciation
        processedText = processedText.replace(/\b\d+\b/g, '<say-as interpret-as="number">$&</say-as>');
        return processedText;
    }
    /**
     * Generates SSML for specific use cases
     */
    static generateUseCaseSSML(text, useCase, voiceParams, voice) {
        let config;
        switch (useCase) {
            case 'announcement':
                config = {
                    useEmotions: false,
                    useProsody: true,
                    useBreaks: true,
                    useEmphasis: true,
                };
                break;
            case 'conversation':
                config = {
                    useEmotions: true,
                    useProsody: true,
                    useBreaks: false, // More natural flow
                    useEmphasis: false,
                };
                break;
            case 'narration':
                config = {
                    useEmotions: true,
                    useProsody: true,
                    useBreaks: true,
                    useEmphasis: true,
                };
                break;
            case 'advertisement':
                config = {
                    useEmotions: true,
                    useProsody: true,
                    useBreaks: false,
                    useEmphasis: true,
                };
                break;
            default:
                config = {
                    useEmotions: true,
                    useProsody: true,
                    useBreaks: true,
                    useEmphasis: true,
                };
        }
        return this.generateSSML(text, voiceParams, voice, config);
    }
    /**
     * Validates SSML markup
     */
    static validateSSML(ssml) {
        const errors = [];
        // Check for proper speak tag wrapping
        if (!ssml.startsWith('<speak>') || !ssml.endsWith('</speak>')) {
            errors.push('SSML must be wrapped in <speak> tags');
        }
        // Check for unclosed tags
        const tagPattern = /<(\/?)([\w:]+)(?:\s[^>]*)?>/g;
        const tagStack = [];
        let match;
        while ((match = tagPattern.exec(ssml)) !== null) {
            const isClosing = match[1] === '/';
            const tagName = match[2];
            if (isClosing) {
                if (tagStack.length === 0 || tagStack.pop() !== tagName) {
                    errors.push(`Unclosed or mismatched tag: ${tagName}`);
                }
            }
            else {
                // Self-closing tags
                if (!match[0].endsWith('/>')) {
                    tagStack.push(tagName);
                }
            }
        }
        if (tagStack.length > 0) {
            errors.push(`Unclosed tags: ${tagStack.join(', ')}`);
        }
        // Check for invalid characters
        const invalidChars = /[<>&"']/g;
        const textContent = ssml.replace(/<[^>]*>/g, '');
        if (invalidChars.test(textContent)) {
            errors.push('Text contains unescaped special characters');
        }
        return {
            isValid: errors.length === 0,
            errors,
        };
    }
    /**
     * Escapes special characters in text for SSML
     */
    static escapeSSMLText(text) {
        return text
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&apos;');
    }
    /**
     * Removes all SSML tags from text
     */
    static stripSSMLTags(ssml) {
        return ssml.replace(/<[^>]*>/g, '').trim();
    }
}
exports.SSMLGenerator = SSMLGenerator;
