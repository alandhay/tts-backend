/**
 * Simple test script to verify security components work
 */

import { defaultApiKeyValidator } from './api-key-validator';
import { defaultRateLimiter } from './rate-limiter';
import { defaultSecurityHeaders } from './security-headers';
import { defaultSecurityMiddleware } from './security-middleware';

async function testSecurityComponents() {
  console.log('Testing Security Components...\n');

  // Test API Key Validator
  console.log('1. Testing API Key Validator:');
  const validKeyResult = await defaultApiKeyValidator.validateApiKey('tts-basic-key-123', 'test-1');
  console.log('Valid key result:', validKeyResult.isValid ? 'PASS' : 'FAIL');

  const invalidKeyResult = await defaultApiKeyValidator.validateApiKey('invalid-key', 'test-2');
  console.log('Invalid key result:', !invalidKeyResult.isValid ? 'PASS' : 'FAIL');

  // Test Rate Limiter
  console.log('\n2. Testing Rate Limiter:');
  const rateLimitConfig = {
    requestsPerMinute: 5,
    requestsPerHour: 100,
    requestsPerDay: 1000,
  };

  const rateLimitResult = await defaultRateLimiter.checkRateLimit('test-user', rateLimitConfig, 'test-3');
  console.log('Rate limit check:', rateLimitResult.allowed ? 'PASS' : 'FAIL');
  console.log('Remaining requests:', rateLimitResult.remaining);

  // Test Security Headers
  console.log('\n3. Testing Security Headers:');
  const headers = defaultSecurityHeaders.getSecurityHeaders();
  const hasSecurityHeaders = headers['X-Frame-Options'] === 'DENY' && 
                            headers['X-Content-Type-Options'] === 'nosniff';
  console.log('Security headers:', hasSecurityHeaders ? 'PASS' : 'FAIL');

  // Test Security Middleware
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
    requestContext: {} as any,
    resource: '',
    isBase64Encoded: false,
    multiValueHeaders: {},
    multiValueQueryStringParameters: null,
  };

  const securityResult = await defaultSecurityMiddleware.performSecurityChecks(mockEvent, 'test-4');
  console.log('Security middleware:', securityResult.allowed ? 'PASS' : 'FAIL');

  // Test secure response creation
  const response = defaultSecurityMiddleware.createSecureSuccessResponse(
    200,
    { message: 'success' },
    'https://example.com',
    rateLimitResult,
    'test-5'
  );
  
  const hasAllHeaders = response.headers?.['X-Frame-Options'] === 'DENY' &&
                       response.headers?.['X-RateLimit-Limit'] &&
                       response.headers?.['Access-Control-Allow-Origin'];
  console.log('Secure response:', hasAllHeaders ? 'PASS' : 'FAIL');

  console.log('\nSecurity Components Test Complete!');
}

// Run the test if this file is executed directly
if (require.main === module) {
  testSecurityComponents().catch(console.error);
}

export { testSecurityComponents };