/**
 * Local development server for TTS API
 * Mimics the Lambda handler for frontend testing
 */

const express = require('express');
const cors = require('cors');
const app = express();
const PORT = 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Mock API key validation
const VALID_API_KEYS = [
    'tts-basic-key-123',
    'tts-premium-key-456', 
    'tts-enterprise-key-789'
];

// API key validation middleware
function validateApiKey(req, res, next) {
    const apiKey = req.headers['x-api-key'];
    
    if (!apiKey) {
        return res.status(401).json({
            success: false,
            error: {
                code: 'MISSING_API_KEY',
                message: 'API key is required'
            }
        });
    }

    if (!VALID_API_KEYS.includes(apiKey)) {
        return res.status(401).json({
            success: false,
            error: {
                code: 'INVALID_API_KEY',
                message: 'Invalid API key'
            }
        });
    }

    next();
}

// Health check endpoint
app.get('/health', (req, res) => {
    res.json({
        success: true,
        healthy: true,
        timestamp: new Date().toISOString(),
        services: {
            api: { healthy: true, latency: 5 },
            polly: { healthy: true, latency: 12 },
            s3: { healthy: true, latency: 8 },
            redis: { healthy: true, latency: 3 }
        }
    });
});

// Detailed health check
app.get('/health/detailed', (req, res) => {
    res.json({
        success: true,
        healthy: true,
        timestamp: new Date().toISOString(),
        services: {
            api: { healthy: true, latency: 5, version: '1.0.0' },
            polly: { healthy: true, latency: 12, region: 'us-east-1' },
            s3: { healthy: true, latency: 8, bucket: 'tts-audio-files' },
            redis: { healthy: true, latency: 3, cluster: 'dev' }
        },
        system: {
            nodeVersion: process.version,
            platform: process.platform,
            uptime: process.uptime(),
            memoryUsage: process.memoryUsage()
        }
    });
});

// Metrics endpoint
app.get('/metrics', validateApiKey, (req, res) => {
    res.json({
        success: true,
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        requests: {
            totalRequests: Math.floor(Math.random() * 1000) + 100,
            successfulRequests: Math.floor(Math.random() * 900) + 90,
            failedRequests: Math.floor(Math.random() * 10) + 1,
            averageLatency: Math.floor(Math.random() * 500) + 200
        },
        cache: {
            hitRate: (Math.random() * 0.4 + 0.6).toFixed(2), // 60-100%
            totalHits: Math.floor(Math.random() * 500) + 50,
            totalMisses: Math.floor(Math.random() * 200) + 20
        },
        errors: {
            recentErrors: Math.floor(Math.random() * 5),
            errorRate: (Math.random() * 0.05).toFixed(3) // 0-5%
        }
    });
});

// TTS synthesis endpoint
app.post('/synthesize', validateApiKey, (req, res) => {
    const { text, voice, output } = req.body;
    
    // Basic validation
    if (!text || typeof text !== 'string') {
        return res.status(400).json({
            success: false,
            error: {
                code: 'VALIDATION_ERROR',
                message: 'Text field is required and must be a string'
            }
        });
    }

    if (text.length > 3000) {
        return res.status(400).json({
            success: false,
            error: {
                code: 'VALIDATION_ERROR',
                message: 'Text exceeds maximum length of 3000 characters'
            }
        });
    }

    // Simulate processing delay
    const processingTime = Math.random() * 1000 + 500; // 500-1500ms
    
    setTimeout(() => {
        const requestId = 'req_' + Math.random().toString(36).substr(2, 9);
        const audioFormat = output?.format || 'mp3';
        
        res.json({
            success: true,
            audio_url: `https://example-cdn.com/audio/${requestId}.${audioFormat}`,
            duration: Math.random() * 10 + 1, // 1-11 seconds
            cache_hit: Math.random() > 0.7, // 30% cache hit rate
            processing_time: processingTime,
            request_id: requestId,
            voice_used: {
                type: voice?.type || 'neural',
                gender: voice?.gender || 'female',
                quality: voice?.quality || 'high'
            },
            output_config: {
                format: audioFormat,
                delivery: output?.delivery || 'link',
                quality: output?.quality || '22kHz'
            }
        });
    }, 100); // Small delay to simulate processing
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({
        success: false,
        error: {
            code: 'NOT_FOUND',
            message: `Route ${req.method} ${req.originalUrl} not found`
        }
    });
});

// Error handler
app.use((err, req, res, next) => {
    console.error('Server error:', err);
    res.status(500).json({
        success: false,
        error: {
            code: 'INTERNAL_ERROR',
            message: 'Internal server error occurred'
        }
    });
});

// Start server
app.listen(PORT, () => {
    console.log(`🚀 TTS API Local Development Server running on http://localhost:${PORT}`);
    console.log(`📋 Available endpoints:`);
    console.log(`   GET  /health - Health check`);
    console.log(`   GET  /health/detailed - Detailed health check`);
    console.log(`   GET  /metrics - System metrics (requires API key)`);
    console.log(`   POST /synthesize - Text-to-speech synthesis (requires API key)`);
    console.log(`🔑 Valid API keys:`);
    console.log(`   tts-basic-key-123 (Basic plan)`);
    console.log(`   tts-premium-key-456 (Premium plan)`);
    console.log(`   tts-enterprise-key-789 (Enterprise plan)`);
});