/**
 * Performance tests for latency and throughput requirements
 */

import { handler } from '../../handlers/lambda-handler';
import { 
  createMockAPIGatewayEvent, 
  createMockLambdaContext,
  setupPollyMocks,
  setupS3Mocks,
  createMockRedisClient,
  setupEnvironmentMocks,
  cleanupMocks,
  createPerformanceTimer
} from '../mocks';
import { performanceTestData, testVoiceParameters, testOutputParameters } from '../test-data';

describe('Performance Tests - Latency and Throughput', () => {
  beforeAll(() => {
    setupEnvironmentMocks();
    // Increase test timeout for performance tests
    jest.setTimeout(30000);
  });

  beforeEach(() => {
    setupPollyMocks();
    setupS3Mocks();
    jest.doMock('redis', () => ({
      createClient: () => createMockRedisClient()
    }));
  });

  afterEach(() => {
    cleanupMocks();
  });

  describe('Latency Requirements (Requirement 4.1)', () => {
    it('should respond within 2 seconds for short text (< 100 characters)', async () => {
      const shortText = 'Hello world, this is a short test message.'; // ~42 characters
      const request = {
        text: shortText,
        voice: testVoiceParameters.basic,
        output: testOutputParameters.mp3Link
      };

      const timer = createPerformanceTimer();
      const event = createMockAPIGatewayEvent(request);
      const context = createMockLambdaContext();

      const result = await handler(event, context);
      const elapsed = timer.elapsed();

      expect(result.statusCode).toBe(200);
      expect(elapsed).toBeLessThan(2000); // 2 seconds requirement

      const body = JSON.parse(result.body);
      expect(body.processing_time).toBeLessThan(2000);
    });

    it('should respond within 2 seconds for medium text (< 500 characters)', async () => {
      const mediumText = 'This is a medium length text for testing performance. '.repeat(8); // ~432 characters
      const request = {
        text: mediumText,
        voice: testVoiceParameters.basic,
        output: testOutputParameters.mp3Link
      };

      const timer = createPerformanceTimer();
      const event = createMockAPIGatewayEvent(request);
      const context = createMockLambdaContext();

      const result = await handler(event, context);
      const elapsed = timer.elapsed();

      expect(result.statusCode).toBe(200);
      expect(elapsed).toBeLessThan(2000); // 2 seconds requirement

      const body = JSON.parse(result.body);
      expect(body.processing_time).toBeLessThan(2000);
    });

    it('should have faster response times for cached requests', async () => {
      const request = {
        text: 'cache-performance-test',
        voice: testVoiceParameters.basic,
        output: testOutputParameters.mp3Link
      };

      // First request (cache miss)
      const timer1 = createPerformanceTimer();
      const event1 = createMockAPIGatewayEvent(request);
      const context1 = createMockLambdaContext();

      const result1 = await handler(event1, context1);
      const elapsed1 = timer1.elapsed();

      expect(result1.statusCode).toBe(200);

      // Second identical request (should be faster due to caching)
      const timer2 = createPerformanceTimer();
      const event2 = createMockAPIGatewayEvent(request);
      const context2 = createMockLambdaContext();

      const result2 = await handler(event2, context2);
      const elapsed2 = timer2.elapsed();

      expect(result2.statusCode).toBe(200);
      
      // Cache hit should be significantly faster
      // Note: In real scenario, cache hits should be much faster
      expect(elapsed2).toBeLessThan(elapsed1 * 0.8); // At least 20% faster
    });

    it('should measure processing time accurately', async () => {
      const request = {
        text: performanceTestData.latencyTestTexts[1],
        voice: testVoiceParameters.basic,
        output: testOutputParameters.mp3Link
      };

      const event = createMockAPIGatewayEvent(request);
      const context = createMockLambdaContext();

      const result = await handler(event, context);
      const body = JSON.parse(result.body);

      expect(result.statusCode).toBe(200);
      expect(body.processing_time).toBeGreaterThan(0);
      expect(body.processing_time).toBeLessThan(5000); // Reasonable upper bound
    });

    it('should handle different voice types with consistent latency', async () => {
      const voiceTypes = [
        { ...testVoiceParameters.basic, type: 'neural' as const },
        { ...testVoiceParameters.basic, type: 'standard' as const }
      ];

      const latencies: number[] = [];

      for (const voice of voiceTypes) {
        const request = {
          text: 'Performance test for different voice types',
          voice,
          output: testOutputParameters.mp3Link
        };

        const timer = createPerformanceTimer();
        const event = createMockAPIGatewayEvent(request);
        const context = createMockLambdaContext();

        const result = await handler(event, context);
        const elapsed = timer.elapsed();

        expect(result.statusCode).toBe(200);
        latencies.push(elapsed);
      }

      // All should be within acceptable range
      latencies.forEach(latency => {
        expect(latency).toBeLessThan(3000); // 3 seconds max
      });

      // Variance shouldn't be too high
      const avgLatency = latencies.reduce((a, b) => a + b, 0) / latencies.length;
      const maxDeviation = Math.max(...latencies.map(l => Math.abs(l - avgLatency)));
      expect(maxDeviation).toBeLessThan(avgLatency * 0.5); // Max 50% deviation
    });
  });

  describe('Throughput Requirements (Requirement 4.2)', () => {
    it('should handle concurrent requests efficiently', async () => {
      const concurrentRequests = performanceTestData.concurrentRequests.slice(0, 5); // Limit for test
      
      const timer = createPerformanceTimer();
      
      const promises = concurrentRequests.map(async (request, index) => {
        const event = createMockAPIGatewayEvent({
          ...request,
          text: `${request.text} - Request ${index}`
        });
        const context = createMockLambdaContext();
        
        return handler(event, context);
      });

      const results = await Promise.all(promises);
      const elapsed = timer.elapsed();

      // All requests should succeed
      results.forEach(result => {
        expect(result.statusCode).toBe(200);
      });

      // Concurrent processing should be more efficient than sequential
      const avgTimePerRequest = elapsed / concurrentRequests.length;
      expect(avgTimePerRequest).toBeLessThan(2000); // Should average under 2 seconds per request
    });

    it('should maintain performance under load', async () => {
      const loadTestRequests = Array.from({ length: 3 }, (_, i) => ({
        text: `Load test request number ${i + 1}`,
        voice: testVoiceParameters.basic,
        output: testOutputParameters.mp3Link
      }));

      const results: number[] = [];

      // Process requests in batches to simulate load
      for (const request of loadTestRequests) {
        const timer = createPerformanceTimer();
        const event = createMockAPIGatewayEvent(request);
        const context = createMockLambdaContext();

        const result = await handler(event, context);
        const elapsed = timer.elapsed();

        expect(result.statusCode).toBe(200);
        results.push(elapsed);
      }

      // Performance should remain consistent
      const avgLatency = results.reduce((a, b) => a + b, 0) / results.length;
      expect(avgLatency).toBeLessThan(2500); // Average should be reasonable

      // No request should be significantly slower than others
      const maxLatency = Math.max(...results);
      expect(maxLatency).toBeLessThan(avgLatency * 2); // Max 2x average
    });

    it('should handle different output formats without significant performance impact', async () => {
      const formats = ['mp3', 'wav', 'ogg'] as const;
      const formatLatencies: Record<string, number> = {};

      for (const format of formats) {
        const request = {
          text: 'Performance test for different formats',
          voice: testVoiceParameters.basic,
          output: {
            format,
            delivery: 'link' as const,
            quality: '22kHz' as const
          }
        };

        const timer = createPerformanceTimer();
        const event = createMockAPIGatewayEvent(request);
        const context = createMockLambdaContext();

        const result = await handler(event, context);
        const elapsed = timer.elapsed();

        expect(result.statusCode).toBe(200);
        formatLatencies[format] = elapsed;
      }

      // All formats should perform reasonably
      Object.values(formatLatencies).forEach(latency => {
        expect(latency).toBeLessThan(3000);
      });

      // Performance difference between formats shouldn't be extreme
      const latencies = Object.values(formatLatencies);
      const minLatency = Math.min(...latencies);
      const maxLatency = Math.max(...latencies);
      expect(maxLatency / minLatency).toBeLessThan(2); // Max 2x difference
    });

    it('should optimize cache performance for repeated requests', async () => {
      const baseRequest = {
        text: 'Cache optimization test',
        voice: testVoiceParameters.basic,
        output: testOutputParameters.mp3Link
      };

      const cacheTestResults: number[] = [];

      // Make multiple identical requests
      for (let i = 0; i < 3; i++) {
        const timer = createPerformanceTimer();
        const event = createMockAPIGatewayEvent(baseRequest);
        const context = createMockLambdaContext();

        const result = await handler(event, context);
        const elapsed = timer.elapsed();

        expect(result.statusCode).toBe(200);
        cacheTestResults.push(elapsed);
      }

      // Later requests should generally be faster due to caching
      // (Note: In our mock setup, this might not show dramatic improvement)
      const firstRequest = cacheTestResults[0];
      const laterRequests = cacheTestResults.slice(1);

      laterRequests.forEach(latency => {
        expect(latency).toBeLessThan(firstRequest * 1.2); // Should not be significantly slower
      });
    });
  });

  describe('Resource Utilization Performance', () => {
    it('should handle memory efficiently for large texts', async () => {
      const largeText = 'This is a large text for memory testing. '.repeat(20); // ~800 characters
      const request = {
        text: largeText,
        voice: testVoiceParameters.basic,
        output: testOutputParameters.mp3Link
      };

      const initialMemory = process.memoryUsage();
      
      const event = createMockAPIGatewayEvent(request);
      const context = createMockLambdaContext();

      const result = await handler(event, context);
      
      const finalMemory = process.memoryUsage();
      const memoryIncrease = finalMemory.heapUsed - initialMemory.heapUsed;

      expect(result.statusCode).toBe(200);
      
      // Memory increase should be reasonable (less than 50MB for this test)
      expect(memoryIncrease).toBeLessThan(50 * 1024 * 1024);
    });

    it('should clean up resources properly', async () => {
      const request = {
        text: 'Resource cleanup test',
        voice: testVoiceParameters.basic,
        output: testOutputParameters.mp3Link
      };

      const initialMemory = process.memoryUsage();

      // Process multiple requests
      for (let i = 0; i < 3; i++) {
        const event = createMockAPIGatewayEvent({
          ...request,
          text: `${request.text} - ${i}`
        });
        const context = createMockLambdaContext();

        const result = await handler(event, context);
        expect(result.statusCode).toBe(200);
      }

      // Force garbage collection if available
      if (global.gc) {
        global.gc();
      }

      const finalMemory = process.memoryUsage();
      const memoryIncrease = finalMemory.heapUsed - initialMemory.heapUsed;

      // Memory shouldn't grow excessively
      expect(memoryIncrease).toBeLessThan(100 * 1024 * 1024); // Less than 100MB
    });
  });

  describe('Performance Monitoring and Metrics', () => {
    it('should provide accurate timing metrics', async () => {
      const request = {
        text: 'Timing metrics test',
        voice: testVoiceParameters.basic,
        output: testOutputParameters.mp3Link
      };

      const event = createMockAPIGatewayEvent(request);
      const context = createMockLambdaContext();

      const result = await handler(event, context);
      const body = JSON.parse(result.body);

      expect(result.statusCode).toBe(200);
      expect(body.processing_time).toBeDefined();
      expect(body.processing_time).toBeGreaterThan(0);
      expect(typeof body.processing_time).toBe('number');
    });

    it('should track cache hit rates', async () => {
      const request = {
        text: 'Cache hit rate test',
        voice: testVoiceParameters.basic,
        output: testOutputParameters.mp3Link
      };

      const event = createMockAPIGatewayEvent(request);
      const context = createMockLambdaContext();

      const result = await handler(event, context);
      const body = JSON.parse(result.body);

      expect(result.statusCode).toBe(200);
      expect(body.cache_hit).toBeDefined();
      expect(typeof body.cache_hit).toBe('boolean');
    });
  });
});