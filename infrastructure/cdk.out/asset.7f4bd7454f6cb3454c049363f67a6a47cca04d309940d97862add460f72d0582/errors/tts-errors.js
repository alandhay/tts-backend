"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ErrorResponseFormatter = exports.ErrorFactory = exports.ConfigurationError = exports.TimeoutError = exports.ProcessingError = exports.ServiceError = exports.RateLimitError = exports.AuthorizationError = exports.AuthenticationError = exports.ValidationError = exports.TTSError = exports.ErrorCode = void 0;
var ErrorCode;
(function (ErrorCode) {
    ErrorCode["VALIDATION_ERROR"] = "VALIDATION_ERROR";
    ErrorCode["INVALID_TEXT_LENGTH"] = "INVALID_TEXT_LENGTH";
    ErrorCode["INVALID_VOICE_PARAMETERS"] = "INVALID_VOICE_PARAMETERS";
    ErrorCode["INVALID_OUTPUT_FORMAT"] = "INVALID_OUTPUT_FORMAT";
    ErrorCode["AUTHENTICATION_FAILED"] = "AUTHENTICATION_FAILED";
    ErrorCode["AUTHORIZATION_FAILED"] = "AUTHORIZATION_FAILED";
    ErrorCode["RATE_LIMIT_EXCEEDED"] = "RATE_LIMIT_EXCEEDED";
    ErrorCode["POLLY_SERVICE_ERROR"] = "POLLY_SERVICE_ERROR";
    ErrorCode["S3_SERVICE_ERROR"] = "S3_SERVICE_ERROR";
    ErrorCode["CACHE_SERVICE_ERROR"] = "CACHE_SERVICE_ERROR";
    ErrorCode["SYNTHESIS_FAILED"] = "SYNTHESIS_FAILED";
    ErrorCode["STORAGE_FAILED"] = "STORAGE_FAILED";
    ErrorCode["PROCESSING_TIMEOUT"] = "PROCESSING_TIMEOUT";
    ErrorCode["INTERNAL_SERVER_ERROR"] = "INTERNAL_SERVER_ERROR";
    ErrorCode["SERVICE_UNAVAILABLE"] = "SERVICE_UNAVAILABLE";
    ErrorCode["CONFIGURATION_ERROR"] = "CONFIGURATION_ERROR";
})(ErrorCode || (exports.ErrorCode = ErrorCode = {}));
class TTSError extends Error {
    constructor(code, message, statusCode, options = {}) {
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
        if (Error.captureStackTrace) {
            Error.captureStackTrace(this, TTSError);
        }
    }
    toJSON() {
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
    static fromUnknown(error, defaultCode = ErrorCode.INTERNAL_SERVER_ERROR, requestId) {
        if (error instanceof TTSError) {
            return error;
        }
        if (error instanceof Error) {
            return new TTSError(defaultCode, error.message, 500, {
                details: { originalError: error.name },
                requestId,
                cause: error,
            });
        }
        return new TTSError(defaultCode, 'Unknown error occurred', 500, {
            details: { originalError: String(error) },
            requestId,
        });
    }
}
exports.TTSError = TTSError;
class ValidationError extends TTSError {
    constructor(message, details, requestId) {
        super(ErrorCode.VALIDATION_ERROR, message, 400, {
            details,
            requestId,
            retryable: false,
        });
        this.name = 'ValidationError';
    }
}
exports.ValidationError = ValidationError;
class AuthenticationError extends TTSError {
    constructor(message = 'Authentication failed', details, requestId) {
        super(ErrorCode.AUTHENTICATION_FAILED, message, 401, {
            details,
            requestId,
            retryable: false,
        });
        this.name = 'AuthenticationError';
    }
}
exports.AuthenticationError = AuthenticationError;
class AuthorizationError extends TTSError {
    constructor(message = 'Authorization failed', details, requestId) {
        super(ErrorCode.AUTHORIZATION_FAILED, message, 403, {
            details,
            requestId,
            retryable: false,
        });
        this.name = 'AuthorizationError';
    }
}
exports.AuthorizationError = AuthorizationError;
class RateLimitError extends TTSError {
    constructor(message = 'Rate limit exceeded', details, requestId) {
        super(ErrorCode.RATE_LIMIT_EXCEEDED, message, 429, {
            details,
            requestId,
            retryable: true,
        });
        this.name = 'RateLimitError';
    }
}
exports.RateLimitError = RateLimitError;
class ServiceError extends TTSError {
    constructor(service, message, details, requestId, retryable = true) {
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
exports.ServiceError = ServiceError;
class ProcessingError extends TTSError {
    constructor(code, message, details, requestId, retryable = false) {
        super(code, message, 500, {
            details,
            requestId,
            retryable,
        });
        this.name = 'ProcessingError';
    }
}
exports.ProcessingError = ProcessingError;
class TimeoutError extends TTSError {
    constructor(operation, timeoutMs, requestId) {
        super(ErrorCode.PROCESSING_TIMEOUT, `Operation '${operation}' timed out after ${timeoutMs}ms`, 500, {
            details: { operation, timeoutMs },
            requestId,
            retryable: true,
        });
        this.name = 'TimeoutError';
    }
}
exports.TimeoutError = TimeoutError;
class ConfigurationError extends TTSError {
    constructor(message, details, requestId) {
        super(ErrorCode.CONFIGURATION_ERROR, message, 500, {
            details,
            requestId,
            retryable: false,
        });
        this.name = 'ConfigurationError';
    }
}
exports.ConfigurationError = ConfigurationError;
class ErrorFactory {
    static createValidationError(validationErrors, requestId) {
        const message = `Validation failed: ${validationErrors.map(e => e.message).join(', ')}`;
        return new ValidationError(message, { validationErrors }, requestId);
    }
    static createServiceError(service, awsError, requestId) {
        const message = awsError.message || `${service} service error`;
        const details = {
            awsErrorCode: awsError.name || awsError.code,
            awsErrorMessage: awsError.message,
            statusCode: awsError.$metadata?.httpStatusCode,
            requestId: awsError.$metadata?.requestId,
        };
        const retryable = this.isRetryableAwsError(awsError);
        return new ServiceError(service, message, details, requestId, retryable);
    }
    static createSynthesisError(message, cause, requestId) {
        return new ProcessingError(ErrorCode.SYNTHESIS_FAILED, message, { cause: cause?.message }, requestId);
    }
    static createStorageError(message, cause, requestId) {
        return new ProcessingError(ErrorCode.STORAGE_FAILED, message, { cause: cause?.message }, requestId);
    }
    static isRetryableAwsError(error) {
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
        return retryableErrors.some(retryableError => errorName.includes(retryableError));
    }
}
exports.ErrorFactory = ErrorFactory;
class ErrorResponseFormatter {
    static formatErrorResponse(error, requestId) {
        let ttsError;
        if (error instanceof TTSError) {
            ttsError = error;
        }
        else {
            ttsError = TTSError.fromUnknown(error, ErrorCode.INTERNAL_SERVER_ERROR, requestId);
        }
        return {
            success: false,
            error: ttsError.toJSON(),
            request_id: requestId || ttsError.requestId,
        };
    }
    static formatLogError(error, context) {
        let ttsError;
        if (error instanceof TTSError) {
            ttsError = error;
        }
        else {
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
exports.ErrorResponseFormatter = ErrorResponseFormatter;
//# sourceMappingURL=tts-errors.js.map