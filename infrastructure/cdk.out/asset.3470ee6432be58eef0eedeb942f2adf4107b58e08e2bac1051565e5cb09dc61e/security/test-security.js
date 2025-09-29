"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.testSecurityComponents = testSecurityComponents;
const api_key_validator_1 = require("./api-key-validator");
const rate_limiter_1 = require("./rate-limiter");
const security_headers_1 = require("./security-headers");
const security_middleware_1 = require("./security-middleware");
async function testSecurityComponents() {
    console.log('Testing Security Components...\n');
    console.log('1. Testing API Key Validator:');
    const validKeyResult = await api_key_validator_1.defaultApiKeyValidator.validateApiKey('tts-basic-key-123', 'test-1');
    console.log('Valid key result:', validKeyResult.isValid ? 'PASS' : 'FAIL');
    const invalidKeyResult = await api_key_validator_1.defaultApiKeyValidator.validateApiKey('invalid-key', 'test-2');
    console.log('Invalid key result:', !invalidKeyResult.isValid ? 'PASS' : 'FAIL');
    console.log('\n2. Testing Rate Limiter:');
    const rateLimitConfig = {
        requestsPerMinute: 5,
        requestsPerHour: 100,
        requestsPerDay: 1000,
    };
    const rateLimitResult = await rate_limiter_1.defaultRateLimiter.checkRateLimit('test-user', rateLimitConfig, 'test-3');
    console.log('Rate limit check:', rateLimitResult.allowed ? 'PASS' : 'FAIL');
    console.log('Remaining requests:', rateLimitResult.remaining);
    console.log('\n3. Testing Security Headers:');
    const headers = security_headers_1.defaultSecurityHeaders.getSecurityHeaders();
    const hasSecurityHeaders = headers['X-Frame-Options'] === 'DENY' &&
        headers['X-Content-Type-Options'] === 'nosniff';
    console.log('Security headers:', hasSecurityHeaders ? 'PASS' : 'FAIL');
    console.log('\n4. Testing Security Middleware:');
    const mockEvent = {
        httpMethod: 'POST',
        path: '/synthesize',
        headers: {
            'X-API-Key': 'tts-basic-key-123',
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
    const securityResult = await security_middleware_1.defaultSecurityMiddleware.performSecurityChecks(mockEvent, 'test-4');
    console.log('Security middleware:', securityResult.allowed ? 'PASS' : 'FAIL');
    const response = security_middleware_1.defaultSecurityMiddleware.createSecureSuccessResponse(200, { message: 'success' }, 'https://example.com', rateLimitResult, 'test-5');
    const hasAllHeaders = response.headers?.['X-Frame-Options'] === 'DENY' &&
        response.headers?.['X-RateLimit-Limit'] &&
        response.headers?.['Access-Control-Allow-Origin'];
    console.log('Secure response:', hasAllHeaders ? 'PASS' : 'FAIL');
    console.log('\nSecurity Components Test Complete!');
}
if (require.main === module) {
    testSecurityComponents().catch(console.error);
}
//# sourceMappingURL=test-security.js.map