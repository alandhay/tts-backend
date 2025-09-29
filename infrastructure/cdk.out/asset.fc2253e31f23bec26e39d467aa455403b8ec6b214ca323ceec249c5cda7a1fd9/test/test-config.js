"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.testUtils = exports.testConfigs = void 0;
exports.getTestConfig = getTestConfig;
exports.setTestEnvironment = setTestEnvironment;
exports.testConfigs = {
    unit: {
        timeouts: {
            unit: 5000,
            integration: 10000,
            e2e: 15000,
            performance: 30000
        },
        performance: {
            maxLatency: 2000,
            maxMemoryUsage: 50 * 1024 * 1024,
            concurrentRequests: 5
        },
        aws: {
            region: 'us-east-1',
            bucketName: 'test-tts-bucket',
            cloudfrontDomain: 'test-cdn.cloudfront.net'
        },
        redis: {
            host: 'localhost',
            port: 6379,
            ttl: 3600
        },
        api: {
            maxTextLength: 3000,
            supportedFormats: ['mp3', 'wav', 'ogg'],
            supportedQualities: ['8kHz', '16kHz', '22kHz', '44kHz']
        }
    },
    integration: {
        timeouts: {
            unit: 5000,
            integration: 15000,
            e2e: 20000,
            performance: 45000
        },
        performance: {
            maxLatency: 3000,
            maxMemoryUsage: 100 * 1024 * 1024,
            concurrentRequests: 10
        },
        aws: {
            region: 'us-east-1',
            bucketName: 'integration-test-tts-bucket',
            cloudfrontDomain: 'integration-test-cdn.cloudfront.net'
        },
        redis: {
            host: 'localhost',
            port: 6379,
            ttl: 1800
        },
        api: {
            maxTextLength: 5000,
            supportedFormats: ['mp3', 'wav', 'ogg'],
            supportedQualities: ['8kHz', '16kHz', '22kHz', '44kHz']
        }
    },
    e2e: {
        timeouts: {
            unit: 5000,
            integration: 15000,
            e2e: 30000,
            performance: 60000
        },
        performance: {
            maxLatency: 5000,
            maxMemoryUsage: 200 * 1024 * 1024,
            concurrentRequests: 20
        },
        aws: {
            region: 'us-east-1',
            bucketName: 'e2e-test-tts-bucket',
            cloudfrontDomain: 'e2e-test-cdn.cloudfront.net'
        },
        redis: {
            host: 'localhost',
            port: 6379,
            ttl: 7200
        },
        api: {
            maxTextLength: 10000,
            supportedFormats: ['mp3', 'wav', 'ogg'],
            supportedQualities: ['8kHz', '16kHz', '22kHz', '44kHz']
        }
    },
    performance: {
        timeouts: {
            unit: 5000,
            integration: 15000,
            e2e: 30000,
            performance: 120000
        },
        performance: {
            maxLatency: 2000,
            maxMemoryUsage: 500 * 1024 * 1024,
            concurrentRequests: 50
        },
        aws: {
            region: 'us-east-1',
            bucketName: 'perf-test-tts-bucket',
            cloudfrontDomain: 'perf-test-cdn.cloudfront.net'
        },
        redis: {
            host: 'localhost',
            port: 6379,
            ttl: 3600
        },
        api: {
            maxTextLength: 3000,
            supportedFormats: ['mp3', 'wav', 'ogg'],
            supportedQualities: ['8kHz', '16kHz', '22kHz', '44kHz']
        }
    }
};
function getTestConfig(environment = 'unit') {
    return exports.testConfigs[environment] || exports.testConfigs.unit;
}
function setTestEnvironment(config) {
    process.env.AWS_REGION = config.aws.region;
    process.env.S3_BUCKET_NAME = config.aws.bucketName;
    process.env.CLOUDFRONT_DOMAIN = config.aws.cloudfrontDomain;
    process.env.REDIS_HOST = config.redis.host;
    process.env.REDIS_PORT = config.redis.port.toString();
    process.env.CACHE_TTL = config.redis.ttl.toString();
    process.env.MAX_TEXT_LENGTH = config.api.maxTextLength.toString();
}
exports.testUtils = {
    wait: (ms) => new Promise(resolve => setTimeout(resolve, ms)),
    retry: async (fn, maxAttempts = 3, baseDelay = 1000) => {
        let lastError;
        for (let attempt = 1; attempt <= maxAttempts; attempt++) {
            try {
                return await fn();
            }
            catch (error) {
                lastError = error;
                if (attempt === maxAttempts) {
                    throw lastError;
                }
                const delay = baseDelay * Math.pow(2, attempt - 1);
                await exports.testUtils.wait(delay);
            }
        }
        throw lastError;
    },
    randomString: (length = 10) => {
        const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
        let result = '';
        for (let i = 0; i < length; i++) {
            result += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return result;
    },
    randomNumber: (min, max) => {
        return Math.floor(Math.random() * (max - min + 1)) + min;
    },
    measureTime: async (fn) => {
        const start = Date.now();
        const result = await fn();
        const duration = Date.now() - start;
        return { result, duration };
    },
    isWithinPercentage: (actual, expected, percentage) => {
        const tolerance = expected * (percentage / 100);
        return Math.abs(actual - expected) <= tolerance;
    }
};
//# sourceMappingURL=test-config.js.map