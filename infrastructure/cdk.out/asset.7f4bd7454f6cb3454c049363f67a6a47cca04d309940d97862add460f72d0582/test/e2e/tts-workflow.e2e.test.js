"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const lambda_handler_1 = require("../../handlers/lambda-handler");
const mocks_1 = require("../mocks");
const test_data_1 = require("../test-data");
describe('TTS Workflow End-to-End Tests', () => {
    beforeAll(() => {
        (0, mocks_1.setupEnvironmentMocks)();
    });
    beforeEach(() => {
        (0, mocks_1.setupPollyMocks)();
        (0, mocks_1.setupS3Mocks)();
        jest.doMock('redis', () => ({
            createClient: () => (0, mocks_1.createMockRedisClient)()
        }));
    });
    afterEach(() => {
        (0, mocks_1.cleanupMocks)();
        jest.clearAllMocks();
    });
    describe('Complete TTS Workflow', () => {
        it('should process valid TTS request successfully', async () => {
            const event = (0, mocks_1.createMockAPIGatewayEvent)(test_data_1.validTTSRequests[0]);
            const context = (0, mocks_1.createMockLambdaContext)();
            const result = await (0, lambda_handler_1.handler)(event, context);
            expect(result.statusCode).toBe(200);
            const body = JSON.parse(result.body);
            expect(body.success).toBe(true);
            expect(body.audio_url).toBeDefined();
            expect(body.duration).toBeGreaterThan(0);
            expect(body.processing_time).toBeGreaterThan(0);
            expect(typeof body.cache_hit).toBe('boolean');
        });
        it('should handle different voice parameters', async () => {
            for (const request of test_data_1.validTTSRequests) {
                const event = (0, mocks_1.createMockAPIGatewayEvent)(request);
                const context = (0, mocks_1.createMockLambdaContext)();
                const result = await (0, lambda_handler_1.handler)(event, context);
                expect(result.statusCode).toBe(200);
                const body = JSON.parse(result.body);
                expect(body.success).toBe(true);
                expect(body.audio_url).toBeDefined();
            }
        });
        it('should handle cache hits correctly', async () => {
            const request = {
                text: 'cache-hit-test',
                voice: test_data_1.testVoiceParameters.basic,
                output: test_data_1.testOutputParameters.mp3Link
            };
            const event1 = (0, mocks_1.createMockAPIGatewayEvent)(request);
            const context1 = (0, mocks_1.createMockLambdaContext)();
            const result1 = await (0, lambda_handler_1.handler)(event1, context1);
            expect(result1.statusCode).toBe(200);
            const body1 = JSON.parse(result1.body);
            expect(body1.cache_hit).toBe(false);
            const event2 = (0, mocks_1.createMockAPIGatewayEvent)(request);
            const context2 = (0, mocks_1.createMockLambdaContext)();
            const result2 = await (0, lambda_handler_1.handler)(event2, context2);
            expect(result2.statusCode).toBe(200);
            const body2 = JSON.parse(result2.body);
            expect(body2.success).toBe(true);
        });
        it('should handle streaming delivery mode', async () => {
            const request = {
                text: test_data_1.testTexts.short,
                voice: test_data_1.testVoiceParameters.basic,
                output: {
                    ...test_data_1.testOutputParameters.wavStream,
                    delivery: 'stream'
                }
            };
            const event = (0, mocks_1.createMockAPIGatewayEvent)(request);
            const context = (0, mocks_1.createMockLambdaContext)();
            const result = await (0, lambda_handler_1.handler)(event, context);
            expect(result.statusCode).toBe(200);
            const body = JSON.parse(result.body);
            expect(body.success).toBe(true);
            expect(body.audio_url || body.stream_url).toBeDefined();
        });
        it('should handle different output formats', async () => {
            const formats = ['mp3', 'wav', 'ogg'];
            for (const format of formats) {
                const request = {
                    text: test_data_1.testTexts.short,
                    voice: test_data_1.testVoiceParameters.basic,
                    output: {
                        format,
                        delivery: 'link',
                        quality: '22kHz'
                    }
                };
                const event = (0, mocks_1.createMockAPIGatewayEvent)(request);
                const context = (0, mocks_1.createMockLambdaContext)();
                const result = await (0, lambda_handler_1.handler)(event, context);
                expect(result.statusCode).toBe(200);
                const body = JSON.parse(result.body);
                expect(body.success).toBe(true);
                expect(body.audio_url).toBeDefined();
            }
        });
        it('should handle long text inputs', async () => {
            const request = {
                text: test_data_1.testTexts.long.substring(0, 1000),
                voice: test_data_1.testVoiceParameters.basic,
                output: test_data_1.testOutputParameters.mp3Link
            };
            const event = (0, mocks_1.createMockAPIGatewayEvent)(request);
            const context = (0, mocks_1.createMockLambdaContext)();
            const result = await (0, lambda_handler_1.handler)(event, context);
            expect(result.statusCode).toBe(200);
            const body = JSON.parse(result.body);
            expect(body.success).toBe(true);
            expect(body.duration).toBeGreaterThan(0);
        });
    });
    describe('Error Handling Workflow', () => {
        it('should handle invalid JSON input', async () => {
            const event = {
                ...(0, mocks_1.createMockAPIGatewayEvent)({}),
                body: 'invalid-json'
            };
            const context = (0, mocks_1.createMockLambdaContext)();
            const result = await (0, lambda_handler_1.handler)(event, context);
            expect(result.statusCode).toBe(400);
            const body = JSON.parse(result.body);
            expect(body.success).toBe(false);
            expect(body.error).toBeDefined();
            expect(body.error.code).toBe('VALIDATION_ERROR');
        });
        it('should handle missing required fields', async () => {
            for (const invalidRequest of test_data_1.invalidTTSRequests) {
                const event = (0, mocks_1.createMockAPIGatewayEvent)(invalidRequest);
                const context = (0, mocks_1.createMockLambdaContext)();
                const result = await (0, lambda_handler_1.handler)(event, context);
                expect(result.statusCode).toBe(400);
                const body = JSON.parse(result.body);
                expect(body.success).toBe(false);
                expect(body.error).toBeDefined();
            }
        });
        it('should handle empty text input', async () => {
            const request = {
                text: '',
                voice: test_data_1.testVoiceParameters.basic,
                output: test_data_1.testOutputParameters.mp3Link
            };
            const event = (0, mocks_1.createMockAPIGatewayEvent)(request);
            const context = (0, mocks_1.createMockLambdaContext)();
            const result = await (0, lambda_handler_1.handler)(event, context);
            expect(result.statusCode).toBe(400);
            const body = JSON.parse(result.body);
            expect(body.success).toBe(false);
            expect(body.error.code).toBe('VALIDATION_ERROR');
        });
        it('should handle invalid voice parameters', async () => {
            const request = {
                text: test_data_1.testTexts.short,
                voice: {
                    ...test_data_1.testVoiceParameters.basic,
                    type: 'invalid-type'
                },
                output: test_data_1.testOutputParameters.mp3Link
            };
            const event = (0, mocks_1.createMockAPIGatewayEvent)(request);
            const context = (0, mocks_1.createMockLambdaContext)();
            const result = await (0, lambda_handler_1.handler)(event, context);
            expect(result.statusCode).toBe(400);
            const body = JSON.parse(result.body);
            expect(body.success).toBe(false);
            expect(body.error).toBeDefined();
        });
        it('should handle missing API key', async () => {
            const event = (0, mocks_1.createMockAPIGatewayEvent)(test_data_1.validTTSRequests[0], {});
            delete event.headers['x-api-key'];
            const context = (0, mocks_1.createMockLambdaContext)();
            const result = await (0, lambda_handler_1.handler)(event, context);
            expect(result.statusCode).toBe(401);
            const body = JSON.parse(result.body);
            expect(body.success).toBe(false);
            expect(body.error.code).toBe('AUTHENTICATION_ERROR');
        });
        it('should handle service failures gracefully', async () => {
            (0, mocks_1.setupPollyMocks)();
            const { pollyMock } = require('../mocks');
            pollyMock.rejects(new Error('Service unavailable'));
            const event = (0, mocks_1.createMockAPIGatewayEvent)(test_data_1.validTTSRequests[0]);
            const context = (0, mocks_1.createMockLambdaContext)();
            const result = await (0, lambda_handler_1.handler)(event, context);
            expect(result.statusCode).toBe(500);
            const body = JSON.parse(result.body);
            expect(body.success).toBe(false);
            expect(body.error.code).toBe('SERVICE_ERROR');
        });
    });
    describe('Response Format Validation', () => {
        it('should return properly formatted success response', async () => {
            const event = (0, mocks_1.createMockAPIGatewayEvent)(test_data_1.validTTSRequests[0]);
            const context = (0, mocks_1.createMockLambdaContext)();
            const result = await (0, lambda_handler_1.handler)(event, context);
            expect(result).toHaveProperty('statusCode');
            expect(result).toHaveProperty('body');
            expect(result).toHaveProperty('headers');
            expect(result.headers['Content-Type']).toBe('application/json');
            expect(result.headers['Access-Control-Allow-Origin']).toBeDefined();
            const body = JSON.parse(result.body);
            expect(body).toHaveProperty('success');
            expect(body).toHaveProperty('audio_url');
            expect(body).toHaveProperty('duration');
            expect(body).toHaveProperty('cache_hit');
            expect(body).toHaveProperty('processing_time');
        });
        it('should return properly formatted error response', async () => {
            const event = (0, mocks_1.createMockAPIGatewayEvent)(test_data_1.invalidTTSRequests[0]);
            const context = (0, mocks_1.createMockLambdaContext)();
            const result = await (0, lambda_handler_1.handler)(event, context);
            expect(result.statusCode).toBe(400);
            const body = JSON.parse(result.body);
            expect(body).toHaveProperty('success', false);
            expect(body).toHaveProperty('error');
            expect(body.error).toHaveProperty('code');
            expect(body.error).toHaveProperty('message');
            expect(body).toHaveProperty('request_id');
        });
        it('should include request tracking information', async () => {
            const event = (0, mocks_1.createMockAPIGatewayEvent)(test_data_1.validTTSRequests[0]);
            const context = (0, mocks_1.createMockLambdaContext)();
            const result = await (0, lambda_handler_1.handler)(event, context);
            const body = JSON.parse(result.body);
            expect(body.request_id || result.headers['X-Request-ID']).toBeDefined();
        });
    });
    describe('Security and Rate Limiting', () => {
        it('should validate API key format', async () => {
            const event = (0, mocks_1.createMockAPIGatewayEvent)(test_data_1.validTTSRequests[0], {
                'x-api-key': 'invalid-key-format'
            });
            const context = (0, mocks_1.createMockLambdaContext)();
            const result = await (0, lambda_handler_1.handler)(event, context);
            expect([401, 403]).toContain(result.statusCode);
        });
        it('should handle CORS headers correctly', async () => {
            const event = (0, mocks_1.createMockAPIGatewayEvent)(test_data_1.validTTSRequests[0], {
                'Origin': 'https://example.com'
            });
            const context = (0, mocks_1.createMockLambdaContext)();
            const result = await (0, lambda_handler_1.handler)(event, context);
            expect(result.headers['Access-Control-Allow-Origin']).toBeDefined();
            expect(result.headers['Access-Control-Allow-Methods']).toBeDefined();
            expect(result.headers['Access-Control-Allow-Headers']).toBeDefined();
        });
        it('should handle preflight OPTIONS requests', async () => {
            const event = {
                ...(0, mocks_1.createMockAPIGatewayEvent)({}),
                httpMethod: 'OPTIONS'
            };
            const context = (0, mocks_1.createMockLambdaContext)();
            const result = await (0, lambda_handler_1.handler)(event, context);
            expect(result.statusCode).toBe(200);
            expect(result.headers['Access-Control-Allow-Methods']).toContain('POST');
        });
    });
});
//# sourceMappingURL=tts-workflow.e2e.test.js.map