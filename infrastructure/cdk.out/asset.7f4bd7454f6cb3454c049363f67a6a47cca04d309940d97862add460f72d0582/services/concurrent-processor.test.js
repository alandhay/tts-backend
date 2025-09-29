"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const concurrent_processor_1 = require("./concurrent-processor");
const tts_pipeline_1 = require("./tts-pipeline");
const metrics_1 = require("../monitoring/metrics");
jest.mock('./tts-pipeline');
jest.mock('../monitoring/metrics');
const MockedTTSPipeline = tts_pipeline_1.TTSPipeline;
const MockedMetricsCollector = metrics_1.MetricsCollector;
describe('ConcurrentProcessor', () => {
    let processor;
    let mockPipeline;
    let mockMetrics;
    const mockRequest = {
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
    const mockResponse = {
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
        };
        mockMetrics = {
            recordMetric: jest.fn().mockResolvedValue(undefined),
            recordErrorMetrics: jest.fn().mockResolvedValue(undefined),
            recordThroughputMetrics: jest.fn().mockResolvedValue(undefined),
            cleanup: jest.fn().mockResolvedValue(undefined)
        };
        MockedTTSPipeline.mockImplementation(() => mockPipeline);
        MockedMetricsCollector.mockImplementation(() => mockMetrics);
        processor = new concurrent_processor_1.ConcurrentProcessor({
            s3Config: {
                bucketName: 'test-bucket',
                region: 'us-east-1'
            },
            enableCaching: true
        }, { maxConcurrentRequests: 2, maxQueueSize: 5 }, mockMetrics);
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
            const promise1 = processor.processRequest(mockRequest);
            const promise2 = processor.processRequest(mockRequest);
            const promise3 = processor.processRequest(mockRequest);
            await Promise.all([promise1, promise2]);
            const result3 = await promise3;
            expect(result3).toEqual(mockResponse);
        });
        it('should reject when queue is full', async () => {
            mockPipeline.process.mockImplementation(() => new Promise(() => { }));
            const promises = [];
            for (let i = 0; i < 2; i++) {
                promises.push(processor.processRequest(mockRequest));
            }
            for (let i = 0; i < 5; i++) {
                promises.push(processor.processRequest(mockRequest));
            }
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
//# sourceMappingURL=concurrent-processor.test.js.map