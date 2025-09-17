/**
 * Mock services for isolated testing
 */

import { mockClient } from 'aws-sdk-client-mock';
import { PollyClient, SynthesizeSpeechCommand } from '@aws-sdk/client-polly';
import { S3Client, PutObjectCommand, GetObjectCommand } from '@aws-sdk/client-s3';

// Mock data constants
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

// Mock AWS Polly
export const pollyMock = mockClient(PollyClient);

export const setupPollyMocks = () => {
  pollyMock.reset();
  
  // Successful synthesis
  pollyMock.on(SynthesizeSpeechCommand).resolves({
    AudioStream: Buffer.from('mock-audio-data') as any,
    ContentType: 'audio/mpeg',
    RequestCharacters: 100
  });
};

// Mock AWS S3
export const s3Mock = mockClient(S3Client);

export const setupS3Mocks = () => {
  s3Mock.reset();
  
  // Successful upload
  s3Mock.on(PutObjectCommand).resolves({
    ETag: '"mock-etag"'
  });
  
  // Successful download
  s3Mock.on(GetObjectCommand).resolves({
    Body: Buffer.from('mock-audio-data') as any,
    ContentType: 'audio/mpeg',
    ContentLength: 1024
  });
};

// Mock Redis client
export const createMockRedisClient = () => {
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

  // Setup default cache behavior
  mockRedis.get.mockImplementation((key: string) => {
    if (key.includes('cache-hit')) {
      return Promise.resolve(JSON.stringify(mockCacheEntries.hit));
    }
    return Promise.resolve(null);
  });

  mockRedis.exists.mockImplementation((key: string) => {
    if (key.includes('cache-hit')) {
      return Promise.resolve(1);
    }
    return Promise.resolve(0);
  });

  return mockRedis;
};

// Mock environment variables
export const setupEnvironmentMocks = () => {
  process.env.AWS_REGION = 'us-east-1';
  process.env.S3_BUCKET_NAME = 'test-tts-bucket';
  process.env.REDIS_HOST = 'localhost';
  process.env.REDIS_PORT = '6379';
  process.env.CLOUDFRONT_DOMAIN = 'test-cdn.cloudfront.net';
  process.env.LOG_LEVEL = 'error'; // Reduce noise in tests
};

// Mock performance timing
export const createPerformanceTimer = () => {
  const start = Date.now();
  return {
    elapsed: () => Date.now() - start,
    stop: () => Date.now() - start
  };
};

// Mock API Gateway event
export const createMockAPIGatewayEvent = (body: any, headers: Record<string, string> = {}) => ({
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

// Mock Lambda context
export const createMockLambdaContext = () => ({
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

// Cleanup function for tests
export const cleanupMocks = () => {
  pollyMock.reset();
  s3Mock.reset();
  jest.clearAllMocks();
};