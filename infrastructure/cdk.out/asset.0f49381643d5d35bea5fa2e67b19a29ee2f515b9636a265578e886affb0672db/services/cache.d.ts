import { CacheEntry, TTSRequest } from '../types';
export declare class CacheService {
    private client;
    private isConnected;
    private connectionPromise;
    constructor(redisUrl?: string);
    connect(): Promise<void>;
    disconnect(): Promise<void>;
    generateCacheKey(request: TTSRequest): string;
    get(key: string): Promise<CacheEntry | null>;
    get(request: TTSRequest): Promise<CacheEntry | null>;
    set(key: string, entry: CacheEntry, ttlSeconds?: number): Promise<void>;
    set(request: TTSRequest, entry: CacheEntry, ttlSeconds?: number): Promise<void>;
    delete(request: TTSRequest): Promise<void>;
    isAvailable(): boolean;
    clear(): Promise<void>;
    getTTL(key: string): Promise<number | null>;
    updateTTL(key: string, ttlSeconds: number): Promise<void>;
    getSize(): Promise<number>;
    getStats(): Promise<{
        keys: number;
        memory: string;
    } | null>;
}
export declare const createCacheService: (redisUrl?: string) => CacheService;
//# sourceMappingURL=cache.d.ts.map