/**
 * Structured logging system with CloudWatch integration
 */

export enum LogLevel {
  DEBUG = 'DEBUG',
  INFO = 'INFO',
  WARN = 'WARN',
  ERROR = 'ERROR',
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

/**
 * Structured logger with CloudWatch integration
 */
export class Logger {
  private config: LoggerConfig;
  // CloudWatch functionality disabled for now

  constructor(config: Partial<LoggerConfig> = {}) {
    this.config = {
      service: config.service || 'tts-api-service',
      logLevel: config.logLevel || LogLevel.INFO,
      enableCloudWatch: config.enableCloudWatch || false,
      enableConsole: config.enableConsole !== false, // Default to true
      cloudWatchLogGroup: config.cloudWatchLogGroup || '/aws/lambda/tts-api-service',
      cloudWatchLogStream: config.cloudWatchLogStream || new Date().toISOString().split('T')[0],
      region: config.region || process.env.AWS_REGION || 'us-east-1',
    };

    if (this.config.enableCloudWatch) {
      this.initializeCloudWatch();
    }
  }

  /**
   * Initialize CloudWatch Logs client
   */
  private async initializeCloudWatch(): Promise<void> {
    try {
      // CloudWatch packages not available in current setup
      console.warn('CloudWatch logging packages not available, disabling CloudWatch logging');
      this.config.enableCloudWatch = false;
    } catch (error) {
      console.error('Failed to initialize CloudWatch logging:', error);
      this.config.enableCloudWatch = false;
    }
  }



  /**
   * Check if log level should be logged
   */
  private shouldLog(level: LogLevel): boolean {
    const levels = [LogLevel.DEBUG, LogLevel.INFO, LogLevel.WARN, LogLevel.ERROR];
    const currentLevelIndex = levels.indexOf(this.config.logLevel);
    const messageLevelIndex = levels.indexOf(level);
    return messageLevelIndex >= currentLevelIndex;
  }

