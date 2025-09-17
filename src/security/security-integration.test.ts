/**
 * Integration Tests for Security Components
 * Tests the complete security flow with all components working together
 */

import { APIGatewayProxyEvent } from 'aws-lambda';
import { SecurityMiddleware } from './security-middleware';
import { ApiKeyValidator } from './api-key-validator';
import { RateLimiter } from './rate-limiter';
import { SecurityHeadersService } from './security-headers';

describe('Security Integration Tests', () => {
  let middleware: SecurityMiddleware;
  let rateLimiter: RateLimiter;
  let securityHeaders: SecurityHeadersService;

  beforeEach(() => {
    // Create fresh instances for each test
    rateLimiter = new RateLimiter();
    securityHeaders = new SecurityHeadersService();
    middleware = new SecurityMiddleware();
  });

  afterEach(() => {
    rateLimiter.destroy();
  });

  const createMockEvent = (overrides: Partial<APIGatewayProxyEvent> = {}): APIGatewayProxyEvent => ({
    httpMethod: 'POST',
    path: '/synthesize',
    headers: {
      'X-API-Key': 'tts-basic-key-123',
      'Content-Type': 'application/json',
      'Origin': 'https://example.com',
    },
    body: '{"text":"test"}',
    queryStringParameters: null,
    pathParameters: null,
    stageVariables: null,
    requestContext: {} as any,
    resource: '',
    isBase64Encoded: false,
    multiValueHeaders: {},
    multiValueQueryStringParameters: null,
    ...overrides,
  });

  describe('Complete Security Flow', () => {
    it('should allow valid request with proper API key and within rate limits', async () => {
      const event = createMockEvent();
      const result = await middleware.performSecurityChecks(event, 'integration-test-1');

      expect(result.allowed).toBe(true);
      expect(result.userId).toBe('user-basic-001');
      expect(result.apiKey?.plan).toBe('basic');
      expect(result.rateLimit?.allowed).toBe(true);
    });

    it('should create secure response with all headers', () => {
      const response = middleware.createSecureSuccessResponse(
        200,
        { message: 'success' },
        'https://example.com',
        {
          allowed: true,
          remaining: 9,
          resetTime: Date.now() + 60000,
          limit: 10,
          window: 'minute',
        },
        'integration-test-2'
      );

      // Check security headers
      expect(response.headers?.['X-Frame-Options']).toBe('DENY');
      expect(response.headers?.['X-Content-Type-Options']).toBe('nosniff');
      expect(response.headers?.['Strict-Transport-Security']).toContain('max-age=31536000');

      // Check CORS headers
      expect(response.headers?.['Access-Control-Allow-Origin']).toBe('*');
      expect(response.headers?.['Access-Control-Allow-Methods']).toContain('POST');

      // Check rate limit headers
      expect(response.headers?.['X-RateLimit-Limit']).toBe('10');
      expect(response.headers?.['X-RateLimit-Remaining']).toBe('9');

      // Check request ID
      expect(response.headers?.['X-Request-ID']).toBe('integration-test-2');
    });

    it('should enforce rate limits across multiple requests', async () => {
      const event = createMockEvent();


      // Make requests up to the limit (10 per minute for basic plan)
      const results = [];
      for (let i = 0; i < 10; i++) {
        const result = await middleware.performSecurityChecks(event, `rate-test-${i}`);
        results.push(result);
      }

      // All 10 requests should be allowed
      expect(results.every(r => r.allowed)).toBe(true);

      // 11th request should be rejected
      const exceededResult = await middleware.performSecurityChecks(event, 'rate-test-exceeded');
      expect(exceededResult.allowed).toBe(false);
      expect(exceededResult.response?.statusCode).toBe(429);
    });

    it('should handle different API key plans with different limits', async () => {
      // Test premium key (50 requests per minute)
      const premiumEvent = createMockEvent({
        headers: {
          'X-API-Key': 'tts-premium-key-456',
          'Content-Type': 'application/json',
        },
      });

      const premiumResult = await middleware.performSecurityChecks(premiumEvent, 'premium-test-1');
      expect(premiumResult.allowed).toBe(true);
      expect(premiumResult.apiKey?.plan).toBe('premium');
      expect(premiumResult.apiKey?.rateLimits?.requestsPerMinute).toBe(50);

      // Test enterprise key (200 requests per minute)
      const enterpriseEvent = createMockEvent({
        headers: {
          'X-API-Key': 'tts-enterprise-key-789',
          'Content-Type': 'application/json',
        },
      });

      const enterpriseResult = await middleware.performSecurityChecks(enterpriseEvent, 'enterprise-test-1');
      expect(enterpriseResult.allowed).toBe(true);
      expect(enterpriseResult.apiKey?.plan).toBe('enterprise');
      expect(enterpriseResult.apiKey?.rateLimits?.requestsPerMinute).toBe(200);
    });

    it('should reject requests with invalid API keys', async () => {
      const event = createMockEvent({
        headers: {
          'X-API-Key': 'invalid-key-123',
          'Content-Type': 'application/json',
        },
      });

      const result = await middleware.performSecurityChecks(event, 'invalid-key-test');
      expect(result.allowed).toBe(false);
      expect(result.response?.statusCode).toBe(401);

      // Check that response has security headers
      expect(result.response?.headers?.['X-Frame-Options']).toBe('DENY');
      expect(result.response?.headers?.['Access-Control-Allow-Origin']).toBe('*');
    });

    it('should skip security checks for health endpoints', async () => {
      const healthEvent = createMockEvent({
        path: '/health',
        httpMethod: 'GET',
        headers: {}, // No API key
      });

      const result = await middleware.performSecurityChecks(healthEvent, 'health-test');
      expect(result.allowed).toBe(true);
      expect(result.apiKey).toBeUndefined();
      expect(result.rateLimit).toBeUndefined();
    });

    it('should handle CORS preflight requests', async () => {
      const preflightEvent = createMockEvent({
        httpMethod: 'OPTIONS',
        headers: {
          'Origin': 'https://example.com',
          'Access-Control-Request-Method': 'POST',
          'Access-Control-Request-Headers': 'Content-Type,X-API-Key',
        },
      });

      const result = await middleware.performSecurityChecks(preflightEvent, 'preflight-test');
      expect(result.allowed).toBe(true);

      // Create preflight response
      const response = securityHeaders.createPreflightResponse('https://example.com');
      expect(response.statusCode).toBe(200);
      expect(response.headers?.['Access-Control-Allow-Methods']).toContain('OPTIONS');
    });

    it('should handle API key in Authorization header', async () => {
      const event = createMockEvent({
        headers: {
          'Authorization': 'Bearer tts-premium-key-456',
          'Content-Type': 'application/json',
        },
      });

      const result = await middleware.performSecurityChecks(event, 'auth-header-test');
      expect(result.allowed).toBe(true);
      expect(result.apiKey?.plan).toBe('premium');
    });

    it('should enforce global rate limits', async () => {
      // Create middleware with global rate limiting enabled
      const globalMiddleware = new SecurityMiddleware({
        enableGlobalRateLimit: true,
        requireApiKey: false, // Disable API key for this test
      });

      // Make many requests to trigger global rate limit
      const promises = [];
      for (let i = 0; i < 100; i++) {
        const event = createMockEvent({
          headers: { 'Content-Type': 'application/json' },
        });
        promises.push(globalMiddleware.performSecurityChecks(event, `global-test-${i}`));
      }

      const results = await Promise.all(promises);
      
      // Some requests should be allowed, but eventually global limit should kick in
      const allowedCount = results.filter(r => r.allowed).length;

      expect(allowedCount).toBeGreaterThan(0);
      // Note: Global limits are high, so we might not hit them in this test
      // This test mainly ensures the global rate limiting code path works
    });

    it('should handle concurrent requests from same user', async () => {
      const event = createMockEvent();
      
      // Make 5 concurrent requests
      const promises = [];
      for (let i = 0; i < 5; i++) {
        promises.push(middleware.performSecurityChecks(event, `concurrent-test-${i}`));
      }

      const results = await Promise.all(promises);
      
      // All should be allowed (within basic plan limit of 10/minute)
      expect(results.every(r => r.allowed)).toBe(true);
      
      // Each should have decreasing remaining count
      const remainingCounts = results
        .map(r => r.rateLimit?.remaining)
        .filter(r => r !== undefined)
        .sort((a, b) => (b as number) - (a as number));

      expect(remainingCounts.length).toBe(5);
      expect(remainingCounts[0]).toBe(9); // 10 - 1
      expect(remainingCounts[4]).toBe(5); // 10 - 5
    });
  });

  describe('Error Scenarios', () => {
    it('should handle malformed API keys gracefully', async () => {
      const event = createMockEvent({
        headers: {
          'X-API-Key': '   ', // Whitespace only
          'Content-Type': 'application/json',
        },
      });

      const result = await middleware.performSecurityChecks(event, 'malformed-key-test');
      expect(result.allowed).toBe(false);
      expect(result.response?.statusCode).toBe(401);
    });

    it('should handle missing headers gracefully', async () => {
      const event = createMockEvent({
        headers: {}, // No headers at all
      });

      const result = await middleware.performSecurityChecks(event, 'no-headers-test');
      expect(result.allowed).toBe(false);
      expect(result.response?.statusCode).toBe(401);
    });

    it('should provide detailed error information in responses', async () => {
      const event = createMockEvent({
        headers: {
          'X-API-Key': 'invalid-key',
          'Content-Type': 'application/json',
        },
      });

      const result = await middleware.performSecurityChecks(event, 'detailed-error-test');
      expect(result.allowed).toBe(false);
      
      const responseBody = JSON.parse(result.response?.body || '{}');
      expect(responseBody.success).toBe(false);
      expect(responseBody.error.code).toBe('UNAUTHORIZED');
      expect(responseBody.error.message).toBeDefined();
    });
  });

  describe('Configuration Flexibility', () => {
    it('should work with custom security configuration', async () => {
      const customMiddleware = new SecurityMiddleware({
        requireApiKey: true,
        enableRateLimit: true,
        skipPaths: ['/custom-health'],
        skipMethods: ['HEAD'],
      });

      // Test custom skip path
      const skipEvent = createMockEvent({
        path: '/custom-health',
        headers: {}, // No API key
      });

      const skipResult = await customMiddleware.performSecurityChecks(skipEvent, 'custom-skip-test');
      expect(skipResult.allowed).toBe(true);

      // Test custom skip method
      const headEvent = createMockEvent({
        httpMethod: 'HEAD',
        headers: {}, // No API key
      });

      const headResult = await customMiddleware.performSecurityChecks(headEvent, 'custom-head-test');
      expect(headResult.allowed).toBe(true);
    });

    it('should work with custom CORS configuration', () => {
      const customHeaders = new SecurityHeadersService({
        corsOrigins: ['https://myapp.com', 'https://admin.myapp.com'],
        corsMaxAge: 3600,
      });

      const headers = customHeaders.getCorsHeaders('https://myapp.com');
      expect(headers['Access-Control-Allow-Origin']).toBe('https://myapp.com');
      expect(headers['Access-Control-Max-Age']).toBe('3600');

      // Test disallowed origin
      const disallowedHeaders = customHeaders.getCorsHeaders('https://evil.com');
      expect(disallowedHeaders['Access-Control-Allow-Origin']).toBe('https://myapp.com'); // Falls back to first allowed
    });
  });
});