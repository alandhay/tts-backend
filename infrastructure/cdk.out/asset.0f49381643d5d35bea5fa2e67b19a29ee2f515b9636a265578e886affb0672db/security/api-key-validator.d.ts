export interface ApiKeyValidationResult {
    isValid: boolean;
    keyId?: string;
    userId?: string;
    plan?: string;
    rateLimits?: {
        requestsPerMinute: number;
        requestsPerHour: number;
        requestsPerDay: number;
    };
    error?: string;
}
export interface ApiKeyInfo {
    keyId: string;
    userId: string;
    plan: 'basic' | 'premium' | 'enterprise';
    isActive: boolean;
    createdAt: Date;
    lastUsed?: Date;
    rateLimits: {
        requestsPerMinute: number;
        requestsPerHour: number;
        requestsPerDay: number;
    };
}
export declare class ApiKeyValidator {
    private apiKeys;
    constructor();
    private initializeDefaultKeys;
    validateApiKey(apiKey: string, requestId: string): Promise<ApiKeyValidationResult>;
    getApiKeyInfo(keyId: string): ApiKeyInfo | undefined;
    setApiKey(keyInfo: ApiKeyInfo): void;
    removeApiKey(keyId: string): boolean;
    listApiKeys(): ApiKeyInfo[];
    getApiKeysByUser(userId: string): ApiKeyInfo[];
}
export declare const defaultApiKeyValidator: ApiKeyValidator;
//# sourceMappingURL=api-key-validator.d.ts.map