/**
 * Security Middleware
 * Combines API key validation, rate limiting, and security headers
 */

import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { defaultApiKeyValidator, ApiKeyValidationResult } from './api-key-validator';
import { defaultRateLimiter, RateLimitResult } from './rate-limiter';
import { defaultSecurityHeaders } from './security-headers';
import { logger } from '../monitoring/logger';

export interface SecurityCheckResult {
  allowed: boolean;
  response?: APIGatewayProxyResult;
  apiKey?: ApiKeyValidationResult;
  rateLimit?: RateLimitResult;
  userId?: string;
}

export interface SecurityMiddlewareConfig {
  requireApiKey?: boolean;
  enableRateLimit?: boolean;
  enableGlobalRateLimit?: boolean;
  skipPaths?: string[];
  skipMethods?: string[];
}

/**
 * Security Middleware Service
 */
export class SecurityMiddleware {
  private config: SecurityMiddlewareConfig;

  constructor(config: SecurityMiddlewareConfig = {}) {
    this.config = {
      requireApiKey: true,
      enableRateLimit: true,
      enableGlobalRateLimit: true,
      skipPaths: ['/health', '/metrics'],
      skipMethods: ['OPTIONS'],
      ...config,
    };
  }

  /**
   * Perform comprehensive security checks
   */
  async performSecurityChecks(
    event: APIGatewayProxyEvent,
    requestId: string
  ): Promise<SecurityCheckResult> {
    const { httpMethod, path } = event;
    const requestOrigin = event.headers.origin || event.headers.Origin;

    try {
      // Check if security checks should be skipped
      if (this.shouldSkipSecurityChecks(httpMethod, path)) {
        await logger.debug('Security checks skipped', {
          requestId,
          httpMethod,
          path,
          reason: 'skip_configuration',
        });

        return { allowed: true };
      }

      // Step 1: Global rate limiting (system protection)
      if (this.config.enableGlobalRateLimit) {
        const globalRateLimit = await defaultRateLimiter.checkGlobalRateLimit(requestId);
        
        if (!globalRateLimit.allowed) {
          const response = this.createRateLimitResponse(
            globalRateLimit,
            'Global rate limit exceeded',
            requestOrigin
          );

          return {
            allowed: false,
            response,
            rateLimit: globalRateLimit,
          };
        }
      }

      // Step 2: API key validation
      let apiKeyResult: ApiKeyValidationResult | undefined;
      let userId: string | undefined;

      if (this.config.requireApiKey) {
        const apiKey = this.extractApiKey(event);
        apiKeyResult = await defaultApiKeyValidator.validateApiKey(apiKey, requestId);

        if (!apiKeyResult.isValid) {
          const response = this.createUnauthorizedResponse(
            apiKeyResult.error || 'Invalid API key',
            requestOrigin
          );

          return {
            allowed: false,
            response,
            apiKey: apiKeyResult,
          };
        }

        userId = apiKeyResult.userId;
      }

      // Step 3: User-specific rate limiting
      let rateLimitResult: RateLimitResult | undefined;

      if (this.config.enableRateLimit && apiKeyResult && apiKeyResult.rateLimits && userId) {
        rateLimitResult = await defaultRateLimiter.checkRateLimit(
          userId,
          apiKeyResult.rateLimits,
          requestId
        );

        if (!rateLimitResult.allowed) {
          const response = this.createRateLimitResponse(
            rateLimitResult,
            'Rate limit exceeded',
            requestOrigin
          );

          return {
            allowed: false,
            response,
            apiKey: apiKeyResult,
            rateLimit: rateLimitResult,
            userId,
          };
        }
      }

      await logger.info('Security checks passed', {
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

    } catch (error) {
      await logger.error('Security check error', error as Error, {
        requestId,
        httpMethod,
        path,
      });

      const response = this.createErrorResponse(
        500,
        'SECURITY_CHECK_FAILED',
        'Security validation failed',
        requestOrigin,
        { requestId }
      );

      return {
        allowed: false,
        response,
      };
    }
  }

  /**
   * Extract API key from request headers
   */
  private extractApiKey(event: APIGatewayProxyEvent): string {
    // Try different header formats
    const headers = event.headers;
    
    // Standard API key header
    if (headers['X-API-Key'] || headers['x-api-key']) {
      return headers['X-API-Key'] || headers['x-api-key'] || '';
    }

    // Authorization header
    if (headers.Authorization || headers.authorization) {
      return headers.Authorization || headers.authorization || '';
    }

    // AWS API Gateway specific
    if (headers['X-Amz-Api-Key'] || headers['x-amz-api-key']) {
      return headers['X-Amz-Api-Key'] || headers['x-amz-api-key'] || '';
    }

    return '';
  }

  /**
   * Check if security checks should be skipped
   */
  private shouldSkipSecurityChecks(httpMethod: string, path: string): boolean {
    // Skip for configured methods
    if (this.config.skipMethods?.includes(httpMethod)) {
      return true;
    }

    // Skip for configured paths
    if (this.config.skipPaths?.some(skipPath => path.startsWith(skipPath))) {
      return true;
    }

    return false;
  }

  /**
   * Create rate limit exceeded response
   */
  private createRateLimitResponse(
    rateLimit: RateLimitResult,
    message: string,
    requestOrigin?: string
  ): APIGatewayProxyResult {
    const headers: Record<string, string> = {};
    
    // Add rate limit headers
    defaultSecurityHeaders.addRateLimitHeaders(
      headers,
      rateLimit.limit,
      rateLimit.remaining,
      rateLimit.resetTime
    );

    // Add Retry-After header if available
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

    return defaultSecurityHeaders.createSecureResponse(
      429,
      body,
      requestOrigin,
      headers
    );
  }

  /**
   * Create unauthorized response
   */
  private createUnauthorizedResponse(
    message: string,
    requestOrigin?: string
  ): APIGatewayProxyResult {
    const body = {
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message,
      },
    };

    return defaultSecurityHeaders.createSecureResponse(
      401,
      body,
      requestOrigin
    );
  }

  /**
   * Create error response
   */
  private createErrorResponse(
    statusCode: number,
    code: string,
    message: string,
    requestOrigin?: string,
    details?: any
  ): APIGatewayProxyResult {
    const body = {
      success: false,
      error: {
        code,
        message,
        details,
      },
    };

    return defaultSecurityHeaders.createSecureResponse(
      statusCode,
      body,
      requestOrigin
    );
  }

  /**
   * Create success response with security headers
   */
  createSecureSuccessResponse(
    statusCode: number,
    data: any,
    requestOrigin?: string,
    rateLimit?: RateLimitResult,
    requestId?: string
  ): APIGatewayProxyResult {
    const headers: Record<string, string> = {};

    // Add rate limit headers if available
    if (rateLimit) {
      defaultSecurityHeaders.addRateLimitHeaders(
        headers,
        rateLimit.limit,
        rateLimit.remaining,
        rateLimit.resetTime
      );
    }

    // Add request ID header
    if (requestId) {
      headers['X-Request-ID'] = requestId;
    }

    return defaultSecurityHeaders.createSecureResponse(
      statusCode,
      data,
      requestOrigin,
      headers
    );
  }

  /**
   * Update middleware configuration
   */
  updateConfig(config: Partial<SecurityMiddlewareConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Get current configuration
   */
  getConfig(): SecurityMiddlewareConfig {
    return { ...this.config };
  }
}

// Default instance
export const defaultSecurityMiddleware = new SecurityMiddleware();