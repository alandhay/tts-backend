"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.demonstrateTTSPipeline = demonstrateTTSPipeline;
exports.demonstrateHealthCheck = demonstrateHealthCheck;
exports.demonstrateMetrics = demonstrateMetrics;
exports.demonstrateStreamingMode = demonstrateStreamingMode;
exports.demonstrateCacheHit = demonstrateCacheHit;
exports.runAllDemos = runAllDemos;
const tts_pipeline_1 = require("./tts-pipeline");
const config = {
    s3Config: {
        bucketName: 'my-tts-audio-bucket',
        region: 'us-east-1',
    },
    redisUrl: 'redis://localhost:6379',
    enableCaching: true,
    enableS3Storage: true,
    cloudFrontDomain: 'cdn.example.com',
};
const pipeline = new tts_pipeline_1.TTSPipeline(config);
const request = {
    text: 'Hello! This is a demonstration of our text-to-speech service. The voice sounds natural and expressive.',
    voice: {
        type: 'neural',
        gender: 'female',
        quality: 'high',
        tone: 'friendly',
        emotion: 'happy',
    },
    output: {
        format: 'mp3',
        delivery: 'link',
        quality: '22kHz',
    },
};
async function demonstrateTTSPipeline() {
    try {
        console.log('🎤 Starting TTS processing...');
        console.log('Request:', JSON.stringify(request, null, 2));
        const result = await pipeline.process(request, 'demo-request-123');
        if (result.success) {
            console.log('✅ TTS processing successful!');
            console.log(`🔗 Audio URL: ${result.audio_url}`);
            console.log(`⏱️  Duration: ${result.duration} seconds`);
            console.log(`💾 Cache hit: ${result.cache_hit ? 'Yes' : 'No'}`);
            console.log(`🚀 Processing time: ${result.processing_time}ms`);
        }
        else {
            console.error('❌ TTS processing failed:');
            console.error(`Error: ${result.error?.message}`);
            console.error(`Code: ${result.error?.code}`);
            if (result.error?.details) {
                console.error('Details:', result.error.details);
            }
        }
    }
    catch (error) {
        console.error('💥 Unexpected error:', error);
    }
}
async function demonstrateHealthCheck() {
    try {
        console.log('\n🏥 Checking pipeline health...');
        const health = await pipeline.getHealthStatus();
        console.log(`Overall health: ${health.healthy ? '✅ Healthy' : '❌ Unhealthy'}`);
        console.log('Service status:');
        console.log(`  - Polly: ${health.services.polly ? '✅' : '❌'}`);
        console.log(`  - S3: ${health.services.s3 ? '✅' : '❌'}`);
        console.log(`  - Cache: ${health.services.cache ? '✅' : '❌'}`);
        console.log(`Last check: ${health.lastCheck.toISOString()}`);
    }
    catch (error) {
        console.error('💥 Health check failed:', error);
    }
}
async function demonstrateMetrics() {
    try {
        console.log('\n📊 Getting pipeline metrics...');
        const metrics = await pipeline.getMetrics();
        console.log('Cache metrics:');
        if (metrics.cache) {
            console.log(`  - Keys: ${metrics.cache.keys}`);
            console.log(`  - Memory usage: ${metrics.cache.memory}`);
        }
        else {
            console.log('  - Cache unavailable');
        }
        console.log('S3 configuration:');
        console.log(`  - Bucket: ${metrics.s3.bucket}`);
        console.log(`  - Region: ${metrics.s3.region}`);
        console.log('Polly configuration:');
        console.log(`  - Region: ${metrics.polly.region}`);
    }
    catch (error) {
        console.error('💥 Metrics retrieval failed:', error);
    }
}
async function demonstrateStreamingMode() {
    try {
        console.log('\n🌊 Demonstrating streaming mode...');
        const streamingRequest = {
            ...request,
            output: {
                ...request.output,
                delivery: 'stream',
            },
        };
        const streamingPipeline = new tts_pipeline_1.TTSPipeline({
            ...config,
            enableS3Storage: false,
        });
        const result = await streamingPipeline.process(streamingRequest, 'streaming-demo-123');
        if (result.success) {
            console.log('✅ Streaming TTS successful!');
            console.log(`📡 Audio data: ${result.audio_url?.substring(0, 50)}...`);
            console.log(`⏱️  Duration: ${result.duration} seconds`);
            console.log(`🚀 Processing time: ${result.processing_time}ms`);
        }
        else {
            console.error('❌ Streaming TTS failed:', result.error?.message);
        }
        await streamingPipeline.cleanup();
    }
    catch (error) {
        console.error('💥 Streaming demo failed:', error);
    }
}
async function demonstrateCacheHit() {
    try {
        console.log('\n💾 Demonstrating cache functionality...');
        console.log('Making first request (should be cache miss)...');
        const firstResult = await pipeline.process(request, 'cache-demo-1');
        if (firstResult.success) {
            console.log(`First request - Cache hit: ${firstResult.cache_hit}, Time: ${firstResult.processing_time}ms`);
        }
        console.log('Making identical request (should be cache hit)...');
        const secondResult = await pipeline.process(request, 'cache-demo-2');
        if (secondResult.success) {
            console.log(`Second request - Cache hit: ${secondResult.cache_hit}, Time: ${secondResult.processing_time}ms`);
            if (secondResult.cache_hit && firstResult.success) {
                const speedup = (firstResult.processing_time || 0) / (secondResult.processing_time || 1);
                console.log(`🚀 Cache provided ${speedup.toFixed(1)}x speedup!`);
            }
        }
    }
    catch (error) {
        console.error('💥 Cache demo failed:', error);
    }
}
async function runAllDemos() {
    console.log('🎯 TTS Pipeline Demo\n');
    await demonstrateTTSPipeline();
    await demonstrateHealthCheck();
    await demonstrateMetrics();
    await demonstrateStreamingMode();
    await demonstrateCacheHit();
    await pipeline.cleanup();
    console.log('\n✨ Demo completed!');
}
if (require.main === module) {
    runAllDemos().catch(console.error);
}
//# sourceMappingURL=tts-pipeline.example.js.map