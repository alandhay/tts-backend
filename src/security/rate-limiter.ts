/**
 * Rate Limiting Service
 * Implements request rate limiting with multiple time windows and user-based limits
 */

import { logger } from '../monitoring/logger';

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetTime: number;
  retryAfter?: number;
  limit: number;
  window: string;
}

export interface RateLimitConfig {
  requestsPerMinute: number;
  requestsPerHour: number;
  requestsPerDay: number;
}

interface RateLimitEntry {
  count: number;
  resetTime: number;
  firstRequest: number;
}

interface UserRateLimits {
  minute: RateLimitEntry;
  hour: RateLimitEntry;
  day: RateLimitEntry;
}

/**
 * Rate Limiter Service
 */
export class RateLimiter {
  private userLimits: Map<string, UserRateLimits> = new Map();
  private globalLimits: UserRateLimits;
  private cleanupInterval: NodeJS.Timeout;

  // Default global rate limits (fallback)
  private readonly defaultLimits: RateLimitConfig = {
    requestsPerMinute: 60,
    requestsPerHour: 1000,
    requestsPerDay: 10000,
  };

  constructor() {
    // Initialize global limits
    this.globalLimits = this.createEmptyLimits();
    
    // Start cleanup interval to remove expired entries
    this.cleanupInterval = setInterval(() => {
      this.cleanupExpiredEntries();
    }, 60000); // Cleanup every minute
  }

  /**
   * Check if request is allowed based on rate limits
   */
  async checkRateLimit(
    userId: string,
    limits: RateLimitConfig,
    requestId: string
  ): Promise<RateLimitResult> {
    try {
      const now = Date.now();
      
      // Get or create user limits
      let userLimits = this.userLimits.get(userId);
      if (!userLimits) {
        userLimits = this.createEmptyLimits();
        this.userLimits.set(userId, userLimits);
      }

      // Check each time window
      const minuteResult = this.checkWindow(
        userLimits.minute,
        limits.requestsPerMinute,
        60 * 1000, // 1 minute
        now,
        'minute'
      );

      const hourResult = this.checkWindow(
        userLimits.hour,
        limits.requestsPerHour,
        60 * 60 * 1000, // 1 hour
        now,
        'hour'
      );

      const dayResult = this.checkWindow(
        userLimits.day,
        limits.requestsPerDay,
        24 * 60 * 60 * 1000, // 1 day
        now,
        'day'
      );

      // Find the most restrictive limit
      const results = [minuteResult, hourResult, dayResult];
      const mostRestrictive = results.find(r => !r.allowed) || results[0];

      if (mostRestrictive.allowed) {
        // Increment counters for all windows
        this.incrementWindow(userLimits.minute, now);
        this.incrementWindow(userLimits.hour, now);
        this.incrementWindow(userLimits.day, now);

        await logger.info('Rate limit check passed', {
          requestId,
          userId,
          minute: `${userLimits.minute.count}/${limits.requestsPerMinute}`,
          hour: `${userLimits.hour.count}/${limits.requestsPerHour}`,
          day: `${userLimits.day.count}/${limits.requestsPerDay}`,
        });
      } else {
        await logger.warn('Rate limit exceeded', {
          requestId,
          userId,
          window: mostRestrictive.window,
          limit: mostRestrictive.limit,
          current: mostRestrictive.limit - mostRestrictive.remaining,
          retryAfter: mostRestrictive.retryAfter,
        });
      }

      return mostRestrictive;

    } catch (error) {
      await logger.error('Rate limit check error', error as Error, {
        requestId,
        userId,
      });

      // On error, allow the request but log the issue
      return {
        allowed: true,
        remaining: 0,
        resetTime: Date.now() + 60000,
        limit: 0,
        window: 'error',
      };
    }
  }

