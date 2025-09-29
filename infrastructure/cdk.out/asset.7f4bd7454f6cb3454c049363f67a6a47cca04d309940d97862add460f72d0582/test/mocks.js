"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.cleanupMocks = exports.createMockLambdaContext = exports.createMockAPIGatewayEvent = exports.createPerformanceTimer = exports.setupEnvironmentMocks = exports.createMockRedisClient = exports.setupS3Mocks = exports.s3Mock = exports.setupPollyMocks = exports.pollyMock = void 0;
const aws_sdk_client_mock_1 = require("aws-sdk-client-mock");
const client_polly_1 = require("@aws-sdk/client-polly");
const client_s3_1 = require("@aws-sdk/client-s3");
const mockAudioUrls = {
    mp3: 'https://test-bucket.s3.amazonaws.com/audio/test-123.mp3',
    wav: 'https://test-bucket.s3.amazonaws.com/audio/test-456.wav',
    ogg: 'https://test-bucket.s3.amazonaws.com/audio/test-789.ogg'
};
const mockCacheEntries = {
    hit: {
        audioUrl: mockAudioUrls.mp3,
        duration: 2.5,
        format: 'mp3',
        createdAt: new Date('2024-01-01T00:00:00Z'),
        accessCount: 5,
        lastAccessed: new Date('2024-01-01T12:00:00Z')
    },
    miss: null
};
exports.pollyMock = (0, aws_sdk_client_mock_1.mockClient)(client_polly_1.PollyClient);
const setupPollyMocks = () => {
    exports.pollyMock.reset();
    exports.pollyMock.on(client_polly_1.SynthesizeSpeechCommand).resolves({
        AudioStream: Buffer.from('mock-audio-data'),
        ContentType: 'audio/mpeg',
        RequestCharacters: 100
    });
};
exports.setupPollyMocks = setupPollyMocks;
exports.s3Mock = (0, aws_sdk_client_mock_1.mockClient)(client_s3_1.S3Client);
const setupS3Mocks = () => {
    exports.s3Mock.reset();
    exports.s3Mock.on(client_s3_1.PutObjectCommand).resolves({
        ETag: '"mock-etag"'
    });
    exports.s3Mock.on(client_s3_1.GetObjectCommand).resolves({
        Body: Buffer.from('mock-audio-data'),
        ContentType: 'audio/mpeg',
        ContentLength: 1024
    });
};
exports.setupS3Mocks = setupS3Mocks;
const createMockRedisClient = () => {
    const mockRedis = {
        connect: jest.fn().mockResolvedValue(undefined),
        disconnect: jest.fn().mockResolvedValue(undefined),
        get: jest.fn(),
        set: jest.fn().mockResolvedValue('OK'),
        del: jest.fn().mockResolvedValue(1),
        exists: jest.fn(),
        expire: jest.fn().mockResolvedValue(1),
        flushall: jest.fn().mockResolvedValue('OK'),
        ping: jest.fn().mockResolvedValue('PONG'),
        isOpen: true,
        isReady: true
    };
    mockRedis.get.mockImplementation((key) => {
        if (key.includes('cache-hit')) {
            return Promise.resolve(JSON.stringify(mockCacheEntries.hit));
        }
        return Promise.resolve(null);
    });
    mockRedis.exists.mockImplementation((key) => {
        if (key.includes('cache-hit')) {
            return Promise.resolve(1);
        }
        return Promise.resolve(0);
    });
    return mockRedis;
};
exports.createMockRedisClient = createMockRedisClient;
const setupEnvironmentMocks = () => {
    process.env.AWS_REGION = 'us-east-1';
    process.env.S3_BUCKET_NAME = 'test-tts-bucket';
    process.env.REDIS_HOST = 'localhost';
    process.env.REDIS_PORT = '6379';
    process.env.CLOUDFRONT_DOMAIN = 'test-cdn.cloudfront.net';
    process.env.LOG_LEVEL = 'error';
};
exports.setupEnvironmentMocks = setupEnvironmentMocks;
const createPerformanceTimer = () => {
    const start = Date.now();
    return {
        elapsed: () => Date.now() - start,
        stop: () => Date.now() - start
    };
};
exports.createPerformanceTimer = createPerformanceTimer;
const createMockAPIGatewayEvent = (body, headers = {}) => ({
    httpMethod: 'POST',
    path: '/synthesize',
    headers: {
        'Content-Type': 'application/json',
        'x-api-key': 'test-api-key',
        ...headers
    },
    body: JSON.stringify(body),
    isBase64Encoded: false,
    requestContext: {
        requestId: 'test-request-id',
        stage: 'test',
        httpMethod: 'POST',
        path: '/synthesize',
        accountId: '123456789012',
        apiId: 'test-api-id',
        identity: {
            sourceIp: '127.0.0.1',
            userAgent: 'test-agent'
        }
    },
    pathParameters: null,
    queryStringParameters: null,
    multiValueHeaders: {},
    multiValueQueryStringParameters: null,
    stageVariables: null
});
exports.createMockAPIGatewayEvent = createMockAPIGatewayEvent;
const createMockLambdaContext = () => ({
    callbackWaitsForEmptyEventLoop: false,
    functionName: 'test-tts-function',
    functionVersion: '$LATEST',
    invokedFunctionArn: 'arn:aws:lambda:us-east-1:123456789012:function:test-tts-function',
    memoryLimitInMB: '512',
    awsRequestId: 'test-aws-request-id',
    logGroupName: '/aws/lambda/test-tts-function',
    logStreamName: '2024/01/01/[$LATEST]test-stream',
    getRemainingTimeInMillis: () => 30000,
    done: jest.fn(),
    fail: jest.fn(),
    succeed: jest.fn()
});
exports.createMockLambdaContext = createMockLambdaContext;
const cleanupMocks = () => {
    exports.pollyMock.reset();
    exports.s3Mock.reset();
    jest.clearAllMocks();
};
exports.cleanupMocks = cleanupMocks;
//# sourceMappingURL=mocks.js.map