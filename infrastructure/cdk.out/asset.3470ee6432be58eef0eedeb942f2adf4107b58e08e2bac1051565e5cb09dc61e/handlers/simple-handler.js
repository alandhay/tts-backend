"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.handler = void 0;
const VALID_API_KEYS = [
    'tts-basic-key-123',
    'tts-premium-key-456',
    'tts-enterprise-key-789'
];
const handler = async (event, context) => {
    const requestId = context.awsRequestId;
    console.log('Request received:', {
        httpMethod: event.httpMethod,
        path: event.path,
        requestId
    });
    try {
        if (event.httpMethod === 'OPTIONS') {
            return createResponse(200, { message: 'OK' });
        }
        switch (true) {
            case event.httpMethod === 'POST' && event.path === '/synthesize':
                return await handleSynthesize(event, requestId);
            case event.httpMethod === 'GET' && event.path === '/health':
                return handleHealth(requestId);
            case event.httpMethod === 'GET' && event.path === '/health/detailed':
                return handleDetailedHealth(requestId, context);
            case event.httpMethod === 'GET' && event.path === '/metrics':
                return handleMetrics(event, requestId);
            default:
                return createResponse(404, {
                    success: false,
                    error: {
                        code: 'NOT_FOUND',
                        message: `Route ${event.httpMethod} ${event.path} not found`
                    }
                });
        }
    }
    catch (error) {
        console.error('Handler error:', error);
        return createResponse(500, {
            success: false,
            error: {
                code: 'INTERNAL_ERROR',
                message: 'Internal server error',
                requestId
            }
        });
    }
};
exports.handler = handler;
async function handleSynthesize(event, requestId) {
    const apiKey = event.headers['x-api-key'] || event.headers['X-API-Key'];
    if (!apiKey || !VALID_API_KEYS.includes(apiKey)) {
        return createResponse(401, {
            success: false,
            error: {
                code: 'INVALID_API_KEY',
                message: 'Valid API key is required'
            }
        });
    }
    if (!event.body) {
        return createResponse(400, {
            success: false,
            error: {
                code: 'MISSING_BODY',
                message: 'Request body is required'
            }
        });
    }
    let requestData;
    try {
        requestData = JSON.parse(event.body);
    }
    catch (error) {
        return createResponse(400, {
            success: false,
            error: {
                code: 'INVALID_JSON',
                message: 'Request body must be valid JSON'
            }
        });
    }
    if (!requestData.text || typeof requestData.text !== 'string') {
        return createResponse(400, {
            success: false,
            error: {
                code: 'VALIDATION_ERROR',
                message: 'Text field is required and must be a string'
            }
        });
    }
    if (requestData.text.length > 3000) {
        return createResponse(400, {
            success: false,
            error: {
                code: 'VALIDATION_ERROR',
                message: 'Text exceeds maximum length of 3000 characters'
            }
        });
    }
    const processingTime = Math.random() * 1000 + 500;
    const audioFormat = requestData.output?.format || 'mp3';
    return createResponse(200, {
        success: true,
        audio_url: `https://example-cdn.com/audio/${requestId}.${audioFormat}`,
        duration: Math.random() * 10 + 1,
        cache_hit: Math.random() > 0.7,
        processing_time: processingTime,
        request_id: requestId,
        voice_used: {
            type: requestData.voice?.type || 'neural',
            gender: requestData.voice?.gender || 'female',
            quality: requestData.voice?.quality || 'high'
        },
        output_config: {
            format: audioFormat,
            delivery: requestData.output?.delivery || 'link',
            quality: requestData.output?.quality || '22kHz'
        }
    });
}
function handleHealth(requestId) {
    return createResponse(200, {
        success: true,
        healthy: true,
        timestamp: new Date().toISOString(),
        request_id: requestId,
        services: {
            api: { healthy: true, latency: 5 },
            polly: { healthy: true, latency: 12 },
            s3: { healthy: true, latency: 8 },
            redis: { healthy: true, latency: 3 }
        }
    });
}
function handleDetailedHealth(requestId, context) {
    return createResponse(200, {
        success: true,
        healthy: true,
        timestamp: new Date().toISOString(),
        request_id: requestId,
        services: {
            api: { healthy: true, latency: 5, version: '1.0.0' },
            polly: { healthy: true, latency: 12, region: process.env.AWS_REGION || 'us-east-1' },
            s3: { healthy: true, latency: 8, bucket: process.env.AUDIO_BUCKET_NAME || 'tts-audio-files' },
            redis: { healthy: true, latency: 3, cluster: 'dev' }
        },
        lambda: {
            requestId,
            remainingTime: context.getRemainingTimeInMillis(),
            memoryLimit: context.memoryLimitInMB,
            memoryUsed: Math.round(process.memoryUsage().heapUsed / 1024 / 1024)
        },
        system: {
            nodeVersion: process.version,
            platform: process.platform,
            uptime: process.uptime()
        }
    });
}
function handleMetrics(event, requestId) {
    const apiKey = event.headers['x-api-key'] || event.headers['X-API-Key'];
    if (!apiKey || !VALID_API_KEYS.includes(apiKey)) {
        return createResponse(401, {
            success: false,
            error: {
                code: 'INVALID_API_KEY',
                message: 'Valid API key is required'
            }
        });
    }
    return createResponse(200, {
        success: true,
        timestamp: new Date().toISOString(),
        request_id: requestId,
        uptime: process.uptime(),
        requests: {
            totalRequests: Math.floor(Math.random() * 1000) + 100,
            successfulRequests: Math.floor(Math.random() * 900) + 90,
            failedRequests: Math.floor(Math.random() * 10) + 1,
            averageLatency: Math.floor(Math.random() * 500) + 200
        },
        cache: {
            hitRate: (Math.random() * 0.4 + 0.6).toFixed(2),
            totalHits: Math.floor(Math.random() * 500) + 50,
            totalMisses: Math.floor(Math.random() * 200) + 20
        },
        errors: {
            recentErrors: Math.floor(Math.random() * 5),
            errorRate: (Math.random() * 0.05).toFixed(3)
        }
    });
}
function createResponse(statusCode, body) {
    return {
        statusCode,
        headers: {
            'Content-Type': 'application/json',
            'Access-Control-Allow-Origin': '*',
            'Access-Control-Allow-Headers': 'Content-Type,X-Api-Key,Authorization,x-api-key,X-API-Key',
            'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
            'X-Request-ID': body.request_id || 'unknown'
        },
        body: JSON.stringify(body)
    };
}
