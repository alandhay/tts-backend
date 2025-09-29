"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.handler = void 0;
exports.routeRequest = routeRequest;
exports.handleSynthesizeRequest = handleSynthesizeRequest;
exports.handleHealthCheck = handleHealthCheck;
exports.handleMetricsRequest = handleMetricsRequest;
const logger_1 = require("../monitoring/logger");
const metrics_1 = require("../monitoring/metrics");
const health_check_1 = require("../monitoring/health-check");
const metrics_endpoint_1 = require("../monitoring/metrics-endpoint");
const xray_tracing_1 = require("../monitoring/xray-tracing");
const security_middleware_1 = require("../security/security-middleware");
const handler = async (event, context) => {
    const startTime = Date.now();
    const requestId = context.awsRequestId;
    const traceId = xray_tracing_1.defaultXRayTracer.startSegment('TTS-API-Request', requestId, undefined, {
        httpMethod: event.httpMethod,
        path: event.path,
        userAgent: event.headers['User-Agent'] || 'unknown',
    });
    await logger_1.logger.logRequestStart('Lambda Handler', requestId, {
        httpMethod: event.httpMethod,
        path: event.path,
        remainingTime: context.getRemainingTimeInMillis(),
        traceId,
    });
    try {
        const securityResult = await security_middleware_1.defaultSecurityMiddleware.performSecurityChecks(event, requestId);
        if (!securityResult.allowed) {
            const processingTime = Date.now() - startTime;
            metrics_endpoint_1.defaultMetricsEndpointService.recordRequest(processingTime, false, 'SECURITY_FAILED', 'lambda');
            await metrics_1.MetricsUtils.recordCounter('Lambda.SecurityRejection', 1, {
                HttpMethod: event.httpMethod,
                Path: event.path,
                Reason: securityResult.response?.statusCode === 401 ? 'UNAUTHORIZED' : 'RATE_LIMITED',
            }, requestId);
            await xray_tracing_1.defaultXRayTracer.endSegment(traceId, {
                statusCode: securityResult.response?.statusCode || 403,
                success: false,
                processingTime,
                securityRejection: true,
            });
            await logger_1.logger.logRequestComplete('Lambda Handler', requestId, processingTime, {
                statusCode: securityResult.response?.statusCode || 403,
                securityRejection: true,
                traceId,
            });
            return securityResult.response;
        }
        const result = await routeRequest(event, context, securityResult);
        const processingTime = Date.now() - startTime;
        metrics_endpoint_1.defaultMetricsEndpointService.recordRequest(processingTime, true, undefined, 'lambda');
        await metrics_1.MetricsUtils.recordTiming('Lambda.Duration', processingTime, {
            HttpMethod: event.httpMethod,
            Path: event.path,
            StatusCode: result.statusCode.toString(),
        }, requestId);
        await metrics_1.MetricsUtils.recordCounter('Lambda.Invocation', 1, {
            HttpMethod: event.httpMethod,
            Path: event.path,
            StatusCode: result.statusCode.toString(),
        }, requestId);
        await xray_tracing_1.defaultXRayTracer.endSegment(traceId, {
            statusCode: result.statusCode,
            success: true,
            processingTime,
        });
        await logger_1.logger.logRequestComplete('Lambda Handler', requestId, processingTime, {
            statusCode: result.statusCode,
            traceId,
        });
        return result;
    }
    catch (error) {
        const processingTime = Date.now() - startTime;
        metrics_endpoint_1.defaultMetricsEndpointService.recordRequest(processingTime, false, 'INTERNAL_ERROR', 'lambda');
        await metrics_1.MetricsUtils.recordCounter('Lambda.Error', 1, {
            HttpMethod: event.httpMethod,
            Path: event.path,
            ErrorType: 'INTERNAL_ERROR',
        }, requestId);
        await xray_tracing_1.defaultXRayTracer.endSegment(traceId, {
            statusCode: 500,
            success: false,
            processingTime,
        }, error);
        await logger_1.logger.logRequestFailure('Lambda Handler', requestId, processingTime, error, {
            httpMethod: event.httpMethod,
            path: event.path,
            remainingTime: context.getRemainingTimeInMillis(),
            traceId,
        });
        return security_middleware_1.defaultSecurityMiddleware.createSecureSuccessResponse(500, {
            success: false,
            error: {
                code: 'INTERNAL_ERROR',
                message: 'Internal server error occurred',
                details: { requestId },
            },
        }, event.headers.origin || event.headers.Origin, undefined, requestId);
    }
};
exports.handler = handler;
async function routeRequest(event, context, securityResult) {
    const { httpMethod, path } = event;
    const requestId = context.awsRequestId;
    if (httpMethod === 'OPTIONS') {
        return security_middleware_1.defaultSecurityMiddleware.createSecureSuccessResponse(200, { message: 'OK' }, event.headers.origin || event.headers.Origin, undefined, requestId);
    }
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
            return security_middleware_1.defaultSecurityMiddleware.createSecureSuccessResponse(404, {
                success: false,
                error: {
                    code: 'NOT_FOUND',
                    message: `Route ${httpMethod} ${path} not found`,
                },
            }, event.headers.origin || event.headers.Origin, undefined, requestId);
    }
}
async function handleSynthesizeRequest(event, context, securityResult) {
    const requestId = context.awsRequestId;
    try {
        if (!event.body) {
            return security_middleware_1.defaultSecurityMiddleware.createSecureSuccessResponse(400, {
                success: false,
                error: {
                    code: 'MISSING_BODY',
                    message: 'Request body is required',
                    details: { requestId },
                },
            }, event.headers.origin || event.headers.Origin, securityResult?.rateLimit, requestId);
        }
        let requestData;
        try {
            requestData = JSON.parse(event.body);
        }
        catch (parseError) {
            console.warn('Invalid JSON in request body', parseError, { requestId });
            return security_middleware_1.defaultSecurityMiddleware.createSecureSuccessResponse(400, {
                success: false,
                error: {
                    code: 'INVALID_JSON',
                    message: 'Request body must be valid JSON',
                    details: { requestId },
                },
            }, event.headers.origin || event.headers.Origin, securityResult?.rateLimit, requestId);
        }
        const validation = validateTTSRequest(requestData);
        if (!validation.isValid) {
            console.warn('Request validation failed', { errors: validation.errors, requestId });
            return security_middleware_1.defaultSecurityMiddleware.createSecureSuccessResponse(400, {
                success: false,
                error: {
                    code: 'VALIDATION_ERROR',
                    message: 'Invalid request parameters',
                    details: { errors: validation.errors, requestId },
                },
            }, event.headers.origin || event.headers.Origin, securityResult?.rateLimit, requestId);
        }
        const ttsRequest = requestData;
        const remainingTime = context.getRemainingTimeInMillis();
        if (remainingTime < 5000) {
            console.warn('Insufficient time remaining for processing', { remainingTime, requestId });
            return security_middleware_1.defaultSecurityMiddleware.createSecureSuccessResponse(408, {
                success: false,
                error: {
                    code: 'TIMEOUT_RISK',
                    message: 'Insufficient time remaining to process request',
                    details: { remainingTime, requestId },
                },
            }, event.headers.origin || event.headers.Origin, securityResult?.rateLimit, requestId);
        }
        const processingTime = Math.random() * 1000 + 500;
        await new Promise(resolve => setTimeout(resolve, 100));
        const response = {
            success: true,
            audio_url: `https://example.com/audio/${requestId}.${ttsRequest.output.format}`,
            duration: Math.random() * 10 + 1,
            cache_hit: Math.random() > 0.7,
            processing_time: processingTime,
            request_id: requestId,
        };
        return security_middleware_1.defaultSecurityMiddleware.createSecureSuccessResponse(200, response, event.headers.origin || event.headers.Origin, securityResult?.rateLimit, requestId);
    }
    catch (error) {
        console.error('Synthesis request handling failed', error, { requestId });
        return security_middleware_1.defaultSecurityMiddleware.createSecureSuccessResponse(500, {
            success: false,
            error: {
                code: 'PROCESSING_ERROR',
                message: error instanceof Error ? error.message : 'Unknown processing error',
                details: { requestId },
            },
        }, event.headers.origin || event.headers.Origin, securityResult?.rateLimit, requestId);
    }
}
async function handleHealthCheck(event, context, securityResult) {
    const requestId = context.awsRequestId;
    const startTime = Date.now();
    const traceId = xray_tracing_1.defaultXRayTracer.startSubsegment(requestId, 'HealthCheck', { endpoint: '/health' });
    try {
        const healthResult = await health_check_1.defaultHealthCheckService.performHealthCheck(requestId);
        const statusCode = healthResult.healthy ? 200 : 503;
        const duration = Date.now() - startTime;
        await metrics_1.MetricsUtils.recordTiming('HealthCheck.Duration', duration, {
            Healthy: healthResult.healthy.toString(),
        }, requestId);
        await metrics_1.MetricsUtils.recordCounter('HealthCheck.Request', 1, {
            Healthy: healthResult.healthy.toString(),
        }, requestId);
        await xray_tracing_1.defaultXRayTracer.endSegment(traceId, {
            healthy: healthResult.healthy,
            serviceCount: Object.keys(healthResult.services).length,
        });
        await logger_1.logger.info('Health check completed', {
            healthy: healthResult.healthy,
            services: Object.keys(healthResult.services),
            duration,
            requestId,
        });
        return security_middleware_1.defaultSecurityMiddleware.createSecureSuccessResponse(statusCode, {
            ...healthResult,
            lambda: {
                requestId,
                remainingTime: context.getRemainingTimeInMillis(),
                memoryLimit: context.memoryLimitInMB,
            },
        }, event.headers.origin || event.headers.Origin, securityResult?.rateLimit, requestId);
    }
    catch (error) {
        const duration = Date.now() - startTime;
        await metrics_1.MetricsUtils.recordCounter('HealthCheck.Error', 1, {
            ErrorType: 'HEALTH_CHECK_FAILED',
        }, requestId);
        await xray_tracing_1.defaultXRayTracer.endSegment(traceId, {
            healthy: false,
            error: true,
        }, error);
        await logger_1.logger.error('Health check failed', error, { requestId, duration });
        return security_middleware_1.defaultSecurityMiddleware.createSecureSuccessResponse(503, {
            success: false,
            error: {
                code: 'HEALTH_CHECK_FAILED',
                message: 'Health check could not be completed',
                details: { requestId },
            },
        }, event.headers.origin || event.headers.Origin, securityResult?.rateLimit, requestId);
    }
}
async function handleDetailedHealthCheck(event, context, securityResult) {
    const requestId = context.awsRequestId;
    const startTime = Date.now();
    const traceId = xray_tracing_1.defaultXRayTracer.startSubsegment(requestId, 'DetailedHealthCheck', { endpoint: '/health/detailed' });
    try {
        const healthResult = await health_check_1.defaultHealthCheckService.performHealthCheck(requestId);
        const serviceStats = health_check_1.defaultHealthCheckService.getServiceStats();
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
        await metrics_1.MetricsUtils.recordTiming('DetailedHealthCheck.Duration', duration, {
            Healthy: healthResult.healthy.toString(),
        }, requestId);
        await xray_tracing_1.defaultXRayTracer.endSegment(traceId, {
            healthy: healthResult.healthy,
            serviceCount: Object.keys(healthResult.services).length,
            detailed: true,
        });
        return security_middleware_1.defaultSecurityMiddleware.createSecureSuccessResponse(statusCode, detailedResult, event.headers.origin || event.headers.Origin, securityResult?.rateLimit, requestId);
    }
    catch (error) {
        const duration = Date.now() - startTime;
        await metrics_1.MetricsUtils.recordCounter('DetailedHealthCheck.Error', 1, {
            ErrorType: 'DETAILED_HEALTH_CHECK_FAILED',
        }, requestId);
        await xray_tracing_1.defaultXRayTracer.endSegment(traceId, {
            healthy: false,
            error: true,
            detailed: true,
        }, error);
        await logger_1.logger.error('Detailed health check failed', error, { requestId, duration });
        return security_middleware_1.defaultSecurityMiddleware.createSecureSuccessResponse(503, {
            success: false,
            error: {
                code: 'DETAILED_HEALTH_CHECK_FAILED',
                message: 'Detailed health check could not be completed',
                details: { requestId },
            },
        }, event.headers.origin || event.headers.Origin, securityResult?.rateLimit, requestId);
    }
}
async function handleMetricsRequest(event, context, securityResult) {
    const requestId = context.awsRequestId;
    const startTime = Date.now();
    const traceId = xray_tracing_1.defaultXRayTracer.startSubsegment(requestId, 'MetricsRequest', { endpoint: '/metrics' });
    try {
        const systemMetrics = await metrics_endpoint_1.defaultMetricsEndpointService.getSystemMetrics(requestId, context);
        const duration = Date.now() - startTime;
        await metrics_1.MetricsUtils.recordTiming('MetricsEndpoint.Duration', duration, undefined, requestId);
        await metrics_1.MetricsUtils.recordCounter('MetricsEndpoint.Request', 1, undefined, requestId);
        await xray_tracing_1.defaultXRayTracer.endSegment(traceId, {
            metricsCollected: true,
            bufferSize: metrics_endpoint_1.defaultMetricsEndpointService.getMetricsBufferSize(),
        });
        await logger_1.logger.info('System metrics retrieved', {
            requestId,
            duration,
            uptime: systemMetrics.uptime,
            totalRequests: systemMetrics.requests.totalRequests,
        });
        return security_middleware_1.defaultSecurityMiddleware.createSecureSuccessResponse(200, systemMetrics, event.headers.origin || event.headers.Origin, securityResult?.rateLimit, requestId);
    }
    catch (error) {
        const duration = Date.now() - startTime;
        await metrics_1.MetricsUtils.recordCounter('MetricsEndpoint.Error', 1, {
            ErrorType: 'METRICS_ERROR',
        }, requestId);
        await xray_tracing_1.defaultXRayTracer.endSegment(traceId, {
            metricsCollected: false,
            error: true,
        }, error);
        await logger_1.logger.error('Metrics request failed', error, { requestId, duration });
        return security_middleware_1.defaultSecurityMiddleware.createSecureSuccessResponse(500, {
            success: false,
            error: {
                code: 'METRICS_ERROR',
                message: 'Could not retrieve metrics',
                details: { requestId },
            },
        }, event.headers.origin || event.headers.Origin, securityResult?.rateLimit, requestId);
    }
}
function validateTTSRequest(request) {
    const errors = [];
    if (!request || typeof request !== 'object') {
        return { isValid: false, errors: ['Request must be a valid JSON object'] };
    }
    if (!request.text || typeof request.text !== 'string') {
        errors.push('Text field is required and must be a string');
    }
    else if (request.text.length === 0) {
        errors.push('Text cannot be empty');
    }
    else if (request.text.length > 3000) {
        errors.push('Text exceeds maximum length of 3000 characters');
    }
    if (!request.voice || typeof request.voice !== 'object') {
        errors.push('Voice parameters are required');
    }
    else {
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
    }
    else {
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
//# sourceMappingURL=lambda-handler.js.map