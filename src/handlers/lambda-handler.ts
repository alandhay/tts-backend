/**
 * AWS Lambda Handler for TTS API Service
 * Handles API Gateway events and orchestrates TTS processing
 */

import { APIGatewayProxyEvent, APIGatewayProxyResult, Context } from 'aws-lambda';
import { logger } from '../monitoring/logger';
import { MetricsUtils } from '../monitoring/metrics';
import { defaultHealthCheckService } from '../monitoring/health-check';
import { defaultMetricsEndpointService } from '../monitoring/metrics-endpoint';
import { defaultXRayTracer } from '../monitoring/xray-tracing';
import { defaultSecurityMiddleware } from '../security/security-middleware';

// Simple interfaces for this handler
interface TTSRequest {
    text: string;
    voice: {
        type: 'neural' | 'standard';
        gender: 'male' | 'female' | 'neutral';
        quality: 'low' | 'medium' | 'high';
        tone: 'formal' | 'casual' | 'friendly' | 'professional';
        emotion: 'neutral' | 'happy' | 'sad' | 'excited' | 'calm';
    };
    output: {
        format: 'mp3' | 'wav' | 'ogg';
        delivery: 'link' | 'stream';
        quality: '8kHz' | '16kHz' | '22kHz' | '44kHz';
    };
}

/**
 * Main Lambda handler function
 */
export const handler = async (
    event: APIGatewayProxyEvent,
    context: Context
): Promise<APIGatewayProxyResult> => {
    const startTime = Date.now();
    const requestId = context.awsRequestId;

    // Start X-Ray tracing
    const traceId = defaultXRayTracer.startSegment(
        'TTS-API-Request',
        requestId,
        undefined,
        {
            httpMethod: event.httpMethod,
            path: event.path,
            userAgent: event.headers['User-Agent'] || 'unknown',
        }
    );

    await logger.logRequestStart('Lambda Handler', requestId, {
        httpMethod: event.httpMethod,
        path: event.path,
        remainingTime: context.getRemainingTimeInMillis(),
        traceId,
    });

    try {
        // Perform security checks first
        const securityResult = await defaultSecurityMiddleware.performSecurityChecks(event, requestId);
        
        if (!securityResult.allowed) {
            // Security check failed, return the security response
            const processingTime = Date.now() - startTime;
            
            // Record failed request metrics
            defaultMetricsEndpointService.recordRequest(
                processingTime,
                false,
                'SECURITY_FAILED',
                'lambda'
            );

            await MetricsUtils.recordCounter('Lambda.SecurityRejection', 1, {
                HttpMethod: event.httpMethod,
                Path: event.path,
                Reason: securityResult.response?.statusCode === 401 ? 'UNAUTHORIZED' : 'RATE_LIMITED',
            }, requestId);

            // End X-Ray tracing
            await defaultXRayTracer.endSegment(traceId, {
                statusCode: securityResult.response?.statusCode || 403,
                success: false,
                processingTime,
                securityRejection: true,
            });

            await logger.logRequestComplete('Lambda Handler', requestId, processingTime, {
                statusCode: securityResult.response?.statusCode || 403,
                securityRejection: true,
                traceId,
            });

            return securityResult.response!;
        }

        // Handle different HTTP methods and paths
        const result = await routeRequest(event, context, securityResult);

        const processingTime = Date.now() - startTime;

        // Record successful request metrics
        defaultMetricsEndpointService.recordRequest(
            processingTime,
            true,
            undefined,
            'lambda'
        );

        // Record performance metrics
        await MetricsUtils.recordTiming('Lambda.Duration', processingTime, {
            HttpMethod: event.httpMethod,
            Path: event.path,
            StatusCode: result.statusCode.toString(),
        }, requestId);

        await MetricsUtils.recordCounter('Lambda.Invocation', 1, {
            HttpMethod: event.httpMethod,
            Path: event.path,
            StatusCode: result.statusCode.toString(),
        }, requestId);

        // End X-Ray tracing
        await defaultXRayTracer.endSegment(traceId, {
            statusCode: result.statusCode,
            success: true,
            processingTime,
        });

        await logger.logRequestComplete('Lambda Handler', requestId, processingTime, {
            statusCode: result.statusCode,
            traceId,
        });

        return result;

    } catch (error) {
        const processingTime = Date.now() - startTime;

        // Record failed request metrics
        defaultMetricsEndpointService.recordRequest(
            processingTime,
            false,
            'INTERNAL_ERROR',
            'lambda'
        );

        await MetricsUtils.recordCounter('Lambda.Error', 1, {
            HttpMethod: event.httpMethod,
            Path: event.path,
            ErrorType: 'INTERNAL_ERROR',
        }, requestId);

        // End X-Ray tracing with error
        await defaultXRayTracer.endSegment(traceId, {
            statusCode: 500,
            success: false,
            processingTime,
        }, error as Error);

        await logger.logRequestFailure('Lambda Handler', requestId, processingTime, error as Error, {
            httpMethod: event.httpMethod,
            path: event.path,
            remainingTime: context.getRemainingTimeInMillis(),
            traceId,
        });

        return defaultSecurityMiddleware.createSecureSuccessResponse(
            500,
            {
                success: false,
                error: {
                    code: 'INTERNAL_ERROR',
                    message: 'Internal server error occurred',
                    details: { requestId },
                },
            },
            event.headers.origin || event.headers.Origin,
            undefined,
            requestId
        );
    }
};

