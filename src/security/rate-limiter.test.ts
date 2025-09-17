/**
 * Tests for Rate Limiter Service
 */

import { RateLimiter, RateLimitConfig } from './rate-limiter';

describe('RateLimiter', () => {
  let rateLimiter: RateLimiter;
  const testLimits: RateLimitConfig = {
    requestsPerMinute: 5,
    requestsPerHour: 100,
    requestsPerDay: 1000,
  };

  beforeEach(() => {
    rateLimiter = new RateLimiter();
  });

  afterEach(() => {
    rateLimiter.destroy();
  });

  describe('checkRateLimit', () => {
    it('should allow requests within limits', async () => {
      const result = await rateLimiter.checkRateLimit('user1', testLimits, 'req1');

      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(4); // 5 - 1
      expect(result.limit).toBe(5);
      expect(result.window).toBe('minute');
    });

    it('should track multiple requests for same user', async () => {
      // Make 3 requests
      await rateLimiter.checkRateLimit('user1', testLimits, 'req1');
      await rateLimiter.checkRateLimit('user1', testLimits, 'req2');
      const result = await rateLimiter.checkRateLimit('user1', testLimits, 'req3');

      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(2); // 5 - 3
    });

    it('should reject requests exceeding minute limit', async () => {
      // Make 5 requests (at the limit)
      for (let i = 0; i < 5; i++) {
        await rateLimiter.checkRateLimit('user1', testLimits, `req${i}`);
      }

      // 6th request should be rejected
      const result = await rateLimiter.checkRateLimit('user1', testLimits, 'req6');

      expect(result.allowed).toBe(false);
      expect(result.remaining).toBe(0);
      expect(result.retryAfter).toBeGreaterThan(0);
      expect(result.window).toBe('minute');
    });

    it('should handle different users independently', async () => {
      // User1 makes 5 requests (at limit)
      for (let i = 0; i < 5; i++) {
        await rateLimiter.checkRateLimit('user1', testLimits, `req${i}`);
      }

      // User2 should still be allowed
      const result = await rateLimiter.checkRateLimit('user2', testLimits, 'req1');

      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(4);
    });

    it('should reset limits after time window expires', async () => {
      // Mock time to control window expiration
      const originalNow = Date.now;
      let mockTime = 1000000;
      Date.now = jest.fn(() => mockTime);

      // Make 5 requests (at limit)
      for (let i = 0; i < 5; i++) {
        await rateLimiter.checkRateLimit('user1', testLimits, `req${i}`);
      }

      // Advance time by 1 minute + 1ms
      mockTime += 60001;

      // Should be allowed again
      const result = await rateLimiter.checkRateLimit('user1', testLimits, 'req_after_reset');

      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(4);

      // Restore original Date.now
      Date.now = originalNow;
    });

    it('should enforce hour limits', async () => {
      const hourLimits: RateLimitConfig = {
        requestsPerMinute: 1000, // High minute limit
        requestsPerHour: 2, // Low hour limit
        requestsPerDay: 1000,
      };

      // Make 2 requests (at hour limit)
      await rateLimiter.checkRateLimit('user1', hourLimits, 'req1');
      await rateLimiter.checkRateLimit('user1', hourLimits, 'req2');

      // 3rd request should be rejected due to hour limit
      const result = await rateLimiter.checkRateLimit('user1', hourLimits, 'req3');

      expect(result.allowed).toBe(false);
      expect(result.window).toBe('hour');
    });

    it('should enforce day limits', async () => {
      const dayLimits: RateLimitConfig = {
        requestsPerMinute: 1000, // High minute limit
        requestsPerHour: 1000, // High hour limit
        requestsPerDay: 2, // Low day limit
      };

      // Make 2 requests (at day limit)
      await rateLimiter.checkRateLimit('user1', dayLimits, 'req1');
      await rateLimiter.checkRateLimit('user1', dayLimits, 'req2');

      // 3rd request should be rejected due to day limit
      const result = await rateLimiter.checkRateLimit('user1', dayLimits, 'req3');

      expect(result.allowed).toBe(false);
      expect(result.window).toBe('day');
    });
  });

  describe('checkGlobalRateLimit', () => {
    it('should allow global requests within limits', async () => {
      const result = await rateLimiter.checkGlobalRateLimit('req1');

      expect(result.allowed).toBe(true);
      expect(result.window).toBe('global-minute');
    });

    it('should track global requests across all users', async () => {
      // Make several global requests
      await rateLimiter.checkGlobalRateLimit('req1');
      await rateLimiter.checkGlobalRateLimit('req2');
      const result = await rateLimiter.checkGlobalRateLimit('req3');

      expect(result.allowed).toBe(true);
      expect(result.remaining).toBeLessThan(600); // Should be decreasing
    });
  });

  describe('getRateLimitStatus', () => {
    it('should return current status for all windows', async () => {
      // Make some requests first
      await rateLimiter.checkRateLimit('user1', testLimits, 'req1');
      await rateLimiter.checkRateLimit('user1', testLimits, 'req2');

      const status = rateLimiter.getRateLimitStatus('user1', testLimits);

      expect(status.minute.remaining).toBe(3); // 5 - 2
      expect(status.hour.remaining).toBe(98); // 100 - 2
      expect(status.day.remaining).toBe(998); // 1000 - 2
    });

    it('should return fresh status for new user', () => {
      const status = rateLimiter.getRateLimitStatus('newuser', testLimits);

      expect(status.minute.remaining).toBe(5);
      expect(status.hour.remaining).toBe(100);
      expect(status.day.remaining).toBe(1000);
    });
  });

  describe('resetUserLimits', () => {
    it('should reset limits for specific user', async () => {
      // Make some requests
      await rateLimiter.checkRateLimit('user1', testLimits, 'req1');
      await rateLimiter.checkRateLimit('user1', testLimits, 'req2');

      // Reset limits
      rateLimiter.resetUserLimits('user1');

      // Check status should show fresh limits
      const status = rateLimiter.getRateLimitStatus('user1', testLimits);
      expect(status.minute.remaining).toBe(5);
    });
  });

  describe('getStats', () => {
    it('should return statistics', async () => {
      // Make requests from different users
      await rateLimiter.checkRateLimit('user1', testLimits, 'req1');
      await rateLimiter.checkRateLimit('user2', testLimits, 'req2');
      await rateLimiter.checkGlobalRateLimit('global1');

      const stats = rateLimiter.getStats();

      expect(stats.totalUsers).toBe(2);
      expect(stats.globalRequests.minute).toBeGreaterThan(0);
    });
  });

  describe('cleanup functionality', () => {
    it('should not crash during cleanup', () => {
      // This test ensures cleanup doesn't throw errors
      expect(() => {
        rateLimiter.destroy();
      }).not.toThrow();
    });
  });

  describe('error handling', () => {
    it('should handle errors gracefully and allow requests', async () => {
      // Mock an error in the rate limiting logic
      const originalCheckWindow = (rateLimiter as any).checkWindow;
      (rateLimiter as any).checkWindow = jest.fn().mockImplementation(() => {
        throw new Error('Test error');
      });

      const result = await rateLimiter.checkRateLimit('user1', testLimits, 'req_error');

      // Should allow request on error
      expect(result.allowed).toBe(true);
      expect(result.window).toBe('error');

      // Restore original method
      (rateLimiter as any).checkWindow = originalCheckWindow;
    });
  });

  describe('edge cases', () => {
    it('should handle zero limits', async () => {
      const zeroLimits: RateLimitConfig = {
        requestsPerMinute: 0,
        requestsPerHour: 100,
        requestsPerDay: 1000,
      };

      const result = await rateLimiter.checkRateLimit('user1', zeroLimits, 'req1');

      expect(result.allowed).toBe(false);
      expect(result.remaining).toBe(0);
    });

    it('should handle very high limits', async () => {
      const highLimits: RateLimitConfig = {
        requestsPerMinute: 1000000,
        requestsPerHour: 1000000,
        requestsPerDay: 1000000,
      };

      const result = await rateLimiter.checkRateLimit('user1', highLimits, 'req1');

      expect(result.allowed).toBe(true);
      expect(result.remaining).toBe(999999);
    });
  });
});