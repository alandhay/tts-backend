"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ConcurrentProcessor = void 0;
const tts_pipeline_1 = require("./tts-pipeline");
const metrics_1 = require("../monitoring/metrics");
const logger_1 = require("../monitoring/logger");
class ConcurrentProcessor {
    constructor(pipelineConfig, processorConfig = {}, metricsCollector) {
        this.activeRequests = new Set();
        this.requestQueue = [];
        this.processingTimes = [];
        this.config = {
            maxConcurrentRequests: 10,
            maxQueueSize: 50,
            requestTimeoutMs: 30000,
            resourcePoolSize: 5,
            enableMetrics: true,
            ...processorConfig,
        };
        this.metricsCollector = metricsCollector || new metrics_1.MetricsCollector();
        this.pipelinePool = Array.from({ length: this.config.resourcePoolSize }, () => new tts_pipeline_1.TTSPipeline(pipelineConfig));
        this.stats = {
            activeRequests: 0,
            queuedRequests: 0,
            totalProcessed: 0,
            totalErrors: 0,
            averageProcessingTime: 0,
            resourceUtilization: 0,
        };
        logger_1.logger.info('ConcurrentProcessor initialized', {
            maxConcurrentRequests: this.config.maxConcurrentRequests,
            maxQueueSize: this.config.maxQueueSize,
            resourcePoolSize: this.config.resourcePoolSize,
        });
    }
    async processRequest(request, requestId) {
        const id = requestId || this.generateRequestId();
        const monitor = new metrics_1.PerformanceMonitor('ConcurrentProcess', id, this.metricsCollector);
        try {
            if (this.activeRequests.size < this.config.maxConcurrentRequests) {
                return await this.processImmediately(request, id, monitor);
            }
            if (this.requestQueue.length >= this.config.maxQueueSize) {
                await this.recordQueueFullMetrics(id);
                throw new Error('Request queue is full. Please try again later.');
            }
            return await this.queueRequest(request, id, monitor);
        }
        catch (error) {
            this.stats.totalErrors++;
            await this.metricsCollector.recordErrorMetrics({
                errorCode: 'CONCURRENT_PROCESSING_ERROR',
                errorType: 'ProcessingError',
                count: 1,
                service: 'ConcurrentProcessor',
                timestamp: new Date(),
            });
            throw error;
        }
        finally {
            await monitor.end({
                ActiveRequests: this.activeRequests.size.toString(),
                QueuedRequests: this.requestQueue.length.toString(),
            });
        }
    }
    async processImmediately(request, requestId, monitor) {
        monitor.checkpoint('immediate_start');
        this.activeRequests.add(requestId);
        this.stats.activeRequests = this.activeRequests.size;
        try {
            const pipeline = this.getAvailablePipeline();
            const startTime = Date.now();
            monitor.checkpoint('pipeline_acquired');
            const response = await pipeline.process(request, requestId);
            const processingTime = Date.now() - startTime;
            this.updateProcessingStats(processingTime);
            monitor.checkpoint('processing_complete');
            if (this.config.enableMetrics) {
                await this.recordProcessingMetrics(processingTime, false, requestId);
            }
            return response;
        }
        finally {
            this.activeRequests.delete(requestId);
            this.stats.activeRequests = this.activeRequests.size;
            this.stats.totalProcessed++;
            this.processNextQueued();
        }
    }
    async queueRequest(request, requestId, monitor) {
        monitor.checkpoint('queued');
        return new Promise((resolve, reject) => {
            const queuedRequest = {
                id: requestId,
                request,
                resolve,
                reject,
                queuedAt: new Date(),
            };
            queuedRequest.timeoutHandle = setTimeout(() => {
                this.removeFromQueue(requestId);
                reject(new Error('Request timeout while queued'));
            }, this.config.requestTimeoutMs);
            this.requestQueue.push(queuedRequest);
            this.stats.queuedRequests = this.requestQueue.length;
            if (this.config.enableMetrics) {
                this.metricsCollector.recordMetric('RequestQueued', 1, 'Count', {
                    QueueLength: this.requestQueue.length.toString(),
                }, requestId);
            }
            logger_1.logger.debug('Request queued', {
                requestId,
                queueLength: this.requestQueue.length,
                activeRequests: this.activeRequests.size,
            });
        });
    }
    processNextQueued() {
        if (this.requestQueue.length === 0 ||
            this.activeRequests.size >= this.config.maxConcurrentRequests) {
            return;
        }
        const queuedRequest = this.requestQueue.shift();
        if (!queuedRequest)
            return;
        this.stats.queuedRequests = this.requestQueue.length;
        if (queuedRequest.timeoutHandle) {
            clearTimeout(queuedRequest.timeoutHandle);
        }
        const monitor = new metrics_1.PerformanceMonitor('QueuedProcess', queuedRequest.id, this.metricsCollector);
        const queueWaitTime = Date.now() - queuedRequest.queuedAt.getTime();
        monitor.checkpoint('dequeued');
        this.processImmediately(queuedRequest.request, queuedRequest.id, monitor)
            .then(response => {
            if (this.config.enableMetrics) {
                this.metricsCollector.recordMetric('QueueWaitTime', queueWaitTime, 'Milliseconds', {}, queuedRequest.id);
                this.recordProcessingMetrics(0, true, queuedRequest.id);
            }
            queuedRequest.resolve(response);
        })
            .catch(error => {
            queuedRequest.reject(error);
        });
    }
    getAvailablePipeline() {
        const index = this.stats.totalProcessed % this.pipelinePool.length;
        return this.pipelinePool[index];
    }
    removeFromQueue(requestId) {
        const index = this.requestQueue.findIndex(req => req.id === requestId);
        if (index !== -1) {
            const removed = this.requestQueue.splice(index, 1)[0];
            if (removed.timeoutHandle) {
                clearTimeout(removed.timeoutHandle);
            }
            this.stats.queuedRequests = this.requestQueue.length;
        }
    }
    updateProcessingStats(processingTime) {
        this.processingTimes.push(processingTime);
        if (this.processingTimes.length > 100) {
            this.processingTimes.shift();
        }
        this.stats.averageProcessingTime =
            this.processingTimes.reduce((sum, time) => sum + time, 0) / this.processingTimes.length;
        this.stats.resourceUtilization =
            (this.activeRequests.size / this.config.maxConcurrentRequests) * 100;
    }
    async recordProcessingMetrics(processingTime, wasQueued, requestId) {
        await this.metricsCollector.recordMetric('ProcessingTime', processingTime, 'Milliseconds', {
            WasQueued: wasQueued.toString(),
        }, requestId);
        await this.metricsCollector.recordThroughputMetrics(this.calculateRequestsPerSecond(), this.activeRequests.size, this.requestQueue.length);
    }
    async recordQueueFullMetrics(requestId) {
        await this.metricsCollector.recordMetric('QueueFull', 1, 'Count', {
            MaxQueueSize: this.config.maxQueueSize.toString(),
        }, requestId);
    }
    calculateRequestsPerSecond() {
        if (this.processingTimes.length === 0)
            return 0;
        const avgProcessingTime = this.stats.averageProcessingTime;
        return avgProcessingTime > 0 ? 1000 / avgProcessingTime : 0;
    }
    generateRequestId() {
        return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }
    getStats() {
        return { ...this.stats };
    }
    getDetailedStatus() {
        const now = new Date();
        return {
            stats: this.getStats(),
            config: this.config,
            queueDetails: {
                requests: this.requestQueue.map(req => ({
                    id: req.id,
                    queuedAt: req.queuedAt,
                    waitTime: now.getTime() - req.queuedAt.getTime(),
                })),
            },
        };
    }
    updateConfig(newConfig) {
        this.config = { ...this.config, ...newConfig };
        logger_1.logger.info('ConcurrentProcessor configuration updated', {
            newConfig: this.config,
        });
    }
    async cleanup() {
        this.requestQueue.forEach(req => {
            if (req.timeoutHandle) {
                clearTimeout(req.timeoutHandle);
            }
        });
        this.requestQueue = [];
        this.activeRequests.clear();
        await Promise.all(this.pipelinePool.map(pipeline => pipeline.cleanup()));
        await this.metricsCollector.cleanup();
        logger_1.logger.info('ConcurrentProcessor cleanup completed');
    }
}
exports.ConcurrentProcessor = ConcurrentProcessor;
//# sourceMappingURL=concurrent-processor.js.map