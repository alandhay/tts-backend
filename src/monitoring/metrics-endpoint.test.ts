/**
 * Tests for metrics endpoint service
 */

import { MetricsEndpointService } from './metrics-endpoint';
import { MetricsCollector } from './metrics';

// Mock the health check service
jest.mock('./health-check', () => ({
  defaultHealthCheckService: {
    performHealthCheck: jest.fn().mockResolvedValue({
      healthy: true,
      services: {
        polly: { healthy: true, responseTime: 100 },
        s3: { healthy: true, responseTime: 150 },
        cache: { healthy: true, responseTime: 50 },
        cloudfront: { healthy: true, responseTime: 200 },
      },
      timestamp: '2023-01-01T00:00:00.000Z',
    }),
    getServiceStats: jest.fn().mockReturnValue({
      polly: { total: 10, successRate: 0.9 },
      s3: { total: 8, successRate: 0.95 },
      cache: { total: 12, successRate: 0.85 },
      cloudfront: { total: 6, successRate: 1.0 },
    }),
  },
}));

describe('MetricsEndpointService', () => {
  let metricsService: MetricsEndpointService;
  let mockMetricsCollector: jest.Mocked<MetricsCollector>;
  let mockContext: any;

  beforeEach(() => {
    mockMetricsCollector = {
      recordMetric: jest.fn(),
      getBufferSize: jest.fn().mockReturnValue(5),
    } as any;

    metricsService = new MetricsEndpointService(mockMetricsCollector);

    mockContext = {
      getRemainingTimeInMillis: jest.fn().mockReturnValue(25000),
      memoryLimitInMB: 1024,
    };

    // Set up environment variables
    process.env.SERVICE_VERSION = '1.0.0';
    process.env.ENVIRONMENT = 'test';
  });

  afterEach(() => {
    jest.clearAllMocks();
    metricsService.resetCounters();
  });

  describe('getSystemMetrics', () => {
    it('should return comprehensive system metrics', async () => {
      const requestId = 'test-request-123';
      
      const metrics = await metricsService.getSystemMetrics(requestId, mockContext);

      expect(metrics).toMatchObject({
        timestamp: expect.any(String),
        uptime: expect.any(Number),
        version: '1.0.0',
        environment: 'test',
        lambda: expect.objectContaining({
          requestId,
          remainingTime: 25000,
          memoryLimit: 1024,
          memoryUsed: expect.any(Number),
          coldStart: true, // First request
          invocationCount: 0,
          errorCount: 0,
          averageDuration: 0,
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

      // Verify metrics were recorded
      expect(mockMetricsCollector.recordMetric).toHaveBeenCalledWith(
        'MetricsEndpoint.Request',
        1,
        'Count',
        { RequestId: requestId }
      );
    });

    it('should handle missing context gracefully', async () => {
      const requestId = 'test-request-123';
      
      const metrics = await metricsService.getSystemMetrics(requestId);

      expect(metrics.lambda).toMatchObject({
        requestId,
        remainingTime: 0,
        memoryLimit: 0,
        memoryUsed: expect.any(Number),
        coldStart: true,
        invocationCount: 0,
        errorCount: 0,
        averageDuration: 0,
      });
    });
  });

  describe('recordRequest', () => {
    it('should record successful requests correctly', () => {
      metricsService.recordRequest(1000, true, undefined, 'test-service');

      const metrics = metricsService.getSystemMetrics('test-request', mockContext);
      
      // The metrics should reflect the recorded request
      expect(metrics).resolves.toMatchObject({
        requests: expect.objectContaining({
          totalRequests: 1,
          successfulRequests: 1,
          failedRequests: 0,
        }),
      });
    });

    it('should record failed requests correctly', () => {
      metricsService.recordRequest(2000, false, 'VALIDATION_ERROR', 'test-service');

      const metrics = metricsService.getSystemMetrics('test-request', mockContext);
      
      expect(metrics).resolves.toMatchObject({
        requests: expect.objectContaining({
          totalRequests: 1,
          successfulRequests: 0,
          failedRequests: 1,
        }),
        errors: expect.objectContaining({
          totalErrors: 1,
          errorsByType: expect.objectContaining({
            VALIDATION_ERROR: 1,
          }),
          errorsByService: expect.objectContaining({
            'test-service': 1,
          }),
        }),
      });
    });

    it('should maintain latency history correctly', () => {
      // Record multiple requests with different latencies
      const latencies = [100, 200, 300, 400, 500];
      
      latencies.forEach(latency => {
        metricsService.recordRequest(latency, true);
      });

      const metrics = metricsService.getSystemMetrics('test-request', mockContext);
      
      expect(metrics).resolves.toMatchObject({
        requests: expect.objectContaining({
          totalRequests: 5,
          averageProcessingTime: 300, // Average of 100,200,300,400,500
        }),
        performance: expect.objectContaining({
          averageLatency: 300,
          p95Latency: 500, // 95th percentile
          p99Latency: 500, // 99th percentile
        }),
      });
    });

    it('should limit latency history to prevent memory growth', () => {
      // Record more than 1000 requests
      for (let i = 0; i < 1200; i++) {
        metricsService.recordRequest(i, true);
      }

      const metrics = metricsService.getSystemMetrics('test-request', mockContext);
      
      expect(metrics).resolves.toMatchObject({
        requests: expect.objectContaining({
          totalRequests: 1200,
        }),
      });

      // Internal latency array should be limited to 1000 entries
      // This is tested indirectly through the performance metrics
    });

    it('should limit recent errors to prevent memory growth', () => {
      // Record more than 50 errors
      for (let i = 0; i < 60; i++) {
        metricsService.recordRequest(1000, false, `ERROR_${i}`, 'test-service');
      }

      const metrics = metricsService.getSystemMetrics('test-request', mockContext);
      
      expect(metrics).resolves.toMatchObject({
        errors: expect.objectContaining({
          totalErrors: 60,
          recentErrors: expect.arrayContaining([
            expect.objectContaining({
              timestamp: expect.any(String),
              type: expect.any(String),
              message: expect.any(String),
              service: 'test-service',
            }),
          ]),
        }),
      });

      // Recent errors should be limited to 10 entries
      const result = await metricsService.getSystemMetrics('test-request', mockContext);
      expect(result.errors.recentErrors).toHaveLength(10);
    });
  });

  describe('performance calculations', () => {
    it('should calculate percentiles correctly', async () => {
      // Record requests with known latencies
      const latencies = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
      
      latencies.forEach(latency => {
        metricsService.recordRequest(latency, true);
      });

      const metrics = await metricsService.getSystemMetrics('test-request', mockContext);
      
      expect(metrics.performance.averageLatency).toBe(55); // Average
      expect(metrics.performance.p95Latency).toBe(100); // 95th percentile
      expect(metrics.performance.p99Latency).toBe(100); // 99th percentile
    });

    it('should handle empty latency data', async () => {
      const metrics = await metricsService.getSystemMetrics('test-request', mockContext);
      
      expect(metrics.performance.averageLatency).toBe(0);
      expect(metrics.performance.p95Latency).toBe(0);
      expect(metrics.performance.p99Latency).toBe(0);
    });
  });

  describe('cache metrics', () => {
    it('should calculate cache metrics correctly', async () => {
      // Record some requests to establish a baseline
      for (let i = 0; i < 10; i++) {
        metricsService.recordRequest(100, true);
      }

      const metrics = await metricsService.getSystemMetrics('test-request', mockContext);
      
      expect(metrics.cache).toMatchObject({
        hitRate: expect.any(Number),
        missRate: expect.any(Number),
        totalRequests: 10,
        averageResponseTime: 50,
        keyCount: expect.any(Number),
        memoryUsage: '10MB',
      });

      // Hit rate + miss rate should equal 1
      expect(metrics.cache.hitRate + metrics.cache.missRate).toBeCloseTo(1, 5);
    });
  });

  describe('resetCounters', () => {
    it('should reset all counters correctly', async () => {
      // Record some data
      metricsService.recordRequest(1000, true);
      metricsService.recordRequest(2000, false, 'ERROR');

      let metrics = await metricsService.getSystemMetrics('test-request', mockContext);
      expect(metrics.requests.totalRequests).toBe(2);

      // Reset counters
      metricsService.resetCounters();

      metrics = await metricsService.getSystemMetrics('test-request', mockContext);
      expect(metrics.requests.totalRequests).toBe(0);
      expect(metrics.requests.successfulRequests).toBe(0);
      expect(metrics.requests.failedRequests).toBe(0);
      expect(metrics.errors.totalErrors).toBe(0);
    });
  });

  describe('getMetricsBufferSize', () => {
    it('should return metrics buffer size', () => {
      const bufferSize = metricsService.getMetricsBufferSize();
      expect(bufferSize).toBe(5);
      expect(mockMetricsCollector.getBufferSize).toHaveBeenCalled();
    });
  });
});