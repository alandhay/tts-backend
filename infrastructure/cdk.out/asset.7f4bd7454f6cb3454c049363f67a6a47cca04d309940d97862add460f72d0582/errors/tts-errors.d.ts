export declare enum ErrorCode {
    VALIDATION_ERROR = "VALIDATION_ERROR",
    INVALID_TEXT_LENGTH = "INVALID_TEXT_LENGTH",
    INVALID_VOICE_PARAMETERS = "INVALID_VOICE_PARAMETERS",
    INVALID_OUTPUT_FORMAT = "INVALID_OUTPUT_FORMAT",
    AUTHENTICATION_FAILED = "AUTHENTICATION_FAILED",
    AUTHORIZATION_FAILED = "AUTHORIZATION_FAILED",
    RATE_LIMIT_EXCEEDED = "RATE_LIMIT_EXCEEDED",
    POLLY_SERVICE_ERROR = "POLLY_SERVICE_ERROR",
    S3_SERVICE_ERROR = "S3_SERVICE_ERROR",
    CACHE_SERVICE_ERROR = "CACHE_SERVICE_ERROR",
    SYNTHESIS_FAILED = "SYNTHESIS_FAILED",
    STORAGE_FAILED = "STORAGE_FAILED",
    PROCESSING_TIMEOUT = "PROCESSING_TIMEOUT",
    INTERNAL_SERVER_ERROR = "INTERNAL_SERVER_ERROR",
    SERVICE_UNAVAILABLE = "SERVICE_UNAVAILABLE",
    CONFIGURATION_ERROR = "CONFIGURATION_ERROR"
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
export declare class TTSError extends Error {
    readonly code: ErrorCode;
    readonly statusCode: number;
    readonly details?: Record<string, any>;
    readonly retryable: boolean;
    readonly timestamp: string;
    readonly requestId?: string;
    readonly correlationId?: string;
    readonly cause?: Error;
    constructor(code: ErrorCode, message: string, statusCode: number, options?: {
        details?: Record<string, any>;
        retryable?: boolean;
        requestId?: string;
        correlationId?: string;
        cause?: Error;
    });
    toJSON(): ErrorDetails;
    static fromUnknown(error: unknown, defaultCode?: ErrorCode, requestId?: string): TTSError;
}
export declare class ValidationError extends TTSError {
    constructor(message: string, details?: Record<string, any>, requestId?: string);
}
export declare class AuthenticationError extends TTSError {
    constructor(message?: string, details?: Record<string, any>, requestId?: string);
}
export declare class AuthorizationError extends TTSError {
    constructor(message?: string, details?: Record<string, any>, requestId?: string);
}
export declare class RateLimitError extends TTSError {
    constructor(message?: string, details?: Record<string, any>, requestId?: string);
}
export declare class ServiceError extends TTSError {
    constructor(service: 'polly' | 's3' | 'cache', message: string, details?: Record<string, any>, requestId?: string, retryable?: boolean);
}
export declare class ProcessingError extends TTSError {
    constructor(code: ErrorCode, message: string, details?: Record<string, any>, requestId?: string, retryable?: boolean);
}
export declare class TimeoutError extends TTSError {
    constructor(operation: string, timeoutMs: number, requestId?: string);
}
export declare class ConfigurationError extends TTSError {
    constructor(message: string, details?: Record<string, any>, requestId?: string);
}
export declare class ErrorFactory {
    static createValidationError(validationErrors: Array<{
        field: string;
        message: string;
        value?: any;
    }>, requestId?: string): ValidationError;
    static createServiceError(service: 'polly' | 's3' | 'cache', awsError: any, requestId?: string): ServiceError;
    static createSynthesisError(message: string, cause?: Error, requestId?: string): ProcessingError;
    static createStorageError(message: string, cause?: Error, requestId?: string): ProcessingError;
    private static isRetryableAwsError;
}
export declare class ErrorResponseFormatter {
    static formatErrorResponse(error: TTSError | Error | unknown, requestId?: string): {
        success: false;
        error: ErrorDetails;
        request_id?: string;
    };
    static formatLogError(error: TTSError | Error | unknown, context?: Record<string, any>): Record<string, any>;
}
//# sourceMappingURL=tts-errors.d.ts.map