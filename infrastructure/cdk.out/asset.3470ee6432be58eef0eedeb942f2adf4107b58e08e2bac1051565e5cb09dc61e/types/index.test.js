"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
describe('Type Definitions', () => {
    test('TTSRequest interface should be properly structured', () => {
        const request = {
            text: 'Hello world',
            voice: {
                type: 'neural',
                gender: 'female',
                quality: 'high',
                tone: 'friendly',
                emotion: 'neutral',
            },
            output: {
                format: 'mp3',
                delivery: 'link',
                quality: '22kHz',
            },
        };
        expect(request.text).toBe('Hello world');
        expect(request.voice.type).toBe('neural');
        expect(request.output.format).toBe('mp3');
    });
    test('VoiceParameters should accept valid values', () => {
        const voice = {
            type: 'standard',
            gender: 'male',
            quality: 'medium',
            tone: 'professional',
            emotion: 'calm',
        };
        expect(voice.type).toBe('standard');
        expect(voice.gender).toBe('male');
    });
    test('CacheEntry should have proper structure', () => {
        const cacheEntry = {
            audioUrl: 'https://example.com/audio.mp3',
            duration: 5.2,
            format: 'mp3',
            createdAt: new Date(),
            accessCount: 1,
            lastAccessed: new Date(),
        };
        expect(cacheEntry.audioUrl).toContain('https://');
        expect(typeof cacheEntry.duration).toBe('number');
    });
    test('TTSResponse should support both success and error states', () => {
        const successResponse = {
            success: true,
            audio_url: 'https://example.com/audio.mp3',
            duration: 3.5,
            cache_hit: false,
            processing_time: 1.2,
        };
        const errorResponse = {
            success: false,
            error: {
                code: 'VALIDATION_ERROR',
                message: 'Invalid input',
            },
            request_id: 'req-123',
        };
        expect(successResponse.success).toBe(true);
        expect(errorResponse.success).toBe(false);
        expect(errorResponse.error?.code).toBe('VALIDATION_ERROR');
    });
});
//# sourceMappingURL=index.test.js.map