/**
 * Route requests based on HTTP method and path
 */
async function routeRequest(
    event: APIGatewayProxyEvent,
    context: Context,
    securityResult?: any
): Promise<APIGatewayProxyResult> {
    const { httpMethod, path } = event;
    const requestId = context.awsRequestId;

    // Handle CORS preflight requests
    if (httpMethod === 'OPTIONS') {
        return defaultSecurityMiddleware.createSecureSuccessResponse(
            200,
            { message: 'OK' },
            event.headers.origin || event.headers.Origin,
            undefined,
            requestId
        );
    }

    // Route to appropriate handler
    switch (true) {
        case httpMethod === 'POST' && path === '/synthesize':
            return await handleSynthesizeRequest(event, context, securityResult);

        case httpMethod === 'GET' && path === '/health':
            return await handleHealthCheck(event, context, securityResult);

        case httpMethod === 'GET' && path === '/metrics':
            return await handleMetricsRequest(event, context, securityResult);

        case httpMethod === 'GET' && path === '/health/detailed':
            return await handleDetailedHealthCheck(event, context, securityResult);

        default:
            console.warn('Unsupported route', { httpMethod, path, requestId });
            return defaultSecurityMiddleware.createSecureSuccessResponse(
                404,
                {
                    success: false,
                    error: {
                        code: 'NOT_FOUND',
                        message: `Route ${httpMethod} ${path} not found`,
                    },
                },
                event.headers.origin || event.headers.Origin,
                undefined,
                requestId
            );
    }
}

/**
 * Handle TTS synthesis requests
 */
