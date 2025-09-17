/**
 * Core TTS Processing Pipeline
 * Orchestrates the entire workflow from request to response
 */

import { TTSRequest, TTSResponse, CacheEntry } from '../types';
import { PollyService, PollySynthesisResult } from './polly';
import { S3StorageService, UploadResult } from './s3-storage';
import { CacheService } from './cache';
import { validateTTSRequest } from '../validation/validator';

export interface TTSPipelineConfig {
  s3Config: {
    bucketName: string;
    region: string;
    accessKeyId?: string;
    secretAccessKey?: string;
  };
  redisUrl?: string;
  enableCaching?: boolean;
  enableS3Storage?: boolean;
  cloudFrontDomain?: string;
}

export interface ProcessingMetrics {
  startTime: number;
  cacheCheckTime?: number;
  pollyTime?: number;
  s3UploadTime?: number;
  totalTime: number;
  cacheHit: boolean;
}

/**
 * Main TTS processing pipeline that orchestrates the entire workflow
 */
export class TTSPipeline {
  private pollyService: PollyService;
  private s3Service: S3StorageService;
  private cacheService: CacheService;
  private config: TTSPipelineConfig;

  constructor(config: TTSPipelineConfig) {
    this.config = {
      enableCaching: true,
      enableS3Storage: true,
      ...config,
    };

    // Initialize services
    this.pollyService = new PollyService();
    this.s3Service = new S3StorageService(this.config.s3Config);
    this.cacheService = new CacheService(this.config.redisUrl);
  }

  /**
   * Main processing function that orchestrates the entire workflow
   */
  async process(request: TTSRequest, requestId?: string): Promise<TTSResponse> {
    const metrics: ProcessingMetrics = {
      startTime: Date.now(),
      cacheHit: false,
      totalTime: 0,
    };

    try {
      // Step 1: Validate input
      const validation = validateTTSRequest(request);
      if (!validation.isValid) {
        return this.createErrorResponse(
          'VALIDATION_ERROR',
          'Invalid request parameters',
          validation.errors,
          requestId
        );
      }

      // Step 2: Check cache first
      let cacheEntry: CacheEntry | null = null;
      if (this.config.enableCaching) {
        const cacheStartTime = Date.now();
        cacheEntry = await this.checkCache(request);
        metrics.cacheCheckTime = Date.now() - cacheStartTime;

        if (cacheEntry) {
          metrics.cacheHit = true;
          metrics.totalTime = Date.now() - metrics.startTime;
          
          return this.createSuccessResponse(
            cacheEntry.audioUrl,
            cacheEntry.duration,
            true,
            metrics.totalTime,
            requestId
          );
        }
      }

      // Step 3: Synthesize speech with Polly
      const pollyStartTime = Date.now();
      const synthesisResult = await this.synthesizeSpeech(request);
      metrics.pollyTime = Date.now() - pollyStartTime;

      // Step 4: Store audio file (if enabled)
      let audioUrl: string;
      if (this.config.enableS3Storage) {
        const s3StartTime = Date.now();
        const uploadResult = await this.storeAudioFile(request, synthesisResult);
        metrics.s3UploadTime = Date.now() - s3StartTime;
        audioUrl = this.generateFinalUrl(uploadResult.key);
      } else {
        // For streaming or direct delivery, we'd handle differently
        audioUrl = await this.handleDirectDelivery(synthesisResult, request);
      }

      // Step 5: Update cache with new entry
      if (this.config.enableCaching && audioUrl) {
        await this.updateCache(request, audioUrl, synthesisResult.duration || 0);
      }

      metrics.totalTime = Date.now() - metrics.startTime;

      return this.createSuccessResponse(
        audioUrl,
        synthesisResult.duration || 0,
        false,
        metrics.totalTime,
        requestId
      );

    } catch (error) {
      metrics.totalTime = Date.now() - metrics.startTime;
      console.error('TTS Pipeline error:', error, { metrics, requestId });

      return this.createErrorResponse(
        'PROCESSING_ERROR',
        error instanceof Error ? error.message : 'Unknown processing error',
        { metrics },
        requestId
      );
    }
  }

  /**
   * Check cache for existing audio
   */
  private async checkCache(request: TTSRequest): Promise<CacheEntry | null> {
    try {
      return await this.cacheService.get(request);
    } catch (error) {
      console.warn('Cache check failed, proceeding without cache:', error);
      return null;
    }
  }

