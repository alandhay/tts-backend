"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.defaultRateLimiter = exports.RateLimiter = void 0;
const logger_1 = require("../monitoring/logger");
class RateLimiter {
    constructor() {
        this.userLimits = new Map();
        this.defaultLimits = {
            requestsPerMinute: 60,
            requestsPerHour: 1000,
            requestsPerDay: 10000,
        };
        this.globalLimits = this.createEmptyLimits();
        this.cleanupInterval = setInterval(() => {
            this.cleanupExpiredEntries();
        }, 60000);
    }
    async checkRateLimit(userId, limits, requestId) {
        try {
            const now = Date.now();
            let userLimits = this.userLimits.get(userId);
            if (!userLimits) {
                userLimits = this.createEmptyLimits();
                this.userLimits.set(userId, userLimits);
            }
            const minuteResult = this.checkWindow(userLimits.minute, limits.requestsPerMinute, 60 * 1000, now, 'minute');
            const hourResult = this.checkWindow(userLimits.hour, limits.requestsPerHour, 60 * 60 * 1000, now, 'hour');
            const dayResult = this.checkWindow(userLimits.day, limits.requestsPerDay, 24 * 60 * 60 * 1000, now, 'day');
            const results = [minuteResult, hourResult, dayResult];
            const mostRestrictive = results.find(r => !r.allowed) || results[0];
            if (mostRestrictive.allowed) {
                this.incrementWindow(userLimits.minute, now);
                this.incrementWindow(userLimits.hour, now);
                this.incrementWindow(userLimits.day, now);
                await logger_1.logger.info('Rate limit check passed', {
                    requestId,
                    userId,
                    minute: `${userLimits.minute.count}/${limits.requestsPerMinute}`,
                    hour: `${userLimits.hour.count}/${limits.requestsPerHour}`,
                    day: `${userLimits.day.count}/${limits.requestsPerDay}`,
                });
            }
            else {
                await logger_1.logger.warn('Rate limit exceeded', {
                    requestId,
                    userId,
                    window: mostRestrictive.window,
                    limit: mostRestrictive.limit,
                    current: mostRestrictive.limit - mostRestrictive.remaining,
                    retryAfter: mostRestrictive.retryAfter,
                });
            }
            return mostRestrictive;
        }
        catch (error) {
            await logger_1.logger.error('Rate limit check error', error, {
                requestId,
                userId,
            });
            return {
                allowed: true,
                remaining: 0,
                resetTime: Date.now() + 60000,
                limit: 0,
                window: 'error',
            };
        }
    }
    async checkGlobalRateLimit(requestId) {
        const now = Date.now();
        const minuteResult = this.checkWindow(this.globalLimits.minute, this.defaultLimits.requestsPerMinute * 10, 60 * 1000, now, 'global-minute');
        if (minuteResult.allowed) {
            this.incrementWindow(this.globalLimits.minute, now);
            this.incrementWindow(this.globalLimits.hour, now);
            this.incrementWindow(this.globalLimits.day, now);
            await logger_1.logger.debug('Global rate limit check passed', {
                requestId,
                globalMinute: this.globalLimits.minute.count,
            });
        }
        else {
            await logger_1.logger.warn('Global rate limit exceeded', {
                requestId,
                window: minuteResult.window,
                limit: minuteResult.limit,
                retryAfter: minuteResult.retryAfter,
            });
        }
        return minuteResult;
    }
    checkWindow(entry, limit, windowMs, now, windowName) {
        if (now >= entry.resetTime) {
            entry.count = 0;
            entry.resetTime = now + windowMs;
            entry.firstRequest = now;
        }
        const allowed = entry.count < limit;
        const remaining = Math.max(0, limit - entry.count - (allowed ? 1 : 0));
        const retryAfter = allowed ? undefined : Math.ceil((entry.resetTime - now) / 1000);
        return {
            allowed,
            remaining,
            resetTime: entry.resetTime,
            retryAfter,
            limit,
            window: windowName,
        };
    }
    incrementWindow(entry, now) {
        entry.count++;
        if (entry.firstRequest === 0) {
            entry.firstRequest = now;
        }
    }
    createEmptyLimits() {
        return {
            minute: { count: 0, resetTime: 0, firstRequest: 0 },
            hour: { count: 0, resetTime: 0, firstRequest: 0 },
            day: { count: 0, resetTime: 0, firstRequest: 0 },
        };
    }
    cleanupExpiredEntries() {
        const now = Date.now();
        const expiredUsers = [];
        for (const [userId, limits] of this.userLimits.entries()) {
            const allExpired = now >= limits.minute.resetTime &&
                now >= limits.hour.resetTime &&
                now >= limits.day.resetTime &&
                (now - limits.day.firstRequest) > 24 * 60 * 60 * 1000;
            if (allExpired) {
                expiredUsers.push(userId);
            }
        }
        expiredUsers.forEach(userId => {
            this.userLimits.delete(userId);
        });
        if (expiredUsers.length > 0) {
            logger_1.logger.debug('Cleaned up expired rate limit entries', {
                cleanedUsers: expiredUsers.length,
                totalUsers: this.userLimits.size,
            });
        }
    }
    getRateLimitStatus(userId, limits) {
        const now = Date.now();
        const userLimits = this.userLimits.get(userId) || this.createEmptyLimits();
        return {
            minute: this.checkWindow(userLimits.minute, limits.requestsPerMinute, 60 * 1000, now, 'minute'),
            hour: this.checkWindow(userLimits.hour, limits.requestsPerHour, 60 * 60 * 1000, now, 'hour'),
            day: this.checkWindow(userLimits.day, limits.requestsPerDay, 24 * 60 * 60 * 1000, now, 'day'),
        };
    }
    resetUserLimits(userId) {
        this.userLimits.delete(userId);
        logger_1.logger.info('Rate limits reset for user', { userId });
    }
    getStats() {
        return {
            totalUsers: this.userLimits.size,
            globalRequests: {
                minute: this.globalLimits.minute.count,
                hour: this.globalLimits.hour.count,
                day: this.globalLimits.day.count,
            },
        };
    }
    destroy() {
        if (this.cleanupInterval) {
            clearInterval(this.cleanupInterval);
        }
        this.userLimits.clear();
    }
}
exports.RateLimiter = RateLimiter;
exports.defaultRateLimiter = new RateLimiter();
//# sourceMappingURL=rate-limiter.js.map