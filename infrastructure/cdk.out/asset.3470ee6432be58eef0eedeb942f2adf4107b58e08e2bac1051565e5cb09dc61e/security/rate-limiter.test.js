"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const rate_limiter_1 = require("./rate-limiter");
describe('RateLimiter', () => {
    let rateLimiter;
    const testLimits = {
        requestsPerMinute: 5,
        requestsPerHour: 100,
        requestsPerDay: 1000,
    };
    beforeEach(() => {
        rateLimiter = new rate_limiter_1.RateLimiter();
    });
    afterEach(() => {
        rateLimiter.destroy();
    });
    describe('checkRateLimit', () => {
        it('should allow requests within limits', async () => {
            const result = await rateLimiter.checkRateLimit('user1', testLimits, 'req1');
            expect(result.allowed).toBe(true);
            expect(result.remaining).toBe(4);
            expect(result.limit).toBe(5);
            expect(result.window).toBe('minute');
        });
        it('should track multiple requests for same user', async () => {
            await rateLimiter.checkRateLimit('user1', testLimits, 'req1');
            await rateLimiter.checkRateLimit('user1', testLimits, 'req2');
            const result = await rateLimiter.checkRateLimit('user1', testLimits, 'req3');
            expect(result.allowed).toBe(true);
            expect(result.remaining).toBe(2);
        });
        it('should reject requests exceeding minute limit', async () => {
            for (let i = 0; i < 5; i++) {
                await rateLimiter.checkRateLimit('user1', testLimits, `req${i}`);
            }
            const result = await rateLimiter.checkRateLimit('user1', testLimits, 'req6');
            expect(result.allowed).toBe(false);
            expect(result.remaining).toBe(0);
            expect(result.retryAfter).toBeGreaterThan(0);
            expect(result.window).toBe('minute');
        });
        it('should handle different users independently', async () => {
            for (let i = 0; i < 5; i++) {
                await rateLimiter.checkRateLimit('user1', testLimits, `req${i}`);
            }
            const result = await rateLimiter.checkRateLimit('user2', testLimits, 'req1');
            expect(result.allowed).toBe(true);
            expect(result.remaining).toBe(4);
        });
        it('should reset limits after time window expires', async () => {
            const originalNow = Date.now;
            let mockTime = 1000000;
            Date.now = jest.fn(() => mockTime);
            for (let i = 0; i < 5; i++) {
                await rateLimiter.checkRateLimit('user1', testLimits, `req${i}`);
            }
            mockTime += 60001;
            const result = await rateLimiter.checkRateLimit('user1', testLimits, 'req_after_reset');
            expect(result.allowed).toBe(true);
            expect(result.remaining).toBe(4);
            Date.now = originalNow;
        });
        it('should enforce hour limits', async () => {
            const hourLimits = {
                requestsPerMinute: 1000,
                requestsPerHour: 2,
                requestsPerDay: 1000,
            };
            await rateLimiter.checkRateLimit('user1', hourLimits, 'req1');
            await rateLimiter.checkRateLimit('user1', hourLimits, 'req2');
            const result = await rateLimiter.checkRateLimit('user1', hourLimits, 'req3');
            expect(result.allowed).toBe(false);
            expect(result.window).toBe('hour');
        });
        it('should enforce day limits', async () => {
            const dayLimits = {
                requestsPerMinute: 1000,
                requestsPerHour: 1000,
                requestsPerDay: 2,
            };
            await rateLimiter.checkRateLimit('user1', dayLimits, 'req1');
            await rateLimiter.checkRateLimit('user1', dayLimits, 'req2');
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
            await rateLimiter.checkGlobalRateLimit('req1');
            await rateLimiter.checkGlobalRateLimit('req2');
            const result = await rateLimiter.checkGlobalRateLimit('req3');
            expect(result.allowed).toBe(true);
            expect(result.remaining).toBeLessThan(600);
        });
    });
    describe('getRateLimitStatus', () => {
        it('should return current status for all windows', async () => {
            await rateLimiter.checkRateLimit('user1', testLimits, 'req1');
            await rateLimiter.checkRateLimit('user1', testLimits, 'req2');
            const status = rateLimiter.getRateLimitStatus('user1', testLimits);
            expect(status.minute.remaining).toBe(3);
            expect(status.hour.remaining).toBe(98);
            expect(status.day.remaining).toBe(998);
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
            await rateLimiter.checkRateLimit('user1', testLimits, 'req1');
            await rateLimiter.checkRateLimit('user1', testLimits, 'req2');
            rateLimiter.resetUserLimits('user1');
            const status = rateLimiter.getRateLimitStatus('user1', testLimits);
            expect(status.minute.remaining).toBe(5);
        });
    });
    describe('getStats', () => {
        it('should return statistics', async () => {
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
            expect(() => {
                rateLimiter.destroy();
            }).not.toThrow();
        });
    });
    describe('error handling', () => {
        it('should handle errors gracefully and allow requests', async () => {
            const originalCheckWindow = rateLimiter.checkWindow;
            rateLimiter.checkWindow = jest.fn().mockImplementation(() => {
                throw new Error('Test error');
            });
            const result = await rateLimiter.checkRateLimit('user1', testLimits, 'req_error');
            expect(result.allowed).toBe(true);
            expect(result.window).toBe('error');
            rateLimiter.checkWindow = originalCheckWindow;
        });
    });
    describe('edge cases', () => {
        it('should handle zero limits', async () => {
            const zeroLimits = {
                requestsPerMinute: 0,
                requestsPerHour: 100,
                requestsPerDay: 1000,
            };
            const result = await rateLimiter.checkRateLimit('user1', zeroLimits, 'req1');
            expect(result.allowed).toBe(false);
            expect(result.remaining).toBe(0);
        });
        it('should handle very high limits', async () => {
            const highLimits = {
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
//# sourceMappingURL=rate-limiter.test.js.map