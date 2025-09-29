"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SSMLGenerator = void 0;
class SSMLGenerator {
    static generateSSML(text, voiceParams, voice, config = {
        useEmotions: true,
        useProsody: true,
        useBreaks: true,
        useEmphasis: true,
    }) {
        let ssml = text;
        if (config.useEmotions && voice.engine === 'neural') {
            ssml = this.wrapWithEmotion(ssml, voiceParams.emotion, voice);
        }
        if (config.useProsody) {
            ssml = this.wrapWithProsody(ssml, voiceParams);
        }
        if (config.useBreaks) {
            ssml = this.addNaturalBreaks(ssml);
        }
        if (config.useEmphasis) {
            ssml = this.addEmphasis(ssml);
        }
        return `<speak>${ssml}</speak>`;
    }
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
                return `<prosody rate="slow" volume="soft">${text}</prosody>`;
            default:
                return text;
        }
    }
    static wrapWithProsody(text, voiceParams) {
        const prosodyAttributes = [];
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
        if (voiceParams.quality === 'high') {
            prosodyAttributes.push('volume="medium"');
        }
        if (prosodyAttributes.length === 0) {
            return text;
        }
        return `<prosody ${prosodyAttributes.join(' ')}>${text}</prosody>`;
    }
    static addNaturalBreaks(text) {
        let processedText = text;
        processedText = processedText.replace(/,(\s+)/g, ',<break time="300ms"/>$1');
        processedText = processedText.replace(/\.(\s+)/g, '.<break time="500ms"/>$1');
        processedText = processedText.replace(/[!?](\s+)/g, (match, space) => {
            return match.charAt(0) + '<break time="700ms"/>' + space;
        });
        processedText = processedText.replace(/[:;](\s+)/g, (match, space) => {
            return match.charAt(0) + '<break time="400ms"/>' + space;
        });
        return processedText;
    }
    static addEmphasis(text) {
        let processedText = text;
        processedText = processedText.replace(/\b[A-Z]{2,}\b/g, (match) => {
            return `<emphasis level="strong">${match.toLowerCase()}</emphasis>`;
        });
        processedText = processedText.replace(/\*([^*]+)\*/g, '<emphasis level="moderate">$1</emphasis>');
        processedText = processedText.replace(/_([^_]+)_/g, '<emphasis level="moderate">$1</emphasis>');
        processedText = processedText.replace(/\b\d{1,2}\/\d{1,2}\/\d{4}\b/g, '<say-as interpret-as="date" format="mdy">$&</say-as>');
        processedText = processedText.replace(/\b\d{1,2}:\d{2}(?:\s*[AaPp][Mm])?\b/g, '<say-as interpret-as="time">$&</say-as>');
        processedText = processedText.replace(/\b\d+\b/g, '<say-as interpret-as="number">$&</say-as>');
        return processedText;
    }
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
                    useBreaks: false,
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
    static validateSSML(ssml) {
        const errors = [];
        if (!ssml.startsWith('<speak>') || !ssml.endsWith('</speak>')) {
            errors.push('SSML must be wrapped in <speak> tags');
        }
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
                if (!match[0].endsWith('/>')) {
                    tagStack.push(tagName);
                }
            }
        }
        if (tagStack.length > 0) {
            errors.push(`Unclosed tags: ${tagStack.join(', ')}`);
        }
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
    static escapeSSMLText(text) {
        return text
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&apos;');
    }
    static stripSSMLTags(ssml) {
        return ssml.replace(/<[^>]*>/g, '').trim();
    }
}
exports.SSMLGenerator = SSMLGenerator;
//# sourceMappingURL=ssml-generator.js.map