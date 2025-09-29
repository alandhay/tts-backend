"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const lambda_handler_1 = require("../../handlers/lambda-handler");
describe('Monitoring Endpoints Integration', () => {
    let mockContext;
    beforeEach(() => {
        mockContext = {
            awsRequestId: 'test-request-123',
            getRemainingTimeInMillis: jest.fn().mockReturnValue(25000),
            memoryLimitInMB: '1024',
            functionName: 'test-function',
            functionVersion: '1',
            invokedFunctionArn: 'arn:aws:lambda:us-east-1:123456789012:function:test-function',
            logGroupName: '/aws/lambda/test-function',
            logStreamName: '2023/01/01/[$LATEST]test',
            callbackWaitsForEmptyEventLoop: true,
            done: jest.fn(),
            fail: jest.fn(),
            succeed: jest.fn(),
        };
    });
    const createIdentity = () => ({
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
    });
    describe('Health Check Endpoint', () => {
        it('should return health status for GET /health', async () => {
            const event = {
                httpMethod: 'GET',
                path: '/health',
                headers: {},
                multiValueHeaders: {},
                queryStringParameters: null,
                multiValueQueryStringParameters: null,
                pathParameters: null,
                stageVariables: null,
                requestContext: {
                    accountId: '123456789012',
                    apiId: 'test-api',
                    httpMethod: 'GET',
                    path: '/health',
                    stage: 'test',
                    requestId: 'test-request-123',
                    requestTimeEpoch: Date.now(),
                    resourceId: 'test-resource',
                    resourcePath: '/health',
                    identity: createIdentity(),
                    authorizer: null,
                    protocol: 'HTTP/1.1',
                    requestTime: new Date().toISOString(),
                },
                body: null,
                isBase64Encoded: false,
                resource: '/health',
            };
            const result = await (0, lambda_handler_1.handler)(event, mockContext);
            expect(result.statusCode).toBe(200);
            const responseBody = JSON.parse(result.body);
            expect(responseBody).toMatchObject({
                healthy: expect.any(Boolean),
                services: expect.objectContaining({
                    polly: expect.objectContaining({
                        healthy: expect.any(Boolean),
                        responseTime: expect.any(Number),
                        lastCheck: expect.any(String),
                        errorCount: expect.any(Number),
                        successCount: expect.any(Number),
                    }),
                    s3: expect.objectContaining({
                        healthy: expect.any(Boolean),
                        responseTime: expect.any(Number),
                        lastCheck: expect.any(String),
                        errorCount: expect.any(Number),
                        successCount: expect.any(Number),
                    }),
                    cache: expect.objectContaining({
                        healthy: expect.any(Boolean),
                        responseTime: expect.any(Number),
                        lastCheck: expect.any(String),
                        errorCount: expect.any(Number),
                        successCount: expect.any(Number),
                    }),
                    cloudfront: expect.objectContaining({
                        healthy: expect.any(Boolean),
                        responseTime: expect.any(Number),
                        lastCheck: expect.any(String),
                        errorCount: expect.any(Number),
                        successCount: expect.any(Number),
                    }),
                }),
                timestamp: expect.any(String),
                version: expect.any(String),
                uptime: expect.any(Number),
                environment: expect.any(String),
                lambda: expect.objectContaining({
                    requestId: 'test-request-123',
                    remainingTime: 25000,
                    memoryLimit: 1024,
                }),
            });
            expect(result.headers).toMatchObject({
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
            });
        });
        it('should return detailed health status for GET /health/detailed', async () => {
            const event = {
                httpMethod: 'GET',
                path: '/health/detailed',
                headers: {},
                multiValueHeaders: {},
                queryStringParameters: null,
                multiValueQueryStringParameters: null,
                pathParameters: null,
                stageVariables: null,
                requestContext: {
                    accountId: '123456789012',
                    apiId: 'test-api',
                    httpMethod: 'GET',
                    path: '/health/detailed',
                    stage: 'test',
                    requestId: 'test-request-123',
                    requestTimeEpoch: Date.now(),
                    resourceId: 'test-resource',
                    resourcePath: '/health/detailed',
                    identity: createIdentity(),
                    authorizer: null,
                    protocol: 'HTTP/1.1',
                    requestTime: new Date().toISOString(),
                },
                body: null,
                isBase64Encoded: false,
                resource: '/health/detailed',
            };
            const result = await (0, lambda_handler_1.handler)(event, mockContext);
            expect(result.statusCode).toBe(200);
            const responseBody = JSON.parse(result.body);
            expect(responseBody).toMatchObject({
                healthy: expect.any(Boolean),
                services: expect.any(Object),
                serviceStats: expect.any(Object),
                lambda: expect.objectContaining({
                    requestId: 'test-request-123',
                    remainingTime: 25000,
                    memoryLimit: 1024,
                    memoryUsed: expect.any(Number),
                }),
                system: expect.objectContaining({
                    nodeVersion: expect.any(String),
                    platform: expect.any(String),
                    arch: expect.any(String),
                    uptime: expect.any(Number),
                }),
            });
        });
    });
    describe('Metrics Endpoint', () => {
        it('should return system metrics for GET /metrics', async () => {
            const event = {
                httpMethod: 'GET',
                path: '/metrics',
                headers: {},
                multiValueHeaders: {},
                queryStringParameters: null,
                multiValueQueryStringParameters: null,
                pathParameters: null,
                stageVariables: null,
                requestContext: {
                    accountId: '123456789012',
                    apiId: 'test-api',
                    httpMethod: 'GET',
                    path: '/metrics',
                    stage: 'test',
                    requestId: 'test-request-123',
                    requestTimeEpoch: Date.now(),
                    resourceId: 'test-resource',
                    resourcePath: '/metrics',
                    identity: createIdentity(),
                    authorizer: null,
                    protocol: 'HTTP/1.1',
                    requestTime: new Date().toISOString(),
                },
                body: null,
                isBase64Encoded: false,
                resource: '/metrics',
            };
            const result = await (0, lambda_handler_1.handler)(event, mockContext);
            expect(result.statusCode).toBe(200);
            const responseBody = JSON.parse(result.body);
            expect(responseBody).toMatchObject({
                timestamp: expect.any(String),
                uptime: expect.any(Number),
                version: expect.any(String),
                environment: expect.any(String),
                lambda: expect.objectContaining({
                    requestId: 'test-request-123',
                    remainingTime: expect.any(Number),
                    memoryLimit: 1024,
                    memoryUsed: expect.any(Number),
                    coldStart: expect.any(Boolean),
                    invocationCount: expect.any(Number),
                    errorCount: expect.any(Number),
                    averageDuration: expect.any(Number),
                }),
                performance: expect.objectContaining({
                    averageLatency: expect.any(Number),
                    p95Latency: expect.any(Number),
                    p99Latency: expect.any(Number),
                    throughput: expect.any(Number),
                    concurrentRequests: expect.any(Number),
                    queueLength: expect.any(Number),
                }),
                services: expect.objectContaining({
                    polly: expect.objectContaining({
                        healthy: expect.any(Boolean),
                        responseTime: expect.any(Number),
                        errorRate: expect.any(Number),
                        requestCount: expect.any(Number),
                    }),
                    s3: expect.objectContaining({
                        healthy: expect.any(Boolean),
                        responseTime: expect.any(Number),
                        errorRate: expect.any(Number),
                        requestCount: expect.any(Number),
                    }),
                    cache: expect.objectContaining({
                        healthy: expect.any(Boolean),
                        responseTime: expect.any(Number),
                        errorRate: expect.any(Number),
                        requestCount: expect.any(Number),
                    }),
                    cloudfront: expect.objectContaining({
                        healthy: expect.any(Boolean),
                        responseTime: expect.any(Number),
                        errorRate: expect.any(Number),
                        requestCount: expect.any(Number),
                    }),
                }),
                errors: expect.objectContaining({
                    totalErrors: expect.any(Number),
                    errorRate: expect.any(Number),
                    errorsByType: expect.any(Object),
                    errorsByService: expect.any(Object),
                    recentErrors: expect.any(Array),
                }),
                cache: expect.objectContaining({
                    hitRate: expect.any(Number),
                    missRate: expect.any(Number),
                    totalRequests: expect.any(Number),
                    averageResponseTime: expect.any(Number),
                    keyCount: expect.any(Number),
                    memoryUsage: expect.any(String),
                }),
                requests: expect.objectContaining({
                    totalRequests: expect.any(Number),
                    successfulRequests: expect.any(Number),
                    failedRequests: expect.any(Number),
                    averageProcessingTime: expect.any(Number),
                    requestsPerSecond: expect.any(Number),
                    peakRequestsPerSecond: expect.any(Number),
                }),
            });
            expect(result.headers).toMatchObject({
                'Content-Type': 'application/json',
                'Access-Control-Allow-Origin': '*',
            });
        });
    });
    describe('Error Handling', () => {
        it('should handle unsupported routes', async () => {
            const event = {
                httpMethod: 'GET',
                path: '/unsupported',
                headers: {},
                multiValueHeaders: {},
                queryStringParameters: null,
                multiValueQueryStringParameters: null,
                pathParameters: null,
                stageVariables: null,
                requestContext: {
                    accountId: '123456789012',
                    apiId: 'test-api',
                    httpMethod: 'GET',
                    path: '/unsupported',
                    stage: 'test',
                    requestId: 'test-request-123',
                    requestTimeEpoch: Date.now(),
                    resourceId: 'test-resource',
                    resourcePath: '/unsupported',
                    identity: createIdentity(),
                    authorizer: null,
                    protocol: 'HTTP/1.1',
                    requestTime: new Date().toISOString(),
                },
                body: null,
                isBase64Encoded: false,
                resource: '/unsupported',
            };
            const result = await (0, lambda_handler_1.handler)(event, mockContext);
            expect(result.statusCode).toBe(404);
            const responseBody = JSON.parse(result.body);
            expect(responseBody).toMatchObject({
                success: false,
                error: expect.objectContaining({
                    code: 'NOT_FOUND',
                    message: expect.stringContaining('Route GET /unsupported not found'),
                }),
            });
        });
        it('should handle CORS preflight requests', async () => {
            const event = {
                httpMethod: 'OPTIONS',
                path: '/health',
                headers: {},
                multiValueHeaders: {},
                queryStringParameters: null,
                multiValueQueryStringParameters: null,
                pathParameters: null,
                stageVariables: null,
                requestContext: {
                    accountId: '123456789012',
                    apiId: 'test-api',
                    httpMethod: 'OPTIONS',
                    path: '/health',
                    stage: 'test',
                    requestId: 'test-request-123',
                    requestTimeEpoch: Date.now(),
                    resourceId: 'test-resource',
                    resourcePath: '/health',
                    identity: createIdentity(),
                    authorizer: null,
                    protocol: 'HTTP/1.1',
                    requestTime: new Date().toISOString(),
                },
                body: null,
                isBase64Encoded: false,
                resource: '/health',
            };
            const result = await (0, lambda_handler_1.handler)(event, mockContext);
            expect(result.statusCode).toBe(200);
            expect(result.headers).toMatchObject({
                'Access-Control-Allow-Origin': '*',
                'Access-Control-Allow-Headers': 'Content-Type,X-Amz-Date,Authorization,X-Api-Key,X-Amz-Security-Token',
                'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
            });
        });
    });
});
//# sourceMappingURL=monitoring-endpoints.integration.test.js.map