import { APIGatewayProxyResult } from 'aws-lambda';
export interface SecurityHeadersConfig {
    enableHSTS?: boolean;
    enableCSP?: boolean;
    enableXFrameOptions?: boolean;
    enableXContentTypeOptions?: boolean;
    enableReferrerPolicy?: boolean;
    corsOrigins?: string[];
    corsMaxAge?: number;
}
export interface CorsConfig {
    allowedOrigins: string[];
    allowedMethods: string[];
    allowedHeaders: string[];
    exposedHeaders?: string[];
    maxAge?: number;
    credentials?: boolean;
}
export declare class SecurityHeadersService {
    private config;
    private corsConfig;
    constructor(config?: SecurityHeadersConfig);
    getSecurityHeaders(requestOrigin?: string): Record<string, string>;
    getCorsHeaders(requestOrigin?: string): Record<string, string>;
    addRateLimitHeaders(headers: Record<string, string>, limit: number, remaining: number, resetTime: number): void;
    createSecureResponse(statusCode: number, body: any, requestOrigin?: string, additionalHeaders?: Record<string, string>): APIGatewayProxyResult;
    createPreflightResponse(requestOrigin?: string): APIGatewayProxyResult;
    isOriginAllowed(origin: string): boolean;
    updateCorsConfig(config: Partial<CorsConfig>): void;
    updateSecurityConfig(config: Partial<SecurityHeadersConfig>): void;
    getConfig(): {
        security: SecurityHeadersConfig;
        cors: CorsConfig;
    };
}
export declare const defaultSecurityHeaders: SecurityHeadersService;
//# sourceMappingURL=security-headers.d.ts.map