async function handleSynthesizeRequest(
    event: APIGatewayProxyEvent,
    context: Context,
    securityResult?: any
): Promise<APIGatewayProxyResult> {
    const requestId = context.awsRequestId;

    try {
        // Parse request body
        if (!event.body) {
            return defaultSecurityMiddleware.createSecureSuccessResponse(
                400,
                {
                    success: false,
                    error: {
                        code: 'MISSING_BODY',
                        message: 'Request body is required',
                        details: { requestId },
                    },
                },
                event.headers.origin || event.headers.Origin,
                securityResult?.rateLimit,
                requestId
            );
        }

        let requestData: any;
        try {
            requestData = JSON.parse(event.body);
        } catch (parseError) {
            console.warn('Invalid JSON in request body', parseError, { requestId });
            return defaultSecurityMiddleware.createSecureSuccessResponse(
                400,
                {
                    success: false,
                    error: {
                        code: 'INVALID_JSON',
                        message: 'Request body must be valid JSON',
                        details: { requestId },
                    },
                },
                event.headers.origin || event.headers.Origin,
                securityResult?.rateLimit,
                requestId
            );
        }

        // Basic validation
        const validation = validateTTSRequest(requestData);
        if (!validation.isValid) {
            console.warn('Request validation failed', { errors: validation.errors, requestId });
            return defaultSecurityMiddleware.createSecureSuccessResponse(
                400,
                {
                    success: false,
                    error: {
                        code: 'VALIDATION_ERROR',
                        message: 'Invalid request parameters',
                        details: { errors: validation.errors, requestId },
                    },
                },
                event.headers.origin || event.headers.Origin,
                securityResult?.rateLimit,
                requestId
            );
        }

        const ttsRequest = requestData as TTSRequest;

        // Check remaining time before processing
        const remainingTime = context.getRemainingTimeInMillis();
        if (remainingTime < 5000) { // Less than 5 seconds remaining
            console.warn('Insufficient time remaining for processing', { remainingTime, requestId });
            return defaultSecurityMiddleware.createSecureSuccessResponse(
                408,
                {
                    success: false,
                    error: {
                        code: 'TIMEOUT_RISK',
                        message: 'Insufficient time remaining to process request',
                        details: { remainingTime, requestId },
                    },
                },
                event.headers.origin || event.headers.Origin,
                securityResult?.rateLimit,
                requestId
            );
        }

        // Simulate TTS processing (in real implementation, this would use the TTS pipeline)
        const processingTime = Math.random() * 1000 + 500; // 500-1500ms
        await new Promise(resolve => setTimeout(resolve, 100)); // Simulate processing

        const response = {
            success: true,
            audio_url: `https://example.com/audio/${requestId}.${ttsRequest.output.format}`,
            duration: Math.random() * 10 + 1, // 1-11 seconds
            cache_hit: Math.random() > 0.7, // 30% cache hit rate
            processing_time: processingTime,
            request_id: requestId,
        };

        return defaultSecurityMiddleware.createSecureSuccessResponse(
            200,
            response,
            event.headers.origin || event.headers.Origin,
            securityResult?.rateLimit,
            requestId
        );

    } catch (error) {
        console.error('Synthesis request handling failed', error, { requestId });

        return defaultSecurityMiddleware.createSecureSuccessResponse(
            500,
            {
                success: false,
                error: {
                    code: 'PROCESSING_ERROR',
                    message: error instanceof Error ? error.message : 'Unknown processing error',
                    details: { requestId },
                },
            },
            event.headers.origin || event.headers.Origin,
            securityResult?.rateLimit,
            requestId
        );
    }
}

/**
 * Handle health check requests
 */
async function handleHealthCheck(
    event: APIGatewayProxyEvent,
    context: Context,
    securityResult?: any
): Promise<APIGatewayProxyResult> {
    const requestId = context.awsRequestId;
    const startTime = Date.now();

    // Start X-Ray subsegment
    const traceId = defaultXRayTracer.startSubsegment(
        requestId,
        'HealthCheck',
        { endpoint: '/health' }
    );

    try {
        // Perform basic health check
        const healthResult = await defaultHealthCheckService.performHealthCheck(requestId);
        const statusCode = healthResult.healthy ? 200 : 503;
        const duration = Date.now() - startTime;

        // Record metrics
        await MetricsUtils.recordTiming('HealthCheck.Duration', duration, {
            Healthy: healthResult.healthy.toString(),
        }, requestId);

        await MetricsUtils.recordCounter('HealthCheck.Request', 1, {
            Healthy: healthResult.healthy.toString(),
        }, requestId);

        // End X-Ray subsegment
        await defaultXRayTracer.endSegment(traceId, {
            healthy: healthResult.healthy,
            serviceCount: Object.keys(healthResult.services).length,
        });

        await logger.info('Health check completed', {
            healthy: healthResult.healthy,
            services: Object.keys(healthResult.services),
            duration,
            requestId,
        });

        return defaultSecurityMiddleware.createSecureSuccessResponse(
            statusCode,
            {
                ...healthResult,
                lambda: {
                    requestId,
                    remainingTime: context.getRemainingTimeInMillis(),
                    memoryLimit: context.memoryLimitInMB,
                },
            },
            event.headers.origin || event.headers.Origin,
            securityResult?.rateLimit,
            requestId
        );

    } catch (error) {
        const duration = Date.now() - startTime;

        // Record error metrics
        await MetricsUtils.recordCounter('HealthCheck.Error', 1, {
            ErrorType: 'HEALTH_CHECK_FAILED',
        }, requestId);

        // End X-Ray subsegment with error
        await defaultXRayTracer.endSegment(traceId, {
            healthy: false,
            error: true,
        }, error as Error);

        await logger.error('Health check failed', error as Error, { requestId, duration });

        return defaultSecurityMiddleware.createSecureSuccessResponse(
            503,
            {
                success: false,
                error: {
                    code: 'HEALTH_CHECK_FAILED',
                    message: 'Health check could not be completed',
                    details: { requestId },
                },
            },
            event.headers.origin || event.headers.Origin,
            securityResult?.rateLimit,
            requestId
        );
    }
}

