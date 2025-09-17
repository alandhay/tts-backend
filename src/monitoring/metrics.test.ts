/**
 * Unit tests for metrics collection system
 */

import {
  MetricsCollector,
  PerformanceMonitor,
  MetricsUtils,
  PerformanceMetrics,
  ServiceHealthMetrics,
  ErrorMetrics,
} from './metrics';

// Mock AWS SDK - CloudWatch not available in current setup

// Mock logger
jest.mock('./logger', () => ({
  logger: {
    debug: jest.fn(),
    error: jest.fn(),
  },
}));

describe('MetricsCollector', () => {
  let metricsCollector: MetricsCollector;
  let mockCloudWatchClient: any;

  beforeEach(() => {
    jest.clearAllMocks();
    
    metricsCollector = new MetricsCollector({
      namespace: 'Test/Metrics',
      region: 'us-east-1',
      enableCloudWatch: false, // Disable for most tests
      flushIntervalMs: 1000,
    });

    const { CloudWatchClient } = require('@aws-sdk/client-cloudwatch');
    mockCloudWatchClient = {
      send: jest.fn().mockResolvedValue({}),
    };
    CloudWatchClient.mockImplementation(() => mockCloudWatchClient);
  });

  afterEach(async () => {
    await metricsCollector.cleanup();
  });

  describe('recordMetric', () => {
    it('should record basic metric', async () => {
      await metricsCollector.recordMetric('TestMetric', 100, 'Count');

      expect(metricsCollector.getBufferSize()).toBe(1);
    });

    it('should record metric with dimensions', async () => {
      const dimensions = { Service: 'TTS', Operation: 'Synthesis' };
      await metricsCollector.recordMetric('TestMetric', 100, 'Milliseconds', dimensions, 'req-123');

      expect(metricsCollector.getBufferSize()).toBe(1);
    });

    it('should flush buffer when it reaches capacity', async () => {
      // Record 20 metrics to trigger flush
      for (let i = 0; i < 20; i++) {
        await metricsCollector.recordMetric(`TestMetric${i}`, i, 'Count');
      }

      // Buffer should be empty after auto-flush
      expect(metricsCollector.getBufferSize()).toBe(0);
    });
  });

  describe('recordPerformanceMetrics', () => {
    it('should record all performance metrics', async () => {
      const metrics: PerformanceMetrics = {
        requestDuration: 1500,
        cacheCheckDuration: 50,
        pollyDuration: 1200,
        s3UploadDuration: 200,
        totalProcessingTime: 1450,
        cacheHit: true,
        audioSize: 50000,
        textLength: 100,
        requestId: 'req-123',
      };

      await metricsCollector.recordPerformanceMetrics(metrics);

      // Should record multiple metrics
      expect(metricsCollector.getBufferSize()).toBeGreaterThan(5);
    });

    it('should record cache hit metrics', async () => {
      const metrics: PerformanceMetrics = {
        requestDuration: 100,
        totalProcessingTime: 100,
        cacheHit: true,
        textLength: 50,
        requestId: 'req-123',
      };

      await metricsCollector.recordPerformanceMetrics(metrics);

      expect(metricsCollector.getBufferSize()).toBeGreaterThan(0);
    });

    it('should record cache miss metrics', async () => {
      const metrics: PerformanceMetrics = {
        requestDuration: 1500,
        totalProcessingTime: 1500,
        cacheHit: false,
        textLength: 100,
        requestId: 'req-123',
      };

      await metricsCollector.recordPerformanceMetrics(metrics);

      expect(metricsCollector.getBufferSize()).toBeGreaterThan(0);
    });
  });

  describe('recordErrorMetrics', () => {
    it('should record error metrics with dimensions', async () => {
      const errorMetrics: ErrorMetrics = {
        errorCode: 'VALIDATION_ERROR',
        errorType: 'ClientError',
        count: 1,
        service: 'TTS',
        operation: 'ProcessRequest',
        timestamp: new Date(),
      };

      await metricsCollector.recordErrorMetrics(errorMetrics);

      expect(metricsCollector.getBufferSize()).toBeGreaterThan(0);
    });

    it('should record error metrics without optional fields', async () => {
      const errorMetrics: ErrorMetrics = {
        errorCode: 'INTERNAL_ERROR',
        errorType: 'ServerError',
        count: 1,
        timestamp: new Date(),
      };

      await metricsCollector.recordErrorMetrics(errorMetrics);

      expect(metricsCollector.getBufferSize()).toBeGreaterThan(0);
    });
  });

  describe('recordServiceHealthMetrics', () => {
    it('should record service health metrics', async () => {
      const healthMetrics: ServiceHealthMetrics = {
        service: 'Polly',
        healthy: true,
        responseTime: 150,
        lastCheck: new Date(),
        errorCount: 0,
        successCount: 10,
      };

      await metricsCollector.recordServiceHealthMetrics(healthMetrics);

      expect(metricsCollector.getBufferSize()).toBeGreaterThan(0);
    });

    it('should record unhealthy service metrics', async () => {
      const healthMetrics: ServiceHealthMetrics = {
        service: 'S3',
        healthy: false,
        responseTime: 5000,
        lastCheck: new Date(),
        errorCount: 5,
        successCount: 0,
      };

      await metricsCollector.recordServiceHealthMetrics(healthMetrics);

      expect(metricsCollector.getBufferSize()).toBeGreaterThan(0);
    });
  });

  describe('recordThroughputMetrics', () => {
    it('should record throughput metrics', async () => {
      await metricsCollector.recordThroughputMetrics(10.5, 5, 3);

      expect(metricsCollector.getBufferSize()).toBe(3);
    });

    it('should record throughput metrics without queue length', async () => {
      await metricsCollector.recordThroughputMetrics(15.2, 8);

      expect(metricsCollector.getBufferSize()).toBe(2);
    });
  });

  describe('CloudWatch integration', () => {
    it('should send metrics to CloudWatch when enabled', async () => {
      const cloudWatchCollector = new MetricsCollector({
        namespace: 'Test/Metrics',
        enableCloudWatch: true,
        flushIntervalMs: 100,
      });

      await cloudWatchCollector.recordMetric('TestMetric', 100, 'Count');
      await cloudWatchCollector.flushMetrics();

      const { PutMetricDataCommand } = require('@aws-sdk/client-cloudwatch');
      expect(PutMetricDataCommand).toHaveBeenCalled();
      expect(mockCloudWatchClient.send).toHaveBeenCalled();

      await cloudWatchCollector.cleanup();
    });

    it('should handle CloudWatch errors gracefully', async () => {
      mockCloudWatchClient.send.mockRejectedValue(new Error('CloudWatch error'));

      const cloudWatchCollector = new MetricsCollector({
        namespace: 'Test/Metrics',
        enableCloudWatch: true,
      });

      await cloudWatchCollector.recordMetric('TestMetric', 100, 'Count');
      
      // Should not throw error
      await expect(cloudWatchCollector.flushMetrics()).resolves.not.toThrow();

      await cloudWatchCollector.cleanup();
    });

    it('should chunk large metric batches', async () => {
      const cloudWatchCollector = new MetricsCollector({
        namespace: 'Test/Metrics',
        enableCloudWatch: true,
      });

      // Record 25 metrics (more than CloudWatch limit of 20)
      for (let i = 0; i < 25; i++) {
        await cloudWatchCollector.recordMetric(`TestMetric${i}`, i, 'Count');
      }

      await cloudWatchCollector.flushMetrics();

      // Should make multiple calls to CloudWatch
      expect(mockCloudWatchClient.send).toHaveBeenCalledTimes(2);

      await cloudWatchCollector.cleanup();
    });
  });

  describe('buffer management', () => {
    it('should clear buffer after flush', async () => {
      await metricsCollector.recordMetric('TestMetric', 100, 'Count');
      expect(metricsCollector.getBufferSize()).toBe(1);

      await metricsCollector.flushMetrics();
      expect(metricsCollector.getBufferSize()).toBe(0);
    });

    it('should clear buffer manually', async () => {
      await metricsCollector.recordMetric('TestMetric', 100, 'Count');
      expect(metricsCollector.getBufferSize()).toBe(1);

      metricsCollector.clearBuffer();
      expect(metricsCollector.getBufferSize()).toBe(0);
    });
  });

  describe('cleanup', () => {
    it('should flush metrics and clear interval on cleanup', async () => {
      await metricsCollector.recordMetric('TestMetric', 100, 'Count');
      
      await metricsCollector.cleanup();
      
      expect(metricsCollector.getBufferSize()).toBe(0);
    });
  });
});

