"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const health_check_1 = require("./health-check");
describe('HealthCheckService', () => {
    let healthCheckService;
    let mockMetricsCollector;
    beforeEach(() => {
        mockMetricsCollector = {
            recordMetric: jest.fn(),
            recordServiceHealthMetrics: jest.fn(),
        };
        healthCheckService = new health_check_1.HealthCheckService({
            timeout: 1000,
            enableDetailedChecks: true,
            services: {
                polly: true,
                s3: true,
                cache: true,
                cloudfront: true,
            },
        }, mockMetricsCollector);
    });
    afterEach(() => {
        jest.clearAllMocks();
    });
    describe('performHealthCheck', () => {
        it('should perform health check for all services', async () => {
            const result = await healthCheckService.performHealthCheck('test-request-id');
            expect(result).toMatchObject({
                healthy: expect.any(Boolean),
                services: {
                    polly: expect.objectContaining({
                        healthy: expect.any(Boolean),
                        responseTime: expect.any(Number),
                        lastCheck: expect.any(String),
                        errorCount: expect.any(Number),
                        successCount: expect.any(Number),
                    }),
                    s3: expect.objectContaining({
                        healthy: expect.any(Boolean),
                        responseTime: expect.any(Number),
                        lastCheck: expect.any(String),
                        errorCount: expect.any(Number),
                        successCount: expect.any(Number),
                    }),
                    cache: expect.objectContaining({
                        healthy: expect.any(Boolean),
                        responseTime: expect.any(Number),
                        lastCheck: expect.any(String),
                        errorCount: expect.any(Number),
                        successCount: expect.any(Number),
                    }),
                    cloudfront: expect.objectContaining({
                        healthy: expect.any(Boolean),
                        responseTime: expect.any(Number),
                        lastCheck: expect.any(String),
                        errorCount: expect.any(Number),
                        successCount: expect.any(Number),
                    }),
                },
                timestamp: expect.any(String),
                version: expect.any(String),
                uptime: expect.any(Number),
                environment: expect.any(String),
            });
            expect(mockMetricsCollector.recordMetric).toHaveBeenCalledWith('HealthCheck.Duration', expect.any(Number), 'Milliseconds', expect.any(Object), 'test-request-id');
            expect(mockMetricsCollector.recordMetric).toHaveBeenCalledWith('HealthCheck.Status', expect.any(Number), 'Count', undefined, 'test-request-id');
            expect(mockMetricsCollector.recordServiceHealthMetrics).toHaveBeenCalledTimes(4);
        });
        it('should handle service failures gracefully', async () => {
            const originalRandom = Math.random;
            Math.random = jest.fn(() => 0.01);
            const result = await healthCheckService.performHealthCheck('test-request-id');
            expect(result.healthy).toBe(false);
            expect(Object.values(result.services).some(service => !service.healthy)).toBe(true);
            Math.random = originalRandom;
        });
        it('should record service statistics correctly', async () => {
            await healthCheckService.performHealthCheck('test-request-id-1');
            await healthCheckService.performHealthCheck('test-request-id-2');
            const stats = healthCheckService.getServiceStats();
            expect(stats).toMatchObject({
                polly: expect.objectContaining({
                    total: expect.any(Number),
                    successRate: expect.any(Number),
                }),
                s3: expect.objectContaining({
                    total: expect.any(Number),
                    successRate: expect.any(Number),
                }),
                cache: expect.objectContaining({
                    total: expect.any(Number),
                    successRate: expect.any(Number),
                }),
                cloudfront: expect.objectContaining({
                    total: expect.any(Number),
                    successRate: expect.any(Number),
                }),
            });
        });
        it('should reset counters correctly', async () => {
            await healthCheckService.performHealthCheck('test-request-id');
            let stats = healthCheckService.getServiceStats();
            expect(Object.keys(stats)).toHaveLength(4);
            healthCheckService.resetCounters();
            stats = healthCheckService.getServiceStats();
            expect(Object.keys(stats)).toHaveLength(0);
        });
    });
    describe('service-specific health checks', () => {
        it('should check only enabled services', async () => {
            const limitedHealthCheck = new health_check_1.HealthCheckService({
                services: {
                    polly: true,
                    s3: false,
                    cache: false,
                    cloudfront: false,
                },
            });
            const result = await limitedHealthCheck.performHealthCheck('test-request-id');
            expect(result.services).toHaveProperty('polly');
            expect(result.services).not.toHaveProperty('s3');
            expect(result.services).not.toHaveProperty('cache');
            expect(result.services).not.toHaveProperty('cloudfront');
        });
        it('should include service details in health check results', async () => {
            const result = await healthCheckService.performHealthCheck('test-request-id');
            expect(result.services.polly.details).toMatchObject({
                region: expect.any(String),
                service: 'AWS Polly',
            });
            expect(result.services.s3.details).toMatchObject({
                bucket: expect.any(String),
                region: expect.any(String),
            });
            expect(result.services.cache.details).toMatchObject({
                endpoint: expect.any(String),
                port: expect.any(String),
                type: 'Redis',
            });
            expect(result.services.cloudfront.details).toMatchObject({
                domain: expect.any(String),
                service: 'AWS CloudFront',
            });
        });
    });
    describe('error handling', () => {
        it('should handle timeout scenarios', async () => {
            const timeoutHealthCheck = new health_check_1.HealthCheckService({
                timeout: 1,
            });
            const result = await timeoutHealthCheck.performHealthCheck('test-request-id');
            expect(result).toHaveProperty('healthy');
            expect(result).toHaveProperty('services');
            expect(result).toHaveProperty('timestamp');
        });
        it('should continue checking other services if one fails', async () => {
            const originalRandom = Math.random;
            let callCount = 0;
            Math.random = jest.fn(() => {
                callCount++;
                return callCount === 1 ? 0.01 : 0.99;
            });
            const result = await healthCheckService.performHealthCheck('test-request-id');
            expect(result.services.polly.healthy).toBe(false);
            expect(result.services.s3.healthy).toBe(true);
            expect(result.services.cache.healthy).toBe(true);
            expect(result.services.cloudfront.healthy).toBe(true);
            Math.random = originalRandom;
        });
    });
});
//# sourceMappingURL=health-check.test.js.map