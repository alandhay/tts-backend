/**
 * Structured error classes for TTS API service
 */

export enum ErrorCode {
  // Validation errors (400)
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  INVALID_TEXT_LENGTH = 'INVALID_TEXT_LENGTH',
  INVALID_VOICE_PARAMETERS = 'INVALID_VOICE_PARAMETERS',
  INVALID_OUTPUT_FORMAT = 'INVALID_OUTPUT_FORMAT',
  
  // Authentication/Authorization errors (401/403)
  AUTHENTICATION_FAILED = 'AUTHENTICATION_FAILED',
  AUTHORIZATION_FAILED = 'AUTHORIZATION_FAILED',
  RATE_LIMIT_EXCEEDED = 'RATE_LIMIT_EXCEEDED',
  
  // Service errors (500)
  POLLY_SERVICE_ERROR = 'POLLY_SERVICE_ERROR',
  S3_SERVICE_ERROR = 'S3_SERVICE_ERROR',
  CACHE_SERVICE_ERROR = 'CACHE_SERVICE_ERROR',
  
  // Processing errors (500)
  SYNTHESIS_FAILED = 'SYNTHESIS_FAILED',
  STORAGE_FAILED = 'STORAGE_FAILED',
  PROCESSING_TIMEOUT = 'PROCESSING_TIMEOUT',
  
  // System errors (500)
  INTERNAL_SERVER_ERROR = 'INTERNAL_SERVER_ERROR',
  SERVICE_UNAVAILABLE = 'SERVICE_UNAVAILABLE',
  CONFIGURATION_ERROR = 'CONFIGURATION_ERROR',
}

export interface ErrorDetails {
  code: ErrorCode;
  message: string;
  statusCode: number;
  details?: Record<string, any>;
  retryable?: boolean;
  timestamp?: string;
  requestId?: string;
  correlationId?: string;
}

/**
 * Base TTS error class
 */
export class TTSError extends Error {
  public readonly code: ErrorCode;
  public readonly statusCode: number;
  public readonly details?: Record<string, any>;
  public readonly retryable: boolean;
  public readonly timestamp: string;
  public readonly requestId?: string;
  public readonly correlationId?: string;
  public readonly cause?: Error;

  constructor(
    code: ErrorCode,
    message: string,
    statusCode: number,
    options: {
      details?: Record<string, any>;
      retryable?: boolean;
      requestId?: string;
      correlationId?: string;
      cause?: Error;
    } = {}
  ) {
    super(message);
    this.name = 'TTSError';
    this.code = code;
    this.statusCode = statusCode;
    this.details = options.details;
    this.retryable = options.retryable || false;
    this.timestamp = new Date().toISOString();
    this.requestId = options.requestId;
    this.correlationId = options.correlationId;

    if (options.cause) {
      this.cause = options.cause;
    }

    // Maintain proper stack trace
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, TTSError);
    }
  }

  /**
   * Convert error to JSON format for API responses
   */
  toJSON(): ErrorDetails {
    return {
      code: this.code,
      message: this.message,
      statusCode: this.statusCode,
      details: this.details,
      retryable: this.retryable,
      timestamp: this.timestamp,
      requestId: this.requestId,
      correlationId: this.correlationId,
    };
  }

  /**
   * Create error from unknown error type
   */
  static fromUnknown(
    error: unknown,
    defaultCode: ErrorCode = ErrorCode.INTERNAL_SERVER_ERROR,
    requestId?: string
  ): TTSError {
    if (error instanceof TTSError) {
      return error;
    }

    if (error instanceof Error) {
      return new TTSError(
        defaultCode,
        error.message,
        500,
        {
          details: { originalError: error.name },
          requestId,
          cause: error,
        }
      );
    }

    return new TTSError(
      defaultCode,
      'Unknown error occurred',
      500,
      {
        details: { originalError: String(error) },
        requestId,
      }
    );
  }
}

/**
 * Validation error class
 */
export class ValidationError extends TTSError {
  constructor(
    message: string,
    details?: Record<string, any>,
    requestId?: string
  ) {
    super(ErrorCode.VALIDATION_ERROR, message, 400, {
      details,
      requestId,
      retryable: false,
    });
    this.name = 'ValidationError';
  }
}

/**
 * Authentication error class
 */
export class AuthenticationError extends TTSError {
  constructor(
    message: string = 'Authentication failed',
    details?: Record<string, any>,
    requestId?: string
  ) {
    super(ErrorCode.AUTHENTICATION_FAILED, message, 401, {
      details,
      requestId,
      retryable: false,
    });
    this.name = 'AuthenticationError';
  }
}

/**
 * Authorization error class
 */
export class AuthorizationError extends TTSError {
  constructor(
    message: string = 'Authorization failed',
    details?: Record<string, any>,
    requestId?: string
  ) {
    super(ErrorCode.AUTHORIZATION_FAILED, message, 403, {
      details,
      requestId,
      retryable: false,
    });
    this.name = 'AuthorizationError';
  }
}

/**
 * Rate limit error class
 */
export class RateLimitError extends TTSError {
  constructor(
    message: string = 'Rate limit exceeded',
    details?: Record<string, any>,
    requestId?: string
  ) {
    super(ErrorCode.RATE_LIMIT_EXCEEDED, message, 429, {
      details,
      requestId,
      retryable: true,
    });
    this.name = 'RateLimitError';
  }
}

