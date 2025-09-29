"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.defaultSecurityMiddleware = exports.SecurityMiddleware = void 0;
const api_key_validator_1 = require("./api-key-validator");
const rate_limiter_1 = require("./rate-limiter");
const security_headers_1 = require("./security-headers");
const logger_1 = require("../monitoring/logger");
class SecurityMiddleware {
    constructor(config = {}) {
        this.config = {
            requireApiKey: true,
            enableRateLimit: true,
            enableGlobalRateLimit: true,
            skipPaths: ['/health', '/metrics'],
            skipMethods: ['OPTIONS'],
            ...config,
        };
    }
    async performSecurityChecks(event, requestId) {
        const { httpMethod, path } = event;
        const requestOrigin = event.headers.origin || event.headers.Origin;
        try {
            if (this.shouldSkipSecurityChecks(httpMethod, path)) {
                await logger_1.logger.debug('Security checks skipped', {
                    requestId,
                    httpMethod,
                    path,
                    reason: 'skip_configuration',
                });
                return { allowed: true };
            }
            if (this.config.enableGlobalRateLimit) {
                const globalRateLimit = await rate_limiter_1.defaultRateLimiter.checkGlobalRateLimit(requestId);
                if (!globalRateLimit.allowed) {
                    const response = this.createRateLimitResponse(globalRateLimit, 'Global rate limit exceeded', requestOrigin);
                    return {
                        allowed: false,
                        response,
                        rateLimit: globalRateLimit,
                    };
                }
            }
            let apiKeyResult;
            let userId;
            if (this.config.requireApiKey) {
                const apiKey = this.extractApiKey(event);
                apiKeyResult = await api_key_validator_1.defaultApiKeyValidator.validateApiKey(apiKey, requestId);
                if (!apiKeyResult.isValid) {
                    const response = this.createUnauthorizedResponse(apiKeyResult.error || 'Invalid API key', requestOrigin);
                    return {
                        allowed: false,
                        response,
                        apiKey: apiKeyResult,
                    };
                }
                userId = apiKeyResult.userId;
            }
            let rateLimitResult;
            if (this.config.enableRateLimit && apiKeyResult && apiKeyResult.rateLimits && userId) {
                rateLimitResult = await rate_limiter_1.defaultRateLimiter.checkRateLimit(userId, apiKeyResult.rateLimits, requestId);
                if (!rateLimitResult.allowed) {
                    const response = this.createRateLimitResponse(rateLimitResult, 'Rate limit exceeded', requestOrigin);
                    return {
                        allowed: false,
                        response,
                        apiKey: apiKeyResult,
                        rateLimit: rateLimitResult,
                        userId,
                    };
                }
            }
            await logger_1.logger.info('Security checks passed', {
                requestId,
                userId,
                plan: apiKeyResult?.plan,
                httpMethod,
                path,
            });
            return {
                allowed: true,
                apiKey: apiKeyResult,
                rateLimit: rateLimitResult,
                userId,
            };
        }
        catch (error) {
            await logger_1.logger.error('Security check error', error, {
                requestId,
                httpMethod,
                path,
            });
            const response = this.createErrorResponse(500, 'SECURITY_CHECK_FAILED', 'Security validation failed', requestOrigin, { requestId });
            return {
                allowed: false,
                response,
            };
        }
    }
    extractApiKey(event) {
        const headers = event.headers;
        if (headers['X-API-Key'] || headers['x-api-key']) {
            return headers['X-API-Key'] || headers['x-api-key'] || '';
        }
        if (headers.Authorization || headers.authorization) {
            return headers.Authorization || headers.authorization || '';
        }
        if (headers['X-Amz-Api-Key'] || headers['x-amz-api-key']) {
            return headers['X-Amz-Api-Key'] || headers['x-amz-api-key'] || '';
        }
        return '';
    }
    shouldSkipSecurityChecks(httpMethod, path) {
        if (this.config.skipMethods?.includes(httpMethod)) {
            return true;
        }
        if (this.config.skipPaths?.some(skipPath => path.startsWith(skipPath))) {
            return true;
        }
        return false;
    }
    createRateLimitResponse(rateLimit, message, requestOrigin) {
        const headers = {};
        security_headers_1.defaultSecurityHeaders.addRateLimitHeaders(headers, rateLimit.limit, rateLimit.remaining, rateLimit.resetTime);
        if (rateLimit.retryAfter) {
            headers['Retry-After'] = rateLimit.retryAfter.toString();
        }
        const body = {
            success: false,
            error: {
                code: 'RATE_LIMIT_EXCEEDED',
                message,
                details: {
                    limit: rateLimit.limit,
                    remaining: rateLimit.remaining,
                    resetTime: rateLimit.resetTime,
                    retryAfter: rateLimit.retryAfter,
                    window: rateLimit.window,
                },
            },
        };
        return security_headers_1.defaultSecurityHeaders.createSecureResponse(429, body, requestOrigin, headers);
    }
    createUnauthorizedResponse(message, requestOrigin) {
        const body = {
            success: false,
            error: {
                code: 'UNAUTHORIZED',
                message,
            },
        };
        return security_headers_1.defaultSecurityHeaders.createSecureResponse(401, body, requestOrigin);
    }
    createErrorResponse(statusCode, code, message, requestOrigin, details) {
        const body = {
            success: false,
            error: {
                code,
                message,
                details,
            },
        };
        return security_headers_1.defaultSecurityHeaders.createSecureResponse(statusCode, body, requestOrigin);
    }
    createSecureSuccessResponse(statusCode, data, requestOrigin, rateLimit, requestId) {
        const headers = {};
        if (rateLimit) {
            security_headers_1.defaultSecurityHeaders.addRateLimitHeaders(headers, rateLimit.limit, rateLimit.remaining, rateLimit.resetTime);
        }
        if (requestId) {
            headers['X-Request-ID'] = requestId;
        }
        return security_headers_1.defaultSecurityHeaders.createSecureResponse(statusCode, data, requestOrigin, headers);
    }
    updateConfig(config) {
        this.config = { ...this.config, ...config };
    }
    getConfig() {
        return { ...this.config };
    }
}
exports.SecurityMiddleware = SecurityMiddleware;
exports.defaultSecurityMiddleware = new SecurityMiddleware();
//# sourceMappingURL=security-middleware.js.map