  /**
   * Create log entry
   */
  private createLogEntry(
    level: LogLevel,
    message: string,
    metadata?: Record<string, any>,
    error?: Error | Record<string, any>
  ): LogEntry {
    const entry: LogEntry = {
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

    // Clean up metadata to avoid duplication in top-level fields
    if (entry.metadata) {
      const cleanedMetadata = { ...entry.metadata };
      delete cleanedMetadata.requestId;
      delete cleanedMetadata.correlationId;
      delete cleanedMetadata.operation;
      delete cleanedMetadata.duration;
      
      if (Object.keys(cleanedMetadata).length === 0) {
        delete entry.metadata;
      } else {
        entry.metadata = cleanedMetadata;
      }
    }

    // Add error information
    if (error) {
      if (error instanceof Error) {
        entry.error = {
          message: error.message,
          stack: error.stack,
          code: (error as any).code,
          details: (error as any).details,
        };
      } else {
        entry.error = {
          message: error.message || 'Unknown error',
          code: error.code,
          details: error.details,
        };
      }
    }

    return entry;
  }

  /**
   * Log entry to console
   */
  private logToConsole(entry: LogEntry): void {
    if (!this.config.enableConsole) return;

    const logMethod = entry.level === LogLevel.ERROR ? console.error :
                     entry.level === LogLevel.WARN ? console.warn :
                     console.log;

    if (entry.level === LogLevel.DEBUG) {
      logMethod(JSON.stringify(entry, null, 2));
    } else {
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

  /**
   * Log entry to CloudWatch
   */
  private async logToCloudWatch(_entry: LogEntry): Promise<void> {
    // CloudWatch functionality disabled
    return;
  }

  /**
   * Main logging method
   */
  private async log(
    level: LogLevel,
    message: string,
    metadata?: Record<string, any>,
    error?: Error | Record<string, any>
  ): Promise<void> {
    if (!this.shouldLog(level)) return;

    const entry = this.createLogEntry(level, message, metadata, error);

    // Log to console
    this.logToConsole(entry);

    // Log to CloudWatch (async, don't wait)
    if (this.config.enableCloudWatch) {
      this.logToCloudWatch(entry).catch(err => 
        console.error('CloudWatch logging failed:', err)
      );
    }
  }

  /**
   * Debug logging
   */
  async debug(message: string, metadata?: Record<string, any>): Promise<void> {
    await this.log(LogLevel.DEBUG, message, metadata);
  }

  /**
   * Info logging
   */
  async info(message: string, metadata?: Record<string, any>): Promise<void> {
    await this.log(LogLevel.INFO, message, metadata);
  }

  /**
   * Warning logging
   */
  async warn(message: string, metadata?: Record<string, any>, error?: Error): Promise<void> {
    await this.log(LogLevel.WARN, message, metadata, error);
  }

  /**
   * Error logging
   */
  async error(message: string, error?: Error | Record<string, any>, metadata?: Record<string, any>): Promise<void> {
    await this.log(LogLevel.ERROR, message, metadata, error);
  }

  /**
   * Log request start
   */
  async logRequestStart(
    operation: string,
    requestId: string,
    metadata?: Record<string, any>
  ): Promise<void> {
    await this.info(`Request started: ${operation}`, {
      operation,
      requestId,
      ...metadata,
    });
  }

  /**
   * Log request completion
   */
  async logRequestComplete(
    operation: string,
    requestId: string,
    duration: number,
    metadata?: Record<string, any>
  ): Promise<void> {
    await this.info(`Request completed: ${operation}`, {
      operation,
      requestId,
      duration,
      ...metadata,
    });
  }

  /**
   * Log request failure
   */
  async logRequestFailure(
    operation: string,
    requestId: string,
    duration: number,
    error: Error | Record<string, any>,
    metadata?: Record<string, any>
  ): Promise<void> {
    await this.error(`Request failed: ${operation}`, error, {
      operation,
      requestId,
      duration,
      ...metadata,
    });
  }

  /**
   * Log performance metrics
   */
  async logPerformanceMetrics(
    operation: string,
    metrics: {
      duration: number;
      cacheHit?: boolean;
      audioSize?: number;
      requestId?: string;
      [key: string]: any;
    }
  ): Promise<void> {
    await this.info(`Performance metrics: ${operation}`, {
      operation,
      ...metrics,
    });
  }

  /**
   * Log service health check
   */
  async logHealthCheck(
    service: string,
    healthy: boolean,
    details?: Record<string, any>
  ): Promise<void> {
    const level = healthy ? LogLevel.INFO : LogLevel.WARN;
    const message = `Health check: ${service} is ${healthy ? 'healthy' : 'unhealthy'}`;
    
    await this.log(level, message, {
      service,
      healthy,
      ...details,
    });
  }

  /**
   * Create child logger with additional context
   */
  child(context: Record<string, any>): Logger {
    const childLogger = new Logger(this.config);
    
    // Override log method to include context
    const originalLog = childLogger.log.bind(childLogger);
    childLogger.log = async (level, message, metadata, error) => {
      const mergedMetadata = { ...context, ...metadata };
      return originalLog(level, message, mergedMetadata, error);
    };

    return childLogger;
  }

  /**
   * Flush any pending logs (useful for Lambda)
   */
  async flush(): Promise<void> {
    // In a real implementation, you might want to wait for CloudWatch logs to be sent
    // For now, just add a small delay to allow async operations to complete
    await new Promise(resolve => setTimeout(resolve, 100));
  }
}

/**
 * Default logger instance
 */
export const logger = new Logger({
  service: 'tts-api-service',
  logLevel: (process.env.LOG_LEVEL as LogLevel) || LogLevel.INFO,
  enableCloudWatch: process.env.ENABLE_CLOUDWATCH_LOGS === 'true',
  enableConsole: process.env.ENABLE_CONSOLE_LOGS !== 'false',
  cloudWatchLogGroup: process.env.CLOUDWATCH_LOG_GROUP,
  region: process.env.AWS_REGION,
});

/**
 * Performance timing utility
 */
export class PerformanceTimer {
  private startTime: number;
  private operation: string;
  private requestId?: string;
  private logger: Logger;

  constructor(operation: string, requestId?: string, customLogger?: Logger) {
    this.operation = operation;
    this.requestId = requestId;
    this.logger = customLogger || logger;
    this.startTime = Date.now();
  }

  /**
   * End timing and log performance
   */
  async end(metadata?: Record<string, any>): Promise<number> {
    const duration = Date.now() - this.startTime;
    
    await this.logger.logPerformanceMetrics(this.operation, {
      duration,
      requestId: this.requestId,
      ...metadata,
    });

    return duration;
  }

  /**
   * Get current duration without ending
   */
  getCurrentDuration(): number {
    return Date.now() - this.startTime;
  }
}