describe('PerformanceMonitor', () => {
  let mockMetricsCollector: jest.Mocked<MetricsCollector>;

  beforeEach(() => {
    mockMetricsCollector = {
      recordMetric: jest.fn(),
    } as any;
  });

  it('should track operation performance', async () => {
    const monitor = new PerformanceMonitor('test-operation', 'req-123', mockMetricsCollector);

    await new Promise(resolve => setTimeout(resolve, 50));

    const duration = await monitor.end({ cacheHit: true });

    expect(duration).toBeGreaterThanOrEqual(50);
    expect(mockMetricsCollector.recordMetric).toHaveBeenCalledWith(
      'test-operation.Duration',
      expect.any(Number),
      'Milliseconds',
      { Operation: 'test-operation', cacheHit: true },
      'req-123'
    );
  });

  it('should track checkpoints', async () => {
    const monitor = new PerformanceMonitor('test-operation', 'req-123', mockMetricsCollector);

    await new Promise(resolve => setTimeout(resolve, 20));
    monitor.checkpoint('validation');

    await new Promise(resolve => setTimeout(resolve, 30));
    monitor.checkpoint('processing');

    const duration = await monitor.end();

    expect(duration).toBeGreaterThanOrEqual(50);
    expect(mockMetricsCollector.recordMetric).toHaveBeenCalledWith(
      'test-operation.validation.Duration',
      expect.any(Number),
      'Milliseconds',
      { Operation: 'test-operation', Checkpoint: 'validation' },
      'req-123'
    );
    expect(mockMetricsCollector.recordMetric).toHaveBeenCalledWith(
      'test-operation.processing.Duration',
      expect.any(Number),
      'Milliseconds',
      { Operation: 'test-operation', Checkpoint: 'processing' },
      'req-123'
    );
  });

  it('should get duration from specific checkpoint', async () => {
    const monitor = new PerformanceMonitor('test-operation', 'req-123', mockMetricsCollector);

    await new Promise(resolve => setTimeout(resolve, 20));
    monitor.checkpoint('start');

    await new Promise(resolve => setTimeout(resolve, 30));

    const duration = monitor.getDuration('start');
    expect(duration).toBeGreaterThanOrEqual(30);
    expect(duration).toBeLessThan(50); // Should be less than total duration
  });

  it('should get duration between checkpoints', async () => {
    const monitor = new PerformanceMonitor('test-operation', 'req-123', mockMetricsCollector);

    monitor.checkpoint('start');
    await new Promise(resolve => setTimeout(resolve, 20));
    monitor.checkpoint('middle');
    await new Promise(resolve => setTimeout(resolve, 30));
    monitor.checkpoint('end');

    const duration = monitor.getCheckpointDuration('start', 'middle');
    expect(duration).toBeGreaterThanOrEqual(20);
    expect(duration).toBeLessThan(30);
  });

  it('should throw error for missing checkpoints', () => {
    const monitor = new PerformanceMonitor('test-operation', 'req-123', mockMetricsCollector);

    expect(() => {
      monitor.getCheckpointDuration('missing', 'also-missing');
    }).toThrow('Checkpoint not found: missing');
  });
});

