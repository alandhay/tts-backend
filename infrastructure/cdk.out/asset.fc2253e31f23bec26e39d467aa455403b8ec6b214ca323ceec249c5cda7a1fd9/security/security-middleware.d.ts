import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { ApiKeyValidationResult } from './api-key-validator';
import { RateLimitResult } from './rate-limiter';
export interface SecurityCheckResult {
    allowed: boolean;
    response?: APIGatewayProxyResult;
    apiKey?: ApiKeyValidationResult;
    rateLimit?: RateLimitResult;
    userId?: string;
}
export interface SecurityMiddlewareConfig {
    requireApiKey?: boolean;
    enableRateLimit?: boolean;
    enableGlobalRateLimit?: boolean;
    skipPaths?: string[];
    skipMethods?: string[];
}
export declare class SecurityMiddleware {
    private config;
    constructor(config?: SecurityMiddlewareConfig);
    performSecurityChecks(event: APIGatewayProxyEvent, requestId: string): Promise<SecurityCheckResult>;
    private extractApiKey;
    private shouldSkipSecurityChecks;
    private createRateLimitResponse;
    private createUnauthorizedResponse;
    private createErrorResponse;
    createSecureSuccessResponse(statusCode: number, data: any, requestOrigin?: string, rateLimit?: RateLimitResult, requestId?: string): APIGatewayProxyResult;
    updateConfig(config: Partial<SecurityMiddlewareConfig>): void;
    getConfig(): SecurityMiddlewareConfig;
}
export declare const defaultSecurityMiddleware: SecurityMiddleware;
//# sourceMappingURL=security-middleware.d.ts.map