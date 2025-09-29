"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const polly_1 = require("./polly");
const client_polly_1 = require("@aws-sdk/client-polly");
jest.mock('@aws-sdk/client-polly', () => ({
    PollyClient: jest.fn(),
    SynthesizeSpeechCommand: jest.fn(),
}));
jest.mock('./voice-mapping', () => ({
    VoiceResolver: {
        toPollyConfig: jest.fn(),
        resolveVoice: jest.fn(),
    },
}));
jest.mock('./ssml-generator', () => ({
    SSMLGenerator: {
        generateSSML: jest.fn(),
        validateSSML: jest.fn(),
        escapeSSMLText: jest.fn(),
    },
}));
describe('PollyService', () => {
    let pollyService;
    let mockPollyClient;
    let mockSend;
    const mockTTSRequest = {
        text: 'Hello world, this is a test.',
        voice: {
            type: 'neural',
            gender: 'female',
            quality: 'high',
            tone: 'friendly',
            emotion: 'happy',
        },
        output: {
            format: 'mp3',
            delivery: 'link',
            quality: '22kHz',
        },
    };
    const mockPollyConfig = {
        voiceId: 'Joanna',
        engine: 'neural',
        outputFormat: 'mp3',
        sampleRate: '22050',
        ssmlTags: ['<amazon:emotion name="excited" intensity="medium">'],
    };
    const mockAudioStream = new Uint8Array([1, 2, 3, 4, 5]);
    const mockPollyResponse = {
        AudioStream: mockAudioStream,
        ContentType: 'audio/mpeg',
        RequestCharacters: 25,
    };
    beforeEach(() => {
        jest.clearAllMocks();
        mockSend = jest.fn();
        mockPollyClient = {
            send: mockSend,
        };
        client_polly_1.PollyClient.mockImplementation(() => mockPollyClient);
        const { VoiceResolver } = require('./voice-mapping');
        VoiceResolver.toPollyConfig.mockReturnValue(mockPollyConfig);
        VoiceResolver.resolveVoice.mockReturnValue({
            voiceId: 'Joanna',
            engine: 'neural',
            language: 'en-US',
            gender: 'female',
            emotionSupport: { happy: true },
        });
        const { SSMLGenerator } = require('./ssml-generator');
        SSMLGenerator.generateSSML.mockReturnValue('<speak><amazon:emotion name="excited" intensity="medium">Hello world, this is a test.</amazon:emotion></speak>');
        SSMLGenerator.validateSSML.mockReturnValue({ isValid: true, errors: [] });
        SSMLGenerator.escapeSSMLText.mockImplementation((text) => text);
        pollyService = new polly_1.PollyService({
            region: 'us-east-1',
            maxRetries: 2,
            timeout: 5000,
        });
    });
    it('should create PollyClient with default configuration', () => {
        new polly_1.PollyService();
        expect(client_polly_1.PollyClient).toHaveBeenCalledWith({
            region: 'us-east-1',
            maxAttempts: 3,
            requestHandler: {
                requestTimeout: 30000,
            },
        });
    });
    it('should successfully synthesize speech', async () => {
        mockSend.mockResolvedValue(mockPollyResponse);
        const result = await pollyService.synthesizeSpeech(mockTTSRequest);
        expect(result).toEqual({
            audioStream: mockAudioStream,
            contentType: 'audio/mpeg',
            requestCharacters: 25,
            duration: expect.any(Number),
        });
        expect(mockSend).toHaveBeenCalledTimes(1);
        expect(client_polly_1.SynthesizeSpeechCommand).toHaveBeenCalledWith({
            Text: expect.stringContaining('<speak>'),
            TextType: 'ssml',
            VoiceId: 'Joanna',
            Engine: 'neural',
            OutputFormat: 'mp3',
            SampleRate: '22050',
            LanguageCode: 'en-US',
        });
    });
    it('should handle plain text when SSML is disabled', async () => {
        mockSend.mockResolvedValue(mockPollyResponse);
        const plainTextService = new polly_1.PollyService({ enableSSML: false });
        await plainTextService.synthesizeSpeech(mockTTSRequest);
        expect(client_polly_1.SynthesizeSpeechCommand).toHaveBeenCalledWith({
            Text: mockTTSRequest.text,
            TextType: 'text',
            VoiceId: 'Joanna',
            Engine: 'neural',
            OutputFormat: 'mp3',
            SampleRate: '22050',
            LanguageCode: 'en-US',
        });
    });
    it('should retry on retryable errors', async () => {
        const retryableError = new Error('ThrottlingException');
        retryableError.name = 'ThrottlingException';
        mockSend
            .mockRejectedValueOnce(retryableError)
            .mockResolvedValueOnce(mockPollyResponse);
        const result = await pollyService.synthesizeSpeech(mockTTSRequest);
        expect(result.audioStream).toEqual(mockAudioStream);
        expect(mockSend).toHaveBeenCalledTimes(2);
    });
    it('should handle specific Polly errors', async () => {
        const error = { name: 'InvalidParameterValueException', message: 'Invalid voice ID' };
        mockSend.mockRejectedValue(error);
        await expect(pollyService.synthesizeSpeech(mockTTSRequest)).rejects.toThrow('Invalid parameter: Invalid voice ID');
    });
    it('should return healthy status when Polly is accessible', async () => {
        mockSend.mockResolvedValue({ AudioStream: new Uint8Array([1]) });
        const status = await pollyService.getHealthStatus();
        expect(status.healthy).toBe(true);
        expect(status.region).toBe('us-east-1');
        expect(status.lastCheck).toBeInstanceOf(Date);
    });
});
//# sourceMappingURL=polly.test.js.map