describe('MetricsUtils', () => {
  let mockMetricsCollector: jest.Mocked<MetricsCollector>;

  beforeEach(() => {
    // Mock the default metrics collector
    mockMetricsCollector = {
      recordMetric: jest.fn(),
    } as any;

    // Replace the default metrics collector
    const metricsModule = require('./metrics');
    metricsModule.defaultMetricsCollector = mockMetricsCollector;
  });

  it('should create performance monitor', () => {
    const monitor = MetricsUtils.createPerformanceMonitor('test-op', 'req-123');
    expect(monitor).toBeInstanceOf(PerformanceMonitor);
  });

  it('should record counter metric', async () => {
    await MetricsUtils.recordCounter('TestCounter', 5, { Service: 'TTS' }, 'req-123');

    expect(mockMetricsCollector.recordMetric).toHaveBeenCalledWith(
      'TestCounter',
      5,
      'Count',
      { Service: 'TTS' },
      'req-123'
    );
  });

  it('should record counter metric with default value', async () => {
    await MetricsUtils.recordCounter('TestCounter');

    expect(mockMetricsCollector.recordMetric).toHaveBeenCalledWith(
      'TestCounter',
      1,
      'Count',
      undefined,
      undefined
    );
  });

  it('should record timing metric', async () => {
    await MetricsUtils.recordTiming('TestTiming', 1500, { Operation: 'Synthesis' }, 'req-123');

    expect(mockMetricsCollector.recordMetric).toHaveBeenCalledWith(
      'TestTiming',
      1500,
      'Milliseconds',
      { Operation: 'Synthesis' },
      'req-123'
    );
  });

  it('should record size metric', async () => {
    await MetricsUtils.recordSize('AudioSize', 50000, { Format: 'MP3' }, 'req-123');

    expect(mockMetricsCollector.recordMetric).toHaveBeenCalledWith(
      'AudioSize',
      50000,
      'Bytes',
      { Format: 'MP3' },
      'req-123'
    );
  });
});