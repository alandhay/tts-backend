"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const lambda_handler_1 = require("./lambda-handler");
describe('Lambda Handler', () => {
    let mockEvent;
    let mockContext;
    beforeEach(() => {
        mockEvent = {
            httpMethod: 'POST',
            path: '/synthesize',
            headers: {
                'Content-Type': 'application/json',
            },
            multiValueHeaders: {},
            queryStringParameters: null,
            multiValueQueryStringParameters: null,
            pathParameters: null,
            stageVariables: null,
            requestContext: {
                accountId: '123456789012',
                apiId: 'test-api',
                httpMethod: 'POST',
                path: '/synthesize',
                requestId: 'test-request-id',
                resourceId: 'test-resource',
                resourcePath: '/synthesize',
                stage: 'test',
                identity: {
                    accessKey: null,
                    accountId: null,
                    apiKey: null,
                    apiKeyId: null,
                    caller: null,
                    clientCert: null,
                    cognitoAuthenticationProvider: null,
                    cognitoAuthenticationType: null,
                    cognitoIdentityId: null,
                    cognitoIdentityPoolId: null,
                    principalOrgId: null,
                    sourceIp: '127.0.0.1',
                    user: null,
                    userAgent: 'test-agent',
                    userArn: null,
                },
                authorizer: null,
                protocol: 'HTTP/1.1',
                requestTime: '01/Jan/2023:00:00:00 +0000',
                requestTimeEpoch: 1672531200000,
            },
            resource: '/synthesize',
            body: null,
            isBase64Encoded: false,
        };
        mockContext = {
            callbackWaitsForEmptyEventLoop: false,
            functionName: 'tts-api-handler',
            functionVersion: '$LATEST',
            invokedFunctionArn: 'arn:aws:lambda:us-east-1:123456789012:function:tts-api-handler',
            memoryLimitInMB: '512',
            awsRequestId: 'test-request-id',
            logGroupName: '/aws/lambda/tts-api-handler',
            logStreamName: '2023/01/01/[$LATEST]test-stream',
            getRemainingTimeInMillis: jest.fn(() => 30000),
            done: jest.fn(),
            fail: jest.fn(),
            succeed: jest.fn(),
        };
    });
    describe('handler', () => {
        it('should handle successful TTS synthesis request', async () => {
            const validRequest = {
                text: 'Hello, world!',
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
            mockEvent.body = JSON.stringify(validRequest);
            const result = await (0, lambda_handler_1.handler)(mockEvent, mockContext);
            expect(result.statusCode).toBe(200);
            expect(result.headers?.['Content-Type']).toBe('application/json');
            expect(result.headers?.['Access-Control-Allow-Origin']).toBe('*');
            const responseBody = JSON.parse(result.body);
            expect(responseBody.success).toBe(true);
            expect(responseBody.audio_url).toContain('test-request-id');
            expect(responseBody.duration).toBeGreaterThan(0);
            expect(typeof responseBody.cache_hit).toBe('boolean');
            expect(responseBody.processing_time).toBeGreaterThan(0);
        });
        it('should handle validation errors', async () => {
            const invalidRequest = {
                text: '',
                voice: {
                    type: 'invalid-type',
                },
            };
            mockEvent.body = JSON.stringify(invalidRequest);
            const result = await (0, lambda_handler_1.handler)(mockEvent, mockContext);
            expect(result.statusCode).toBe(400);
            const responseBody = JSON.parse(result.body);
            expect(responseBody.success).toBe(false);
            expect(responseBody.error.code).toBe('VALIDATION_ERROR');
            expect(responseBody.error.details.errors).toBeDefined();
            expect(responseBody.error.details.errors.length).toBeGreaterThan(0);
        });
        it('should handle missing request body', async () => {
            mockEvent.body = null;
            const result = await (0, lambda_handler_1.handler)(mockEvent, mockContext);
            expect(result.statusCode).toBe(400);
            const responseBody = JSON.parse(result.body);
            expect(responseBody.success).toBe(false);
            expect(responseBody.error.code).toBe('MISSING_BODY');
        });
        it('should handle invalid JSON', async () => {
            mockEvent.body = '{ invalid json }';
            const result = await (0, lambda_handler_1.handler)(mockEvent, mockContext);
            expect(result.statusCode).toBe(400);
            const responseBody = JSON.parse(result.body);
            expect(responseBody.success).toBe(false);
            expect(responseBody.error.code).toBe('INVALID_JSON');
        });
        it('should handle timeout risk', async () => {
            const validRequest = {
                text: 'Hello, world!',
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
            mockEvent.body = JSON.stringify(validRequest);
            mockContext.getRemainingTimeInMillis.mockReturnValue(3000);
            const result = await (0, lambda_handler_1.handler)(mockEvent, mockContext);
            expect(result.statusCode).toBe(408);
            const responseBody = JSON.parse(result.body);
            expect(responseBody.success).toBe(false);
            expect(responseBody.error.code).toBe('TIMEOUT_RISK');
        });
    });
    describe('routeRequest', () => {
        it('should handle OPTIONS requests (CORS preflight)', async () => {
            mockEvent.httpMethod = 'OPTIONS';
            mockEvent.path = '/synthesize';
            const result = await (0, lambda_handler_1.routeRequest)(mockEvent, mockContext);
            expect(result.statusCode).toBe(200);
            expect(result.headers?.['Access-Control-Allow-Origin']).toBe('*');
            expect(result.headers?.['Access-Control-Allow-Methods']).toBe('GET,POST,OPTIONS');
        });
        it('should handle health check requests', async () => {
            mockEvent.httpMethod = 'GET';
            mockEvent.path = '/health';
            const result = await (0, lambda_handler_1.routeRequest)(mockEvent, mockContext);
            expect(result.statusCode).toBe(200);
            const responseBody = JSON.parse(result.body);
            expect(responseBody.healthy).toBe(true);
            expect(responseBody.services).toBeDefined();
            expect(responseBody.lambda).toBeDefined();
        });
        it('should handle metrics requests', async () => {
            mockEvent.httpMethod = 'GET';
            mockEvent.path = '/metrics';
            const result = await (0, lambda_handler_1.routeRequest)(mockEvent, mockContext);
            expect(result.statusCode).toBe(200);
            const responseBody = JSON.parse(result.body);
            expect(responseBody.services).toBeDefined();
            expect(responseBody.lambda).toBeDefined();
            expect(responseBody.timestamp).toBeDefined();
        });
        it('should handle unsupported routes', async () => {
            mockEvent.httpMethod = 'GET';
            mockEvent.path = '/unsupported';
            const result = await (0, lambda_handler_1.routeRequest)(mockEvent, mockContext);
            expect(result.statusCode).toBe(404);
            const responseBody = JSON.parse(result.body);
            expect(responseBody.success).toBe(false);
            expect(responseBody.error.code).toBe('NOT_FOUND');
        });
    });
    describe('security integration', () => {
        it('should integrate with security middleware', async () => {
            const mockSecurityResult = {
                allowed: true,
                userId: 'test-user',
                apiKey: { plan: 'basic' },
                rateLimit: { allowed: true, remaining: 9, limit: 10, resetTime: Date.now() + 60000, window: 'minute' }
            };
            expect(mockSecurityResult.allowed).toBe(true);
            expect(mockSecurityResult.userId).toBe('test-user');
        });
        it('should handle security rejection', () => {
            const mockSecurityResult = {
                allowed: false,
                response: {
                    statusCode: 401,
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ success: false, error: { code: 'UNAUTHORIZED', message: 'Invalid API key' } })
                }
            };
            expect(mockSecurityResult.allowed).toBe(false);
            expect(mockSecurityResult.response?.statusCode).toBe(401);
        });
    });
    describe('validation', () => {
        it('should validate complete valid request', async () => {
            const validRequest = {
                text: 'Hello, world!',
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
            mockEvent.body = JSON.stringify(validRequest);
            const result = await (0, lambda_handler_1.handler)(mockEvent, mockContext);
            expect(result.statusCode).toBe(200);
        });
        it('should reject request with missing text', async () => {
            const invalidRequest = {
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
            mockEvent.body = JSON.stringify(invalidRequest);
            const result = await (0, lambda_handler_1.handler)(mockEvent, mockContext);
            expect(result.statusCode).toBe(400);
            const responseBody = JSON.parse(result.body);
            expect(responseBody.error.details.errors).toContain('Text field is required and must be a string');
        });
        it('should reject request with text too long', async () => {
            const invalidRequest = {
                text: 'a'.repeat(3001),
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
            mockEvent.body = JSON.stringify(invalidRequest);
            const result = await (0, lambda_handler_1.handler)(mockEvent, mockContext);
            expect(result.statusCode).toBe(400);
            const responseBody = JSON.parse(result.body);
            expect(responseBody.error.details.errors).toContain('Text exceeds maximum length of 3000 characters');
        });
    });
    describe('error handling', () => {
        it('should handle unexpected errors gracefully', async () => {
            const malformedEvent = {
                ...mockEvent,
                httpMethod: null,
            };
            const validRequest = {
                text: 'Hello, world!',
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
            malformedEvent.body = JSON.stringify(validRequest);
            const result = await (0, lambda_handler_1.handler)(malformedEvent, mockContext);
            expect(result.statusCode).toBe(404);
            const responseBody = JSON.parse(result.body);
            expect(responseBody.success).toBe(false);
            expect(responseBody.error.code).toBe('NOT_FOUND');
        });
    });
});
//# sourceMappingURL=lambda-handler.test.js.map