/**
 * Handle detailed health check requests
 */
async function handleDetailedHealthCheck(
    event: APIGatewayProxyEvent,
    context: Context,
    securityResult?: any
): Promise<APIGatewayProxyResult> {
    const requestId = context.awsRequestId;
    const startTime = Date.now();

    // Start X-Ray subsegment
    const traceId = defaultXRayTracer.startSubsegment(
        requestId,
        'DetailedHealthCheck',
        { endpoint: '/health/detailed' }
    );

    try {
        // Perform comprehensive health check with detailed service checks
        const healthResult = await defaultHealthCheckService.performHealthCheck(requestId);
        const serviceStats = defaultHealthCheckService.getServiceStats();
        
        const detailedResult = {
            ...healthResult,
            serviceStats,
            lambda: {
                requestId,
                remainingTime: context.getRemainingTimeInMillis(),
                memoryLimit: context.memoryLimitInMB,
                memoryUsed: Math.round(process.memoryUsage().heapUsed / 1024 / 1024),
            },
            system: {
                nodeVersion: process.version,
                platform: process.platform,
                arch: process.arch,
                uptime: process.uptime(),
            },
        };

        const statusCode = healthResult.healthy ? 200 : 503;
        const duration = Date.now() - startTime;

        // Record metrics
        await MetricsUtils.recordTiming('DetailedHealthCheck.Duration', duration, {
            Healthy: healthResult.healthy.toString(),
        }, requestId);

        // End X-Ray subsegment
        await defaultXRayTracer.endSegment(traceId, {
            healthy: healthResult.healthy,
            serviceCount: Object.keys(healthResult.services).length,
            detailed: true,
        });

        return defaultSecurityMiddleware.createSecureSuccessResponse(
            statusCode,
            detailedResult,
            event.headers.origin || event.headers.Origin,
            securityResult?.rateLimit,
            requestId
        );

    } catch (error) {
        const duration = Date.now() - startTime;

        // Record error metrics
        await MetricsUtils.recordCounter('DetailedHealthCheck.Error', 1, {
            ErrorType: 'DETAILED_HEALTH_CHECK_FAILED',
        }, requestId);

        // End X-Ray subsegment with error
        await defaultXRayTracer.endSegment(traceId, {
            healthy: false,
            error: true,
            detailed: true,
        }, error as Error);

        await logger.error('Detailed health check failed', error as Error, { requestId, duration });

        return defaultSecurityMiddleware.createSecureSuccessResponse(
            503,
            {
                success: false,
                error: {
                    code: 'DETAILED_HEALTH_CHECK_FAILED',
                    message: 'Detailed health check could not be completed',
                    details: { requestId },
                },
            },
            event.headers.origin || event.headers.Origin,
            securityResult?.rateLimit,
            requestId
        );
    }
}

/**
 * Handle metrics requests
 */
