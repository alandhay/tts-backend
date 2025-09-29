"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const lambda_handler_1 = require("../../handlers/lambda-handler");
const mocks_1 = require("../mocks");
const test_data_1 = require("../test-data");
describe('Performance Tests - Latency and Throughput', () => {
    beforeAll(() => {
        (0, mocks_1.setupEnvironmentMocks)();
        jest.setTimeout(30000);
    });
    beforeEach(() => {
        (0, mocks_1.setupPollyMocks)();
        (0, mocks_1.setupS3Mocks)();
        jest.doMock('redis', () => ({
            createClient: () => (0, mocks_1.createMockRedisClient)()
        }));
    });
    afterEach(() => {
        (0, mocks_1.cleanupMocks)();
    });
    describe('Latency Requirements (Requirement 4.1)', () => {
        it('should respond within 2 seconds for short text (< 100 characters)', async () => {
            const shortText = 'Hello world, this is a short test message.';
            const request = {
                text: shortText,
                voice: test_data_1.testVoiceParameters.basic,
                output: test_data_1.testOutputParameters.mp3Link
            };
            const timer = (0, mocks_1.createPerformanceTimer)();
            const event = (0, mocks_1.createMockAPIGatewayEvent)(request);
            const context = (0, mocks_1.createMockLambdaContext)();
            const result = await (0, lambda_handler_1.handler)(event, context);
            const elapsed = timer.elapsed();
            expect(result.statusCode).toBe(200);
            expect(elapsed).toBeLessThan(2000);
            const body = JSON.parse(result.body);
            expect(body.processing_time).toBeLessThan(2000);
        });
        it('should respond within 2 seconds for medium text (< 500 characters)', async () => {
            const mediumText = 'This is a medium length text for testing performance. '.repeat(8);
            const request = {
                text: mediumText,
                voice: test_data_1.testVoiceParameters.basic,
                output: test_data_1.testOutputParameters.mp3Link
            };
            const timer = (0, mocks_1.createPerformanceTimer)();
            const event = (0, mocks_1.createMockAPIGatewayEvent)(request);
            const context = (0, mocks_1.createMockLambdaContext)();
            const result = await (0, lambda_handler_1.handler)(event, context);
            const elapsed = timer.elapsed();
            expect(result.statusCode).toBe(200);
            expect(elapsed).toBeLessThan(2000);
            const body = JSON.parse(result.body);
            expect(body.processing_time).toBeLessThan(2000);
        });
        it('should have faster response times for cached requests', async () => {
            const request = {
                text: 'cache-performance-test',
                voice: test_data_1.testVoiceParameters.basic,
                output: test_data_1.testOutputParameters.mp3Link
            };
            const timer1 = (0, mocks_1.createPerformanceTimer)();
            const event1 = (0, mocks_1.createMockAPIGatewayEvent)(request);
            const context1 = (0, mocks_1.createMockLambdaContext)();
            const result1 = await (0, lambda_handler_1.handler)(event1, context1);
            const elapsed1 = timer1.elapsed();
            expect(result1.statusCode).toBe(200);
            const timer2 = (0, mocks_1.createPerformanceTimer)();
            const event2 = (0, mocks_1.createMockAPIGatewayEvent)(request);
            const context2 = (0, mocks_1.createMockLambdaContext)();
            const result2 = await (0, lambda_handler_1.handler)(event2, context2);
            const elapsed2 = timer2.elapsed();
            expect(result2.statusCode).toBe(200);
            expect(elapsed2).toBeLessThan(elapsed1 * 0.8);
        });
        it('should measure processing time accurately', async () => {
            const request = {
                text: test_data_1.performanceTestData.latencyTestTexts[1],
                voice: test_data_1.testVoiceParameters.basic,
                output: test_data_1.testOutputParameters.mp3Link
            };
            const event = (0, mocks_1.createMockAPIGatewayEvent)(request);
            const context = (0, mocks_1.createMockLambdaContext)();
            const result = await (0, lambda_handler_1.handler)(event, context);
            const body = JSON.parse(result.body);
            expect(result.statusCode).toBe(200);
            expect(body.processing_time).toBeGreaterThan(0);
            expect(body.processing_time).toBeLessThan(5000);
        });
        it('should handle different voice types with consistent latency', async () => {
            const voiceTypes = [
                { ...test_data_1.testVoiceParameters.basic, type: 'neural' },
                { ...test_data_1.testVoiceParameters.basic, type: 'standard' }
            ];
            const latencies = [];
            for (const voice of voiceTypes) {
                const request = {
                    text: 'Performance test for different voice types',
                    voice,
                    output: test_data_1.testOutputParameters.mp3Link
                };
                const timer = (0, mocks_1.createPerformanceTimer)();
                const event = (0, mocks_1.createMockAPIGatewayEvent)(request);
                const context = (0, mocks_1.createMockLambdaContext)();
                const result = await (0, lambda_handler_1.handler)(event, context);
                const elapsed = timer.elapsed();
                expect(result.statusCode).toBe(200);
                latencies.push(elapsed);
            }
            latencies.forEach(latency => {
                expect(latency).toBeLessThan(3000);
            });
            const avgLatency = latencies.reduce((a, b) => a + b, 0) / latencies.length;
            const maxDeviation = Math.max(...latencies.map(l => Math.abs(l - avgLatency)));
            expect(maxDeviation).toBeLessThan(avgLatency * 0.5);
        });
    });
    describe('Throughput Requirements (Requirement 4.2)', () => {
        it('should handle concurrent requests efficiently', async () => {
            const concurrentRequests = test_data_1.performanceTestData.concurrentRequests.slice(0, 5);
            const timer = (0, mocks_1.createPerformanceTimer)();
            const promises = concurrentRequests.map(async (request, index) => {
                const event = (0, mocks_1.createMockAPIGatewayEvent)({
                    ...request,
                    text: `${request.text} - Request ${index}`
                });
                const context = (0, mocks_1.createMockLambdaContext)();
                return (0, lambda_handler_1.handler)(event, context);
            });
            const results = await Promise.all(promises);
            const elapsed = timer.elapsed();
            results.forEach(result => {
                expect(result.statusCode).toBe(200);
            });
            const avgTimePerRequest = elapsed / concurrentRequests.length;
            expect(avgTimePerRequest).toBeLessThan(2000);
        });
        it('should maintain performance under load', async () => {
            const loadTestRequests = Array.from({ length: 3 }, (_, i) => ({
                text: `Load test request number ${i + 1}`,
                voice: test_data_1.testVoiceParameters.basic,
                output: test_data_1.testOutputParameters.mp3Link
            }));
            const results = [];
            for (const request of loadTestRequests) {
                const timer = (0, mocks_1.createPerformanceTimer)();
                const event = (0, mocks_1.createMockAPIGatewayEvent)(request);
                const context = (0, mocks_1.createMockLambdaContext)();
                const result = await (0, lambda_handler_1.handler)(event, context);
                const elapsed = timer.elapsed();
                expect(result.statusCode).toBe(200);
                results.push(elapsed);
            }
            const avgLatency = results.reduce((a, b) => a + b, 0) / results.length;
            expect(avgLatency).toBeLessThan(2500);
            const maxLatency = Math.max(...results);
            expect(maxLatency).toBeLessThan(avgLatency * 2);
        });
        it('should handle different output formats without significant performance impact', async () => {
            const formats = ['mp3', 'wav', 'ogg'];
            const formatLatencies = {};
            for (const format of formats) {
                const request = {
                    text: 'Performance test for different formats',
                    voice: test_data_1.testVoiceParameters.basic,
                    output: {
                        format,
                        delivery: 'link',
                        quality: '22kHz'
                    }
                };
                const timer = (0, mocks_1.createPerformanceTimer)();
                const event = (0, mocks_1.createMockAPIGatewayEvent)(request);
                const context = (0, mocks_1.createMockLambdaContext)();
                const result = await (0, lambda_handler_1.handler)(event, context);
                const elapsed = timer.elapsed();
                expect(result.statusCode).toBe(200);
                formatLatencies[format] = elapsed;
            }
            Object.values(formatLatencies).forEach(latency => {
                expect(latency).toBeLessThan(3000);
            });
            const latencies = Object.values(formatLatencies);
            const minLatency = Math.min(...latencies);
            const maxLatency = Math.max(...latencies);
            expect(maxLatency / minLatency).toBeLessThan(2);
        });
        it('should optimize cache performance for repeated requests', async () => {
            const baseRequest = {
                text: 'Cache optimization test',
                voice: test_data_1.testVoiceParameters.basic,
                output: test_data_1.testOutputParameters.mp3Link
            };
            const cacheTestResults = [];
            for (let i = 0; i < 3; i++) {
                const timer = (0, mocks_1.createPerformanceTimer)();
                const event = (0, mocks_1.createMockAPIGatewayEvent)(baseRequest);
                const context = (0, mocks_1.createMockLambdaContext)();
                const result = await (0, lambda_handler_1.handler)(event, context);
                const elapsed = timer.elapsed();
                expect(result.statusCode).toBe(200);
                cacheTestResults.push(elapsed);
            }
            const firstRequest = cacheTestResults[0];
            const laterRequests = cacheTestResults.slice(1);
            laterRequests.forEach(latency => {
                expect(latency).toBeLessThan(firstRequest * 1.2);
            });
        });
    });
    describe('Resource Utilization Performance', () => {
        it('should handle memory efficiently for large texts', async () => {
            const largeText = 'This is a large text for memory testing. '.repeat(20);
            const request = {
                text: largeText,
                voice: test_data_1.testVoiceParameters.basic,
                output: test_data_1.testOutputParameters.mp3Link
            };
            const initialMemory = process.memoryUsage();
            const event = (0, mocks_1.createMockAPIGatewayEvent)(request);
            const context = (0, mocks_1.createMockLambdaContext)();
            const result = await (0, lambda_handler_1.handler)(event, context);
            const finalMemory = process.memoryUsage();
            const memoryIncrease = finalMemory.heapUsed - initialMemory.heapUsed;
            expect(result.statusCode).toBe(200);
            expect(memoryIncrease).toBeLessThan(50 * 1024 * 1024);
        });
        it('should clean up resources properly', async () => {
            const request = {
                text: 'Resource cleanup test',
                voice: test_data_1.testVoiceParameters.basic,
                output: test_data_1.testOutputParameters.mp3Link
            };
            const initialMemory = process.memoryUsage();
            for (let i = 0; i < 3; i++) {
                const event = (0, mocks_1.createMockAPIGatewayEvent)({
                    ...request,
                    text: `${request.text} - ${i}`
                });
                const context = (0, mocks_1.createMockLambdaContext)();
                const result = await (0, lambda_handler_1.handler)(event, context);
                expect(result.statusCode).toBe(200);
            }
            if (global.gc) {
                global.gc();
            }
            const finalMemory = process.memoryUsage();
            const memoryIncrease = finalMemory.heapUsed - initialMemory.heapUsed;
            expect(memoryIncrease).toBeLessThan(100 * 1024 * 1024);
        });
    });
    describe('Performance Monitoring and Metrics', () => {
        it('should provide accurate timing metrics', async () => {
            const request = {
                text: 'Timing metrics test',
                voice: test_data_1.testVoiceParameters.basic,
                output: test_data_1.testOutputParameters.mp3Link
            };
            const event = (0, mocks_1.createMockAPIGatewayEvent)(request);
            const context = (0, mocks_1.createMockLambdaContext)();
            const result = await (0, lambda_handler_1.handler)(event, context);
            const body = JSON.parse(result.body);
            expect(result.statusCode).toBe(200);
            expect(body.processing_time).toBeDefined();
            expect(body.processing_time).toBeGreaterThan(0);
            expect(typeof body.processing_time).toBe('number');
        });
        it('should track cache hit rates', async () => {
            const request = {
                text: 'Cache hit rate test',
                voice: test_data_1.testVoiceParameters.basic,
                output: test_data_1.testOutputParameters.mp3Link
            };
            const event = (0, mocks_1.createMockAPIGatewayEvent)(request);
            const context = (0, mocks_1.createMockLambdaContext)();
            const result = await (0, lambda_handler_1.handler)(event, context);
            const body = JSON.parse(result.body);
            expect(result.statusCode).toBe(200);
            expect(body.cache_hit).toBeDefined();
            expect(typeof body.cache_hit).toBe('boolean');
        });
    });
});
//# sourceMappingURL=latency-throughput.performance.test.js.map