export interface TestConfig {
    timeouts: {
        unit: number;
        integration: number;
        e2e: number;
        performance: number;
    };
    performance: {
        maxLatency: number;
        maxMemoryUsage: number;
        concurrentRequests: number;
    };
    aws: {
        region: string;
        bucketName: string;
        cloudfrontDomain: string;
    };
    redis: {
        host: string;
        port: number;
        ttl: number;
    };
    api: {
        maxTextLength: number;
        supportedFormats: string[];
        supportedQualities: string[];
    };
}
export declare const testConfigs: Record<string, TestConfig>;
export declare function getTestConfig(environment?: string): TestConfig;
export declare function setTestEnvironment(config: TestConfig): void;
export declare const testUtils: {
    wait: (ms: number) => Promise<void>;
    retry: <T>(fn: () => Promise<T>, maxAttempts?: number, baseDelay?: number) => Promise<T>;
    randomString: (length?: number) => string;
    randomNumber: (min: number, max: number) => number;
    measureTime: <T>(fn: () => Promise<T>) => Promise<{
        result: T;
        duration: number;
    }>;
    isWithinPercentage: (actual: number, expected: number, percentage: number) => boolean;
};
//# sourceMappingURL=test-config.d.ts.map