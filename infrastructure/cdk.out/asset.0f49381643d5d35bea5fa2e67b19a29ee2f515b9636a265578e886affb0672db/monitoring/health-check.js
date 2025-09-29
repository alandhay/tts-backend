"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.defaultHealthCheckService = exports.HealthCheckService = void 0;
const logger_1 = require("./logger");
const metrics_1 = require("./metrics");
class HealthCheckService {
    constructor(config = {}, metricsCollector) {
        this.serviceCounters = new Map();
        this.startTime = Date.now();
        this.config = {
            timeout: config.timeout || 5000,
            enableDetailedChecks: config.enableDetailedChecks !== false,
            services: {
                polly: config.services?.polly !== false,
                s3: config.services?.s3 !== false,
                cache: config.services?.cache !== false,
                cloudfront: config.services?.cloudfront !== false,
            },
        };
        this.metricsCollector = metricsCollector || new metrics_1.MetricsCollector();
    }
    async performHealthCheck(requestId) {
        const startTime = Date.now();
        await logger_1.logger.info('Starting health check', { requestId });
        const services = {};
        let overallHealthy = true;
        if (this.config.services.polly) {
            services.polly = await this.checkPollyService();
            if (!services.polly.healthy)
                overallHealthy = false;
        }
        if (this.config.services.s3) {
            services.s3 = await this.checkS3Service();
            if (!services.s3.healthy)
                overallHealthy = false;
        }
        if (this.config.services.cache) {
            services.cache = await this.checkCacheService();
            if (!services.cache.healthy)
                overallHealthy = false;
        }
        if (this.config.services.cloudfront) {
            services.cloudfront = await this.checkCloudFrontService();
            if (!services.cloudfront.healthy)
                overallHealthy = false;
        }
        const result = {
            healthy: overallHealthy,
            services,
            timestamp: new Date().toISOString(),
            version: process.env.SERVICE_VERSION || '1.0.0',
            uptime: Date.now() - this.startTime,
            environment: process.env.ENVIRONMENT || 'development',
        };
        const duration = Date.now() - startTime;
        await this.metricsCollector.recordMetric('HealthCheck.Duration', duration, 'Milliseconds', { Overall: overallHealthy.toString() }, requestId);
        await this.metricsCollector.recordMetric('HealthCheck.Status', overallHealthy ? 1 : 0, 'Count', undefined, requestId);
        for (const [serviceName, status] of Object.entries(services)) {
            const healthMetrics = {
                service: serviceName,
                healthy: status.healthy,
                responseTime: status.responseTime,
                lastCheck: new Date(status.lastCheck),
                errorCount: status.errorCount,
                successCount: status.successCount,
            };
            await this.metricsCollector.recordServiceHealthMetrics(healthMetrics);
        }
        await logger_1.logger.info('Health check completed', {
            healthy: overallHealthy,
            duration,
            services: Object.keys(services),
            requestId,
        });
        return result;
    }
    async checkPollyService() {
        const serviceName = 'polly';
        const startTime = Date.now();
        try {
            await this.simulateServiceCheck(serviceName, 200, 0.95);
            const responseTime = Date.now() - startTime;
            const counters = this.getServiceCounters(serviceName);
            counters.successes++;
            return {
                healthy: true,
                responseTime,
                lastCheck: new Date().toISOString(),
                errorCount: counters.errors,
                successCount: counters.successes,
                details: {
                    region: process.env.AWS_REGION || 'us-east-1',
                    service: 'AWS Polly',
                },
            };
        }
        catch (error) {
            const responseTime = Date.now() - startTime;
            const counters = this.getServiceCounters(serviceName);
            counters.errors++;
            await logger_1.logger.warn('Polly health check failed', { error: error instanceof Error ? error.message : 'Unknown error' });
            return {
                healthy: false,
                responseTime,
                lastCheck: new Date().toISOString(),
                errorCount: counters.errors,
                successCount: counters.successes,
                details: {
                    error: error instanceof Error ? error.message : 'Unknown error',
                    region: process.env.AWS_REGION || 'us-east-1',
                },
            };
        }
    }
    async checkS3Service() {
        const serviceName = 's3';
        const startTime = Date.now();
        try {
            await this.simulateServiceCheck(serviceName, 150, 0.98);
            const responseTime = Date.now() - startTime;
            const counters = this.getServiceCounters(serviceName);
            counters.successes++;
            return {
                healthy: true,
                responseTime,
                lastCheck: new Date().toISOString(),
                errorCount: counters.errors,
                successCount: counters.successes,
                details: {
                    bucket: process.env.AUDIO_BUCKET_NAME || 'tts-audio-files',
                    region: process.env.AWS_REGION || 'us-east-1',
                },
            };
        }
        catch (error) {
            const responseTime = Date.now() - startTime;
            const counters = this.getServiceCounters(serviceName);
            counters.errors++;
            await logger_1.logger.warn('S3 health check failed', { error: error instanceof Error ? error.message : 'Unknown error' });
            return {
                healthy: false,
                responseTime,
                lastCheck: new Date().toISOString(),
                errorCount: counters.errors,
                successCount: counters.successes,
                details: {
                    error: error instanceof Error ? error.message : 'Unknown error',
                    bucket: process.env.AUDIO_BUCKET_NAME || 'tts-audio-files',
                },
            };
        }
    }
    async checkCacheService() {
        const serviceName = 'cache';
        const startTime = Date.now();
        try {
            await this.simulateServiceCheck(serviceName, 50, 0.92);
            const responseTime = Date.now() - startTime;
            const counters = this.getServiceCounters(serviceName);
            counters.successes++;
            return {
                healthy: true,
                responseTime,
                lastCheck: new Date().toISOString(),
                errorCount: counters.errors,
                successCount: counters.successes,
                details: {
                    endpoint: process.env.REDIS_ENDPOINT || 'localhost',
                    port: process.env.REDIS_PORT || '6379',
                    type: 'Redis',
                },
            };
        }
        catch (error) {
            const responseTime = Date.now() - startTime;
            const counters = this.getServiceCounters(serviceName);
            counters.errors++;
            await logger_1.logger.warn('Cache health check failed', { error: error instanceof Error ? error.message : 'Unknown error' });
            return {
                healthy: false,
                responseTime,
                lastCheck: new Date().toISOString(),
                errorCount: counters.errors,
                successCount: counters.successes,
                details: {
                    error: error instanceof Error ? error.message : 'Unknown error',
                    endpoint: process.env.REDIS_ENDPOINT || 'localhost',
                },
            };
        }
    }
    async checkCloudFrontService() {
        const serviceName = 'cloudfront';
        const startTime = Date.now();
        try {
            await this.simulateServiceCheck(serviceName, 300, 0.99);
            const responseTime = Date.now() - startTime;
            const counters = this.getServiceCounters(serviceName);
            counters.successes++;
            return {
                healthy: true,
                responseTime,
                lastCheck: new Date().toISOString(),
                errorCount: counters.errors,
                successCount: counters.successes,
                details: {
                    domain: process.env.CLOUDFRONT_DOMAIN || 'example.cloudfront.net',
                    service: 'AWS CloudFront',
                },
            };
        }
        catch (error) {
            const responseTime = Date.now() - startTime;
            const counters = this.getServiceCounters(serviceName);
            counters.errors++;
            await logger_1.logger.warn('CloudFront health check failed', { error: error instanceof Error ? error.message : 'Unknown error' });
            return {
                healthy: false,
                responseTime,
                lastCheck: new Date().toISOString(),
                errorCount: counters.errors,
                successCount: counters.successes,
                details: {
                    error: error instanceof Error ? error.message : 'Unknown error',
                    domain: process.env.CLOUDFRONT_DOMAIN || 'example.cloudfront.net',
                },
            };
        }
    }
    async simulateServiceCheck(serviceName, baseLatency, successRate) {
        const latency = baseLatency + Math.random() * 100;
        await new Promise(resolve => setTimeout(resolve, latency));
        if (Math.random() > successRate) {
            throw new Error(`${serviceName} service check failed`);
        }
    }
    getServiceCounters(serviceName) {
        if (!this.serviceCounters.has(serviceName)) {
            this.serviceCounters.set(serviceName, { errors: 0, successes: 0 });
        }
        return this.serviceCounters.get(serviceName);
    }
    resetCounters() {
        this.serviceCounters.clear();
    }
    getServiceStats() {
        const stats = {};
        for (const [serviceName, counters] of this.serviceCounters.entries()) {
            const total = counters.errors + counters.successes;
            stats[serviceName] = {
                errors: counters.errors,
                successes: counters.successes,
                total,
                successRate: total > 0 ? counters.successes / total : 0,
            };
        }
        return stats;
    }
}
exports.HealthCheckService = HealthCheckService;
exports.defaultHealthCheckService = new HealthCheckService();
//# sourceMappingURL=health-check.js.map