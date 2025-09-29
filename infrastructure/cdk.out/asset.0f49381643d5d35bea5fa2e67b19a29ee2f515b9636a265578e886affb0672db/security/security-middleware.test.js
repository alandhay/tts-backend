"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const security_middleware_1 = require("./security-middleware");
const api_key_validator_1 = require("./api-key-validator");
const rate_limiter_1 = require("./rate-limiter");
jest.mock('./api-key-validator');
jest.mock('./rate-limiter');
jest.mock('../monitoring/logger');
describe('SecurityMiddleware', () => {
    let middleware;
    let mockEvent;
    beforeEach(() => {
        middleware = new security_middleware_1.SecurityMiddleware();
        mockEvent = {
            httpMethod: 'POST',
            path: '/synthesize',
            headers: {
                'X-API-Key': 'test-api-key',
                'Content-Type': 'application/json',
            },
            body: '{"text":"test"}',
            queryStringParameters: null,
            pathParameters: null,
            stageVariables: null,
            requestContext: {},
            resource: '',
            isBase64Encoded: false,
            multiValueHeaders: {},
            multiValueQueryStringParameters: null,
        };
        jest.clearAllMocks();
    });
    describe('performSecurityChecks', () => {
        it('should allow request when all security checks pass', async () => {
            api_key_validator_1.defaultApiKeyValidator.validateApiKey.mockResolvedValue({
                isValid: true,
                keyId: 'test-key',
                userId: 'test-user',
                plan: 'basic',
                rateLimits: {
                    requestsPerMinute: 10,
                    requestsPerHour: 100,
                    requestsPerDay: 1000,
                },
            });
            rate_limiter_1.defaultRateLimiter.checkGlobalRateLimit.mockResolvedValue({
                allowed: true,
                remaining: 100,
                resetTime: Date.now() + 60000,
                limit: 1000,
                window: 'global-minute',
            });
            rate_limiter_1.defaultRateLimiter.checkRateLimit.mockResolvedValue({
                allowed: true,
                remaining: 9,
                resetTime: Date.now() + 60000,
                limit: 10,
                window: 'minute',
            });
            const result = await middleware.performSecurityChecks(mockEvent, 'test-request-1');
            expect(result.allowed).toBe(true);
            expect(result.userId).toBe('test-user');
            expect(result.apiKey?.plan).toBe('basic');
        });
        it('should skip security checks for health endpoint', async () => {
            mockEvent.path = '/health';
            const result = await middleware.performSecurityChecks(mockEvent, 'test-request-2');
            expect(result.allowed).toBe(true);
            expect(api_key_validator_1.defaultApiKeyValidator.validateApiKey).not.toHaveBeenCalled();
            expect(rate_limiter_1.defaultRateLimiter.checkRateLimit).not.toHaveBeenCalled();
        });
        it('should skip security checks for OPTIONS method', async () => {
            mockEvent.httpMethod = 'OPTIONS';
            const result = await middleware.performSecurityChecks(mockEvent, 'test-request-3');
            expect(result.allowed).toBe(true);
            expect(api_key_validator_1.defaultApiKeyValidator.validateApiKey).not.toHaveBeenCalled();
        });
        it('should reject request when global rate limit exceeded', async () => {
            rate_limiter_1.defaultRateLimiter.checkGlobalRateLimit.mockResolvedValue({
                allowed: false,
                remaining: 0,
                resetTime: Date.now() + 60000,
                retryAfter: 60,
                limit: 1000,
                window: 'global-minute',
            });
            const result = await middleware.performSecurityChecks(mockEvent, 'test-request-4');
            expect(result.allowed).toBe(false);
            expect(result.response?.statusCode).toBe(429);
            expect(result.response?.headers?.['Retry-After']).toBe('60');
        });
        it('should reject request with invalid API key', async () => {
            rate_limiter_1.defaultRateLimiter.checkGlobalRateLimit.mockResolvedValue({
                allowed: true,
                remaining: 100,
                resetTime: Date.now() + 60000,
                limit: 1000,
                window: 'global-minute',
            });
            api_key_validator_1.defaultApiKeyValidator.validateApiKey.mockResolvedValue({
                isValid: false,
                error: 'Invalid API key',
            });
            const result = await middleware.performSecurityChecks(mockEvent, 'test-request-5');
            expect(result.allowed).toBe(false);
            expect(result.response?.statusCode).toBe(401);
        });
        it('should reject request when user rate limit exceeded', async () => {
            rate_limiter_1.defaultRateLimiter.checkGlobalRateLimit.mockResolvedValue({
                allowed: true,
                remaining: 100,
                resetTime: Date.now() + 60000,
                limit: 1000,
                window: 'global-minute',
            });
            api_key_validator_1.defaultApiKeyValidator.validateApiKey.mockResolvedValue({
                isValid: true,
                keyId: 'test-key',
                userId: 'test-user',
                plan: 'basic',
                rateLimits: {
                    requestsPerMinute: 10,
                    requestsPerHour: 100,
                    requestsPerDay: 1000,
                },
            });
            rate_limiter_1.defaultRateLimiter.checkRateLimit.mockResolvedValue({
                allowed: false,
                remaining: 0,
                resetTime: Date.now() + 60000,
                retryAfter: 30,
                limit: 10,
                window: 'minute',
            });
            const result = await middleware.performSecurityChecks(mockEvent, 'test-request-6');
            expect(result.allowed).toBe(false);
            expect(result.response?.statusCode).toBe(429);
        });
        it('should handle missing API key', async () => {
            delete mockEvent.headers['X-API-Key'];
            rate_limiter_1.defaultRateLimiter.checkGlobalRateLimit.mockResolvedValue({
                allowed: true,
                remaining: 100,
                resetTime: Date.now() + 60000,
                limit: 1000,
                window: 'global-minute',
            });
            api_key_validator_1.defaultApiKeyValidator.validateApiKey.mockResolvedValue({
                isValid: false,
                error: 'API key is required',
            });
            const result = await middleware.performSecurityChecks(mockEvent, 'test-request-7');
            expect(result.allowed).toBe(false);
            expect(result.response?.statusCode).toBe(401);
        });
    });
    describe('API key extraction', () => {
        it('should extract API key from X-API-Key header', async () => {
            mockEvent.headers['X-API-Key'] = 'test-key-123';
            rate_limiter_1.defaultRateLimiter.checkGlobalRateLimit.mockResolvedValue({
                allowed: true,
                remaining: 100,
                resetTime: Date.now() + 60000,
                limit: 1000,
                window: 'global-minute',
            });
            api_key_validator_1.defaultApiKeyValidator.validateApiKey.mockResolvedValue({
                isValid: true,
                keyId: 'test-key-123',
                userId: 'test-user',
                plan: 'basic',
                rateLimits: { requestsPerMinute: 10, requestsPerHour: 100, requestsPerDay: 1000 },
            });
            await middleware.performSecurityChecks(mockEvent, 'test-request-8');
            expect(api_key_validator_1.defaultApiKeyValidator.validateApiKey).toHaveBeenCalledWith('test-key-123', 'test-request-8');
        });
        it('should extract API key from Authorization header', async () => {
            delete mockEvent.headers['X-API-Key'];
            mockEvent.headers['Authorization'] = 'Bearer test-key-456';
            rate_limiter_1.defaultRateLimiter.checkGlobalRateLimit.mockResolvedValue({
                allowed: true,
                remaining: 100,
                resetTime: Date.now() + 60000,
                limit: 1000,
                window: 'global-minute',
            });
            api_key_validator_1.defaultApiKeyValidator.validateApiKey.mockResolvedValue({
                isValid: true,
                keyId: 'test-key-456',
                userId: 'test-user',
                plan: 'basic',
                rateLimits: { requestsPerMinute: 10, requestsPerHour: 100, requestsPerDay: 1000 },
            });
            await middleware.performSecurityChecks(mockEvent, 'test-request-9');
            expect(api_key_validator_1.defaultApiKeyValidator.validateApiKey).toHaveBeenCalledWith('Bearer test-key-456', 'test-request-9');
        });
        it('should handle case-insensitive headers', async () => {
            delete mockEvent.headers['X-API-Key'];
            mockEvent.headers['x-api-key'] = 'test-key-lowercase';
            rate_limiter_1.defaultRateLimiter.checkGlobalRateLimit.mockResolvedValue({
                allowed: true,
                remaining: 100,
                resetTime: Date.now() + 60000,
                limit: 1000,
                window: 'global-minute',
            });
            api_key_validator_1.defaultApiKeyValidator.validateApiKey.mockResolvedValue({
                isValid: true,
                keyId: 'test-key-lowercase',
                userId: 'test-user',
                plan: 'basic',
                rateLimits: { requestsPerMinute: 10, requestsPerHour: 100, requestsPerDay: 1000 },
            });
            await middleware.performSecurityChecks(mockEvent, 'test-request-10');
            expect(api_key_validator_1.defaultApiKeyValidator.validateApiKey).toHaveBeenCalledWith('test-key-lowercase', 'test-request-10');
        });
    });
    describe('createSecureSuccessResponse', () => {
        it('should create success response with security headers', () => {
            const response = middleware.createSecureSuccessResponse(200, { message: 'success' }, 'https://example.com', {
                allowed: true,
                remaining: 9,
                resetTime: 1234567890,
                limit: 10,
                window: 'minute',
            }, 'req-123');
            expect(response.statusCode).toBe(200);
            expect(response.headers?.['X-RateLimit-Limit']).toBe('10');
            expect(response.headers?.['X-RateLimit-Remaining']).toBe('9');
            expect(response.headers?.['X-Request-ID']).toBe('req-123');
            expect(response.headers?.['X-Frame-Options']).toBe('DENY');
        });
    });
    describe('configuration', () => {
        it('should allow disabling API key requirement', async () => {
            const customMiddleware = new security_middleware_1.SecurityMiddleware({
                requireApiKey: false,
            });
            rate_limiter_1.defaultRateLimiter.checkGlobalRateLimit.mockResolvedValue({
                allowed: true,
                remaining: 100,
                resetTime: Date.now() + 60000,
                limit: 1000,
                window: 'global-minute',
            });
            const result = await customMiddleware.performSecurityChecks(mockEvent, 'test-request-11');
            expect(result.allowed).toBe(true);
            expect(api_key_validator_1.defaultApiKeyValidator.validateApiKey).not.toHaveBeenCalled();
        });
        it('should allow disabling rate limiting', async () => {
            const customMiddleware = new security_middleware_1.SecurityMiddleware({
                enableRateLimit: false,
            });
            rate_limiter_1.defaultRateLimiter.checkGlobalRateLimit.mockResolvedValue({
                allowed: true,
                remaining: 100,
                resetTime: Date.now() + 60000,
                limit: 1000,
                window: 'global-minute',
            });
            api_key_validator_1.defaultApiKeyValidator.validateApiKey.mockResolvedValue({
                isValid: true,
                keyId: 'test-key',
                userId: 'test-user',
                plan: 'basic',
                rateLimits: { requestsPerMinute: 10, requestsPerHour: 100, requestsPerDay: 1000 },
            });
            const result = await customMiddleware.performSecurityChecks(mockEvent, 'test-request-12');
            expect(result.allowed).toBe(true);
            expect(rate_limiter_1.defaultRateLimiter.checkRateLimit).not.toHaveBeenCalled();
        });
        it('should allow custom skip paths', async () => {
            const customMiddleware = new security_middleware_1.SecurityMiddleware({
                skipPaths: ['/custom-skip'],
            });
            mockEvent.path = '/custom-skip';
            const result = await customMiddleware.performSecurityChecks(mockEvent, 'test-request-13');
            expect(result.allowed).toBe(true);
            expect(api_key_validator_1.defaultApiKeyValidator.validateApiKey).not.toHaveBeenCalled();
        });
        it('should update configuration', () => {
            middleware.updateConfig({
                requireApiKey: false,
                skipPaths: ['/new-skip'],
            });
            const config = middleware.getConfig();
            expect(config.requireApiKey).toBe(false);
            expect(config.skipPaths).toEqual(['/new-skip']);
        });
    });
    describe('error handling', () => {
        it('should handle API key validation errors', async () => {
            rate_limiter_1.defaultRateLimiter.checkGlobalRateLimit.mockResolvedValue({
                allowed: true,
                remaining: 100,
                resetTime: Date.now() + 60000,
                limit: 1000,
                window: 'global-minute',
            });
            api_key_validator_1.defaultApiKeyValidator.validateApiKey.mockRejectedValue(new Error('Validation service error'));
            const result = await middleware.performSecurityChecks(mockEvent, 'test-request-14');
            expect(result.allowed).toBe(false);
            expect(result.response?.statusCode).toBe(500);
        });
        it('should handle rate limiter errors', async () => {
            rate_limiter_1.defaultRateLimiter.checkGlobalRateLimit.mockRejectedValue(new Error('Rate limiter error'));
            const result = await middleware.performSecurityChecks(mockEvent, 'test-request-15');
            expect(result.allowed).toBe(false);
            expect(result.response?.statusCode).toBe(500);
        });
    });
});
//# sourceMappingURL=security-middleware.test.js.map