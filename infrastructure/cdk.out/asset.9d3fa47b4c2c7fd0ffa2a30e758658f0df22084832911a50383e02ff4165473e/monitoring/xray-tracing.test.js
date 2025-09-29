"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const xray_tracing_1 = require("./xray-tracing");
describe('XRayTracer', () => {
    let tracer;
    beforeEach(() => {
        tracer = new xray_tracing_1.XRayTracer({
            serviceName: 'test-service',
            enableTracing: true,
            sampleRate: 1.0,
            enableSubsegments: true,
        });
    });
    afterEach(async () => {
        await tracer.cleanup();
    });
    describe('segment management', () => {
        it('should start and end segments correctly', async () => {
            const segmentId = tracer.startSegment('test-operation', 'request-123');
            expect(segmentId).toBeDefined();
            expect(tracer.getActiveSegmentCount()).toBe(1);
            const segmentInfo = tracer.getSegmentInfo(segmentId);
            expect(segmentInfo).toMatchObject({
                id: segmentId,
                name: 'test-operation',
                startTime: expect.any(Number),
                subsegments: [],
            });
            await tracer.endSegment(segmentId, { success: true });
            expect(tracer.getActiveSegmentCount()).toBe(0);
        });
        it('should handle segment annotations', () => {
            const segmentId = tracer.startSegment('test-operation', 'request-123');
            tracer.addAnnotation(segmentId, 'userId', 'user-123');
            tracer.addAnnotation(segmentId, 'operation', 'synthesis');
            tracer.addAnnotation(segmentId, 'cached', true);
            const segmentInfo = tracer.getSegmentInfo(segmentId);
            expect(segmentInfo?.annotations).toEqual({
                userId: 'user-123',
                operation: 'synthesis',
                cached: true,
            });
        });
        it('should handle segment metadata', () => {
            const segmentId = tracer.startSegment('test-operation', 'request-123');
            tracer.addMetadata(segmentId, 'request', {
                text: 'Hello world',
                voice: 'Joanna',
                format: 'mp3',
            });
            tracer.addMetadata(segmentId, 'response', {
                duration: 1.5,
                size: 12345,
            });
            const segmentInfo = tracer.getSegmentInfo(segmentId);
            expect(segmentInfo?.metadata).toEqual({
                request: {
                    text: 'Hello world',
                    voice: 'Joanna',
                    format: 'mp3',
                },
                response: {
                    duration: 1.5,
                    size: 12345,
                },
            });
        });
        it('should handle errors in segments', async () => {
            const segmentId = tracer.startSegment('test-operation', 'request-123');
            const error = new Error('Test error');
            error.name = 'ServiceError';
            await tracer.endSegment(segmentId, { success: false }, error);
            expect(tracer.getActiveSegmentCount()).toBe(0);
        });
    });
    describe('subsegments', () => {
        it('should create and manage subsegments', () => {
            const parentId = tracer.startSegment('parent-operation', 'request-123');
            const subsegmentId = tracer.startSubsegment(parentId, 'child-operation');
            expect(subsegmentId).toBeDefined();
            expect(subsegmentId).not.toBe(parentId);
            expect(tracer.getActiveSegmentCount()).toBe(2);
            const parentInfo = tracer.getSegmentInfo(parentId);
            const subsegmentInfo = tracer.getSegmentInfo(subsegmentId);
            expect(parentInfo?.subsegments).toHaveLength(1);
            expect(subsegmentInfo?.parentId).toBe(parentId);
        });
        it('should handle non-existent parent segments gracefully', () => {
            const subsegmentId = tracer.startSubsegment('non-existent-parent', 'child-operation');
            expect(subsegmentId).toBe('non-existent-parent');
        });
    });
    describe('operation tracing', () => {
        it('should trace async operations successfully', async () => {
            const operation = jest.fn().mockResolvedValue('success');
            const result = await tracer.traceOperation('test-async-operation', operation, 'request-123', undefined, { operationType: 'async' });
            expect(result).toBe('success');
            expect(operation).toHaveBeenCalledTimes(1);
            expect(tracer.getActiveSegmentCount()).toBe(0);
        });
        it('should trace async operations with errors', async () => {
            const error = new Error('Operation failed');
            const operation = jest.fn().mockRejectedValue(error);
            await expect(tracer.traceOperation('test-async-operation', operation, 'request-123')).rejects.toThrow('Operation failed');
            expect(operation).toHaveBeenCalledTimes(1);
            expect(tracer.getActiveSegmentCount()).toBe(0);
        });
        it('should trace synchronous operations successfully', () => {
            const operation = jest.fn().mockReturnValue('sync-success');
            const result = tracer.traceSync('test-sync-operation', operation, 'request-123', undefined, { operationType: 'sync' });
            expect(result).toBe('sync-success');
            expect(operation).toHaveBeenCalledTimes(1);
            expect(tracer.getActiveSegmentCount()).toBe(0);
        });
        it('should trace synchronous operations with errors', () => {
            const error = new Error('Sync operation failed');
            const operation = jest.fn().mockImplementation(() => {
                throw error;
            });
            expect(() => tracer.traceSync('test-sync-operation', operation, 'request-123')).toThrow('Sync operation failed');
            expect(operation).toHaveBeenCalledTimes(1);
            expect(tracer.getActiveSegmentCount()).toBe(0);
        });
    });
    describe('configuration', () => {
        it('should respect tracing disabled configuration', () => {
            const disabledTracer = new xray_tracing_1.XRayTracer({
                enableTracing: false,
            });
            const segmentId = disabledTracer.startSegment('test-operation', 'request-123');
            expect(segmentId).toBe('request-123');
            expect(disabledTracer.getActiveSegmentCount()).toBe(0);
        });
        it('should respect subsegments disabled configuration', () => {
            const noSubsegmentsTracer = new xray_tracing_1.XRayTracer({
                enableTracing: true,
                enableSubsegments: false,
            });
            const parentId = noSubsegmentsTracer.startSegment('parent-operation', 'request-123');
            const subsegmentId = noSubsegmentsTracer.startSubsegment(parentId, 'child-operation');
            expect(subsegmentId).toBe(parentId);
        });
        it('should respect sample rate configuration', () => {
            const lowSampleTracer = new xray_tracing_1.XRayTracer({
                enableTracing: true,
                sampleRate: 0.0,
            });
            const originalRandom = Math.random;
            Math.random = jest.fn(() => 0.5);
            const segmentId = lowSampleTracer.startSegment('test-operation', 'request-123');
            expect(segmentId).toBe('request-123');
            expect(lowSampleTracer.getActiveSegmentCount()).toBe(0);
            Math.random = originalRandom;
        });
    });
    describe('cleanup', () => {
        it('should cleanup active segments on cleanup', async () => {
            const segmentId1 = tracer.startSegment('operation-1', 'request-123');
            const segmentId2 = tracer.startSegment('operation-2', 'request-456');
            expect(tracer.getActiveSegmentCount()).toBe(2);
            await tracer.cleanup();
            expect(tracer.getActiveSegmentCount()).toBe(0);
        });
        it('should handle cleanup with no active segments', async () => {
            expect(tracer.getActiveSegmentCount()).toBe(0);
            await expect(tracer.cleanup()).resolves.not.toThrow();
            expect(tracer.getActiveSegmentCount()).toBe(0);
        });
    });
    describe('edge cases', () => {
        it('should handle ending non-existent segments gracefully', async () => {
            await expect(tracer.endSegment('non-existent-segment')).resolves.not.toThrow();
        });
        it('should handle adding annotations to non-existent segments', () => {
            expect(() => tracer.addAnnotation('non-existent-segment', 'key', 'value')).not.toThrow();
        });
        it('should handle adding metadata to non-existent segments', () => {
            expect(() => tracer.addMetadata('non-existent-segment', 'namespace', { key: 'value' })).not.toThrow();
        });
    });
});
//# sourceMappingURL=xray-tracing.test.js.map