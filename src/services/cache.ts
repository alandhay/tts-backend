import { createClient, RedisClientType } from 'redis';
import { createHash } from 'crypto';
import { CacheEntry, TTSRequest } from '../types';

/**
 * Redis-based caching service for TTS audio files
 */
export class CacheService {
  private client: RedisClientType;
  private isConnected: boolean = false;
  private connectionPromise: Promise<void> | null = null;

  constructor(redisUrl?: string) {
    this.client = createClient({
      url: redisUrl || process.env.REDIS_URL || 'redis://localhost:6379'
    });

    // Set up error handling
    this.client.on('error', (err) => {
      console.error('Redis Client Error:', err);
      this.isConnected = false;
    });

    this.client.on('connect', () => {
      console.log('Redis Client Connected');
      this.isConnected = true;
    });

    this.client.on('disconnect', () => {
      console.log('Redis Client Disconnected');
      this.isConnected = false;
    });
  }

  /**
   * Connect to Redis with connection management
   */
  async connect(): Promise<void> {
    if (this.isConnected) {
      return;
    }

    if (this.connectionPromise) {
      return this.connectionPromise;
    }

    this.connectionPromise = this.client.connect().then(() => {});
    
    try {
      await this.connectionPromise;
      this.isConnected = true;
    } catch (error) {
      this.connectionPromise = null;
      throw error;
    }
  }

  /**
   * Disconnect from Redis
   */
  async disconnect(): Promise<void> {
    if (this.isConnected) {
      await this.client.disconnect();
      this.isConnected = false;
    }
    this.connectionPromise = null;
  }

  /**
   * Generate cache key using MD5 hashing
   */
  generateCacheKey(request: TTSRequest): string {
    // Create a deterministic string representation
    const keyParts = [
      request.text,
      request.voice.type,
      request.voice.gender,
      request.voice.quality,
      request.voice.tone,
      request.voice.emotion,
      request.output.format,
      request.output.delivery,
      request.output.quality
    ];
    
    const keyString = keyParts.join('|');
    return createHash('md5').update(keyString).digest('hex');
  }

  /**
   * Get cache entry by key
   */
  async get(key: string): Promise<CacheEntry | null>;
  async get(request: TTSRequest): Promise<CacheEntry | null>;
  async get(keyOrRequest: string | TTSRequest): Promise<CacheEntry | null> {
    try {
      await this.connect();
      const key = typeof keyOrRequest === 'string' 
        ? keyOrRequest 
        : this.generateCacheKey(keyOrRequest);
      const cached = await this.client.get(key);
      
      if (!cached) {
        return null;
      }

      const entry: CacheEntry = JSON.parse(cached);
      
      // Update access tracking only if it's a TTSRequest
      if (typeof keyOrRequest !== 'string') {
        entry.accessCount += 1;
        entry.lastAccessed = new Date();
        
        // Update the cache with new access info
        await this.set(keyOrRequest, entry);
      }
      
      return entry;
    } catch (error) {
      console.error('Cache get error:', error);
      return null; // Graceful degradation
    }
  }

  /**
   * Set cache entry for request or key
   */
  async set(key: string, entry: CacheEntry, ttlSeconds?: number): Promise<void>;
  async set(request: TTSRequest, entry: CacheEntry, ttlSeconds?: number): Promise<void>;
  async set(keyOrRequest: string | TTSRequest, entry: CacheEntry, ttlSeconds: number = 3600): Promise<void> {
    try {
      await this.connect();
      const key = typeof keyOrRequest === 'string' 
        ? keyOrRequest 
        : this.generateCacheKey(keyOrRequest);
      const value = JSON.stringify(entry);
      
      await this.client.setEx(key, ttlSeconds, value);
    } catch (error) {
      console.error('Cache set error:', error);
      // Don't throw - caching failures should not break the main flow
    }
  }

  /**
   * Delete cache entry for request
   */
  async delete(request: TTSRequest): Promise<void> {
    try {
      await this.connect();
      const key = this.generateCacheKey(request);
      await this.client.del(key);
    } catch (error) {
      console.error('Cache delete error:', error);
    }
  }

  /**
   * Check if cache is available
   */
  isAvailable(): boolean {
    return this.isConnected;
  }

  /**
   * Clear all cache entries (use with caution)
   */
  async clear(): Promise<void> {
    try {
      await this.connect();
      await this.client.flushAll();
    } catch (error) {
      console.error('Cache clear error:', error);
    }
  }

  /**
   * Get TTL for a cache key
   */
  async getTTL(key: string): Promise<number | null> {
    try {
      await this.connect();
      const ttl = await this.client.ttl(key);
      return ttl > 0 ? ttl : null;
    } catch (error) {
      console.error('Cache getTTL error:', error);
      return null;
    }
  }

  /**
   * Update TTL for a cache key
   */
  async updateTTL(key: string, ttlSeconds: number): Promise<void> {
    try {
      await this.connect();
      await this.client.expire(key, ttlSeconds);
    } catch (error) {
      console.error('Cache updateTTL error:', error);
    }
  }

  /**
   * Get cache size (number of keys)
   */
  async getSize(): Promise<number> {
    try {
      await this.connect();
      return await this.client.dbSize();
    } catch (error) {
      console.error('Cache getSize error:', error);
      return 0;
    }
  }

  /**
   * Get cache statistics
   */
  async getStats(): Promise<{ keys: number; memory: string } | null> {
    try {
      await this.connect();
      const info = await this.client.info('memory');
      const dbSize = await this.client.dbSize();
      
      const memoryMatch = info.match(/used_memory_human:(.+)/);
      const memory = memoryMatch ? memoryMatch[1].trim() : 'unknown';
      
      return {
        keys: dbSize,
        memory
      };
    } catch (error) {
      console.error('Cache stats error:', error);
      return null;
    }
  }
}

// Export singleton instance factory
export const createCacheService = (redisUrl?: string) => new CacheService(redisUrl);