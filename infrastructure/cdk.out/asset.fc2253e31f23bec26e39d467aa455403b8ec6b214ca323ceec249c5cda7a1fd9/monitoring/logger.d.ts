export declare enum LogLevel {
    DEBUG = "DEBUG",
    INFO = "INFO",
    WARN = "WARN",
    ERROR = "ERROR"
}
export interface LogEntry {
    timestamp: string;
    level: LogLevel;
    message: string;
    requestId?: string;
    correlationId?: string;
    service: string;
    operation?: string;
    duration?: number;
    metadata?: Record<string, any>;
    error?: {
        code?: string;
        message: string;
        stack?: string;
        details?: Record<string, any>;
    };
}
export interface LoggerConfig {
    service: string;
    logLevel: LogLevel;
    enableCloudWatch: boolean;
    enableConsole: boolean;
    cloudWatchLogGroup?: string;
    cloudWatchLogStream?: string;
    region?: string;
}
export declare class Logger {
    private config;
    constructor(config?: Partial<LoggerConfig>);
    private initializeCloudWatch;
    private shouldLog;
    private createLogEntry;
    private logToConsole;
    private logToCloudWatch;
    private log;
    debug(message: string, metadata?: Record<string, any>): Promise<void>;
    info(message: string, metadata?: Record<string, any>): Promise<void>;
    warn(message: string, metadata?: Record<string, any>, error?: Error): Promise<void>;
    error(message: string, error?: Error | Record<string, any>, metadata?: Record<string, any>): Promise<void>;
    logRequestStart(operation: string, requestId: string, metadata?: Record<string, any>): Promise<void>;
    logRequestComplete(operation: string, requestId: string, duration: number, metadata?: Record<string, any>): Promise<void>;
    logRequestFailure(operation: string, requestId: string, duration: number, error: Error | Record<string, any>, metadata?: Record<string, any>): Promise<void>;
    logPerformanceMetrics(operation: string, metrics: {
        duration: number;
        cacheHit?: boolean;
        audioSize?: number;
        requestId?: string;
        [key: string]: any;
    }): Promise<void>;
    logHealthCheck(service: string, healthy: boolean, details?: Record<string, any>): Promise<void>;
    child(context: Record<string, any>): Logger;
    flush(): Promise<void>;
}
export declare const logger: Logger;
export declare class PerformanceTimer {
    private startTime;
    private operation;
    private requestId?;
    private logger;
    constructor(operation: string, requestId?: string, customLogger?: Logger);
    end(metadata?: Record<string, any>): Promise<number>;
    getCurrentDuration(): number;
}
//# sourceMappingURL=logger.d.ts.map