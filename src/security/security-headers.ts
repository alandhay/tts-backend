/**
 * Security Headers Service
 * Provides security headers and CORS configuration for API responses
 */

import { APIGatewayProxyResult } from 'aws-lambda';

export interface SecurityHeadersConfig {
  enableHSTS?: boolean;
  enableCSP?: boolean;
  enableXFrameOptions?: boolean;
  enableXContentTypeOptions?: boolean;
  enableReferrerPolicy?: boolean;
  corsOrigins?: string[];
  corsMaxAge?: number;
}

export interface CorsConfig {
  allowedOrigins: string[];
  allowedMethods: string[];
  allowedHeaders: string[];
  exposedHeaders?: string[];
  maxAge?: number;
  credentials?: boolean;
}

/**
 * Security Headers Service
 */
export class SecurityHeadersService {
  private config: SecurityHeadersConfig;
  private corsConfig: CorsConfig;

  constructor(config: SecurityHeadersConfig = {}) {
    this.config = {
      enableHSTS: true,
      enableCSP: true,
      enableXFrameOptions: true,
      enableXContentTypeOptions: true,
      enableReferrerPolicy: true,
      corsOrigins: ['*'],
      corsMaxAge: 86400, // 24 hours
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

  /**
   * Get security headers for API responses
   */
  getSecurityHeaders(requestOrigin?: string): Record<string, string> {
    const headers: Record<string, string> = {};

    // CORS headers
    const corsHeaders = this.getCorsHeaders(requestOrigin);
    Object.assign(headers, corsHeaders);

    // Security headers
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

    // Additional security headers
    headers['X-XSS-Protection'] = '1; mode=block';
    headers['Cache-Control'] = 'no-cache, no-store, must-revalidate';
    headers['Pragma'] = 'no-cache';
    headers['Expires'] = '0';

    return headers;
  }

  /**
   * Get CORS headers
   */
  getCorsHeaders(requestOrigin?: string): Record<string, string> {
    const headers: Record<string, string> = {};

    // Determine allowed origin
    let allowedOrigin = '*';
    if (requestOrigin && this.corsConfig.allowedOrigins.length > 0) {
      if (this.corsConfig.allowedOrigins.includes('*')) {
        allowedOrigin = '*';
      } else if (this.corsConfig.allowedOrigins.includes(requestOrigin)) {
        allowedOrigin = requestOrigin;
      } else {
        // Origin not allowed, use first allowed origin or deny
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

  /**
   * Add rate limiting headers
   */
  addRateLimitHeaders(
    headers: Record<string, string>,
    limit: number,
    remaining: number,
    resetTime: number
  ): void {
    headers['X-RateLimit-Limit'] = limit.toString();
    headers['X-RateLimit-Remaining'] = remaining.toString();
    headers['X-RateLimit-Reset'] = resetTime.toString();
  }

  /**
   * Create a secure API Gateway response
   */
  createSecureResponse(
    statusCode: number,
    body: any,
    requestOrigin?: string,
    additionalHeaders?: Record<string, string>
  ): APIGatewayProxyResult {
    const headers = this.getSecurityHeaders(requestOrigin);

    // Add additional headers if provided
    if (additionalHeaders) {
      Object.assign(headers, additionalHeaders);
    }

    // Ensure Content-Type is set
    if (!headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }

    return {
      statusCode,
      headers,
      body: typeof body === 'string' ? body : JSON.stringify(body),
    };
  }

  /**
   * Create CORS preflight response
   */
  createPreflightResponse(requestOrigin?: string): APIGatewayProxyResult {
    return this.createSecureResponse(200, { message: 'OK' }, requestOrigin);
  }

  /**
   * Validate origin against allowed origins
   */
  isOriginAllowed(origin: string): boolean {
    if (!origin) return false;
    
    return this.corsConfig.allowedOrigins.includes('*') || 
           this.corsConfig.allowedOrigins.includes(origin);
  }

  /**
   * Update CORS configuration
   */
  updateCorsConfig(config: Partial<CorsConfig>): void {
    this.corsConfig = { ...this.corsConfig, ...config };
  }

  /**
   * Update security headers configuration
   */
  updateSecurityConfig(config: Partial<SecurityHeadersConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Get current configuration
   */
  getConfig(): { security: SecurityHeadersConfig; cors: CorsConfig } {
    return {
      security: { ...this.config },
      cors: { ...this.corsConfig },
    };
  }
}

// Default instance with secure defaults
export const defaultSecurityHeaders = new SecurityHeadersService({
  enableHSTS: true,
  enableCSP: true,
  enableXFrameOptions: true,
  enableXContentTypeOptions: true,
  enableReferrerPolicy: true,
  corsOrigins: ['*'], // In production, this should be more restrictive
  corsMaxAge: 86400,
});