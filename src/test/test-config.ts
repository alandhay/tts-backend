/**
 * Test configuration for different test environments
 */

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

export const testConfigs: Record<string, TestConfig> = {
  unit: {
    timeouts: {
      unit: 5000,
      integration: 10000,
      e2e: 15000,
      performance: 30000
    },
    performance: {
      maxLatency: 2000,
      maxMemoryUsage: 50 * 1024 * 1024, // 50MB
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
      maxMemoryUsage: 100 * 1024 * 1024, // 100MB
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
      maxMemoryUsage: 200 * 1024 * 1024, // 200MB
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
      performance: 120000 // 2 minutes for performance tests
    },
    performance: {
      maxLatency: 2000, // Strict requirement for performance tests
      maxMemoryUsage: 500 * 1024 * 1024, // 500MB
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
      maxTextLength: 3000, // Limit for performance tests
      supportedFormats: ['mp3', 'wav', 'ogg'],
      supportedQualities: ['8kHz', '16kHz', '22kHz', '44kHz']
    }
  }
};

export function getTestConfig(environment: string = 'unit'): TestConfig {
  return testConfigs[environment] || testConfigs.unit;
}

export function setTestEnvironment(config: TestConfig): void {
  // Set environment variables based on config
  process.env.AWS_REGION = config.aws.region;
  process.env.S3_BUCKET_NAME = config.aws.bucketName;
  process.env.CLOUDFRONT_DOMAIN = config.aws.cloudfrontDomain;
  process.env.REDIS_HOST = config.redis.host;
  process.env.REDIS_PORT = config.redis.port.toString();
  process.env.CACHE_TTL = config.redis.ttl.toString();
  process.env.MAX_TEXT_LENGTH = config.api.maxTextLength.toString();
}

// Test utilities
export const testUtils = {
  /**
   * Wait for a specified amount of time
   */
  wait: (ms: number): Promise<void> => new Promise(resolve => setTimeout(resolve, ms)),

  /**
   * Retry a function with exponential backoff
   */
  retry: async <T>(
    fn: () => Promise<T>,
    maxAttempts: number = 3,
    baseDelay: number = 1000
  ): Promise<T> => {
    let lastError: Error;
    
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        return await fn();
      } catch (error) {
        lastError = error as Error;
        
        if (attempt === maxAttempts) {
          throw lastError;
        }
        
        const delay = baseDelay * Math.pow(2, attempt - 1);
        await testUtils.wait(delay);
      }
    }
    
    throw lastError!;
  },

  /**
   * Generate random test data
   */
  randomString: (length: number = 10): string => {
    const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let result = '';
    for (let i = 0; i < length; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  },

  /**
   * Generate random number within range
   */
  randomNumber: (min: number, max: number): number => {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  },

  /**
   * Measure execution time of a function
   */
  measureTime: async <T>(fn: () => Promise<T>): Promise<{ result: T; duration: number }> => {
    const start = Date.now();
    const result = await fn();
    const duration = Date.now() - start;
    return { result, duration };
  },

  /**
   * Check if a value is within a percentage range of expected
   */
  isWithinPercentage: (actual: number, expected: number, percentage: number): boolean => {
    const tolerance = expected * (percentage / 100);
    return Math.abs(actual - expected) <= tolerance;
  }
};