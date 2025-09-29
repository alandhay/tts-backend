"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createTTSPipeline = exports.TTSPipeline = void 0;
const polly_1 = require("./polly");
const s3_storage_1 = require("./s3-storage");
const cache_1 = require("./cache");
const validator_1 = require("../validation/validator");
class TTSPipeline {
    constructor(config) {
        this.config = {
            enableCaching: true,
            enableS3Storage: true,
            ...config,
        };
        this.pollyService = new polly_1.PollyService();
        this.s3Service = new s3_storage_1.S3StorageService(this.config.s3Config);
        this.cacheService = new cache_1.CacheService(this.config.redisUrl);
    }
    async process(request, requestId) {
        const metrics = {
            startTime: Date.now(),
            cacheHit: false,
            totalTime: 0,
        };
        try {
            const validation = (0, validator_1.validateTTSRequest)(request);
            if (!validation.isValid) {
                return this.createErrorResponse('VALIDATION_ERROR', 'Invalid request parameters', validation.errors, requestId);
            }
            let cacheEntry = null;
            if (this.config.enableCaching) {
                const cacheStartTime = Date.now();
                cacheEntry = await this.checkCache(request);
                metrics.cacheCheckTime = Date.now() - cacheStartTime;
                if (cacheEntry) {
                    metrics.cacheHit = true;
                    metrics.totalTime = Date.now() - metrics.startTime;
                    return this.createSuccessResponse(cacheEntry.audioUrl, cacheEntry.duration, true, metrics.totalTime, requestId);
                }
            }
            const pollyStartTime = Date.now();
            const synthesisResult = await this.synthesizeSpeech(request);
            metrics.pollyTime = Date.now() - pollyStartTime;
            let audioUrl;
            if (this.config.enableS3Storage) {
                const s3StartTime = Date.now();
                const uploadResult = await this.storeAudioFile(request, synthesisResult);
                metrics.s3UploadTime = Date.now() - s3StartTime;
                audioUrl = this.generateFinalUrl(uploadResult.key);
            }
            else {
                audioUrl = await this.handleDirectDelivery(synthesisResult, request);
            }
            if (this.config.enableCaching && audioUrl) {
                await this.updateCache(request, audioUrl, synthesisResult.duration || 0);
            }
            metrics.totalTime = Date.now() - metrics.startTime;
            return this.createSuccessResponse(audioUrl, synthesisResult.duration || 0, false, metrics.totalTime, requestId);
        }
        catch (error) {
            metrics.totalTime = Date.now() - metrics.startTime;
            console.error('TTS Pipeline error:', error, { metrics, requestId });
            return this.createErrorResponse('PROCESSING_ERROR', error instanceof Error ? error.message : 'Unknown processing error', { metrics }, requestId);
        }
    }
    async checkCache(request) {
        try {
            return await this.cacheService.get(request);
        }
        catch (error) {
            console.warn('Cache check failed, proceeding without cache:', error);
            return null;
        }
    }
    async synthesizeSpeech(request) {
        try {
            return await this.pollyService.synthesizeSpeech(request);
        }
        catch (error) {
            console.error('Polly synthesis failed:', error);
            throw new Error(`Speech synthesis failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }
    async storeAudioFile(request, synthesisResult) {
        try {
            const audioBuffer = Buffer.from(synthesisResult.audioStream);
            return await this.s3Service.uploadAudioFile(audioBuffer, request.text, request.voice, request.output.format, synthesisResult.duration);
        }
        catch (error) {
            console.error('S3 upload failed:', error);
            throw new Error(`Audio storage failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }
    async handleDirectDelivery(synthesisResult, request) {
        if (request.output.delivery === 'stream') {
            return 'data:' + synthesisResult.contentType + ';base64,' +
                Buffer.from(synthesisResult.audioStream).toString('base64');
        }
        throw new Error('Direct link delivery requires S3 storage to be enabled');
    }
    async updateCache(request, audioUrl, duration) {
        try {
            const cacheEntry = {
                audioUrl,
                duration,
                format: request.output.format,
                createdAt: new Date(),
                accessCount: 0,
                lastAccessed: new Date(),
            };
            await this.cacheService.set(request, cacheEntry);
        }
        catch (error) {
            console.warn('Cache update failed:', error);
        }
    }
    generateFinalUrl(s3Key) {
        if (this.config.cloudFrontDomain) {
            return this.s3Service.generateCloudFrontUrl(s3Key, this.config.cloudFrontDomain);
        }
        return `https://${this.config.s3Config.bucketName}.s3.${this.config.s3Config.region}.amazonaws.com/${s3Key}`;
    }
    createSuccessResponse(audioUrl, duration, cacheHit, processingTime, requestId) {
        return {
            success: true,
            audio_url: audioUrl,
            duration,
            cache_hit: cacheHit,
            processing_time: processingTime,
            request_id: requestId,
        };
    }
    createErrorResponse(code, message, details, requestId) {
        return {
            success: false,
            error: {
                code,
                message,
                details,
            },
            request_id: requestId,
        };
    }
    async getHealthStatus() {
        const results = await Promise.allSettled([
            this.pollyService.getHealthStatus(),
            this.checkS3Health(),
            this.checkCacheHealth(),
        ]);
        const pollyHealthy = results[0].status === 'fulfilled' && results[0].value.healthy;
        const s3Healthy = results[1].status === 'fulfilled' && results[1].value;
        const cacheHealthy = results[2].status === 'fulfilled' && results[2].value;
        return {
            healthy: pollyHealthy && s3Healthy && cacheHealthy,
            services: {
                polly: pollyHealthy,
                s3: s3Healthy,
                cache: cacheHealthy,
            },
            lastCheck: new Date(),
        };
    }
    async checkS3Health() {
        try {
            await this.s3Service.fileExists('health-check-dummy-key');
            return true;
        }
        catch (error) {
            console.error('S3 health check failed:', error);
            return false;
        }
    }
    async checkCacheHealth() {
        try {
            return this.cacheService.isAvailable();
        }
        catch (error) {
            console.error('Cache health check failed:', error);
            return false;
        }
    }
    async getMetrics() {
        const cacheStats = await this.cacheService.getStats();
        return {
            cache: cacheStats,
            s3: {
                bucket: this.s3Service.getBucketName(),
                region: this.s3Service.getRegion(),
            },
            polly: {
                region: this.pollyService.getConfig().region,
            },
        };
    }
    async cleanup() {
        await this.cacheService.disconnect();
    }
}
exports.TTSPipeline = TTSPipeline;
const createTTSPipeline = (config) => {
    return new TTSPipeline(config);
};
exports.createTTSPipeline = createTTSPipeline;
//# sourceMappingURL=tts-pipeline.js.map