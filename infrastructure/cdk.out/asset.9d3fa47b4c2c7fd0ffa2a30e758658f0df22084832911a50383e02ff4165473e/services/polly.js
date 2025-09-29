"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.pollyService = exports.PollyService = void 0;
const client_polly_1 = require("@aws-sdk/client-polly");
const voice_mapping_1 = require("./voice-mapping");
const ssml_generator_1 = require("./ssml-generator");
/**
 * AWS Polly integration service with error handling and retries
 */
class PollyService {
    constructor(config = {}) {
        this.config = {
            region: config.region || process.env.AWS_REGION || 'us-east-1',
            maxRetries: config.maxRetries || 3,
            timeout: config.timeout || 30000,
            enableSSML: config.enableSSML !== false, // Default to true
        };
        this.client = new client_polly_1.PollyClient({
            region: this.config.region,
            maxAttempts: this.config.maxRetries,
            requestHandler: {
                requestTimeout: this.config.timeout,
            },
        });
    }
    /**
     * Synthesizes speech from text using AWS Polly
     */
    async synthesizeSpeech(request) {
        const startTime = Date.now();
        try {
            // Resolve voice configuration
            const pollyConfig = voice_mapping_1.VoiceResolver.toPollyConfig(request.voice, request.output.format, request.output.quality);
            // Generate SSML if enabled
            const textInput = this.config.enableSSML
                ? this.generateSSMLText(request.text, request, pollyConfig)
                : request.text;
            // Prepare Polly command
            const commandInput = this.buildSynthesizeSpeechInput(textInput, pollyConfig);
            // Execute synthesis with retries
            const result = await this.executeWithRetries(commandInput);
            if (!result.AudioStream) {
                throw new Error('No audio stream returned from Polly');
            }
            // Convert stream to Uint8Array
            const audioStream = await this.streamToUint8Array(result.AudioStream);
            // Calculate approximate duration (rough estimate)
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
    /**
     * Generates SSML text with voice enhancements
     */
    generateSSMLText(text, request, _pollyConfig) {
        try {
            // Get voice mapping for SSML generation
            const voice = voice_mapping_1.VoiceResolver.resolveVoice(request.voice);
            // Generate SSML
            const ssml = ssml_generator_1.SSMLGenerator.generateSSML(text, request.voice, voice);
            // Validate SSML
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
    /**
     * Builds the SynthesizeSpeech command input
     */
    buildSynthesizeSpeechInput(text, config) {
        const isSSML = text.includes('<speak>');
        return {
            Text: text,
            TextType: isSSML ? 'ssml' : 'text',
            VoiceId: config.voiceId,
            Engine: config.engine,
            OutputFormat: config.outputFormat,
            SampleRate: config.sampleRate,
            // Add language code for better pronunciation
            LanguageCode: this.getLanguageCode(config.voiceId),
        };
    }
    /**
     * Executes Polly command with retry logic
     */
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
    /**
     * Determines if an error is retryable
     */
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
    /**
     * Calculates exponential backoff delay
     */
    calculateRetryDelay(attempt) {
        const baseDelay = 1000; // 1 second
        const maxDelay = 10000; // 10 seconds
        const delay = Math.min(baseDelay * Math.pow(2, attempt - 1), maxDelay);
        // Add jitter to prevent thundering herd
        return delay + Math.random() * 1000;
    }
    /**
     * Sleep utility for retry delays
     */
    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
    /**
     * Converts stream to Uint8Array
     */
    async streamToUint8Array(stream) {
        if (stream instanceof Uint8Array) {
            return stream;
        }
        const chunks = [];
        if (typeof stream[Symbol.asyncIterator] === 'function') {
            // Handle async iterable stream
            for await (const chunk of stream) {
                chunks.push(chunk);
            }
        }
        else if (typeof stream.read === 'function') {
            // Handle readable stream
            let chunk;
            while ((chunk = stream.read()) !== null) {
                chunks.push(chunk);
            }
        }
        else {
            throw new Error('Unsupported stream type');
        }
        // Combine all chunks
        const totalLength = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
        const result = new Uint8Array(totalLength);
        let offset = 0;
        for (const chunk of chunks) {
            result.set(chunk, offset);
            offset += chunk.length;
        }
        return result;
    }
    /**
     * Estimates audio duration based on file size and format
     */
    estimateAudioDuration(audioSize, format, sampleRate) {
        const sampleRateNum = parseInt(sampleRate, 10);
        switch (format) {
            case 'mp3':
                // MP3 compression ratio varies, rough estimate: 128kbps
                const mp3BitRate = 128000; // bits per second
                return (audioSize * 8) / mp3BitRate;
            case 'pcm':
                // PCM: 16-bit samples, mono
                const bytesPerSecond = sampleRateNum * 2; // 16-bit = 2 bytes
                return audioSize / bytesPerSecond;
            case 'ogg_vorbis':
                // OGG Vorbis compression, rough estimate: 96kbps
                const oggBitRate = 96000;
                return (audioSize * 8) / oggBitRate;
            default:
                // Fallback estimation
                return audioSize / (sampleRateNum * 2);
        }
    }
    /**
     * Gets content type for audio format
     */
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
    /**
     * Gets language code for voice ID
     */
    getLanguageCode(voiceId) {
        // Map common voice IDs to language codes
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
    /**
     * Handles and transforms Polly errors
     */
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
    /**
     * Gets service health status
     */
    async getHealthStatus() {
        try {
            // Simple health check using a minimal synthesis request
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
    /**
     * Gets service configuration
     */
    getConfig() {
        return { ...this.config };
    }
}
exports.PollyService = PollyService;
// Export singleton instance
exports.pollyService = new PollyService();
