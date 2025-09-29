"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.defaultSecurityHeaders = exports.SecurityHeadersService = void 0;
class SecurityHeadersService {
    constructor(config = {}) {
        this.config = {
            enableHSTS: true,
            enableCSP: true,
            enableXFrameOptions: true,
            enableXContentTypeOptions: true,
            enableReferrerPolicy: true,
            corsOrigins: ['*'],
            corsMaxAge: 86400,
            ...config,
        };
        this.corsConfig = {
            allowedOrigins: this.config.corsOrigins || ['*'],
            allowedMethods: ['GET', 'POST', 'OPTIONS'],
            allowedHeaders: [
                'Content-Type',
                'X-Amz-Date',
                'Authorization',
                'X-Api-Key',
                'X-Amz-Security-Token',
                'X-Requested-With',
            ],
            exposedHeaders: [
                'X-RateLimit-Limit',
                'X-RateLimit-Remaining',
                'X-RateLimit-Reset',
                'X-Request-ID',
            ],
            maxAge: this.config.corsMaxAge,
            credentials: false,
        };
    }
    getSecurityHeaders(requestOrigin) {
        const headers = {};
        const corsHeaders = this.getCorsHeaders(requestOrigin);
        Object.assign(headers, corsHeaders);
        if (this.config.enableHSTS) {
            headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains; preload';
        }
        if (this.config.enableCSP) {
            headers['Content-Security-Policy'] = [
                "default-src 'none'",
                "script-src 'none'",
                "style-src 'none'",
                "img-src 'none'",
                "font-src 'none'",
                "connect-src 'none'",
                "media-src 'none'",
                "object-src 'none'",
                "child-src 'none'",
                "frame-src 'none'",
                "worker-src 'none'",
                "frame-ancestors 'none'",
                "form-action 'none'",
                "base-uri 'none'",
            ].join('; ');
        }
        if (this.config.enableXFrameOptions) {
            headers['X-Frame-Options'] = 'DENY';
        }
        if (this.config.enableXContentTypeOptions) {
            headers['X-Content-Type-Options'] = 'nosniff';
        }
        if (this.config.enableReferrerPolicy) {
            headers['Referrer-Policy'] = 'strict-origin-when-cross-origin';
        }
        headers['X-XSS-Protection'] = '1; mode=block';
        headers['Cache-Control'] = 'no-cache, no-store, must-revalidate';
        headers['Pragma'] = 'no-cache';
        headers['Expires'] = '0';
        return headers;
    }
    getCorsHeaders(requestOrigin) {
        const headers = {};
        let allowedOrigin = '*';
        if (requestOrigin && this.corsConfig.allowedOrigins.length > 0) {
            if (this.corsConfig.allowedOrigins.includes('*')) {
                allowedOrigin = '*';
            }
            else if (this.corsConfig.allowedOrigins.includes(requestOrigin)) {
                allowedOrigin = requestOrigin;
            }
            else {
                allowedOrigin = this.corsConfig.allowedOrigins[0] || 'null';
            }
        }
        headers['Access-Control-Allow-Origin'] = allowedOrigin;
        headers['Access-Control-Allow-Methods'] = this.corsConfig.allowedMethods.join(', ');
        headers['Access-Control-Allow-Headers'] = this.corsConfig.allowedHeaders.join(', ');
        if (this.corsConfig.exposedHeaders && this.corsConfig.exposedHeaders.length > 0) {
            headers['Access-Control-Expose-Headers'] = this.corsConfig.exposedHeaders.join(', ');
        }
        if (this.corsConfig.maxAge) {
            headers['Access-Control-Max-Age'] = this.corsConfig.maxAge.toString();
        }
        if (this.corsConfig.credentials) {
            headers['Access-Control-Allow-Credentials'] = 'true';
        }
        return headers;
    }
    addRateLimitHeaders(headers, limit, remaining, resetTime) {
        headers['X-RateLimit-Limit'] = limit.toString();
        headers['X-RateLimit-Remaining'] = remaining.toString();
        headers['X-RateLimit-Reset'] = resetTime.toString();
    }
    createSecureResponse(statusCode, body, requestOrigin, additionalHeaders) {
        const headers = this.getSecurityHeaders(requestOrigin);
        if (additionalHeaders) {
            Object.assign(headers, additionalHeaders);
        }
        if (!headers['Content-Type']) {
            headers['Content-Type'] = 'application/json';
        }
        return {
            statusCode,
            headers,
            body: typeof body === 'string' ? body : JSON.stringify(body),
        };
    }
    createPreflightResponse(requestOrigin) {
        return this.createSecureResponse(200, { message: 'OK' }, requestOrigin);
    }
    isOriginAllowed(origin) {
        if (!origin)
            return false;
        return this.corsConfig.allowedOrigins.includes('*') ||
            this.corsConfig.allowedOrigins.includes(origin);
    }
    updateCorsConfig(config) {
        this.corsConfig = { ...this.corsConfig, ...config };
    }
    updateSecurityConfig(config) {
        this.config = { ...this.config, ...config };
    }
    getConfig() {
        return {
            security: { ...this.config },
            cors: { ...this.corsConfig },
        };
    }
}
exports.SecurityHeadersService = SecurityHeadersService;
exports.defaultSecurityHeaders = new SecurityHeadersService({
    enableHSTS: true,
    enableCSP: true,
    enableXFrameOptions: true,
    enableXContentTypeOptions: true,
    enableReferrerPolicy: true,
    corsOrigins: ['*'],
    corsMaxAge: 86400,
});
//# sourceMappingURL=security-headers.js.map