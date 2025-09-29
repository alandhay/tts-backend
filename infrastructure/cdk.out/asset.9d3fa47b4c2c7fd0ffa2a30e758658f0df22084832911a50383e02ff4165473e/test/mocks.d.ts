export declare const pollyMock: import("aws-sdk-client-mock").AwsStub<import("@aws-sdk/client-polly").ServiceInputTypes, import("@aws-sdk/client-polly").ServiceOutputTypes, import("@aws-sdk/client-polly").PollyClientResolvedConfig>;
export declare const setupPollyMocks: () => void;
export declare const s3Mock: import("aws-sdk-client-mock").AwsStub<import("@aws-sdk/client-s3").ServiceInputTypes, import("@aws-sdk/client-s3").ServiceOutputTypes, import("@aws-sdk/client-s3").S3ClientResolvedConfig>;
export declare const setupS3Mocks: () => void;
export declare const createMockRedisClient: () => {
    connect: jest.Mock<any, any, any>;
    disconnect: jest.Mock<any, any, any>;
    get: jest.Mock<any, any, any>;
    set: jest.Mock<any, any, any>;
    del: jest.Mock<any, any, any>;
    exists: jest.Mock<any, any, any>;
    expire: jest.Mock<any, any, any>;
    flushall: jest.Mock<any, any, any>;
    ping: jest.Mock<any, any, any>;
    isOpen: boolean;
    isReady: boolean;
};
export declare const setupEnvironmentMocks: () => void;
export declare const createPerformanceTimer: () => {
    elapsed: () => number;
    stop: () => number;
};
export declare const createMockAPIGatewayEvent: (body: any, headers?: Record<string, string>) => {
    httpMethod: string;
    path: string;
    headers: {
        'Content-Type': string;
        'x-api-key': string;
    };
    body: string;
    isBase64Encoded: boolean;
    requestContext: {
        requestId: string;
        stage: string;
        httpMethod: string;
        path: string;
        accountId: string;
        apiId: string;
        identity: {
            sourceIp: string;
            userAgent: string;
        };
    };
    pathParameters: null;
    queryStringParameters: null;
    multiValueHeaders: {};
    multiValueQueryStringParameters: null;
    stageVariables: null;
};
export declare const createMockLambdaContext: () => {
    callbackWaitsForEmptyEventLoop: boolean;
    functionName: string;
    functionVersion: string;
    invokedFunctionArn: string;
    memoryLimitInMB: string;
    awsRequestId: string;
    logGroupName: string;
    logStreamName: string;
    getRemainingTimeInMillis: () => number;
    done: jest.Mock<any, any, any>;
    fail: jest.Mock<any, any, any>;
    succeed: jest.Mock<any, any, any>;
};
export declare const cleanupMocks: () => void;
//# sourceMappingURL=mocks.d.ts.map