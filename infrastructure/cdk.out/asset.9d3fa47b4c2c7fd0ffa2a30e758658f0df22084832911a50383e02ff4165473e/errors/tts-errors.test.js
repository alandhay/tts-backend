"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const tts_errors_1 = require("./tts-errors");
describe('TTSError', () => {
    it('should create basic error with required properties', () => {
        const error = new tts_errors_1.TTSError(tts_errors_1.ErrorCode.VALIDATION_ERROR, 'Test error message', 400);
        expect(error.code).toBe(tts_errors_1.ErrorCode.VALIDATION_ERROR);
        expect(error.message).toBe('Test error message');
        expect(error.statusCode).toBe(400);
        expect(error.retryable).toBe(false);
        expect(error.timestamp).toBeDefined();
        expect(error.name).toBe('TTSError');
    });
    it('should create error with all optional properties', () => {
        const details = { field: 'text', value: 'invalid' };
        const requestId = 'req-123';
        const correlationId = 'corr-456';
        const error = new tts_errors_1.TTSError(tts_errors_1.ErrorCode.VALIDATION_ERROR, 'Test error message', 400, {
            details,
            retryable: true,
            requestId,
            correlationId,
        });
        expect(error.details).toEqual(details);
        expect(error.retryable).toBe(true);
        expect(error.requestId).toBe(requestId);
        expect(error.correlationId).toBe(correlationId);
    });
    it('should convert to JSON format correctly', () => {
        const error = new tts_errors_1.TTSError(tts_errors_1.ErrorCode.VALIDATION_ERROR, 'Test error message', 400, {
            details: { field: 'text' },
            requestId: 'req-123',
            retryable: true,
        });
        const json = error.toJSON();
        expect(json).toEqual({
            code: tts_errors_1.ErrorCode.VALIDATION_ERROR,
            message: 'Test error message',
            statusCode: 400,
            details: { field: 'text' },
            retryable: true,
            timestamp: error.timestamp,
            requestId: 'req-123',
            correlationId: undefined,
        });
    });
    it('should create error from unknown error type', () => {
        const originalError = new Error('Original error');
        const ttsError = tts_errors_1.TTSError.fromUnknown(originalError, tts_errors_1.ErrorCode.POLLY_SERVICE_ERROR, 'req-123');
        expect(ttsError.code).toBe(tts_errors_1.ErrorCode.POLLY_SERVICE_ERROR);
        expect(ttsError.message).toBe('Original error');
        expect(ttsError.statusCode).toBe(500);
        expect(ttsError.requestId).toBe('req-123');
        expect(ttsError.details?.originalError).toBe('Error');
    });
    it('should create error from string', () => {
        const ttsError = tts_errors_1.TTSError.fromUnknown('String error', tts_errors_1.ErrorCode.INTERNAL_SERVER_ERROR, 'req-123');
        expect(ttsError.code).toBe(tts_errors_1.ErrorCode.INTERNAL_SERVER_ERROR);
        expect(ttsError.message).toBe('Unknown error occurred');
        expect(ttsError.details?.originalError).toBe('String error');
    });
    it('should return existing TTSError unchanged', () => {
        const originalError = new tts_errors_1.TTSError(tts_errors_1.ErrorCode.VALIDATION_ERROR, 'Test', 400);
        const result = tts_errors_1.TTSError.fromUnknown(originalError);
        expect(result).toBe(originalError);
    });
});
describe('ValidationError', () => {
    it('should create validation error with correct properties', () => {
        const details = { validationErrors: [{ field: 'text', message: 'Required' }] };
        const error = new tts_errors_1.ValidationError('Validation failed', details, 'req-123');
        expect(error.code).toBe(tts_errors_1.ErrorCode.VALIDATION_ERROR);
        expect(error.statusCode).toBe(400);
        expect(error.retryable).toBe(false);
        expect(error.details).toEqual(details);
        expect(error.requestId).toBe('req-123');
        expect(error.name).toBe('ValidationError');
    });
});
describe('AuthenticationError', () => {
    it('should create authentication error with default message', () => {
        const error = new tts_errors_1.AuthenticationError();
        expect(error.code).toBe(tts_errors_1.ErrorCode.AUTHENTICATION_FAILED);
        expect(error.message).toBe('Authentication failed');
        expect(error.statusCode).toBe(401);
        expect(error.retryable).toBe(false);
        expect(error.name).toBe('AuthenticationError');
    });
    it('should create authentication error with custom message', () => {
        const error = new tts_errors_1.AuthenticationError('Invalid API key', { key: 'abc123' }, 'req-123');
        expect(error.message).toBe('Invalid API key');
        expect(error.details).toEqual({ key: 'abc123' });
        expect(error.requestId).toBe('req-123');
    });
});
describe('AuthorizationError', () => {
    it('should create authorization error with default message', () => {
        const error = new tts_errors_1.AuthorizationError();
        expect(error.code).toBe(tts_errors_1.ErrorCode.AUTHORIZATION_FAILED);
        expect(error.message).toBe('Authorization failed');
        expect(error.statusCode).toBe(403);
        expect(error.retryable).toBe(false);
        expect(error.name).toBe('AuthorizationError');
    });
});
describe('RateLimitError', () => {
    it('should create rate limit error with retryable flag', () => {
        const error = new tts_errors_1.RateLimitError('Too many requests', { limit: 100 }, 'req-123');
        expect(error.code).toBe(tts_errors_1.ErrorCode.RATE_LIMIT_EXCEEDED);
        expect(error.statusCode).toBe(429);
        expect(error.retryable).toBe(true);
        expect(error.details).toEqual({ limit: 100 });
        expect(error.name).toBe('RateLimitError');
    });
});
describe('ServiceError', () => {
    it('should create Polly service error', () => {
        const error = new tts_errors_1.ServiceError('polly', 'Polly service unavailable', { region: 'us-east-1' }, 'req-123');
        expect(error.code).toBe(tts_errors_1.ErrorCode.POLLY_SERVICE_ERROR);
        expect(error.statusCode).toBe(500);
        expect(error.retryable).toBe(true);
        expect(error.details).toEqual({ service: 'polly', region: 'us-east-1' });
        expect(error.name).toBe('ServiceError');
    });
    it('should create S3 service error', () => {
        const error = new tts_errors_1.ServiceError('s3', 'S3 bucket not found', { bucket: 'test-bucket' }, 'req-123', false);
        expect(error.code).toBe(tts_errors_1.ErrorCode.S3_SERVICE_ERROR);
        expect(error.retryable).toBe(false);
        expect(error.details).toEqual({ service: 's3', bucket: 'test-bucket' });
    });
    it('should create cache service error', () => {
        const error = new tts_errors_1.ServiceError('cache', 'Redis connection failed');
        expect(error.code).toBe(tts_errors_1.ErrorCode.CACHE_SERVICE_ERROR);
        expect(error.retryable).toBe(true);
        expect(error.details).toEqual({ service: 'cache' });
    });
});
describe('ProcessingError', () => {
    it('should create synthesis processing error', () => {
        const error = new tts_errors_1.ProcessingError(tts_errors_1.ErrorCode.SYNTHESIS_FAILED, 'Text synthesis failed', { textLength: 1000 }, 'req-123', true);
        expect(error.code).toBe(tts_errors_1.ErrorCode.SYNTHESIS_FAILED);
        expect(error.statusCode).toBe(500);
        expect(error.retryable).toBe(true);
        expect(error.details).toEqual({ textLength: 1000 });
        expect(error.name).toBe('ProcessingError');
    });
});
describe('TimeoutError', () => {
    it('should create timeout error with operation details', () => {
        const error = new tts_errors_1.TimeoutError('polly-synthesis', 30000, 'req-123');
        expect(error.code).toBe(tts_errors_1.ErrorCode.PROCESSING_TIMEOUT);
        expect(error.message).toBe("Operation 'polly-synthesis' timed out after 30000ms");
        expect(error.statusCode).toBe(500);
        expect(error.retryable).toBe(true);
        expect(error.details).toEqual({ operation: 'polly-synthesis', timeoutMs: 30000 });
        expect(error.name).toBe('TimeoutError');
    });
});
describe('ConfigurationError', () => {
    it('should create configuration error', () => {
        const error = new tts_errors_1.ConfigurationError('Missing AWS credentials', { region: 'us-east-1' }, 'req-123');
        expect(error.code).toBe(tts_errors_1.ErrorCode.CONFIGURATION_ERROR);
        expect(error.statusCode).toBe(500);
        expect(error.retryable).toBe(false);
        expect(error.details).toEqual({ region: 'us-east-1' });
        expect(error.name).toBe('ConfigurationError');
    });
});
describe('ErrorFactory', () => {
    it('should create validation error from validation results', () => {
        const validationErrors = [
            { field: 'text', message: 'Text is required' },
            { field: 'voice.type', message: 'Invalid voice type', value: 'invalid' },
        ];
        const error = tts_errors_1.ErrorFactory.createValidationError(validationErrors, 'req-123');
        expect(error).toBeInstanceOf(tts_errors_1.ValidationError);
        expect(error.message).toBe('Validation failed: Text is required, Invalid voice type');
        expect(error.details?.validationErrors).toEqual(validationErrors);
        expect(error.requestId).toBe('req-123');
    });
    it('should create service error from AWS error', () => {
        const awsError = {
            name: 'ThrottlingException',
            message: 'Rate exceeded',
            $metadata: {
                httpStatusCode: 429,
                requestId: 'aws-req-123',
            },
        };
        const error = tts_errors_1.ErrorFactory.createServiceError('polly', awsError, 'req-123');
        expect(error).toBeInstanceOf(tts_errors_1.ServiceError);
        expect(error.code).toBe(tts_errors_1.ErrorCode.POLLY_SERVICE_ERROR);
        expect(error.retryable).toBe(true);
        expect(error.details?.awsErrorCode).toBe('ThrottlingException');
        expect(error.details?.statusCode).toBe(429);
    });
    it('should create non-retryable service error for non-retryable AWS errors', () => {
        const awsError = {
            name: 'InvalidParameterException',
            message: 'Invalid parameter',
        };
        const error = tts_errors_1.ErrorFactory.createServiceError('polly', awsError, 'req-123');
        expect(error.retryable).toBe(false);
    });
    it('should create synthesis error', () => {
        const cause = new Error('Polly failed');
        const error = tts_errors_1.ErrorFactory.createSynthesisError('Synthesis failed', cause, 'req-123');
        expect(error).toBeInstanceOf(tts_errors_1.ProcessingError);
        expect(error.code).toBe(tts_errors_1.ErrorCode.SYNTHESIS_FAILED);
        expect(error.details?.cause).toBe('Polly failed');
    });
    it('should create storage error', () => {
        const cause = new Error('S3 upload failed');
        const error = tts_errors_1.ErrorFactory.createStorageError('Storage failed', cause, 'req-123');
        expect(error).toBeInstanceOf(tts_errors_1.ProcessingError);
        expect(error.code).toBe(tts_errors_1.ErrorCode.STORAGE_FAILED);
        expect(error.details?.cause).toBe('S3 upload failed');
    });
});
describe('ErrorResponseFormatter', () => {
    it('should format TTSError for API response', () => {
        const error = new tts_errors_1.ValidationError('Validation failed', { field: 'text' }, 'req-123');
        const response = tts_errors_1.ErrorResponseFormatter.formatErrorResponse(error, 'req-123');
        expect(response).toEqual({
            success: false,
            error: error.toJSON(),
            request_id: 'req-123',
        });
    });
    it('should format regular Error for API response', () => {
        const error = new Error('Regular error');
        const response = tts_errors_1.ErrorResponseFormatter.formatErrorResponse(error, 'req-123');
        expect(response.success).toBe(false);
        expect(response.error.code).toBe(tts_errors_1.ErrorCode.INTERNAL_SERVER_ERROR);
        expect(response.error.message).toBe('Regular error');
        expect(response.request_id).toBe('req-123');
    });
    it('should format unknown error for API response', () => {
        const error = 'String error';
        const response = tts_errors_1.ErrorResponseFormatter.formatErrorResponse(error, 'req-123');
        expect(response.success).toBe(false);
        expect(response.error.code).toBe(tts_errors_1.ErrorCode.INTERNAL_SERVER_ERROR);
        expect(response.error.message).toBe('Unknown error occurred');
        expect(response.request_id).toBe('req-123');
    });
    it('should format error for CloudWatch logging', () => {
        const error = new tts_errors_1.ValidationError('Validation failed', { field: 'text' }, 'req-123');
        const context = { operation: 'tts-process' };
        const logEntry = tts_errors_1.ErrorResponseFormatter.formatLogError(error, context);
        expect(logEntry).toMatchObject({
            timestamp: error.timestamp,
            level: 'ERROR',
            error: {
                code: tts_errors_1.ErrorCode.VALIDATION_ERROR,
                message: 'Validation failed',
                statusCode: 400,
                retryable: false,
            },
            details: { field: 'text' },
            requestId: 'req-123',
            context: { operation: 'tts-process' },
        });
        expect(logEntry.error.stack).toBeDefined();
    });
    it('should format regular error for CloudWatch logging', () => {
        const error = new Error('Regular error');
        const logEntry = tts_errors_1.ErrorResponseFormatter.formatLogError(error);
        expect(logEntry.level).toBe('ERROR');
        expect(logEntry.error.code).toBe(tts_errors_1.ErrorCode.INTERNAL_SERVER_ERROR);
        expect(logEntry.error.message).toBe('Regular error');
    });
});
//# sourceMappingURL=tts-errors.test.js.map