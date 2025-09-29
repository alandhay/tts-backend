"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const api_key_validator_1 = require("./api-key-validator");
describe('ApiKeyValidator', () => {
    let validator;
    beforeEach(() => {
        validator = new api_key_validator_1.ApiKeyValidator();
    });
    describe('validateApiKey', () => {
        it('should validate a valid API key', async () => {
            const result = await validator.validateApiKey('tts-basic-key-123', 'test-request-1');
            expect(result.isValid).toBe(true);
            expect(result.keyId).toBe('tts-basic-key-123');
            expect(result.userId).toBe('user-basic-001');
            expect(result.plan).toBe('basic');
            expect(result.rateLimits).toEqual({
                requestsPerMinute: 10,
                requestsPerHour: 100,
                requestsPerDay: 1000,
            });
        });
        it('should reject invalid API key', async () => {
            const result = await validator.validateApiKey('invalid-key', 'test-request-2');
            expect(result.isValid).toBe(false);
            expect(result.error).toBe('Invalid API key');
            expect(result.keyId).toBeUndefined();
        });
        it('should reject empty API key', async () => {
            const result = await validator.validateApiKey('', 'test-request-3');
            expect(result.isValid).toBe(false);
            expect(result.error).toBe('API key is required');
        });
        it('should reject null API key', async () => {
            const result = await validator.validateApiKey(null, 'test-request-4');
            expect(result.isValid).toBe(false);
            expect(result.error).toBe('API key is required');
        });
        it('should handle API key with Bearer prefix', async () => {
            const result = await validator.validateApiKey('Bearer tts-premium-key-456', 'test-request-5');
            expect(result.isValid).toBe(true);
            expect(result.keyId).toBe('tts-premium-key-456');
            expect(result.plan).toBe('premium');
        });
        it('should handle API key with ApiKey prefix', async () => {
            const result = await validator.validateApiKey('ApiKey tts-enterprise-key-789', 'test-request-6');
            expect(result.isValid).toBe(true);
            expect(result.keyId).toBe('tts-enterprise-key-789');
            expect(result.plan).toBe('enterprise');
        });
        it('should reject inactive API key', async () => {
            const inactiveKey = {
                keyId: 'inactive-key-123',
                userId: 'user-inactive-001',
                plan: 'basic',
                isActive: false,
                createdAt: new Date(),
                rateLimits: {
                    requestsPerMinute: 10,
                    requestsPerHour: 100,
                    requestsPerDay: 1000,
                },
            };
            validator.setApiKey(inactiveKey);
            const result = await validator.validateApiKey('inactive-key-123', 'test-request-7');
            expect(result.isValid).toBe(false);
            expect(result.error).toBe('API key is inactive');
        });
        it('should update lastUsed timestamp on successful validation', async () => {
            const beforeTime = new Date();
            await validator.validateApiKey('tts-basic-key-123', 'test-request-8');
            const keyInfo = validator.getApiKeyInfo('tts-basic-key-123');
            expect(keyInfo?.lastUsed).toBeDefined();
            expect(keyInfo?.lastUsed.getTime()).toBeGreaterThanOrEqual(beforeTime.getTime());
        });
    });
    describe('API key management', () => {
        it('should add new API key', () => {
            const newKey = {
                keyId: 'new-test-key-123',
                userId: 'user-test-001',
                plan: 'premium',
                isActive: true,
                createdAt: new Date(),
                rateLimits: {
                    requestsPerMinute: 50,
                    requestsPerHour: 1000,
                    requestsPerDay: 10000,
                },
            };
            validator.setApiKey(newKey);
            const retrieved = validator.getApiKeyInfo('new-test-key-123');
            expect(retrieved).toEqual(newKey);
        });
        it('should remove API key', () => {
            const removed = validator.removeApiKey('tts-basic-key-123');
            expect(removed).toBe(true);
            const retrieved = validator.getApiKeyInfo('tts-basic-key-123');
            expect(retrieved).toBeUndefined();
        });
        it('should return false when removing non-existent key', () => {
            const removed = validator.removeApiKey('non-existent-key');
            expect(removed).toBe(false);
        });
        it('should list all API keys', () => {
            const keys = validator.listApiKeys();
            expect(keys.length).toBeGreaterThan(0);
            expect(keys.every(key => key.keyId && key.userId && key.plan)).toBe(true);
        });
        it('should get API keys by user ID', () => {
            const userKeys = validator.getApiKeysByUser('user-basic-001');
            expect(userKeys.length).toBe(1);
            expect(userKeys[0].keyId).toBe('tts-basic-key-123');
        });
        it('should return empty array for non-existent user', () => {
            const userKeys = validator.getApiKeysByUser('non-existent-user');
            expect(userKeys).toEqual([]);
        });
    });
    describe('error handling', () => {
        it('should handle validation errors gracefully', async () => {
            const testValidator = new api_key_validator_1.ApiKeyValidator();
            const originalApiKeys = testValidator.apiKeys;
            testValidator.apiKeys = {
                get: jest.fn().mockImplementation(() => {
                    throw new Error('Database error');
                })
            };
            const result = await testValidator.validateApiKey('tts-basic-key-123', 'test-request-error');
            expect(result.isValid).toBe(false);
            expect(result.error).toBe('API key validation failed');
            testValidator.apiKeys = originalApiKeys;
        });
    });
    describe('different plan types', () => {
        it('should handle basic plan correctly', async () => {
            const result = await validator.validateApiKey('tts-basic-key-123', 'test-request-basic');
            expect(result.isValid).toBe(true);
            expect(result.plan).toBe('basic');
            expect(result.rateLimits?.requestsPerMinute).toBe(10);
        });
        it('should handle premium plan correctly', async () => {
            const result = await validator.validateApiKey('tts-premium-key-456', 'test-request-premium');
            expect(result.isValid).toBe(true);
            expect(result.plan).toBe('premium');
            expect(result.rateLimits?.requestsPerMinute).toBe(50);
        });
        it('should handle enterprise plan correctly', async () => {
            const result = await validator.validateApiKey('tts-enterprise-key-789', 'test-request-enterprise');
            expect(result.isValid).toBe(true);
            expect(result.plan).toBe('enterprise');
            expect(result.rateLimits?.requestsPerMinute).toBe(200);
        });
    });
});
//# sourceMappingURL=api-key-validator.test.js.map