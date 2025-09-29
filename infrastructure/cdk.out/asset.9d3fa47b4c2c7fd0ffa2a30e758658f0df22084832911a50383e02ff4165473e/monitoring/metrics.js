"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MetricsUtils = exports.defaultMetricsCollector = exports.PerformanceMonitor = exports.MetricsCollector = void 0;
const logger_1 = require("./logger");
class MetricsCollector {
    constructor(config = {}) {
        this.metricsBuffer = [];
        this.flushInterval = null;
        this.enableCloudWatch = config.enableCloudWatch || process.env.ENABLE_CLOUDWATCH_METRICS === 'true';
        if (this.enableCloudWatch) {
            this.initializeCloudWatch();
        }
        const flushInterval = config.flushIntervalMs || 60000;
        this.flushInterval = setInterval(() => {
            this.flushMetrics().catch(err => logger_1.logger.error('Failed to flush metrics', err));
        }, flushInterval);
    }
    async initializeCloudWatch() {
        try {
            console.warn('CloudWatch metrics packages not available, disabling CloudWatch metrics');
            this.enableCloudWatch = false;
        }
        catch (error) {
            logger_1.logger.error('Failed to initialize CloudWatch metrics client', error);
            this.enableCloudWatch = false;
        }
    }
    async recordMetric(name, value, unit = 'Count', dimensions, requestId) {
        const metric = {
            name,
            value,
            unit,
            timestamp: new Date(),
            dimensions,
            requestId,
        };
        this.metricsBuffer.push(metric);
        await logger_1.logger.debug(`Metric recorded: ${name}`, {
            metric: name,
            value,
            unit,
            dimensions,
            requestId,
        });
        if (this.metricsBuffer.length >= 20) {
            await this.flushMetrics();
        }
    }
    async recordPerformanceMetrics(metrics) {
        const dimensions = {
            CacheHit: metrics.cacheHit.toString(),
        };
        await this.recordMetric('RequestDuration', metrics.requestDuration, 'Milliseconds', dimensions, metrics.requestId);
        await this.recordMetric('TotalProcessingTime', metrics.totalProcessingTime, 'Milliseconds', dimensions, metrics.requestId);
        if (metrics.cacheCheckDuration !== undefined) {
            await this.recordMetric('CacheCheckDuration', metrics.cacheCheckDuration, 'Milliseconds', dimensions, metrics.requestId);
        }
        if (metrics.pollyDuration !== undefined) {
            await this.recordMetric('PollyDuration', metrics.pollyDuration, 'Milliseconds', dimensions, metrics.requestId);
        }
        if (metrics.s3UploadDuration !== undefined) {
            await this.recordMetric('S3UploadDuration', metrics.s3UploadDuration, 'Milliseconds', dimensions, metrics.requestId);
        }
        await this.recordMetric('TextLength', metrics.textLength, 'Count', dimensions, metrics.requestId);
        if (metrics.audioSize !== undefined) {
            await this.recordMetric('AudioSize', metrics.audioSize, 'Bytes', dimensions, metrics.requestId);
        }
        await this.recordMetric('CacheHit', metrics.cacheHit ? 1 : 0, 'Count', undefined, metrics.requestId);
        await this.recordMetric('CacheMiss', metrics.cacheHit ? 0 : 1, 'Count', undefined, metrics.requestId);
        await this.recordMetric('RequestCount', 1, 'Count', dimensions, metrics.requestId);
    }
    async recordErrorMetrics(errorMetrics) {
        const dimensions = {
            ErrorCode: errorMetrics.errorCode,
            ErrorType: errorMetrics.errorType,
        };
        if (errorMetrics.service) {
            dimensions.Service = errorMetrics.service;
        }
        if (errorMetrics.operation) {
            dimensions.Operation = errorMetrics.operation;
        }
        await this.recordMetric('ErrorCount', errorMetrics.count, 'Count', dimensions);
        await this.recordMetric(`Error.${errorMetrics.errorCode}`, errorMetrics.count, 'Count', dimensions);
    }
    async recordServiceHealthMetrics(healthMetrics) {
        const dimensions = {
            Service: healthMetrics.service,
        };
        await this.recordMetric('ServiceHealth', healthMetrics.healthy ? 1 : 0, 'Count', dimensions);
        await this.recordMetric('ServiceResponseTime', healthMetrics.responseTime, 'Milliseconds', dimensions);
        await this.recordMetric('ServiceErrorCount', healthMetrics.errorCount, 'Count', dimensions);
        await this.recordMetric('ServiceSuccessCount', healthMetrics.successCount, 'Count', dimensions);
    }
    async recordThroughputMetrics(requestsPerSecond, concurrentRequests, queueLength) {
        await this.recordMetric('RequestsPerSecond', requestsPerSecond, 'Count/Second');
        await this.recordMetric('ConcurrentRequests', concurrentRequests, 'Count');
        if (queueLength !== undefined) {
            await this.recordMetric('QueueLength', queueLength, 'Count');
        }
    }
    async flushMetrics() {
        if (this.metricsBuffer.length === 0)
            return;
        if (this.enableCloudWatch && this.cloudWatchClient) {
            await this.sendMetricsToCloudWatch();
        }
        this.metricsBuffer = [];
    }
    async sendMetricsToCloudWatch() {
        return;
    }
    getBufferSize() {
        return this.metricsBuffer.length;
    }
    clearBuffer() {
        this.metricsBuffer = [];
    }
    async cleanup() {
        if (this.flushInterval) {
            clearInterval(this.flushInterval);
            this.flushInterval = null;
        }
        await this.flushMetrics();
    }
}
exports.MetricsCollector = MetricsCollector;
class PerformanceMonitor {
    constructor(operation, requestId, metricsCollector) {
        this.checkpoints = new Map();
        this.operation = operation;
        this.requestId = requestId;
        this.startTime = Date.now();
        this.metricsCollector = metricsCollector || exports.defaultMetricsCollector;
    }
    checkpoint(name) {
        this.checkpoints.set(name, Date.now());
    }
    getDuration(fromCheckpoint) {
        const startTime = fromCheckpoint ?
            this.checkpoints.get(fromCheckpoint) || this.startTime :
            this.startTime;
        return Date.now() - startTime;
    }
    getCheckpointDuration(from, to) {
        const fromTime = this.checkpoints.get(from);
        const toTime = this.checkpoints.get(to);
        if (!fromTime || !toTime) {
            throw new Error(`Checkpoint not found: ${!fromTime ? from : to}`);
        }
        return toTime - fromTime;
    }
    async end(metadata) {
        const totalDuration = this.getDuration();
        await this.metricsCollector.recordMetric(`${this.operation}.Duration`, totalDuration, 'Milliseconds', metadata ? { Operation: this.operation, ...metadata } : { Operation: this.operation }, this.requestId);
        for (const [checkpoint, time] of Array.from(this.checkpoints.entries())) {
            const duration = time - this.startTime;
            await this.metricsCollector.recordMetric(`${this.operation}.${checkpoint}.Duration`, duration, 'Milliseconds', { Operation: this.operation, Checkpoint: checkpoint }, this.requestId);
        }
        return totalDuration;
    }
}
exports.PerformanceMonitor = PerformanceMonitor;
exports.defaultMetricsCollector = new MetricsCollector({
    namespace: process.env.CLOUDWATCH_NAMESPACE || 'TTS/API',
    region: process.env.AWS_REGION,
    enableCloudWatch: process.env.ENABLE_CLOUDWATCH_METRICS === 'true',
});
class MetricsUtils {
    static createPerformanceMonitor(operation, requestId, metricsCollector) {
        return new PerformanceMonitor(operation, requestId, metricsCollector);
    }
    static async recordCounter(name, value = 1, dimensions, requestId) {
        await exports.defaultMetricsCollector.recordMetric(name, value, 'Count', dimensions, requestId);
    }
    static async recordTiming(name, durationMs, dimensions, requestId) {
        await exports.defaultMetricsCollector.recordMetric(name, durationMs, 'Milliseconds', dimensions, requestId);
    }
    static async recordSize(name, sizeBytes, dimensions, requestId) {
        await exports.defaultMetricsCollector.recordMetric(name, sizeBytes, 'Bytes', dimensions, requestId);
    }
}
exports.MetricsUtils = MetricsUtils;
//# sourceMappingURL=metrics.js.map