async function handleMetricsRequest(
    event: APIGatewayProxyEvent,
    context: Context,
    securityResult?: any
): Promise<APIGatewayProxyResult> {
    const requestId = context.awsRequestId;
    const startTime = Date.now();

    // Start X-Ray subsegment
    const traceId = defaultXRayTracer.startSubsegment(
        requestId,
        'MetricsRequest',
        { endpoint: '/metrics' }
    );

    try {
        // Get comprehensive system metrics
        const systemMetrics = await defaultMetricsEndpointService.getSystemMetrics(requestId, context);
        const duration = Date.now() - startTime;

        // Record metrics collection metrics
        await MetricsUtils.recordTiming('MetricsEndpoint.Duration', duration, undefined, requestId);
        await MetricsUtils.recordCounter('MetricsEndpoint.Request', 1, undefined, requestId);

        // End X-Ray subsegment
        await defaultXRayTracer.endSegment(traceId, {
            metricsCollected: true,
            bufferSize: defaultMetricsEndpointService.getMetricsBufferSize(),
        });

        await logger.info('System metrics retrieved', {
            requestId,
            duration,
            uptime: systemMetrics.uptime,
            totalRequests: systemMetrics.requests.totalRequests,
        });

        return defaultSecurityMiddleware.createSecureSuccessResponse(
            200,
            systemMetrics,
            event.headers.origin || event.headers.Origin,
            securityResult?.rateLimit,
            requestId
        );

    } catch (error) {
        const duration = Date.now() - startTime;

        // Record error metrics
        await MetricsUtils.recordCounter('MetricsEndpoint.Error', 1, {
            ErrorType: 'METRICS_ERROR',
        }, requestId);

        // End X-Ray subsegment with error
        await defaultXRayTracer.endSegment(traceId, {
            metricsCollected: false,
            error: true,
        }, error as Error);

        await logger.error('Metrics request failed', error as Error, { requestId, duration });

        return defaultSecurityMiddleware.createSecureSuccessResponse(
            500,
            {
                success: false,
                error: {
                    code: 'METRICS_ERROR',
                    message: 'Could not retrieve metrics',
                    details: { requestId },
                },
            },
            event.headers.origin || event.headers.Origin,
            securityResult?.rateLimit,
            requestId
        );
    }
}

/**
 * Simple validation function
 */
function validateTTSRequest(request: any): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];

    if (!request || typeof request !== 'object') {
        return { isValid: false, errors: ['Request must be a valid JSON object'] };
    }

    if (!request.text || typeof request.text !== 'string') {
        errors.push('Text field is required and must be a string');
    } else if (request.text.length === 0) {
        errors.push('Text cannot be empty');
    } else if (request.text.length > 3000) {
        errors.push('Text exceeds maximum length of 3000 characters');
    }

    if (!request.voice || typeof request.voice !== 'object') {
        errors.push('Voice parameters are required');
    } else {
        if (!['neural', 'standard'].includes(request.voice.type)) {
            errors.push('Invalid voice type');
        }
        if (!['male', 'female', 'neutral'].includes(request.voice.gender)) {
            errors.push('Invalid voice gender');
        }
        if (!['low', 'medium', 'high'].includes(request.voice.quality)) {
            errors.push('Invalid voice quality');
        }
        if (!['formal', 'casual', 'friendly', 'professional'].includes(request.voice.tone)) {
            errors.push('Invalid voice tone');
        }
        if (!['neutral', 'happy', 'sad', 'excited', 'calm'].includes(request.voice.emotion)) {
            errors.push('Invalid voice emotion');
        }
    }

    if (!request.output || typeof request.output !== 'object') {
        errors.push('Output parameters are required');
    } else {
        if (!['mp3', 'wav', 'ogg'].includes(request.output.format)) {
            errors.push('Invalid output format');
        }
        if (!['link', 'stream'].includes(request.output.delivery)) {
            errors.push('Invalid delivery method');
        }
        if (!['8kHz', '16kHz', '22kHz', '44kHz'].includes(request.output.quality)) {
            errors.push('Invalid output quality');
        }
    }

    return { isValid: errors.length === 0, errors };
}



// Export for testing
export {
    routeRequest,
    handleSynthesizeRequest,
    handleHealthCheck,
    handleMetricsRequest,
};