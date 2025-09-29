"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.IntelligentCache = void 0;
const logger_1 = require("../monitoring/logger");
const crypto_1 = require("crypto");
class IntelligentCache {
    constructor(cacheService, metricsCollector, config = {}) {
        this.accessPatterns = new Map();
        this.popularKeys = new Set();
        this.cacheService = cacheService;
        this.metricsCollector = metricsCollector;
        this.config = {
            enableIntelligentTTL: true,
            enablePredictiveCaching: true,
            enableCompressionOptimization: true,
            maxMemoryUsageMB: 512,
            cleanupIntervalMs: 300000,
            hitRateThreshold: 0.8,
            ...config,
        };
        this.stats = {
            hitRate: 0,
            missRate: 0,
            totalRequests: 0,
            totalHits: 0,
            totalMisses: 0,
            averageRetrievalTime: 0,
            cacheSize: 0,
            memoryUsage: 0,
        };
        this.startCleanupTimer();
        logger_1.logger.info('IntelligentCache initialized', {
            config: this.config,
        });
    }
    async get(request, requestId) {
        const startTime = Date.now();
        const cacheKey = this.generateCacheKey(request);
        try {
            this.recordAccess(cacheKey);
            const entry = await this.cacheService.get(cacheKey);
            const retrievalTime = Date.now() - startTime;
            if (entry) {
                this.recordHit(retrievalTime, requestId);
                if (this.config.enableIntelligentTTL) {
                    await this.updateIntelligentTTL(cacheKey, entry);
                }
                return entry;
            }
            else {
                this.recordMiss(retrievalTime, requestId);
                return null;
            }
        }
        catch (error) {
            this.recordMiss(Date.now() - startTime, requestId);
            logger_1.logger.error('Cache retrieval error', { error, cacheKey, requestId });
            return null;
        }
    }
    async set(request, entry, customTTL, requestId) {
        const cacheKey = this.generateCacheKey(request);
        try {
            const ttl = customTTL || this.calculateOptimalTTL(cacheKey, entry);
            await this.cacheService.set(cacheKey, entry, ttl);
            this.updatePopularKeys(cacheKey);
            await this.metricsCollector.recordMetric('CacheSet', 1, 'Count', {
                TTL: ttl.toString(),
                KeyLength: cacheKey.length.toString(),
            }, requestId);
        }
        catch (error) {
            logger_1.logger.error('Cache set error', { error, cacheKey, requestId });
            throw error;
        }
    }
    generateCacheKey(request) {
        const keyData = {
            text: request.text,
            voice: request.voice,
            output: request.output,
        };
        const keyString = JSON.stringify(keyData, Object.keys(keyData).sort());
        return (0, crypto_1.createHash)('md5').update(keyString).digest('hex');
    }
    calculateOptimalTTL(cacheKey, entry) {
        if (!this.config.enableIntelligentTTL) {
            return 3600;
        }
        const accessPattern = this.accessPatterns.get(cacheKey) || [];
        const isPopular = this.popularKeys.has(cacheKey);
        let ttl = 3600;
        if (isPopular) {
            ttl *= 2;
        }
        if (accessPattern.length > 5) {
            const avgInterval = this.calculateAverageAccessInterval(accessPattern);
            if (avgInterval < 300) {
                ttl *= 1.5;
            }
        }
        return Math.min(ttl, 86400);
    }
    async updateIntelligentTTL(cacheKey, entry) {
        const accessPattern = this.accessPatterns.get(cacheKey) || [];
        if (accessPattern.length < 3)
            return;
        const newTTL = this.calculateOptimalTTL(cacheKey, entry);
        const currentTTL = await this.cacheService.getTTL(cacheKey);
        if (currentTTL && Math.abs(newTTL - currentTTL) > 300) {
            await this.cacheService.updateTTL(cacheKey, newTTL);
        }
    }
    recordAccess(cacheKey) {
        const now = Date.now();
        const pattern = this.accessPatterns.get(cacheKey) || [];
        pattern.push(now);
        if (pattern.length > 20) {
            pattern.shift();
        }
        this.accessPatterns.set(cacheKey, pattern);
    }
    updatePopularKeys(cacheKey) {
        const pattern = this.accessPatterns.get(cacheKey) || [];
        const oneHourAgo = Date.now() - 3600000;
        const recentAccesses = pattern.filter(time => time > oneHourAgo);
        if (recentAccesses.length > 5) {
            this.popularKeys.add(cacheKey);
        }
        else {
            this.popularKeys.delete(cacheKey);
        }
    }
    calculateAverageAccessInterval(accessPattern) {
        if (accessPattern.length < 2)
            return Infinity;
        const intervals = [];
        for (let i = 1; i < accessPattern.length; i++) {
            intervals.push(accessPattern[i] - accessPattern[i - 1]);
        }
        return intervals.reduce((sum, interval) => sum + interval, 0) / intervals.length;
    }
    recordHit(retrievalTime, requestId) {
        this.stats.totalRequests++;
        this.stats.totalHits++;
        this.stats.hitRate = this.stats.totalHits / this.stats.totalRequests;
        this.stats.missRate = 1 - this.stats.hitRate;
        this.updateAverageRetrievalTime(retrievalTime);
        this.metricsCollector.recordMetric('CacheHit', 1, 'Count', {
            RetrievalTime: retrievalTime.toString(),
        }, requestId);
    }
    recordMiss(retrievalTime, requestId) {
        this.stats.totalRequests++;
        this.stats.totalMisses++;
        this.stats.hitRate = this.stats.totalHits / this.stats.totalRequests;
        this.stats.missRate = 1 - this.stats.hitRate;
        this.updateAverageRetrievalTime(retrievalTime);
        this.metricsCollector.recordMetric('CacheMiss', 1, 'Count', {
            RetrievalTime: retrievalTime.toString(),
        }, requestId);
    }
    updateAverageRetrievalTime(retrievalTime) {
        const totalTime = this.stats.averageRetrievalTime * (this.stats.totalRequests - 1);
        this.stats.averageRetrievalTime = (totalTime + retrievalTime) / this.stats.totalRequests;
    }
    startCleanupTimer() {
        this.cleanupTimer = setInterval(() => {
            this.performCleanup();
        }, this.config.cleanupIntervalMs);
    }
    async performCleanup() {
        try {
            const oneHourAgo = Date.now() - 3600000;
            for (const [key, pattern] of this.accessPatterns.entries()) {
                const recentAccesses = pattern.filter(time => time > oneHourAgo);
                if (recentAccesses.length === 0) {
                    this.accessPatterns.delete(key);
                    this.popularKeys.delete(key);
                }
                else {
                    this.accessPatterns.set(key, recentAccesses);
                }
            }
            this.stats.cacheSize = await this.cacheService.getSize();
        }
        catch (error) {
            logger_1.logger.error('Cache cleanup error', { error });
        }
    }
    getStats() {
        return { ...this.stats };
    }
    getDetailedInfo() {
        return {
            stats: this.getStats(),
            config: this.config,
            popularKeys: Array.from(this.popularKeys).map(key => key.substring(0, 16) + '...'),
            accessPatternCount: this.accessPatterns.size,
        };
    }
    updateConfig(newConfig) {
        this.config = { ...this.config, ...newConfig };
        logger_1.logger.info('IntelligentCache configuration updated', {
            newConfig: this.config,
        });
    }
    async cleanup() {
        if (this.cleanupTimer) {
            clearInterval(this.cleanupTimer);
        }
        this.accessPatterns.clear();
        this.popularKeys.clear();
        logger_1.logger.info('IntelligentCache cleanup completed');
    }
}
exports.IntelligentCache = IntelligentCache;
//# sourceMappingURL=intelligent-cache.js.map