/**
 * Service error class for AWS service failures
 */
export class ServiceError extends TTSError {
  constructor(
    service: 'polly' | 's3' | 'cache',
    message: string,
    details?: Record<string, any>,
    requestId?: string,
    retryable: boolean = true
  ) {
    const codeMap = {
      polly: ErrorCode.POLLY_SERVICE_ERROR,
      s3: ErrorCode.S3_SERVICE_ERROR,
      cache: ErrorCode.CACHE_SERVICE_ERROR,
    };

    super(codeMap[service], message, 500, {
      details: { service, ...details },
      requestId,
      retryable,
    });
    this.name = 'ServiceError';
  }
}

/**
 * Processing error class
 */
export class ProcessingError extends TTSError {
  constructor(
    code: ErrorCode,
    message: string,
    details?: Record<string, any>,
    requestId?: string,
    retryable: boolean = false
  ) {
    super(code, message, 500, {
      details,
      requestId,
      retryable,
    });
    this.name = 'ProcessingError';
  }
}

/**
 * Timeout error class
 */
export class TimeoutError extends TTSError {
  constructor(
    operation: string,
    timeoutMs: number,
    requestId?: string
  ) {
    super(
      ErrorCode.PROCESSING_TIMEOUT,
      `Operation '${operation}' timed out after ${timeoutMs}ms`,
      500,
      {
        details: { operation, timeoutMs },
        requestId,
        retryable: true,
      }
    );
    this.name = 'TimeoutError';
  }
}

/**
 * Configuration error class
 */
export class ConfigurationError extends TTSError {
  constructor(
    message: string,
    details?: Record<string, any>,
    requestId?: string
  ) {
    super(ErrorCode.CONFIGURATION_ERROR, message, 500, {
      details,
      requestId,
      retryable: false,
    });
    this.name = 'ConfigurationError';
  }
}

/**
 * Error factory for creating appropriate error types
 */
export class ErrorFactory {
  /**
   * Create validation error from validation results
   */
  static createValidationError(
    validationErrors: Array<{ field: string; message: string; value?: any }>,
    requestId?: string
  ): ValidationError {
    const message = `Validation failed: ${validationErrors.map(e => e.message).join(', ')}`;
    return new ValidationError(message, { validationErrors }, requestId);
  }

  /**
   * Create service error from AWS SDK error
   */
  static createServiceError(
    service: 'polly' | 's3' | 'cache',
    awsError: any,
    requestId?: string
  ): ServiceError {
    const message = awsError.message || `${service} service error`;
    const details = {
      awsErrorCode: awsError.name || awsError.code,
      awsErrorMessage: awsError.message,
      statusCode: awsError.$metadata?.httpStatusCode,
      requestId: awsError.$metadata?.requestId,
    };

    // Determine if error is retryable based on AWS error type
    const retryable = this.isRetryableAwsError(awsError);

    return new ServiceError(service, message, details, requestId, retryable);
  }

  /**
   * Create processing error for synthesis failures
   */
  static createSynthesisError(
    message: string,
    cause?: Error,
    requestId?: string
  ): ProcessingError {
    return new ProcessingError(
      ErrorCode.SYNTHESIS_FAILED,
      message,
      { cause: cause?.message },
      requestId
    );
  }

  /**
   * Create processing error for storage failures
   */
  static createStorageError(
    message: string,
    cause?: Error,
    requestId?: string
  ): ProcessingError {
    return new ProcessingError(
      ErrorCode.STORAGE_FAILED,
      message,
      { cause: cause?.message },
      requestId
    );
  }

  /**
   * Determine if AWS error is retryable
   */
  private static isRetryableAwsError(error: any): boolean {
    const retryableErrors = [
      'ThrottlingException',
      'ServiceUnavailableException',
      'InternalServerError',
      'RequestTimeout',
      'NetworkingError',
      'TimeoutError',
      'ServiceFailureException',
    ];

    const errorName = error.name || error.code || '';
    return retryableErrors.some(retryableError => 
      errorName.includes(retryableError)
    );
  }
}

/**
 * Error response formatter for API responses
 */
export class ErrorResponseFormatter {
  /**
   * Format error for API response
   */
  static formatErrorResponse(error: TTSError | Error | unknown, requestId?: string): {
    success: false;
    error: ErrorDetails;
    request_id?: string;
  } {
    let ttsError: TTSError;

    if (error instanceof TTSError) {
      ttsError = error;
    } else {
      ttsError = TTSError.fromUnknown(error, ErrorCode.INTERNAL_SERVER_ERROR, requestId);
    }

    return {
      success: false,
      error: ttsError.toJSON(),
      request_id: requestId || ttsError.requestId,
    };
  }

  /**
   * Format error for CloudWatch logging
   */
  static formatLogError(error: TTSError | Error | unknown, context?: Record<string, any>): Record<string, any> {
    let ttsError: TTSError;

    if (error instanceof TTSError) {
      ttsError = error;
    } else {
      ttsError = TTSError.fromUnknown(error);
    }

    return {
      timestamp: ttsError.timestamp,
      level: 'ERROR',
      error: {
        code: ttsError.code,
        message: ttsError.message,
        statusCode: ttsError.statusCode,
        retryable: ttsError.retryable,
        stack: ttsError.stack,
      },
      details: ttsError.details,
      requestId: ttsError.requestId,
      correlationId: ttsError.correlationId,
      context,
    };
  }
}