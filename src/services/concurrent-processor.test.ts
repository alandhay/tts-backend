/**
 * Tests for ConcurrentProcessor
 */

import { ConcurrentProcessor } from './concurrent-processor';
import { TTSPipeline } from './tts-pipeline';
import { MetricsCollector } from '../monitoring/metrics';
import { TTSRequest, TTSResponse } from '../types';

// Mock dependencies
jest.mock('./tts-pipeline');
jest.mock('../monitoring/metrics');

const MockedTTSPipeline = TTSPipeline as jest.MockedClass<typeof TTSPipeline>;
const MockedMetricsCollector = MetricsCollector as jest.MockedClass<typeof MetricsCollector>;

describe('ConcurrentProcessor', () => {
  let processor: ConcurrentProcessor;
  let mockPipeline: jest.Mocked<TTSPipeline>;
  let mockMetrics: jest.Mocked<MetricsCollector>;

  const mockRequest: TTSRequest = {
    text: 'Hello world',
    voice: {
      type: 'neural',
      gender: 'female',
      quality: 'high',
      tone: 'friendly',
      emotion: 'neutral'
    },
    output: {
      format: 'mp3',
      delivery: 'link',
      quality: '22kHz'
    }
  };

  const mockResponse: TTSResponse = {
    success: true,
    audio_url: 'https://example.com/audio.mp3',
    duration: 2.5,
    cache_hit: false,
    processing_time: 1500,
    request_id: 'test-123'
  };

  beforeEach(() => {
    jest.clearAllMocks();
    
    mockPipeline = {
      process: jest.fn().mockResolvedValue(mockResponse),
      cleanup: jest.fn().mockResolvedValue(undefined)
    } as any;

    mockMetrics = {
      recordMetric: jest.fn().mockResolvedValue(undefined),
      recordErrorMetrics: jest.fn().mockResolvedValue(undefined),
      recordThroughputMetrics: jest.fn().mockResolvedValue(undefined),
      cleanup: jest.fn().mockResolvedValue(undefined)
    } as any;

    MockedTTSPipeline.mockImplementation(() => mockPipeline);
    MockedMetricsCollector.mockImplementation(() => mockMetrics);

    processor = new ConcurrentProcessor(
      {
        s3Config: {
          bucketName: 'test-bucket',
          region: 'us-east-1'
        },
        enableCaching: true
      },
      { maxConcurrentRequests: 2, maxQueueSize: 5 },
      mockMetrics
    );
  });

  afterEach(async () => {
    await processor.cleanup();
  });

  describe('processRequest', () => {
    it('should process request immediately when under concurrency limit', async () => {
      const result = await processor.processRequest(mockRequest);

      expect(result).toEqual(mockResponse);
      expect(mockPipeline.process).toHaveBeenCalledWith(mockRequest, expect.any(String));
    });

    it('should queue request when at concurrency limit', async () => {
      // Start two requests to reach the limit
      const promise1 = processor.processRequest(mockRequest);
      const promise2 = processor.processRequest(mockRequest);

      // Third request should be queued
      const promise3 = processor.processRequest(mockRequest);

      // Wait for first two to complete
      await Promise.all([promise1, promise2]);
      
      // Third should complete after being dequeued
      const result3 = await promise3;
      expect(result3).toEqual(mockResponse);
    });

    it('should reject when queue is full', async () => {
      // Mock pipeline to never resolve to simulate blocking
      mockPipeline.process.mockImplementation(() => new Promise(() => {}));

      // Fill up concurrent slots
      const promises = [];
      for (let i = 0; i < 2; i++) {
        promises.push(processor.processRequest(mockRequest));
      }

      // Fill up queue
      for (let i = 0; i < 5; i++) {
        promises.push(processor.processRequest(mockRequest));
      }

      // This should be rejected
      await expect(processor.processRequest(mockRequest))
        .rejects.toThrow('Request queue is full');
    });

    it('should handle processing errors', async () => {
      const error = new Error('Processing failed');
      mockPipeline.process.mockRejectedValue(error);

      await expect(processor.processRequest(mockRequest))
        .rejects.toThrow('Processing failed');

      expect(mockMetrics.recordErrorMetrics).toHaveBeenCalled();
    });

    it('should record metrics for successful processing', async () => {
      await processor.processRequest(mockRequest);

      expect(mockMetrics.recordMetric).toHaveBeenCalled();
      expect(mockMetrics.recordThroughputMetrics).toHaveBeenCalled();
    });
  });

  describe('getStats', () => {
    it('should return current statistics', () => {
      const stats = processor.getStats();

      expect(stats).toHaveProperty('activeRequests');
      expect(stats).toHaveProperty('queuedRequests');
      expect(stats).toHaveProperty('totalProcessed');
      expect(stats).toHaveProperty('totalErrors');
      expect(stats).toHaveProperty('averageProcessingTime');
      expect(stats).toHaveProperty('resourceUtilization');
    });
  });

  describe('getDetailedStatus', () => {
    it('should return detailed status information', () => {
      const status = processor.getDetailedStatus();

      expect(status).toHaveProperty('stats');
      expect(status).toHaveProperty('config');
      expect(status).toHaveProperty('queueDetails');
      expect(status.queueDetails).toHaveProperty('requests');
    });
  });

  describe('updateConfig', () => {
    it('should update processor configuration', () => {
      const newConfig = { maxConcurrentRequests: 5 };
      processor.updateConfig(newConfig);

      const status = processor.getDetailedStatus();
      expect(status.config.maxConcurrentRequests).toBe(5);
    });
  });

  describe('cleanup', () => {
    it('should cleanup resources properly', async () => {
      await processor.cleanup();

      expect(mockPipeline.cleanup).toHaveBeenCalled();
      expect(mockMetrics.cleanup).toHaveBeenCalled();
    });
  });
});