/**
 * API Key Authentication and Validation Service
 * Handles API key validation and authentication for TTS API requests
 */

import { logger } from '../monitoring/logger';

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

/**
 * API Key Validator Service
 */
export class ApiKeyValidator {
  private apiKeys: Map<string, ApiKeyInfo> = new Map();

  constructor() {
    this.initializeDefaultKeys();
  }

  /**
   * Initialize default API keys for testing and development
   */
  private initializeDefaultKeys(): void {
    // Default keys for different plans
    const defaultKeys: ApiKeyInfo[] = [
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

  /**
   * Validate API key from request headers
   */
  async validateApiKey(apiKey: string, requestId: string): Promise<ApiKeyValidationResult> {
    try {
      if (!apiKey || typeof apiKey !== 'string') {
        await logger.warn('API key validation failed: missing or invalid key format', {
          requestId,
          hasKey: !!apiKey,
          keyType: typeof apiKey,
        });

        return {
          isValid: false,
          error: 'API key is required',
        };
      }

      // Remove any prefix (e.g., "Bearer " or "ApiKey ")
      const cleanKey = apiKey.replace(/^(Bearer|ApiKey)\s+/i, '').trim();

      if (!cleanKey) {
        await logger.warn('API key validation failed: empty key after cleaning', {
          requestId,
          originalKey: apiKey.substring(0, 10) + '...',
        });

        return {
          isValid: false,
          error: 'Invalid API key format',
        };
      }

      // Look up API key
      const keyInfo = this.apiKeys.get(cleanKey);

      if (!keyInfo) {
        await logger.warn('API key validation failed: key not found', {
          requestId,
          keyPrefix: cleanKey.substring(0, 10) + '...',
        });

        return {
          isValid: false,
          error: 'Invalid API key',
        };
      }

      if (!keyInfo.isActive) {
        await logger.warn('API key validation failed: key is inactive', {
          requestId,
          keyId: keyInfo.keyId,
          userId: keyInfo.userId,
        });

        return {
          isValid: false,
          error: 'API key is inactive',
        };
      }

      // Update last used timestamp
      keyInfo.lastUsed = new Date();

      await logger.info('API key validation successful', {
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

    } catch (error) {
      await logger.error('API key validation error', error as Error, {
        requestId,
        keyPrefix: apiKey ? apiKey.substring(0, 10) + '...' : 'none',
      });

      return {
        isValid: false,
        error: 'API key validation failed',
      };
    }
  }

  /**
   * Get API key information
   */
  getApiKeyInfo(keyId: string): ApiKeyInfo | undefined {
    return this.apiKeys.get(keyId);
  }

  /**
   * Add or update API key
   */
  setApiKey(keyInfo: ApiKeyInfo): void {
    this.apiKeys.set(keyInfo.keyId, keyInfo);
  }

  /**
   * Remove API key
   */
  removeApiKey(keyId: string): boolean {
    return this.apiKeys.delete(keyId);
  }

  /**
   * List all API keys (for admin purposes)
   */
  listApiKeys(): ApiKeyInfo[] {
    return Array.from(this.apiKeys.values());
  }

  /**
   * Get API keys by user ID
   */
  getApiKeysByUser(userId: string): ApiKeyInfo[] {
    return Array.from(this.apiKeys.values()).filter(key => key.userId === userId);
  }
}

// Default instance
export const defaultApiKeyValidator = new ApiKeyValidator();