  /**
   * Synthesize speech using Polly service
   */
  private async synthesizeSpeech(request: TTSRequest): Promise<PollySynthesisResult> {
    try {
      return await this.pollyService.synthesizeSpeech(request);
    } catch (error) {
      console.error('Polly synthesis failed:', error);
      throw new Error(`Speech synthesis failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Store audio file in S3
   */
  private async storeAudioFile(
    request: TTSRequest,
    synthesisResult: PollySynthesisResult
  ): Promise<UploadResult> {
    try {
      const audioBuffer = Buffer.from(synthesisResult.audioStream);
      
      return await this.s3Service.uploadAudioFile(
        audioBuffer,
        request.text,
        request.voice,
        request.output.format,
        synthesisResult.duration
      );
    } catch (error) {
      console.error('S3 upload failed:', error);
      throw new Error(`Audio storage failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Handle direct delivery for streaming or immediate response
   */
  private async handleDirectDelivery(
    synthesisResult: PollySynthesisResult,
    request: TTSRequest
  ): Promise<string> {
    if (request.output.delivery === 'stream') {
      // For streaming, we'd typically return a streaming endpoint
      // This is a simplified implementation
      return 'data:' + synthesisResult.contentType + ';base64,' + 
             Buffer.from(synthesisResult.audioStream).toString('base64');
    }
    
    // For link delivery without S3, we'd need a temporary storage solution
    throw new Error('Direct link delivery requires S3 storage to be enabled');
  }

  /**
   * Update cache with new audio entry
   */
  private async updateCache(
    request: TTSRequest,
    audioUrl: string,
    duration: number
  ): Promise<void> {
    try {
      const cacheEntry: CacheEntry = {
        audioUrl,
        duration,
        format: request.output.format,
        createdAt: new Date(),
        accessCount: 0,
        lastAccessed: new Date(),
      };

      await this.cacheService.set(request, cacheEntry);
    } catch (error) {
      console.warn('Cache update failed:', error);
      // Don't throw - cache failures shouldn't break the main flow
    }
  }

  /**
   * Generate final URL for audio access
   */
  private generateFinalUrl(s3Key: string): string {
    if (this.config.cloudFrontDomain) {
      return this.s3Service.generateCloudFrontUrl(s3Key, this.config.cloudFrontDomain);
    }
    
    return `https://${this.config.s3Config.bucketName}.s3.${this.config.s3Config.region}.amazonaws.com/${s3Key}`;
  }

  /**
   * Create success response
   */
  private createSuccessResponse(
    audioUrl: string,
    duration: number,
    cacheHit: boolean,
    processingTime: number,
    requestId?: string
  ): TTSResponse {
    return {
      success: true,
      audio_url: audioUrl,
      duration,
      cache_hit: cacheHit,
      processing_time: processingTime,
      request_id: requestId,
    };
  }

  /**
   * Create error response
   */
  private createErrorResponse(
    code: string,
    message: string,
    details?: any,
    requestId?: string
  ): TTSResponse {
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

  /**
   * Get pipeline health status
   */
  async getHealthStatus(): Promise<{
    healthy: boolean;
    services: {
      polly: boolean;
      s3: boolean;
      cache: boolean;
    };
    lastCheck: Date;
  }> {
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

  /**
   * Check S3 service health
   */
  private async checkS3Health(): Promise<boolean> {
    try {
      // Simple health check - try to list bucket
      await this.s3Service.fileExists('health-check-dummy-key');
      return true;
    } catch (error) {
      console.error('S3 health check failed:', error);
      return false;
    }
  }

  /**
   * Check cache service health
   */
  private async checkCacheHealth(): Promise<boolean> {
    try {
      return this.cacheService.isAvailable();
    } catch (error) {
      console.error('Cache health check failed:', error);
      return false;
    }
  }

  /**
   * Get processing metrics and statistics
   */
  async getMetrics(): Promise<{
    cache: { keys: number; memory: string } | null;
    s3: { bucket: string; region: string };
    polly: { region: string };
  }> {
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

  /**
   * Cleanup resources
   */
  async cleanup(): Promise<void> {
    await this.cacheService.disconnect();
  }
}

// Export factory function for easy instantiation
export const createTTSPipeline = (config: TTSPipelineConfig): TTSPipeline => {
  return new TTSPipeline(config);
};