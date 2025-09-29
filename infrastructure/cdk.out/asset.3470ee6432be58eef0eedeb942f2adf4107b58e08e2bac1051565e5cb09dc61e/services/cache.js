"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createCacheService = exports.CacheService = void 0;
const redis_1 = require("redis");
const crypto_1 = require("crypto");
class CacheService {
    constructor(redisUrl) {
        this.isConnected = false;
        this.connectionPromise = null;
        this.client = (0, redis_1.createClient)({
            url: redisUrl || process.env.REDIS_URL || 'redis://localhost:6379'
        });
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
    async connect() {
        if (this.isConnected) {
            return;
        }
        if (this.connectionPromise) {
            return this.connectionPromise;
        }
        this.connectionPromise = this.client.connect().then(() => { });
        try {
            await this.connectionPromise;
            this.isConnected = true;
        }
        catch (error) {
            this.connectionPromise = null;
            throw error;
        }
    }
    async disconnect() {
        if (this.isConnected) {
            await this.client.disconnect();
            this.isConnected = false;
        }
        this.connectionPromise = null;
    }
    generateCacheKey(request) {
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
        return (0, crypto_1.createHash)('md5').update(keyString).digest('hex');
    }
    async get(keyOrRequest) {
        try {
            await this.connect();
            const key = typeof keyOrRequest === 'string'
                ? keyOrRequest
                : this.generateCacheKey(keyOrRequest);
            const cached = await this.client.get(key);
            if (!cached) {
                return null;
            }
            const entry = JSON.parse(cached);
            if (typeof keyOrRequest !== 'string') {
                entry.accessCount += 1;
                entry.lastAccessed = new Date();
                await this.set(keyOrRequest, entry);
            }
            return entry;
        }
        catch (error) {
            console.error('Cache get error:', error);
            return null;
        }
    }
    async set(keyOrRequest, entry, ttlSeconds = 3600) {
        try {
            await this.connect();
            const key = typeof keyOrRequest === 'string'
                ? keyOrRequest
                : this.generateCacheKey(keyOrRequest);
            const value = JSON.stringify(entry);
            await this.client.setEx(key, ttlSeconds, value);
        }
        catch (error) {
            console.error('Cache set error:', error);
        }
    }
    async delete(request) {
        try {
            await this.connect();
            const key = this.generateCacheKey(request);
            await this.client.del(key);
        }
        catch (error) {
            console.error('Cache delete error:', error);
        }
    }
    isAvailable() {
        return this.isConnected;
    }
    async clear() {
        try {
            await this.connect();
            await this.client.flushAll();
        }
        catch (error) {
            console.error('Cache clear error:', error);
        }
    }
    async getTTL(key) {
        try {
            await this.connect();
            const ttl = await this.client.ttl(key);
            return ttl > 0 ? ttl : null;
        }
        catch (error) {
            console.error('Cache getTTL error:', error);
            return null;
        }
    }
    async updateTTL(key, ttlSeconds) {
        try {
            await this.connect();
            await this.client.expire(key, ttlSeconds);
        }
        catch (error) {
            console.error('Cache updateTTL error:', error);
        }
    }
    async getSize() {
        try {
            await this.connect();
            return await this.client.dbSize();
        }
        catch (error) {
            console.error('Cache getSize error:', error);
            return 0;
        }
    }
    async getStats() {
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
        }
        catch (error) {
            console.error('Cache stats error:', error);
            return null;
        }
    }
}
exports.CacheService = CacheService;
const createCacheService = (redisUrl) => new CacheService(redisUrl);
exports.createCacheService = createCacheService;
//# sourceMappingURL=cache.js.map