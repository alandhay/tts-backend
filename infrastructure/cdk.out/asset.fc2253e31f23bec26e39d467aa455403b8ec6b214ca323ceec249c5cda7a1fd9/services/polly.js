"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.pollyService = exports.PollyService = void 0;
const client_polly_1 = require("@aws-sdk/client-polly");
const voice_mapping_1 = require("./voice-mapping");
const ssml_generator_1 = require("./ssml-generator");
class PollyService {
    constructor(config = {}) {
        this.config = {
            region: config.region || process.env.AWS_REGION || 'us-east-1',
            maxRetries: config.maxRetries || 3,
            timeout: config.timeout || 30000,
            enableSSML: config.enableSSML !== false,
        };
        this.client = new client_polly_1.PollyClient({
            region: this.config.region,
            maxAttempts: this.config.maxRetries,
            requestHandler: {
                requestTimeout: this.config.timeout,
            },
        });
    }
    async synthesizeSpeech(request) {
        const startTime = Date.now();
        try {
            const pollyConfig = voice_mapping_1.VoiceResolver.toPollyConfig(request.voice, request.output.format, request.output.quality);
            const textInput = this.config.enableSSML
                ? this.generateSSMLText(request.text, request, pollyConfig)
                : request.text;
            const commandInput = this.buildSynthesizeSpeechInput(textInput, pollyConfig);
            const result = await this.executeWithRetries(commandInput);
            if (!result.AudioStream) {
                throw new Error('No audio stream returned from Polly');
            }
            const audioStream = await this.streamToUint8Array(result.AudioStream);
            const duration = this.estimateAudioDuration(audioStream.length, pollyConfig.outputFormat, pollyConfig.sampleRate);
            const processingTime = Date.now() - startTime;
            console.log(`Polly synthesis completed in ${processingTime}ms for ${result.RequestCharacters} characters`);
            return {
                audioStream,
                contentType: this.getContentType(pollyConfig.outputFormat),
                requestCharacters: result.RequestCharacters || textInput.length,
                duration,
            };
        }
        catch (error) {
            const processingTime = Date.now() - startTime;
            console.error(`Polly synthesis failed after ${processingTime}ms:`, error);
            throw this.handlePollyError(error);
        }
    }
    generateSSMLText(text, request, _pollyConfig) {
        try {
            const voice = voice_mapping_1.VoiceResolver.resolveVoice(request.voice);
            const ssml = ssml_generator_1.SSMLGenerator.generateSSML(text, request.voice, voice);
            const validation = ssml_generator_1.SSMLGenerator.validateSSML(ssml);
            if (!validation.isValid) {
                console.warn('SSML validation failed, falling back to plain text:', validation.errors);
                return ssml_generator_1.SSMLGenerator.escapeSSMLText(text);
            }
            return ssml;
        }
        catch (error) {
            console.warn('SSML generation failed, falling back to plain text:', error);
            return ssml_generator_1.SSMLGenerator.escapeSSMLText(text);
        }
    }
    buildSynthesizeSpeechInput(text, config) {
        const isSSML = text.includes('<speak>');
        return {
            Text: text,
            TextType: isSSML ? 'ssml' : 'text',
            VoiceId: config.voiceId,
            Engine: config.engine,
            OutputFormat: config.outputFormat,
            SampleRate: config.sampleRate,
            LanguageCode: this.getLanguageCode(config.voiceId),
        };
    }
    async executeWithRetries(commandInput, attempt = 1) {
        try {
            const command = new client_polly_1.SynthesizeSpeechCommand(commandInput);
            return await this.client.send(command);
        }
        catch (error) {
            if (attempt < this.config.maxRetries && this.isRetryableError(error)) {
                const delay = this.calculateRetryDelay(attempt);
                console.warn(`Polly synthesis attempt ${attempt} failed, retrying in ${delay}ms:`, error.message);
                await this.sleep(delay);
                return this.executeWithRetries(commandInput, attempt + 1);
            }
            throw error;
        }
    }
    isRetryableError(error) {
        if (!error.name)
            return false;
        const retryableErrors = [
            'ThrottlingException',
            'ServiceUnavailableException',
            'InternalServerError',
            'RequestTimeout',
            'NetworkingError',
        ];
        return retryableErrors.some(retryableError => error.name.includes(retryableError) || error.message?.includes(retryableError));
    }
    calculateRetryDelay(attempt) {
        const baseDelay = 1000;
        const maxDelay = 10000;
        const delay = Math.min(baseDelay * Math.pow(2, attempt - 1), maxDelay);
        return delay + Math.random() * 1000;
    }
    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
    async streamToUint8Array(stream) {
        if (stream instanceof Uint8Array) {
            return stream;
        }
        const chunks = [];
        if (typeof stream[Symbol.asyncIterator] === 'function') {
            for await (const chunk of stream) {
                chunks.push(chunk);
            }
        }
        else if (typeof stream.read === 'function') {
            let chunk;
            while ((chunk = stream.read()) !== null) {
                chunks.push(chunk);
            }
        }
        else {
            throw new Error('Unsupported stream type');
        }
        const totalLength = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
        const result = new Uint8Array(totalLength);
        let offset = 0;
        for (const chunk of chunks) {
            result.set(chunk, offset);
            offset += chunk.length;
        }
        return result;
    }
    estimateAudioDuration(audioSize, format, sampleRate) {
        const sampleRateNum = parseInt(sampleRate, 10);
        switch (format) {
            case 'mp3':
                const mp3BitRate = 128000;
                return (audioSize * 8) / mp3BitRate;
            case 'pcm':
                const bytesPerSecond = sampleRateNum * 2;
                return audioSize / bytesPerSecond;
            case 'ogg_vorbis':
                const oggBitRate = 96000;
                return (audioSize * 8) / oggBitRate;
            default:
                return audioSize / (sampleRateNum * 2);
        }
    }
    getContentType(format) {
        switch (format) {
            case 'mp3':
                return 'audio/mpeg';
            case 'pcm':
                return 'audio/pcm';
            case 'ogg_vorbis':
                return 'audio/ogg';
            default:
                return 'audio/mpeg';
        }
    }
    getLanguageCode(voiceId) {
        const voiceLanguageMap = {
            'Joanna': 'en-US',
            'Matthew': 'en-US',
            'Kendra': 'en-US',
            'Joey': 'en-US',
            'Salli': 'en-US',
            'Amy': 'en-GB',
            'Brian': 'en-GB',
            'Emma': 'en-GB',
        };
        return voiceLanguageMap[voiceId] || 'en-US';
    }
    handlePollyError(error) {
        if (!error.name) {
            return new Error(`Polly synthesis failed: ${error.message || 'Unknown error'}`);
        }
        switch (error.name) {
            case 'InvalidParameterValueException':
                return new Error(`Invalid parameter: ${error.message}`);
            case 'TextLengthExceededException':
                return new Error('Text length exceeds maximum allowed limit');
            case 'ServiceFailureException':
                return new Error('AWS Polly service failure, please try again');
            case 'ThrottlingException':
                return new Error('Request rate exceeded, please slow down requests');
            case 'AccessDeniedException':
                return new Error('Access denied: Check AWS credentials and permissions');
            case 'InvalidSsmlException':
                return new Error(`Invalid SSML markup: ${error.message}`);
            case 'LexiconNotFoundException':
                return new Error('Specified lexicon not found');
            case 'MarksNotSupportedForInputTypeException':
                return new Error('Speech marks not supported for this input type');
            case 'SsmlMarksNotSupportedForTextTypeException':
                return new Error('SSML marks not supported for plain text');
            case 'LanguageNotSupportedException':
                return new Error('Language not supported for the specified voice');
            default:
                return new Error(`Polly error (${error.name}): ${error.message || 'Unknown error'}`);
        }
    }
    async getHealthStatus() {
        try {
            const testInput = {
                Text: 'test',
                VoiceId: 'Joanna',
                OutputFormat: 'mp3',
                Engine: 'standard',
            };
            const command = new client_polly_1.SynthesizeSpeechCommand(testInput);
            await this.client.send(command);
            return {
                healthy: true,
                region: this.config.region,
                lastCheck: new Date(),
            };
        }
        catch (error) {
            console.error('Polly health check failed:', error);
            return {
                healthy: false,
                region: this.config.region,
                lastCheck: new Date(),
            };
        }
    }
    getConfig() {
        return { ...this.config };
    }
}
exports.PollyService = PollyService;
exports.pollyService = new PollyService();
//# sourceMappingURL=polly.js.map