  /**
   * Check global rate limits (for overall system protection)
   */
  async checkGlobalRateLimit(requestId: string): Promise<RateLimitResult> {
    const now = Date.now();

    const minuteResult = this.checkWindow(
      this.globalLimits.minute,
      this.defaultLimits.requestsPerMinute * 10, // 10x default for global
      60 * 1000,
      now,
      'global-minute'
    );

    if (minuteResult.allowed) {
      this.incrementWindow(this.globalLimits.minute, now);
      this.incrementWindow(this.globalLimits.hour, now);
      this.incrementWindow(this.globalLimits.day, now);

      await logger.debug('Global rate limit check passed', {
        requestId,
        globalMinute: this.globalLimits.minute.count,
      });
    } else {
      await logger.warn('Global rate limit exceeded', {
        requestId,
        window: minuteResult.window,
        limit: minuteResult.limit,
        retryAfter: minuteResult.retryAfter,
      });
    }

    return minuteResult;
  }

  /**
   * Check rate limit for a specific time window
   */
  private checkWindow(
    entry: RateLimitEntry,
    limit: number,
    windowMs: number,
    now: number,
    windowName: string
  ): RateLimitResult {
    // Reset if window has expired
    if (now >= entry.resetTime) {
      entry.count = 0;
      entry.resetTime = now + windowMs;
      entry.firstRequest = now;
    }

    const allowed = entry.count < limit;
    // Calculate remaining after potential increment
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

  /**
   * Increment counter for a time window
   */
  private incrementWindow(entry: RateLimitEntry, now: number): void {
    entry.count++;
    if (entry.firstRequest === 0) {
      entry.firstRequest = now;
    }
  }

  /**
   * Create empty rate limit entries
   */
  private createEmptyLimits(): UserRateLimits {
    return {
      minute: { count: 0, resetTime: 0, firstRequest: 0 },
      hour: { count: 0, resetTime: 0, firstRequest: 0 },
      day: { count: 0, resetTime: 0, firstRequest: 0 },
    };
  }

  /**
   * Clean up expired entries to prevent memory leaks
   */
  private cleanupExpiredEntries(): void {
    const now = Date.now();
    const expiredUsers: string[] = [];

    for (const [userId, limits] of this.userLimits.entries()) {
      // If all windows are expired and no recent activity, remove user
      const allExpired = 
        now >= limits.minute.resetTime &&
        now >= limits.hour.resetTime &&
        now >= limits.day.resetTime &&
        (now - limits.day.firstRequest) > 24 * 60 * 60 * 1000; // 1 day since last activity

      if (allExpired) {
        expiredUsers.push(userId);
      }
    }

    expiredUsers.forEach(userId => {
      this.userLimits.delete(userId);
    });

    if (expiredUsers.length > 0) {
      logger.debug('Cleaned up expired rate limit entries', {
        cleanedUsers: expiredUsers.length,
        totalUsers: this.userLimits.size,
      });
    }
  }

  /**
   * Get current rate limit status for a user
   */
  getRateLimitStatus(userId: string, limits: RateLimitConfig): {
    minute: RateLimitResult;
    hour: RateLimitResult;
    day: RateLimitResult;
  } {
    const now = Date.now();
    const userLimits = this.userLimits.get(userId) || this.createEmptyLimits();

    return {
      minute: this.checkWindow(userLimits.minute, limits.requestsPerMinute, 60 * 1000, now, 'minute'),
      hour: this.checkWindow(userLimits.hour, limits.requestsPerHour, 60 * 60 * 1000, now, 'hour'),
      day: this.checkWindow(userLimits.day, limits.requestsPerDay, 24 * 60 * 60 * 1000, now, 'day'),
    };
  }

  /**
   * Reset rate limits for a user (admin function)
   */
  resetUserLimits(userId: string): void {
    this.userLimits.delete(userId);
    logger.info('Rate limits reset for user', { userId });
  }

  /**
   * Get statistics about rate limiting
   */
  getStats(): {
    totalUsers: number;
    globalRequests: {
      minute: number;
      hour: number;
      day: number;
    };
  } {
    return {
      totalUsers: this.userLimits.size,
      globalRequests: {
        minute: this.globalLimits.minute.count,
        hour: this.globalLimits.hour.count,
        day: this.globalLimits.day.count,
      },
    };
  }

  /**
   * Cleanup resources
   */
  destroy(): void {
    if (this.cleanupInterval) {
      clearInterval(this.cleanupInterval);
    }
    this.userLimits.clear();
  }
}

// Default instance
export const defaultRateLimiter = new RateLimiter();