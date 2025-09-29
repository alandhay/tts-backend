"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const cache_1 = require("./cache");
const redis_1 = require("redis");
jest.mock('redis', () => ({
    createClient: jest.fn()
}));
describe('CacheService', () => {
    let cacheService;
    let mockRedisClient;
    const mockTTSRequest = {
        text: 'Hello world',
        voice: {
            type: 'neural',
            gender: 'female',
            quality: 'high',
            tone: 'friendly',
            emotion: 'happy'
        },
        output: {
            format: 'mp3',
            delivery: 'link',
            quality: '22kHz'
        }
    };
    const mockCacheEntry = {
        audioUrl: 'https://example.com/audio.mp3',
        duration: 3.5,
        format: 'mp3',
        createdAt: new Date('2023-01-01T00:00:00Z'),
        accessCount: 1,
        lastAccessed: new Date('2023-01-01T00:00:00Z')
    };
    const mockConnection = () => {
        mockRedisClient.connect.mockImplementation(() => {
            const connectHandler = mockRedisClient.on.mock.calls.find((call) => call[0] === 'connect')[1];
            connectHandler();
            return Promise.resolve();
        });
    };
    beforeEach(() => {
        jest.clearAllMocks();
        mockRedisClient = {
            connect: jest.fn().mockResolvedValue(undefined),
            disconnect: jest.fn().mockResolvedValue(undefined),
            get: jest.fn(),
            setEx: jest.fn().mockResolvedValue('OK'),
            del: jest.fn().mockResolvedValue(1),
            flushAll: jest.fn().mockResolvedValue('OK'),
            info: jest.fn(),
            dbSize: jest.fn(),
            on: jest.fn()
        };
        redis_1.createClient.mockReturnValue(mockRedisClient);
        cacheService = new cache_1.CacheService('redis://localhost:6379');
    });
    describe('constructor', () => {
        it('should create Redis client with default URL when none provided', () => {
            new cache_1.CacheService();
            expect(redis_1.createClient).toHaveBeenCalledWith({
                url: 'redis://localhost:6379'
            });
        });
        it('should create Redis client with provided URL', () => {
            new cache_1.CacheService('redis://custom:6380');
            expect(redis_1.createClient).toHaveBeenCalledWith({
                url: 'redis://custom:6380'
            });
        });
        it('should set up event listeners', () => {
            expect(mockRedisClient.on).toHaveBeenCalledWith('error', expect.any(Function));
            expect(mockRedisClient.on).toHaveBeenCalledWith('connect', expect.any(Function));
            expect(mockRedisClient.on).toHaveBeenCalledWith('disconnect', expect.any(Function));
        });
    });
    describe('generateCacheKey', () => {
        it('should generate consistent MD5 hash for same request', () => {
            const key1 = cacheService.generateCacheKey(mockTTSRequest);
            const key2 = cacheService.generateCacheKey(mockTTSRequest);
            expect(key1).toBe(key2);
            expect(key1).toMatch(/^[a-f0-9]{32}$/);
        });
        it('should generate different keys for different requests', () => {
            const request2 = {
                ...mockTTSRequest,
                text: 'Different text'
            };
            const key1 = cacheService.generateCacheKey(mockTTSRequest);
            const key2 = cacheService.generateCacheKey(request2);
            expect(key1).not.toBe(key2);
        });
        it('should generate different keys for different voice parameters', () => {
            const request2 = {
                ...mockTTSRequest,
                voice: {
                    ...mockTTSRequest.voice,
                    gender: 'male'
                }
            };
            const key1 = cacheService.generateCacheKey(mockTTSRequest);
            const key2 = cacheService.generateCacheKey(request2);
            expect(key1).not.toBe(key2);
        });
        it('should generate different keys for different output parameters', () => {
            const request2 = {
                ...mockTTSRequest,
                output: {
                    ...mockTTSRequest.output,
                    format: 'wav'
                }
            };
            const key1 = cacheService.generateCacheKey(mockTTSRequest);
            const key2 = cacheService.generateCacheKey(request2);
            expect(key1).not.toBe(key2);
        });
    });
    describe('connect', () => {
        it('should connect to Redis successfully', async () => {
            await cacheService.connect();
            expect(mockRedisClient.connect).toHaveBeenCalledTimes(1);
        });
        it('should not connect multiple times if already connected', async () => {
            mockConnection();
            await cacheService.connect();
            await cacheService.connect();
            expect(mockRedisClient.connect).toHaveBeenCalledTimes(1);
        });
        it('should handle connection errors', async () => {
            const error = new Error('Connection failed');
            mockRedisClient.connect.mockRejectedValue(error);
            await expect(cacheService.connect()).rejects.toThrow('Connection failed');
        });
    });
    describe('get', () => {
        beforeEach(() => {
            mockConnection();
        });
        it('should return cached entry when found', async () => {
            const cachedData = JSON.stringify(mockCacheEntry);
            mockRedisClient.get.mockResolvedValue(cachedData);
            mockRedisClient.setEx.mockResolvedValue('OK');
            const result = await cacheService.get(mockTTSRequest);
            expect(result).toBeDefined();
            expect(result?.audioUrl).toBe(mockCacheEntry.audioUrl);
            expect(result?.accessCount).toBe(mockCacheEntry.accessCount + 1);
            expect(mockRedisClient.get).toHaveBeenCalledWith(expect.any(String));
        });
        it('should return null when no cache entry found', async () => {
            mockRedisClient.get.mockResolvedValue(null);
            const result = await cacheService.get(mockTTSRequest);
            expect(result).toBeNull();
        });
        it('should handle Redis errors gracefully', async () => {
            mockRedisClient.get.mockRejectedValue(new Error('Redis error'));
            const result = await cacheService.get(mockTTSRequest);
            expect(result).toBeNull();
        });
        it('should update access tracking when retrieving entry', async () => {
            const cachedData = JSON.stringify(mockCacheEntry);
            mockRedisClient.get.mockResolvedValue(cachedData);
            const result = await cacheService.get(mockTTSRequest);
            expect(result?.accessCount).toBe(mockCacheEntry.accessCount + 1);
            expect(result?.lastAccessed).toBeInstanceOf(Date);
            expect(mockRedisClient.setEx).toHaveBeenCalled();
        });
    });
    describe('set', () => {
        beforeEach(() => {
            mockConnection();
        });
        it('should set cache entry with default TTL', async () => {
            await cacheService.set(mockTTSRequest, mockCacheEntry);
            expect(mockRedisClient.setEx).toHaveBeenCalledWith(expect.any(String), 3600, JSON.stringify(mockCacheEntry));
        });
        it('should set cache entry with custom TTL', async () => {
            const customTTL = 7200;
            await cacheService.set(mockTTSRequest, mockCacheEntry, customTTL);
            expect(mockRedisClient.setEx).toHaveBeenCalledWith(expect.any(String), customTTL, JSON.stringify(mockCacheEntry));
        });
        it('should handle Redis errors gracefully', async () => {
            mockRedisClient.setEx.mockRejectedValue(new Error('Redis error'));
            await expect(cacheService.set(mockTTSRequest, mockCacheEntry)).resolves.toBeUndefined();
        });
    });
    describe('delete', () => {
        beforeEach(() => {
            mockConnection();
        });
        it('should delete cache entry', async () => {
            await cacheService.delete(mockTTSRequest);
            expect(mockRedisClient.del).toHaveBeenCalledWith(expect.any(String));
        });
        it('should handle Redis errors gracefully', async () => {
            mockRedisClient.del.mockRejectedValue(new Error('Redis error'));
            await expect(cacheService.delete(mockTTSRequest)).resolves.toBeUndefined();
        });
    });
    describe('clear', () => {
        beforeEach(() => {
            mockConnection();
        });
        it('should clear all cache entries', async () => {
            await cacheService.clear();
            expect(mockRedisClient.flushAll).toHaveBeenCalled();
        });
        it('should handle Redis errors gracefully', async () => {
            mockRedisClient.flushAll.mockRejectedValue(new Error('Redis error'));
            await expect(cacheService.clear()).resolves.toBeUndefined();
        });
    });
    describe('getStats', () => {
        beforeEach(() => {
            mockConnection();
        });
        it('should return cache statistics', async () => {
            mockRedisClient.info.mockResolvedValue('used_memory_human:1.5M\nother_info:value');
            mockRedisClient.dbSize.mockResolvedValue(42);
            const stats = await cacheService.getStats();
            expect(stats).toEqual({
                keys: 42,
                memory: '1.5M'
            });
        });
        it('should handle missing memory info', async () => {
            mockRedisClient.info.mockResolvedValue('other_info:value');
            mockRedisClient.dbSize.mockResolvedValue(42);
            const stats = await cacheService.getStats();
            expect(stats).toEqual({
                keys: 42,
                memory: 'unknown'
            });
        });
        it('should handle Redis errors gracefully', async () => {
            mockRedisClient.info.mockRejectedValue(new Error('Redis error'));
            const stats = await cacheService.getStats();
            expect(stats).toBeNull();
        });
    });
    describe('isAvailable', () => {
        it('should return false initially', () => {
            expect(cacheService.isAvailable()).toBe(false);
        });
        it('should return true after successful connection', async () => {
            mockConnection();
            await cacheService.connect();
            expect(cacheService.isAvailable()).toBe(true);
        });
    });
    describe('disconnect', () => {
        it('should disconnect from Redis', async () => {
            mockConnection();
            await cacheService.connect();
            await cacheService.disconnect();
            expect(mockRedisClient.disconnect).toHaveBeenCalled();
            expect(cacheService.isAvailable()).toBe(false);
        });
        it('should handle disconnect when not connected', async () => {
            await cacheService.disconnect();
            expect(mockRedisClient.disconnect).not.toHaveBeenCalled();
        });
    });
});
//# sourceMappingURL=cache.test.js.map