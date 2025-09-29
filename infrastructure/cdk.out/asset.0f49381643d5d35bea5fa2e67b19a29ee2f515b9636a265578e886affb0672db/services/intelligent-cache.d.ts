import { TTSRequest, CacheEntry } from '../types';
import { CacheService } from './cache';
import { MetricsCollector } from '../monitoring/metrics';
export interface CacheStats {
    hitRate: number;
    missRate: number;
    totalRequests: number;
    totalHits: number;
    totalMisses: number;
    averageRetrievalTime: number;
    cacheSize: number;
    memoryUsage: number;
}
export interface CacheOptimizationConfig {
    enableIntelligentTTL: boolean;
    enablePredictiveCaching: boolean;
    enableCompressionOptimization: boolean;
    maxMemoryUsageMB: number;
    cleanupIntervalMs: number;
    hitRateThreshold: number;
}
export declare class IntelligentCache {
    private cacheService;
    private metricsCollector;
    private config;
    private stats;
    private accessPatterns;
    private popularKeys;
    private cleanupTimer?;
    constructor(cacheService: CacheService, metricsCollector: MetricsCollector, config?: Partial<CacheOptimizationConfig>);
    get(request: TTSRequest, requestId?: string): Promise<CacheEntry | null>;
    set(request: TTSRequest, entry: CacheEntry, customTTL?: number, requestId?: string): Promise<void>;
    private generateCacheKey;
    private calculateOptimalTTL;
    private updateIntelligentTTL;
    private recordAccess;
    private updatePopularKeys;
    private calculateAverageAccessInterval;
    private recordHit;
    private recordMiss;
    private updateAverageRetrievalTime;
    private startCleanupTimer;
    private performCleanup;
    getStats(): CacheStats;
    getDetailedInfo(): {
        stats: CacheStats;
        config: CacheOptimizationConfig;
        popularKeys: string[];
        accessPatternCount: number;
    };
    updateConfig(newConfig: Partial<CacheOptimizationConfig>): void;
    cleanup(): Promise<void>;
}
//# sourceMappingURL=intelligent-cache.d.ts.map