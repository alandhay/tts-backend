# Security Implementation

This directory contains the complete security implementation for the TTS API service, including API key authentication, rate limiting, security headers, and CORS configuration.

## Components

### 1. API Key Validator (`api-key-validator.ts`)
- Validates API keys from request headers
- Supports multiple authentication plans (basic, premium, enterprise)
- Handles Bearer and ApiKey prefixes
- Tracks API key usage and last access times
- Provides CRUD operations for API key management

**Features:**
- Plan-based rate limits
- Key activation/deactivation
- Usage tracking
- Error handling with detailed logging

### 2. Rate Limiter (`rate-limiter.ts`)
- Implements sliding window rate limiting
- Supports multiple time windows (minute, hour, day)
- Per-user and global rate limiting
- Memory-efficient with automatic cleanup
- Configurable limits per API plan

**Features:**
- Multiple time windows
- User-specific limits
- Global system protection
- Automatic cleanup of expired entries
- Detailed rate limit information

### 3. Security Headers (`security-headers.ts`)
- Comprehensive security headers (HSTS, CSP, X-Frame-Options, etc.)
- CORS configuration with origin validation
- Rate limit headers in responses
- Secure response creation utilities

**Security Headers Included:**
- `Strict-Transport-Security`
- `Content-Security-Policy`
- `X-Frame-Options`
- `X-Content-Type-Options`
- `Referrer-Policy`
- `X-XSS-Protection`
- Cache control headers

### 4. Security Middleware (`security-middleware.ts`)
- Orchestrates all security checks
- Integrates API key validation and rate limiting
- Configurable security policies
- Comprehensive error handling
- Skip paths for health checks

**Security Flow:**
1. Global rate limit check
2. API key validation
3. User-specific rate limiting
4. Secure response generation

### 5. Integration Tests (`security-integration.test.ts`)
- End-to-end security testing
- Multiple API key plans testing
- Rate limiting scenarios
- CORS and preflight handling
- Error scenarios and edge cases

## Configuration

### API Key Plans

**Basic Plan:**
- 10 requests per minute
- 100 requests per hour
- 1,000 requests per day

**Premium Plan:**
- 50 requests per minute
- 1,000 requests per hour
- 10,000 requests per day

**Enterprise Plan:**
- 200 requests per minute
- 5,000 requests per hour
- 50,000 requests per day

### Default API Keys (for testing)
- `tts-basic-key-123` - Basic plan
- `tts-premium-key-456` - Premium plan
- `tts-enterprise-key-789` - Enterprise plan

## Usage

### In Lambda Handler
```typescript
import { defaultSecurityMiddleware } from '../security/security-middleware';

// Perform security checks
const securityResult = await defaultSecurityMiddleware.performSecurityChecks(event, requestId);

if (!securityResult.allowed) {
    return securityResult.response!;
}

// Create secure response
return defaultSecurityMiddleware.createSecureSuccessResponse(
    200,
    responseData,
    event.headers.origin,
    securityResult.rateLimit,
    requestId
);
```

### API Key Headers
The service accepts API keys in multiple header formats:
- `X-API-Key: your-api-key`
- `Authorization: Bearer your-api-key`
- `Authorization: ApiKey your-api-key`

### Rate Limit Headers
Responses include rate limit information:
- `X-RateLimit-Limit` - Request limit for the time window
- `X-RateLimit-Remaining` - Remaining requests in the window
- `X-RateLimit-Reset` - Time when the window resets
- `Retry-After` - Seconds to wait when rate limited

## Security Features

### Authentication
- API key validation with multiple plans
- Inactive key detection
- Usage tracking and analytics

### Rate Limiting
- Multiple time windows (minute/hour/day)
- Per-user and global limits
- Graceful degradation on errors
- Automatic cleanup of expired data

### Security Headers
- Comprehensive security header suite
- CORS with origin validation
- CSP with strict policies
- XSS and clickjacking protection

### Error Handling
- Structured error responses
- Detailed logging for debugging
- Graceful fallbacks
- Security event tracking

## Testing

Run security tests:
```bash
npm test -- --testPathPattern="src/security"
```

Run integration test:
```bash
node -r ts-node/register src/security/test-security.ts
```

## Production Considerations

1. **API Key Storage**: In production, API keys should be stored in a secure database or key management service
2. **Rate Limiting**: Consider using Redis for distributed rate limiting across multiple Lambda instances
3. **CORS Origins**: Configure specific allowed origins instead of wildcard
4. **Monitoring**: Set up alerts for security events and rate limit violations
5. **Key Rotation**: Implement API key rotation policies
6. **Audit Logging**: Log all security events for compliance and monitoring