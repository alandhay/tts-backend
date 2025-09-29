"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const security_headers_1 = require("./security-headers");
describe('SecurityHeadersService', () => {
    let securityHeaders;
    beforeEach(() => {
        securityHeaders = new security_headers_1.SecurityHeadersService();
    });
    describe('getSecurityHeaders', () => {
        it('should return all security headers by default', () => {
            const headers = securityHeaders.getSecurityHeaders();
            expect(headers['Strict-Transport-Security']).toBe('max-age=31536000; includeSubDomains; preload');
            expect(headers['Content-Security-Policy']).toContain("default-src 'none'");
            expect(headers['X-Frame-Options']).toBe('DENY');
            expect(headers['X-Content-Type-Options']).toBe('nosniff');
            expect(headers['Referrer-Policy']).toBe('strict-origin-when-cross-origin');
            expect(headers['X-XSS-Protection']).toBe('1; mode=block');
            expect(headers['Cache-Control']).toBe('no-cache, no-store, must-revalidate');
            expect(headers['Pragma']).toBe('no-cache');
            expect(headers['Expires']).toBe('0');
        });
        it('should include CORS headers', () => {
            const headers = securityHeaders.getSecurityHeaders();
            expect(headers['Access-Control-Allow-Origin']).toBe('*');
            expect(headers['Access-Control-Allow-Methods']).toContain('GET');
            expect(headers['Access-Control-Allow-Methods']).toContain('POST');
            expect(headers['Access-Control-Allow-Headers']).toContain('Content-Type');
            expect(headers['Access-Control-Allow-Headers']).toContain('Authorization');
        });
        it('should respect origin when provided', () => {
            const headers = securityHeaders.getSecurityHeaders('https://example.com');
            expect(headers['Access-Control-Allow-Origin']).toBe('*');
        });
        it('should allow disabling specific security headers', () => {
            const customService = new security_headers_1.SecurityHeadersService({
                enableHSTS: false,
                enableCSP: false,
            });
            const headers = customService.getSecurityHeaders();
            expect(headers['Strict-Transport-Security']).toBeUndefined();
            expect(headers['Content-Security-Policy']).toBeUndefined();
            expect(headers['X-Frame-Options']).toBe('DENY');
        });
    });
    describe('getCorsHeaders', () => {
        it('should return CORS headers with wildcard origin', () => {
            const headers = securityHeaders.getCorsHeaders();
            expect(headers['Access-Control-Allow-Origin']).toBe('*');
            expect(headers['Access-Control-Allow-Methods']).toBe('GET, POST, OPTIONS');
            expect(headers['Access-Control-Allow-Headers']).toContain('Content-Type');
        });
        it('should handle specific origin when allowed', () => {
            const customService = new security_headers_1.SecurityHeadersService({
                corsOrigins: ['https://example.com', 'https://app.example.com'],
            });
            const headers = customService.getCorsHeaders('https://example.com');
            expect(headers['Access-Control-Allow-Origin']).toBe('https://example.com');
        });
        it('should reject disallowed origin', () => {
            const customService = new security_headers_1.SecurityHeadersService({
                corsOrigins: ['https://allowed.com'],
            });
            const headers = customService.getCorsHeaders('https://notallowed.com');
            expect(headers['Access-Control-Allow-Origin']).toBe('https://allowed.com');
        });
        it('should include exposed headers when configured', () => {
            const headers = securityHeaders.getCorsHeaders();
            expect(headers['Access-Control-Expose-Headers']).toContain('X-RateLimit-Limit');
            expect(headers['Access-Control-Expose-Headers']).toContain('X-Request-ID');
        });
        it('should include max age when configured', () => {
            const headers = securityHeaders.getCorsHeaders();
            expect(headers['Access-Control-Max-Age']).toBe('86400');
        });
    });
    describe('addRateLimitHeaders', () => {
        it('should add rate limit headers to existing headers object', () => {
            const headers = {};
            securityHeaders.addRateLimitHeaders(headers, 100, 75, 1234567890);
            expect(headers['X-RateLimit-Limit']).toBe('100');
            expect(headers['X-RateLimit-Remaining']).toBe('75');
            expect(headers['X-RateLimit-Reset']).toBe('1234567890');
        });
    });
    describe('createSecureResponse', () => {
        it('should create API Gateway response with security headers', () => {
            const response = securityHeaders.createSecureResponse(200, { message: 'success' });
            expect(response.statusCode).toBe(200);
            expect(response.headers?.['Content-Type']).toBe('application/json');
            expect(response.headers?.['X-Frame-Options']).toBe('DENY');
            expect(response.body).toBe('{"message":"success"}');
        });
        it('should handle string body', () => {
            const response = securityHeaders.createSecureResponse(200, 'plain text');
            expect(response.body).toBe('plain text');
        });
        it('should merge additional headers', () => {
            const additionalHeaders = {
                'X-Custom-Header': 'custom-value',
                'X-Request-ID': 'req-123',
            };
            const response = securityHeaders.createSecureResponse(200, { message: 'success' }, undefined, additionalHeaders);
            expect(response.headers?.['X-Custom-Header']).toBe('custom-value');
            expect(response.headers?.['X-Request-ID']).toBe('req-123');
            expect(response.headers?.['X-Frame-Options']).toBe('DENY');
        });
        it('should respect request origin', () => {
            const response = securityHeaders.createSecureResponse(200, { message: 'success' }, 'https://example.com');
            expect(response.headers?.['Access-Control-Allow-Origin']).toBe('*');
        });
    });
    describe('createPreflightResponse', () => {
        it('should create CORS preflight response', () => {
            const response = securityHeaders.createPreflightResponse();
            expect(response.statusCode).toBe(200);
            expect(response.headers?.['Access-Control-Allow-Methods']).toContain('OPTIONS');
            expect(response.body).toBe('{"message":"OK"}');
        });
    });
    describe('isOriginAllowed', () => {
        it('should allow any origin with wildcard config', () => {
            expect(securityHeaders.isOriginAllowed('https://example.com')).toBe(true);
            expect(securityHeaders.isOriginAllowed('https://any-domain.com')).toBe(true);
        });
        it('should check specific origins when configured', () => {
            const customService = new security_headers_1.SecurityHeadersService({
                corsOrigins: ['https://allowed.com', 'https://also-allowed.com'],
            });
            expect(customService.isOriginAllowed('https://allowed.com')).toBe(true);
            expect(customService.isOriginAllowed('https://not-allowed.com')).toBe(false);
        });
        it('should reject empty origin', () => {
            const customService = new security_headers_1.SecurityHeadersService({
                corsOrigins: ['https://allowed.com'],
            });
            expect(customService.isOriginAllowed('')).toBe(false);
        });
    });
    describe('configuration updates', () => {
        it('should update CORS configuration', () => {
            securityHeaders.updateCorsConfig({
                allowedOrigins: ['https://newdomain.com'],
                maxAge: 3600,
            });
            const config = securityHeaders.getConfig();
            expect(config.cors.allowedOrigins).toEqual(['https://newdomain.com']);
            expect(config.cors.maxAge).toBe(3600);
        });
        it('should update security configuration', () => {
            securityHeaders.updateSecurityConfig({
                enableHSTS: false,
                corsOrigins: ['https://updated.com'],
            });
            const config = securityHeaders.getConfig();
            expect(config.security.enableHSTS).toBe(false);
            expect(config.security.corsOrigins).toEqual(['https://updated.com']);
        });
        it('should return current configuration', () => {
            const config = securityHeaders.getConfig();
            expect(config.security).toBeDefined();
            expect(config.cors).toBeDefined();
            expect(config.security.enableHSTS).toBe(true);
            expect(config.cors.allowedMethods).toContain('GET');
        });
    });
    describe('Content Security Policy', () => {
        it('should include comprehensive CSP directives', () => {
            const headers = securityHeaders.getSecurityHeaders();
            const csp = headers['Content-Security-Policy'];
            expect(csp).toContain("default-src 'none'");
            expect(csp).toContain("script-src 'none'");
            expect(csp).toContain("style-src 'none'");
            expect(csp).toContain("frame-ancestors 'none'");
            expect(csp).toContain("form-action 'none'");
        });
    });
    describe('custom configurations', () => {
        it('should handle custom CORS max age', () => {
            const customService = new security_headers_1.SecurityHeadersService({
                corsMaxAge: 7200,
            });
            const headers = customService.getCorsHeaders();
            expect(headers['Access-Control-Max-Age']).toBe('7200');
        });
        it('should handle credentials in CORS', () => {
            const customService = new security_headers_1.SecurityHeadersService();
            customService.updateCorsConfig({ credentials: true });
            const headers = customService.getCorsHeaders();
            expect(headers['Access-Control-Allow-Credentials']).toBe('true');
        });
    });
});
//# sourceMappingURL=security-headers.test.js.map