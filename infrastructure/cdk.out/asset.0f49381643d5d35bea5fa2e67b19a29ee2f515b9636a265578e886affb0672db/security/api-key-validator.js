"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.defaultApiKeyValidator = exports.ApiKeyValidator = void 0;
const logger_1 = require("../monitoring/logger");
class ApiKeyValidator {
    constructor() {
        this.apiKeys = new Map();
        this.initializeDefaultKeys();
    }
    initializeDefaultKeys() {
        const defaultKeys = [
            {
                keyId: 'tts-basic-key-123',
                userId: 'user-basic-001',
                plan: 'basic',
                isActive: true,
                createdAt: new Date(),
                rateLimits: {
                    requestsPerMinute: 10,
                    requestsPerHour: 100,
                    requestsPerDay: 1000,
                },
            },
            {
                keyId: 'tts-premium-key-456',
                userId: 'user-premium-001',
                plan: 'premium',
                isActive: true,
                createdAt: new Date(),
                rateLimits: {
                    requestsPerMinute: 50,
                    requestsPerHour: 1000,
                    requestsPerDay: 10000,
                },
            },
            {
                keyId: 'tts-enterprise-key-789',
                userId: 'user-enterprise-001',
                plan: 'enterprise',
                isActive: true,
                createdAt: new Date(),
                rateLimits: {
                    requestsPerMinute: 200,
                    requestsPerHour: 5000,
                    requestsPerDay: 50000,
                },
            },
        ];
        defaultKeys.forEach(key => {
            this.apiKeys.set(key.keyId, key);
        });
    }
    async validateApiKey(apiKey, requestId) {
        try {
            if (!apiKey || typeof apiKey !== 'string') {
                await logger_1.logger.warn('API key validation failed: missing or invalid key format', {
                    requestId,
                    hasKey: !!apiKey,
                    keyType: typeof apiKey,
                });
                return {
                    isValid: false,
                    error: 'API key is required',
                };
            }
            const cleanKey = apiKey.replace(/^(Bearer|ApiKey)\s+/i, '').trim();
            if (!cleanKey) {
                await logger_1.logger.warn('API key validation failed: empty key after cleaning', {
                    requestId,
                    originalKey: apiKey.substring(0, 10) + '...',
                });
                return {
                    isValid: false,
                    error: 'Invalid API key format',
                };
            }
            const keyInfo = this.apiKeys.get(cleanKey);
            if (!keyInfo) {
                await logger_1.logger.warn('API key validation failed: key not found', {
                    requestId,
                    keyPrefix: cleanKey.substring(0, 10) + '...',
                });
                return {
                    isValid: false,
                    error: 'Invalid API key',
                };
            }
            if (!keyInfo.isActive) {
                await logger_1.logger.warn('API key validation failed: key is inactive', {
                    requestId,
                    keyId: keyInfo.keyId,
                    userId: keyInfo.userId,
                });
                return {
                    isValid: false,
                    error: 'API key is inactive',
                };
            }
            keyInfo.lastUsed = new Date();
            await logger_1.logger.info('API key validation successful', {
                requestId,
                keyId: keyInfo.keyId,
                userId: keyInfo.userId,
                plan: keyInfo.plan,
            });
            return {
                isValid: true,
                keyId: keyInfo.keyId,
                userId: keyInfo.userId,
                plan: keyInfo.plan,
                rateLimits: keyInfo.rateLimits,
            };
        }
        catch (error) {
            await logger_1.logger.error('API key validation error', error, {
                requestId,
                keyPrefix: apiKey ? apiKey.substring(0, 10) + '...' : 'none',
            });
            return {
                isValid: false,
                error: 'API key validation failed',
            };
        }
    }
    getApiKeyInfo(keyId) {
        return this.apiKeys.get(keyId);
    }
    setApiKey(keyInfo) {
        this.apiKeys.set(keyInfo.keyId, keyInfo);
    }
    removeApiKey(keyId) {
        return this.apiKeys.delete(keyId);
    }
    listApiKeys() {
        return Array.from(this.apiKeys.values());
    }
    getApiKeysByUser(userId) {
        return Array.from(this.apiKeys.values()).filter(key => key.userId === userId);
    }
}
exports.ApiKeyValidator = ApiKeyValidator;
exports.defaultApiKeyValidator = new ApiKeyValidator();
//# sourceMappingURL=api-key-validator.js.map