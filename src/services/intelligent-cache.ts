/**
 * Intelligent caching system with TTL management and optimization strategies
 */

import { TTSRequest, CacheEntry } from '../types';
import { CacheService } from './cache';
import { MetricsCollector } from '../monitoring/metrics';
import { logger } from '../monitoring/logger';
import { createHash } from 'crypto';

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

/**
 * Intelligent cache manager with advanced optimization strategies
 */
export class IntelligentCache {
  private cacheService: CacheService;
  private metricsCollector: MetricsCollector;
  private config: CacheOptimizationConfig;
  private stats: CacheStats;
  private accessPatterns: Map<string, number[]> = new Map();
  private popularKeys: Set<string> = new Set();
  private cleanupTimer?: NodeJS.Timeout;

  constructor(
    cacheService: CacheService,
    metricsCollector: MetricsCollector,
    config: Partial<CacheOptimizationConfig> = {}
  ) {
    this.cacheService = cacheService;
    this.metricsCollector = metricsCollector;
    
    this.config = {
      enableIntelligentTTL: true,
      enablePredictiveCaching: true,
      enableCompressionOptimization: true,
      maxMemoryUsageMB: 512,
      cleanupIntervalMs: 300000, // 5 minutes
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
    
    logger.info('IntelligentCache initialized', {
      config: this.config,
    });
  }

  /**
   * Get cached entry with intelligent optimization
   */
  async get(request: TTSRequest, requestId?: string): Promise<CacheEntry | null> {
    const startTime = Date.now();
    const cacheKey = this.generateCacheKey(request);
    
    try {
      this.recordAccess(cacheKey);
      
      const entry = await this.cacheService.get(cacheKey);
      const retrievalTime = Date.now() - startTime;
      
      if (entry) {
        this.recordHit(retrievalTime, requestId);
        
        // Update TTL if intelligent TTL is enabled
        if (this.config.enableIntelligentTTL) {
          await this.updateIntelligentTTL(cacheKey, entry);
        }
        
        return entry;
      } else {
        this.recordMiss(retrievalTime, requestId);
        return null;
      }
      
    } catch (error) {
      this.recordMiss(Date.now() - startTime, requestId);
      logger.error('Cache retrieval error', { error, cacheKey, requestId });
      return null;
    }
  }

  /**
   * Set cached entry with optimization
   */
  async set(
    request: TTSRequest, 
    entry: CacheEntry, 
    customTTL?: number,
    requestId?: string
  ): Promise<void> {
    const cacheKey = this.generateCacheKey(request);
    
    try {
      // Calculate optimal TTL
      const ttl = customTTL || this.calculateOptimalTTL(cacheKey, entry);
      
      await this.cacheService.set(cacheKey, entry, ttl);
      
      // Update popular keys tracking
      this.updatePopularKeys(cacheKey);
      
      await this.metricsCollector.recordMetric('CacheSet', 1, 'Count', {
        TTL: ttl.toString(),
        KeyLength: cacheKey.length.toString(),
      }, requestId);
      
    } catch (error) {
      logger.error('Cache set error', { error, cacheKey, requestId });
      throw error;
    }
  }

  /**
   * Generate optimized cache key
   */
  private generateCacheKey(request: TTSRequest): string {
    const keyData = {
      text: request.text,
      voice: request.voice,
      output: request.output,
    };
    
    const keyString = JSON.stringify(keyData, Object.keys(keyData).sort());
    return createHash('md5').update(keyString).digest('hex');
  }

  /**
   * Calculate optimal TTL based on access patterns
   */
  private calculateOptimalTTL(cacheKey: string, entry: CacheEntry): number {
    if (!this.config.enableIntelligentTTL) {
      return 3600; // Default 1 hour
    }

    const accessPattern = this.accessPatterns.get(cacheKey) || [];
    const isPopular = this.popularKeys.has(cacheKey);
    
    let ttl = 3600; // 1 hour default
    
    // Extend TTL for popular content
    if (isPopular) {
      ttl *= 2;
    }
    
    // Adjust based on access frequency
    if (accessPattern.length > 5) {
      const avgInterval = this.calculateAverageAccessInterval(accessPattern);
      if (avgInterval < 300) { // Less than 5 minutes between accesses
        ttl *= 1.5;
      }
    }
    
    return Math.min(ttl, 86400); // Max 24 hours
  }

  /**
   * Update intelligent TTL for existing entries
   */
  private async updateIntelligentTTL(cacheKey: string, entry: CacheEntry): Promise<void> {
    const accessPattern = this.accessPatterns.get(cacheKey) || [];
    
    if (accessPattern.length < 3) return;
    
    const newTTL = this.calculateOptimalTTL(cacheKey, entry);
    const currentTTL = await this.cacheService.getTTL(cacheKey);
    
    if (currentTTL && Math.abs(newTTL - currentTTL) > 300) {
      await this.cacheService.updateTTL(cacheKey, newTTL);
    }
  }

  /**
   * Record cache access for pattern analysis
   */
  private recordAccess(cacheKey: string): void {
    const now = Date.now();
    const pattern = this.accessPatterns.get(cacheKey) || [];
    
    pattern.push(now);
    
    if (pattern.length > 20) {
      pattern.shift();
    }
    
    this.accessPatterns.set(cacheKey, pattern);
  }

  /**
   * Update popular keys tracking
   */
  private updatePopularKeys(cacheKey: string): void {
    const pattern = this.accessPatterns.get(cacheKey) || [];
    
    const oneHourAgo = Date.now() - 3600000;
    const recentAccesses = pattern.filter(time => time > oneHourAgo);
    
    if (recentAccesses.length > 5) {
      this.popularKeys.add(cacheKey);
    } else {
      this.popularKeys.delete(cacheKey);
    }
  }

  /**
   * Calculate average access interval
   */
  private calculateAverageAccessInterval(accessPattern: number[]): number {
    if (accessPattern.length < 2) return Infinity;
    
    const intervals = [];
    for (let i = 1; i < accessPattern.length; i++) {
      intervals.push(accessPattern[i] - accessPattern[i - 1]);
    }
    
    return intervals.reduce((sum, interval) => sum + interval, 0) / intervals.length;
  }

  /**
   * Record cache hit
   */
  private recordHit(retrievalTime: number, requestId?: string): void {
    this.stats.totalRequests++;
    this.stats.totalHits++;
    this.stats.hitRate = this.stats.totalHits / this.stats.totalRequests;
    this.stats.missRate = 1 - this.stats.hitRate;
    
    this.updateAverageRetrievalTime(retrievalTime);
    
    this.metricsCollector.recordMetric('CacheHit', 1, 'Count', {
      RetrievalTime: retrievalTime.toString(),
    }, requestId);
  }

  /**
   * Record cache miss
   */
  private recordMiss(retrievalTime: number, requestId?: string): void {
    this.stats.totalRequests++;
    this.stats.totalMisses++;
    this.stats.hitRate = this.stats.totalHits / this.stats.totalRequests;
    this.stats.missRate = 1 - this.stats.hitRate;
    
    this.updateAverageRetrievalTime(retrievalTime);
    
    this.metricsCollector.recordMetric('CacheMiss', 1, 'Count', {
      RetrievalTime: retrievalTime.toString(),
    }, requestId);
  }

  /**
   * Update average retrieval time
   */
  private updateAverageRetrievalTime(retrievalTime: number): void {
    const totalTime = this.stats.averageRetrievalTime * (this.stats.totalRequests - 1);
    this.stats.averageRetrievalTime = (totalTime + retrievalTime) / this.stats.totalRequests;
  }

  /**
   * Start cleanup timer
   */
  private startCleanupTimer(): void {
    this.cleanupTimer = setInterval(() => {
      this.performCleanup();
    }, this.config.cleanupIntervalMs);
  }

  /**
   * Perform periodic cleanup
   */
  private async performCleanup(): Promise<void> {
    try {
      const oneHourAgo = Date.now() - 3600000;
      
      for (const [key, pattern] of this.accessPatterns.entries()) {
        const recentAccesses = pattern.filter(time => time > oneHourAgo);
        
        if (recentAccesses.length === 0) {
          this.accessPatterns.delete(key);
          this.popularKeys.delete(key);
        } else {
          this.accessPatterns.set(key, recentAccesses);
        }
      }
      
      this.stats.cacheSize = await this.cacheService.getSize();
      
    } catch (error) {
      logger.error('Cache cleanup error', { error });
    }
  }

  /**
   * Get cache statistics
   */
  getStats(): CacheStats {
    return { ...this.stats };
  }

  /**
   * Get detailed cache information
   */
  getDetailedInfo(): {
    stats: CacheStats;
    config: CacheOptimizationConfig;
    popularKeys: string[];
    accessPatternCount: number;
  } {
    return {
      stats: this.getStats(),
      config: this.config,
      popularKeys: Array.from(this.popularKeys).map(key => key.substring(0, 16) + '...'),
      accessPatternCount: this.accessPatterns.size,
    };
  }

  /**
   * Update configuration
   */
  updateConfig(newConfig: Partial<CacheOptimizationConfig>): void {
    this.config = { ...this.config, ...newConfig };
    
    logger.info('IntelligentCache configuration updated', {
      newConfig: this.config,
    });
  }

  /**
   * Cleanup resources
   */
  async cleanup(): Promise<void> {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
    }
    
    this.accessPatterns.clear();
    this.popularKeys.clear();
    
    logger.info('IntelligentCache cleanup completed');
  }
}