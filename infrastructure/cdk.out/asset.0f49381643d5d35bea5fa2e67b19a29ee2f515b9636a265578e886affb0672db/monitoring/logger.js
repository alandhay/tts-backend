"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PerformanceTimer = exports.logger = exports.Logger = exports.LogLevel = void 0;
var LogLevel;
(function (LogLevel) {
    LogLevel["DEBUG"] = "DEBUG";
    LogLevel["INFO"] = "INFO";
    LogLevel["WARN"] = "WARN";
    LogLevel["ERROR"] = "ERROR";
})(LogLevel || (exports.LogLevel = LogLevel = {}));
class Logger {
    constructor(config = {}) {
        this.config = {
            service: config.service || 'tts-api-service',
            logLevel: config.logLevel || LogLevel.INFO,
            enableCloudWatch: config.enableCloudWatch || false,
            enableConsole: config.enableConsole !== false,
            cloudWatchLogGroup: config.cloudWatchLogGroup || '/aws/lambda/tts-api-service',
            cloudWatchLogStream: config.cloudWatchLogStream || new Date().toISOString().split('T')[0],
            region: config.region || process.env.AWS_REGION || 'us-east-1',
        };
        if (this.config.enableCloudWatch) {
            this.initializeCloudWatch();
        }
    }
    async initializeCloudWatch() {
        try {
            console.warn('CloudWatch logging packages not available, disabling CloudWatch logging');
            this.config.enableCloudWatch = false;
        }
        catch (error) {
            console.error('Failed to initialize CloudWatch logging:', error);
            this.config.enableCloudWatch = false;
        }
    }
    shouldLog(level) {
        const levels = [LogLevel.DEBUG, LogLevel.INFO, LogLevel.WARN, LogLevel.ERROR];
        const currentLevelIndex = levels.indexOf(this.config.logLevel);
        const messageLevelIndex = levels.indexOf(level);
        return messageLevelIndex >= currentLevelIndex;
    }
    createLogEntry(level, message, metadata, error) {
        const entry = {
            timestamp: new Date().toISOString(),
            level,
            message,
            service: this.config.service,
            requestId: metadata?.requestId,
            correlationId: metadata?.correlationId,
            operation: metadata?.operation,
            duration: metadata?.duration,
            metadata: metadata ? { ...metadata } : undefined,
        };
        if (entry.metadata) {
            const cleanedMetadata = { ...entry.metadata };
            delete cleanedMetadata.requestId;
            delete cleanedMetadata.correlationId;
            delete cleanedMetadata.operation;
            delete cleanedMetadata.duration;
            if (Object.keys(cleanedMetadata).length === 0) {
                delete entry.metadata;
            }
            else {
                entry.metadata = cleanedMetadata;
            }
        }
        if (error) {
            if (error instanceof Error) {
                entry.error = {
                    message: error.message,
                    stack: error.stack,
                    code: error.code,
                    details: error.details,
                };
            }
            else {
                entry.error = {
                    message: error.message || 'Unknown error',
                    code: error.code,
                    details: error.details,
                };
            }
        }
        return entry;
    }
    logToConsole(entry) {
        if (!this.config.enableConsole)
            return;
        const logMethod = entry.level === LogLevel.ERROR ? console.error :
            entry.level === LogLevel.WARN ? console.warn :
                console.log;
        if (entry.level === LogLevel.DEBUG) {
            logMethod(JSON.stringify(entry, null, 2));
        }
        else {
            const shortEntry = {
                timestamp: entry.timestamp,
                level: entry.level,
                message: entry.message,
                requestId: entry.requestId,
                operation: entry.operation,
                duration: entry.duration,
                ...(entry.metadata || {}),
                ...(entry.error && { error: entry.error.message }),
            };
            logMethod(JSON.stringify(shortEntry));
        }
    }
    async logToCloudWatch(_entry) {
        return;
    }
    async log(level, message, metadata, error) {
        if (!this.shouldLog(level))
            return;
        const entry = this.createLogEntry(level, message, metadata, error);
        this.logToConsole(entry);
        if (this.config.enableCloudWatch) {
            this.logToCloudWatch(entry).catch(err => console.error('CloudWatch logging failed:', err));
        }
    }
    async debug(message, metadata) {
        await this.log(LogLevel.DEBUG, message, metadata);
    }
    async info(message, metadata) {
        await this.log(LogLevel.INFO, message, metadata);
    }
    async warn(message, metadata, error) {
        await this.log(LogLevel.WARN, message, metadata, error);
    }
    async error(message, error, metadata) {
        await this.log(LogLevel.ERROR, message, metadata, error);
    }
    async logRequestStart(operation, requestId, metadata) {
        await this.info(`Request started: ${operation}`, {
            operation,
            requestId,
            ...metadata,
        });
    }
    async logRequestComplete(operation, requestId, duration, metadata) {
        await this.info(`Request completed: ${operation}`, {
            operation,
            requestId,
            duration,
            ...metadata,
        });
    }
    async logRequestFailure(operation, requestId, duration, error, metadata) {
        await this.error(`Request failed: ${operation}`, error, {
            operation,
            requestId,
            duration,
            ...metadata,
        });
    }
    async logPerformanceMetrics(operation, metrics) {
        await this.info(`Performance metrics: ${operation}`, {
            operation,
            ...metrics,
        });
    }
    async logHealthCheck(service, healthy, details) {
        const level = healthy ? LogLevel.INFO : LogLevel.WARN;
        const message = `Health check: ${service} is ${healthy ? 'healthy' : 'unhealthy'}`;
        await this.log(level, message, {
            service,
            healthy,
            ...details,
        });
    }
    child(context) {
        const childLogger = new Logger(this.config);
        const originalLog = childLogger.log.bind(childLogger);
        childLogger.log = async (level, message, metadata, error) => {
            const mergedMetadata = { ...context, ...metadata };
            return originalLog(level, message, mergedMetadata, error);
        };
        return childLogger;
    }
    async flush() {
        await new Promise(resolve => setTimeout(resolve, 100));
    }
}
exports.Logger = Logger;
exports.logger = new Logger({
    service: 'tts-api-service',
    logLevel: process.env.LOG_LEVEL || LogLevel.INFO,
    enableCloudWatch: process.env.ENABLE_CLOUDWATCH_LOGS === 'true',
    enableConsole: process.env.ENABLE_CONSOLE_LOGS !== 'false',
    cloudWatchLogGroup: process.env.CLOUDWATCH_LOG_GROUP,
    region: process.env.AWS_REGION,
});
class PerformanceTimer {
    constructor(operation, requestId, customLogger) {
        this.operation = operation;
        this.requestId = requestId;
        this.logger = customLogger || exports.logger;
        this.startTime = Date.now();
    }
    async end(metadata) {
        const duration = Date.now() - this.startTime;
        await this.logger.logPerformanceMetrics(this.operation, {
            duration,
            requestId: this.requestId,
            ...metadata,
        });
        return duration;
    }
    getCurrentDuration() {
        return Date.now() - this.startTime;
    }
}
exports.PerformanceTimer = PerformanceTimer;
//# sourceMappingURL=logger.js.map