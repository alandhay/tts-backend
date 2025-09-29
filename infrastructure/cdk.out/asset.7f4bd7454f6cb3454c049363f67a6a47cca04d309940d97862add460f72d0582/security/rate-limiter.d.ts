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
export declare class RateLimiter {
    private userLimits;
    private globalLimits;
    private cleanupInterval;
    private readonly defaultLimits;
    constructor();
    checkRateLimit(userId: string, limits: RateLimitConfig, requestId: string): Promise<RateLimitResult>;
    checkGlobalRateLimit(requestId: string): Promise<RateLimitResult>;
    private checkWindow;
    private incrementWindow;
    private createEmptyLimits;
    private cleanupExpiredEntries;
    getRateLimitStatus(userId: string, limits: RateLimitConfig): {
        minute: RateLimitResult;
        hour: RateLimitResult;
        day: RateLimitResult;
    };
    resetUserLimits(userId: string): void;
    getStats(): {
        totalUsers: number;
        globalRequests: {
            minute: number;
            hour: number;
            day: number;
        };
    };
    destroy(): void;
}
export declare const defaultRateLimiter: RateLimiter;
//# sourceMappingURL=rate-limiter.d.ts.map