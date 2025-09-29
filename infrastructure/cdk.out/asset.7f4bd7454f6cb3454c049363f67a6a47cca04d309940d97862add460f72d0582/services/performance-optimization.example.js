"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.demonstrateConcurrentProcessing = demonstrateConcurrentProcessing;
exports.demonstrateIntelligentCaching = demonstrateIntelligentCaching;
exports.demonstratePerformanceMonitoring = demonstratePerformanceMonitoring;
exports.runPerformanceOptimizationDemo = runPerformanceOptimizationDemo;
const concurrent_processor_1 = require("./concurrent-processor");
const intelligent_cache_1 = require("./intelligent-cache");
const cache_1 = require("./cache");
const metrics_1 = require("../monitoring/metrics");
async function demonstrateConcurrentProcessing() {
    console.log('=== Concurrent Processing Demo ===');
    const processor = new concurrent_processor_1.ConcurrentProcessor({
        s3Config: {
            bucketName: 'tts-audio-bucket',
            region: 'us-east-1'
        },
        enableCaching: true
    }, {
        maxConcurrentRequests: 5,
        maxQueueSize: 20,
        requestTimeoutMs: 30000
    });
    const requests = [
        {
            text: 'Hello, this is a test message.',
            voice: { type: 'neural', gender: 'female', quality: 'high', tone: 'friendly', emotion: 'neutral' },
            output: { format: 'mp3', delivery: 'link', quality: '22kHz' }
        },
        {
            text: 'Another test message for concurrent processing.',
            voice: { type: 'neural', gender: 'male', quality: 'high', tone: 'professional', emotion: 'neutral' },
            output: { format: 'mp3', delivery: 'link', quality: '22kHz' }
        },
        {
            text: 'Third message to demonstrate queuing.',
            voice: { type: 'standard', gender: 'female', quality: 'medium', tone: 'casual', emotion: 'happy' },
            output: { format: 'wav', delivery: 'stream', quality: '16kHz' }
        }
    ];
    try {
        console.log('Processing multiple requests concurrently...');
        const startTime = Date.now();
        const promises = requests.map((request, index) => processor.processRequest(request, `demo-${index}`));
        const results = await Promise.all(promises);
        const totalTime = Date.now() - startTime;
        console.log(`Processed ${results.length} requests in ${totalTime}ms`);
        const stats = processor.getStats();
        console.log('Processor Stats:', {
            totalProcessed: stats.totalProcessed,
            averageProcessingTime: stats.averageProcessingTime,
            resourceUtilization: stats.resourceUtilization
        });
    }
    catch (error) {
        console.error('Concurrent processing error:', error);
    }
    finally {
        await processor.cleanup();
    }
}
async function demonstrateIntelligentCaching() {
    console.log('\n=== Intelligent Caching Demo ===');
    const cacheService = new cache_1.CacheService();
    const metricsCollector = new metrics_1.MetricsCollector();
    const intelligentCache = new intelligent_cache_1.IntelligentCache(cacheService, metricsCollector, {
        enableIntelligentTTL: true,
        enablePredictiveCaching: true,
        maxMemoryUsageMB: 256,
        cleanupIntervalMs: 60000
    });
    const sampleRequest = {
        text: 'This is a cached message.',
        voice: { type: 'neural', gender: 'female', quality: 'high', tone: 'friendly', emotion: 'neutral' },
        output: { format: 'mp3', delivery: 'link', quality: '22kHz' }
    };
    const sampleCacheEntry = {
        audioUrl: 'https://example.com/cached-audio.mp3',
        duration: 3.5,
        format: 'mp3',
        createdAt: new Date(),
        lastAccessed: new Date(),
        accessCount: 1
    };
    try {
        console.log('Testing cache miss...');
        let result = await intelligentCache.get(sampleRequest, 'demo-cache-1');
        console.log('Cache miss result:', result === null ? 'MISS' : 'HIT');
        console.log('Setting cache entry...');
        await intelligentCache.set(sampleRequest, sampleCacheEntry, undefined, 'demo-cache-1');
        console.log('Testing cache hit...');
        result = await intelligentCache.get(sampleRequest, 'demo-cache-2');
        console.log('Cache hit result:', result ? 'HIT' : 'MISS');
        console.log('Simulating popular content access...');
        for (let i = 0; i < 7; i++) {
            await intelligentCache.get(sampleRequest, `demo-popular-${i}`);
        }
        const stats = intelligentCache.getStats();
        console.log('Cache Stats:', {
            hitRate: (stats.hitRate * 100).toFixed(2) + '%',
            totalRequests: stats.totalRequests,
            totalHits: stats.totalHits,
            totalMisses: stats.totalMisses
        });
        const detailedInfo = intelligentCache.getDetailedInfo();
        console.log('Popular Keys Count:', detailedInfo.popularKeys.length);
        console.log('Access Pattern Count:', detailedInfo.accessPatternCount);
    }
    catch (error) {
        console.error('Intelligent caching error:', error);
    }
    finally {
        await intelligentCache.cleanup();
        await cacheService.disconnect();
        await metricsCollector.cleanup();
    }
}
async function demonstratePerformanceMonitoring() {
    console.log('\n=== Performance Monitoring Demo ===');
    const metricsCollector = new metrics_1.MetricsCollector({
        namespace: 'TTS/Performance',
        enableCloudWatch: false,
        flushIntervalMs: 5000
    });
    try {
        console.log('Recording performance metrics...');
        await metricsCollector.recordMetric('RequestLatency', 150, 'Milliseconds', {
            Operation: 'TTS_Processing',
            VoiceType: 'Neural'
        }, 'demo-perf-1');
        await metricsCollector.recordMetric('CacheHitRate', 85.5, 'Percent', {
            CacheType: 'Intelligent'
        }, 'demo-perf-2');
        await metricsCollector.recordThroughputMetrics(25.5, 3, 2);
        await metricsCollector.recordErrorMetrics({
            errorCode: 'DEMO_ERROR',
            errorType: 'ValidationError',
            count: 1,
            service: 'PerformanceDemo',
            timestamp: new Date()
        });
        console.log('Metrics recorded successfully');
        console.log('Buffer size:', metricsCollector.getBufferSize());
    }
    catch (error) {
        console.error('Performance monitoring error:', error);
    }
    finally {
        await metricsCollector.cleanup();
    }
}
async function runPerformanceOptimizationDemo() {
    console.log('🚀 Performance Optimization Features Demo\n');
    try {
        await demonstrateConcurrentProcessing();
        await demonstrateIntelligentCaching();
        await demonstratePerformanceMonitoring();
        console.log('\n✅ Performance optimization demo completed successfully!');
    }
    catch (error) {
        console.error('❌ Demo failed:', error);
    }
}
if (require.main === module) {
    runPerformanceOptimizationDemo().catch(console.error);
}
//# sourceMappingURL=performance-optimization.example.js.map