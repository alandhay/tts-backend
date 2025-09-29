"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.defaultMetricsEndpointService = exports.MetricsEndpointService = void 0;
const logger_1 = require("./logger");
const metrics_1 = require("./metrics");
const health_check_1 = require("./health-check");
class MetricsEndpointService {
    constructor(metricsCollector) {
        this.startTime = Date.now();
        this.requestCounters = {
            total: 0,
            successful: 0,
            failed: 0,
            errors: new Map(),
            services: new Map(),
            latencies: [],
            recentErrors: [],
        };
        this.metricsCollector = metricsCollector || metrics_1.defaultMetricsCollector;
    }
    async getSystemMetrics(requestId, context) {
        const timestamp = new Date().toISOString();
        const uptime = Date.now() - this.startTime;
        const healthCheck = await health_check_1.defaultHealthCheckService.performHealthCheck(requestId);
        const serviceStats = health_check_1.defaultHealthCheckService.getServiceStats();
        const metrics = {
            timestamp,
            uptime,
            version: process.env.SERVICE_VERSION || '1.0.0',
            environment: process.env.ENVIRONMENT || 'development',
            lambda: this.getLambdaMetrics(requestId, context),
            performance: this.getPerformanceMetrics(),
            services: this.getServiceMetrics(healthCheck.services, serviceStats),
            errors: this.getErrorMetrics(),
            cache: this.getCacheMetrics(),
            requests: this.getRequestMetrics(),
        };
        await this.metricsCollector.recordMetric('MetricsEndpoint.Request', 1, 'Count', { RequestId: requestId });
        await logger_1.logger.info('System metrics collected', {
            requestId,
            uptime,
            totalRequests: this.requestCounters.total,
            errorCount: this.requestCounters.failed,
        });
        return metrics;
    }
    getLambdaMetrics(requestId, context) {
        const memoryUsed = process.memoryUsage();
        return {
            requestId,
            remainingTime: context?.getRemainingTimeInMillis?.() || 0,
            memoryLimit: context?.memoryLimitInMB || 0,
            memoryUsed: Math.round(memoryUsed.heapUsed / 1024 / 1024),
            coldStart: this.requestCounters.total === 0,
            invocationCount: this.requestCounters.total,
            errorCount: this.requestCounters.failed,
            averageDuration: this.calculateAverageLatency(),
        };
    }
    getPerformanceMetrics() {
        const latencies = this.requestCounters.latencies.slice(-1000);
        const sortedLatencies = [...latencies].sort((a, b) => a - b);
        const p95Index = Math.floor(sortedLatencies.length * 0.95);
        const p99Index = Math.floor(sortedLatencies.length * 0.99);
        const now = Date.now();
        const recentRequests = this.requestCounters.latencies.filter((_, index) => index >= this.requestCounters.latencies.length - 60);
        return {
            averageLatency: this.calculateAverageLatency(),
            p95Latency: sortedLatencies[p95Index] || 0,
            p99Latency: sortedLatencies[p99Index] || 0,
            throughput: recentRequests.length,
            concurrentRequests: 0,
            queueLength: 0,
        };
    }
    getServiceMetrics(healthServices, serviceStats) {
        const createServiceStatus = (serviceName) => {
            const health = healthServices[serviceName];
            const stats = serviceStats[serviceName];
            const serviceCounters = this.requestCounters.services.get(serviceName);
            return {
                healthy: health?.healthy || false,
                responseTime: health?.responseTime || 0,
                errorRate: stats?.successRate ? 1 - stats.successRate : 0,
                requestCount: stats?.total || 0,
                lastError: serviceCounters ? undefined : 'No recent activity',
            };
        };
        return {
            polly: createServiceStatus('polly'),
            s3: createServiceStatus('s3'),
            cache: createServiceStatus('cache'),
            cloudfront: createServiceStatus('cloudfront'),
        };
    }
    getErrorMetrics() {
        const totalErrors = this.requestCounters.failed;
        const totalRequests = this.requestCounters.total;
        const errorRate = totalRequests > 0 ? totalErrors / totalRequests : 0;
        const errorsByType = {};
        for (const [type, count] of this.requestCounters.errors.entries()) {
            errorsByType[type] = count;
        }
        const errorsByService = {};
        for (const [service, counters] of this.requestCounters.services.entries()) {
            if (counters.errors > 0) {
                errorsByService[service] = counters.errors;
            }
        }
        return {
            totalErrors,
            errorRate,
            errorsByType,
            errorsByService,
            recentErrors: this.requestCounters.recentErrors.slice(-10),
        };
    }
    getCacheMetrics() {
        const totalRequests = Math.max(this.requestCounters.total, 1);
        const estimatedHits = Math.floor(totalRequests * 0.7);
        return {
            hitRate: estimatedHits / totalRequests,
            missRate: (totalRequests - estimatedHits) / totalRequests,
            totalRequests,
            averageResponseTime: 50,
            keyCount: Math.floor(totalRequests * 0.3),
            memoryUsage: '10MB',
        };
    }
    getRequestMetrics() {
        const totalRequests = this.requestCounters.total;
        const successfulRequests = this.requestCounters.successful;
        const failedRequests = this.requestCounters.failed;
        const uptime = (Date.now() - this.startTime) / 1000;
        return {
            totalRequests,
            successfulRequests,
            failedRequests,
            averageProcessingTime: this.calculateAverageLatency(),
            requestsPerSecond: uptime > 0 ? totalRequests / uptime : 0,
            peakRequestsPerSecond: 0,
        };
    }
    recordRequest(duration, success, errorType, service) {
        this.requestCounters.total++;
        this.requestCounters.latencies.push(duration);
        if (this.requestCounters.latencies.length > 1000) {
            this.requestCounters.latencies = this.requestCounters.latencies.slice(-1000);
        }
        if (success) {
            this.requestCounters.successful++;
        }
        else {
            this.requestCounters.failed++;
            if (errorType) {
                const currentCount = this.requestCounters.errors.get(errorType) || 0;
                this.requestCounters.errors.set(errorType, currentCount + 1);
                this.requestCounters.recentErrors.push({
                    timestamp: new Date().toISOString(),
                    type: errorType,
                    message: `Error of type ${errorType}`,
                    service,
                });
                if (this.requestCounters.recentErrors.length > 50) {
                    this.requestCounters.recentErrors = this.requestCounters.recentErrors.slice(-50);
                }
            }
        }
        if (service) {
            const serviceCounters = this.requestCounters.services.get(service) || {
                requests: 0,
                errors: 0,
                totalTime: 0,
            };
            serviceCounters.requests++;
            serviceCounters.totalTime += duration;
            if (!success) {
                serviceCounters.errors++;
            }
            this.requestCounters.services.set(service, serviceCounters);
        }
    }
    calculateAverageLatency() {
        if (this.requestCounters.latencies.length === 0)
            return 0;
        const sum = this.requestCounters.latencies.reduce((acc, latency) => acc + latency, 0);
        return sum / this.requestCounters.latencies.length;
    }
    resetCounters() {
        this.requestCounters = {
            total: 0,
            successful: 0,
            failed: 0,
            errors: new Map(),
            services: new Map(),
            latencies: [],
            recentErrors: [],
        };
        this.startTime = Date.now();
    }
    getMetricsBufferSize() {
        return this.metricsCollector.getBufferSize();
    }
}
exports.MetricsEndpointService = MetricsEndpointService;
exports.defaultMetricsEndpointService = new MetricsEndpointService();
//# sourceMappingURL=metrics-endpoint.js.map