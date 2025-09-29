"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const logger_1 = require("./logger");
describe('Logger', () => {
    let logger;
    let consoleSpy;
    beforeEach(() => {
        logger = new logger_1.Logger({
            service: 'test-service',
            logLevel: logger_1.LogLevel.DEBUG,
            enableCloudWatch: false,
            enableConsole: true,
        });
        consoleSpy = jest.spyOn(console, 'log').mockImplementation();
        jest.spyOn(console, 'warn').mockImplementation();
        jest.spyOn(console, 'error').mockImplementation();
    });
    afterEach(() => {
        consoleSpy.mockRestore();
        jest.clearAllMocks();
    });
    describe('log level filtering', () => {
        it('should log messages at or above configured level', async () => {
            const infoLogger = new logger_1.Logger({
                service: 'test-service',
                logLevel: logger_1.LogLevel.INFO,
                enableConsole: true,
                enableCloudWatch: false,
            });
            await infoLogger.debug('Debug message');
            await infoLogger.info('Info message');
            await infoLogger.warn('Warn message');
            await infoLogger.error('Error message');
            expect(console.log).toHaveBeenCalledTimes(1);
            expect(console.warn).toHaveBeenCalledTimes(1);
            expect(console.error).toHaveBeenCalledTimes(1);
        });
        it('should log all messages when level is DEBUG', async () => {
            await logger.debug('Debug message');
            await logger.info('Info message');
            await logger.warn('Warn message');
            await logger.error('Error message');
            expect(console.log).toHaveBeenCalledTimes(2);
            expect(console.warn).toHaveBeenCalledTimes(1);
            expect(console.error).toHaveBeenCalledTimes(1);
        });
    });
    describe('log entry creation', () => {
        it('should create proper log entry structure', async () => {
            const metadata = {
                requestId: 'req-123',
                operation: 'test-op',
                duration: 100,
                customField: 'value',
            };
            await logger.info('Test message', metadata);
            expect(console.log).toHaveBeenCalledWith(expect.stringContaining('"level":"INFO"'));
            expect(console.log).toHaveBeenCalledWith(expect.stringContaining('"message":"Test message"'));
            expect(console.log).toHaveBeenCalledWith(expect.stringContaining('"requestId":"req-123"'));
            expect(console.log).toHaveBeenCalledWith(expect.stringContaining('"operation":"test-op"'));
            expect(console.log).toHaveBeenCalledWith(expect.stringContaining('"duration":100'));
        });
        it('should include error information in log entry', async () => {
            const error = new Error('Test error');
            error.stack = 'Error stack trace';
            await logger.error('Error occurred', error);
            const logCall = console.error.mock.calls[0][0];
            const logEntry = JSON.parse(logCall);
            expect(logEntry.error).toMatchObject({
                message: 'Test error',
                stack: 'Error stack trace',
            });
        });
        it('should handle error objects without stack trace', async () => {
            const errorObj = {
                message: 'Custom error',
                code: 'CUSTOM_ERROR',
                details: { field: 'value' },
            };
            await logger.error('Error occurred', errorObj);
            const logCall = console.error.mock.calls[0][0];
            const logEntry = JSON.parse(logCall);
            expect(logEntry.error).toMatchObject({
                message: 'Custom error',
                code: 'CUSTOM_ERROR',
                details: { field: 'value' },
            });
        });
    });
    describe('specialized logging methods', () => {
        it('should log request start', async () => {
            await logger.logRequestStart('tts-process', 'req-123', { textLength: 100 });
            expect(console.log).toHaveBeenCalledWith(expect.stringContaining('"message":"Request started: tts-process"'));
            expect(console.log).toHaveBeenCalledWith(expect.stringContaining('"operation":"tts-process"'));
            expect(console.log).toHaveBeenCalledWith(expect.stringContaining('"requestId":"req-123"'));
        });
        it('should log request completion', async () => {
            await logger.logRequestComplete('tts-process', 'req-123', 1500, { cacheHit: true });
            expect(console.log).toHaveBeenCalledWith(expect.stringContaining('"message":"Request completed: tts-process"'));
            expect(console.log).toHaveBeenCalledWith(expect.stringContaining('"duration":1500'));
        });
        it('should log request failure', async () => {
            const error = new Error('Processing failed');
            await logger.logRequestFailure('tts-process', 'req-123', 1500, error, { step: 'polly' });
            expect(console.error).toHaveBeenCalledWith(expect.stringContaining('"message":"Request failed: tts-process"'));
            expect(console.error).toHaveBeenCalledWith(expect.stringContaining('"duration":1500'));
        });
        it('should log performance metrics', async () => {
            const metrics = {
                duration: 1200,
                cacheHit: true,
                audioSize: 50000,
                requestId: 'req-123',
            };
            await logger.logPerformanceMetrics('tts-process', metrics);
            expect(console.log).toHaveBeenCalledWith(expect.stringContaining('"message":"Performance metrics: tts-process"'));
            expect(console.log).toHaveBeenCalledWith(expect.stringContaining('"duration":1200'));
            expect(console.log).toHaveBeenCalledWith(expect.stringContaining('"cacheHit":true'));
        });
        it('should log health check results', async () => {
            await logger.logHealthCheck('polly', true, { region: 'us-east-1' });
            expect(console.log).toHaveBeenCalledWith(expect.stringContaining('"message":"Health check: polly is healthy"'));
            expect(console.log).toHaveBeenCalledWith(expect.stringContaining('"healthy":true'));
            await logger.logHealthCheck('s3', false, { error: 'Connection failed' });
            expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('"message":"Health check: s3 is unhealthy"'));
            expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('"healthy":false'));
        });
    });
    describe('child logger', () => {
        it('should create child logger with additional context', async () => {
            const childLogger = logger.child({ requestId: 'req-123', operation: 'tts-process' });
            await childLogger.info('Child logger message', { step: 'validation' });
            expect(console.log).toHaveBeenCalledWith(expect.stringContaining('"requestId":"req-123"'));
            expect(console.log).toHaveBeenCalledWith(expect.stringContaining('"operation":"tts-process"'));
            expect(console.log).toHaveBeenCalledWith(expect.stringContaining('"step":"validation"'));
        });
        it('should merge context with method metadata', async () => {
            const childLogger = logger.child({ requestId: 'req-123' });
            await childLogger.info('Test message', { requestId: 'req-456', newField: 'value' });
            expect(console.log).toHaveBeenCalledWith(expect.stringContaining('"requestId":"req-456"'));
            expect(console.log).toHaveBeenCalledWith(expect.stringContaining('"newField":"value"'));
        });
    });
    describe('console output formatting', () => {
        it('should format debug logs with full JSON', async () => {
            await logger.debug('Debug message', { field: 'value' });
            const logCall = console.log.mock.calls[0][0];
            const parsed = JSON.parse(logCall);
            expect(parsed).toMatchObject({
                level: 'DEBUG',
                message: 'Debug message',
                service: 'test-service',
                metadata: { field: 'value' },
            });
        });
        it('should format non-debug logs with short format', async () => {
            await logger.info('Info message', { field: 'value', requestId: 'req-123' });
            const logCall = console.log.mock.calls[0][0];
            const parsed = JSON.parse(logCall);
            expect(parsed).not.toHaveProperty('metadata');
            expect(parsed).toMatchObject({
                level: 'INFO',
                message: 'Info message',
                requestId: 'req-123',
            });
        });
    });
    describe('CloudWatch integration', () => {
        it('should handle CloudWatch initialization gracefully when disabled', async () => {
            const cloudWatchLogger = new logger_1.Logger({
                service: 'test-service',
                enableCloudWatch: false,
                enableConsole: true,
            });
            await cloudWatchLogger.info('Test message');
            expect(console.log).toHaveBeenCalled();
        });
        it('should work when CloudWatch is enabled but packages not available', async () => {
            const cloudWatchLogger = new logger_1.Logger({
                service: 'test-service',
                enableCloudWatch: true,
                enableConsole: true,
            });
            await cloudWatchLogger.info('Test message');
            expect(console.log).toHaveBeenCalled();
        });
    });
    describe('flush method', () => {
        it('should complete flush operation', async () => {
            const startTime = Date.now();
            await logger.flush();
            const endTime = Date.now();
            expect(endTime - startTime).toBeGreaterThanOrEqual(100);
        });
    });
});
describe('PerformanceTimer', () => {
    let mockLogger;
    beforeEach(() => {
        mockLogger = {
            logPerformanceMetrics: jest.fn(),
        };
    });
    it('should track timing and log performance metrics', async () => {
        const timer = new logger_1.PerformanceTimer('test-operation', 'req-123', mockLogger);
        await new Promise(resolve => setTimeout(resolve, 50));
        const duration = await timer.end({ cacheHit: true });
        expect(duration).toBeGreaterThanOrEqual(50);
        expect(mockLogger.logPerformanceMetrics).toHaveBeenCalledWith('test-operation', {
            duration: expect.any(Number),
            requestId: 'req-123',
            cacheHit: true,
        });
    });
    it('should get current duration without ending', async () => {
        const timer = new logger_1.PerformanceTimer('test-operation', 'req-123', mockLogger);
        await new Promise(resolve => setTimeout(resolve, 30));
        const duration = timer.getCurrentDuration();
        expect(duration).toBeGreaterThanOrEqual(30);
        expect(mockLogger.logPerformanceMetrics).not.toHaveBeenCalled();
    });
    it('should use default logger when none provided', async () => {
        const timer = new logger_1.PerformanceTimer('test-operation', 'req-123');
        await timer.end();
    });
});
//# sourceMappingURL=logger.test.js.map