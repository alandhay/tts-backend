/**
 * Audio Delivery Service
 * Handles both link and stream delivery modes for TTS audio
 */

import { Readable } from 'stream';

export interface DeliveryOptions {
  format: 'mp3' | 'wav' | 'ogg';
  delivery: 'link' | 'stream';
  quality: '8kHz' | '16kHz' | '22kHz' | '44kHz';
  compression?: 'low' | 'medium' | 'high';
}

export interface AudioFile {
  buffer: Buffer;
  contentType: string;
  size: number;
  duration?: number;
}

export interface DeliveryResult {
  success: boolean;
  deliveryType: 'link' | 'stream';
  url?: string;
  stream?: Readable;
  contentType: string;
  size: number;
  duration?: number;
  compressed?: boolean;
  error?: string;
}

export interface CloudFrontConfig {
  domain: string;
  keyPairId?: string;
  privateKey?: string;
  ttl?: number; // Time to live in seconds
}

/**
 * Audio Delivery Service for handling different delivery modes
 */
export class DeliveryService {
  private cloudFrontConfig?: CloudFrontConfig;

  constructor(cloudFrontConfig?: CloudFrontConfig) {
    this.cloudFrontConfig = cloudFrontConfig;
  }

  /**
   * Deliver audio based on the specified delivery mode
   */
  async deliverAudio(
    audioFile: AudioFile,
    s3Key: string,
    s3BucketName: string,
    options: DeliveryOptions
  ): Promise<DeliveryResult> {
    try {
      // Apply compression if requested
      let processedAudio = audioFile;
      if (options.compression) {
        processedAudio = await this.compressAudio(audioFile, options.compression);
      }

      if (options.delivery === 'stream') {
        return await this.deliverStream(processedAudio, options);
      } else {
        return await this.deliverLink(processedAudio, s3Key, s3BucketName, options);
      }
    } catch (error) {
      return {
        success: false,
        deliveryType: options.delivery,
        contentType: this.getContentType(options.format),
        size: audioFile.size,
        error: error instanceof Error ? error.message : 'Unknown delivery error',
      };
    }
  }

  /**
   * Deliver audio as a direct stream
   */
  private async deliverStream(
    audioFile: AudioFile,
    options: DeliveryOptions
  ): Promise<DeliveryResult> {
    try {
      // Create a readable stream from the audio buffer
      const stream = new Readable({
        read() {
          // Push the entire buffer at once for simplicity
          this.push(audioFile.buffer);
          this.push(null); // End the stream
        },
      });

      return {
        success: true,
        deliveryType: 'stream',
        stream,
        contentType: this.getContentType(options.format),
        size: audioFile.size,
        duration: audioFile.duration,
        compressed: !!options.compression,
      };
    } catch (error) {
      throw new Error(`Stream delivery failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Deliver audio as a downloadable link
   */
  private async deliverLink(
    audioFile: AudioFile,
    s3Key: string,
    s3BucketName: string,
    options: DeliveryOptions
  ): Promise<DeliveryResult> {
    try {
      let url: string;

      if (this.cloudFrontConfig) {
        // Generate CloudFront URL for better performance and caching
        url = this.generateCloudFrontUrl(s3Key, this.cloudFrontConfig);
      } else {
        // Generate direct S3 URL
        url = this.generateS3Url(s3Key, s3BucketName);
      }

      return {
        success: true,
        deliveryType: 'link',
        url,
        contentType: this.getContentType(options.format),
        size: audioFile.size,
        duration: audioFile.duration,
        compressed: !!options.compression,
      };
    } catch (error) {
      throw new Error(`Link delivery failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Generate CloudFront URL for cached file access
   */
  generateCloudFrontUrl(s3Key: string, config: CloudFrontConfig): string {
    const baseUrl = `https://${config.domain}/${s3Key}`;
    
    // If we have signing credentials, generate a signed URL
    if (config.keyPairId && config.privateKey) {
      return this.generateSignedCloudFrontUrl(baseUrl, config);
    }
    
    // Return public CloudFront URL
    return baseUrl;
  }

  /**
   * Generate signed CloudFront URL (simplified implementation)
   */
  private generateSignedCloudFrontUrl(baseUrl: string, config: CloudFrontConfig): string {
    // In a real implementation, this would use AWS SDK to generate signed URLs
    // For now, we'll return the base URL with query parameters
    const ttl = config.ttl || 3600; // Default 1 hour
    const expires = Math.floor(Date.now() / 1000) + ttl;
    
    return `${baseUrl}?Expires=${expires}&Key-Pair-Id=${config.keyPairId}&Signature=PLACEHOLDER`;
  }

  /**
   * Generate direct S3 URL
   */
  private generateS3Url(s3Key: string, bucketName: string): string {
    // Use the AWS region from environment or default to us-east-1
    const region = process.env.AWS_REGION || 'us-east-1';
    const encodedKey = encodeURIComponent(s3Key);
    return `https://${bucketName}.s3.${region}.amazonaws.com/${encodedKey}`;
  }

  /**
   * Compress audio based on compression level
   */
  private async compressAudio(audioFile: AudioFile, compressionLevel: 'low' | 'medium' | 'high'): Promise<AudioFile> {
    // This is a simplified compression simulation
    // In a real implementation, you would use audio processing libraries like FFmpeg
    
    const compressionRatios = {
      low: 0.9,    // 10% compression
      medium: 0.7, // 30% compression
      high: 0.5,   // 50% compression
    };

    const ratio = compressionRatios[compressionLevel];
    const compressedSize = Math.round(audioFile.size * ratio);
    
    // Simulate compression by truncating the buffer (not real compression)
    const compressedBuffer = audioFile.buffer.slice(0, compressedSize);

    return {
      buffer: compressedBuffer,
      contentType: audioFile.contentType,
      size: compressedSize,
      duration: audioFile.duration,
    };
  }

  /**
   * Get content type based on audio format
   */
  private getContentType(format: string): string {
    const contentTypes = {
      mp3: 'audio/mpeg',
      wav: 'audio/wav',
      ogg: 'audio/ogg',
    };

    return contentTypes[format as keyof typeof contentTypes] || 'audio/mpeg';
  }

  /**
   * Validate delivery options
   */
  validateDeliveryOptions(options: DeliveryOptions): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];

    // Validate format
    if (!['mp3', 'wav', 'ogg'].includes(options.format)) {
      errors.push(`Invalid format: ${options.format}`);
    }

    // Validate delivery mode
    if (!['link', 'stream'].includes(options.delivery)) {
      errors.push(`Invalid delivery mode: ${options.delivery}`);
    }

    // Validate quality
    if (!['8kHz', '16kHz', '22kHz', '44kHz'].includes(options.quality)) {
      errors.push(`Invalid quality: ${options.quality}`);
    }

    // Validate compression if provided
    if (options.compression && !['low', 'medium', 'high'].includes(options.compression)) {
      errors.push(`Invalid compression level: ${options.compression}`);
    }

    return {
      isValid: errors.length === 0,
      errors,
    };
  }

  /**
   * Get optimal compression level based on quality and delivery mode
   */
  getOptimalCompression(options: DeliveryOptions): 'low' | 'medium' | 'high' | undefined {
    // For streaming, use higher compression to reduce bandwidth
    if (options.delivery === 'stream') {
      switch (options.quality) {
        case '8kHz':
          return 'high';
        case '16kHz':
          return 'medium';
        case '22kHz':
        case '44kHz':
          return 'low';
      }
    }

    // For links, compression is optional (files are cached)
    return undefined;
  }

  /**
   * Estimate delivery time based on file size and delivery mode
   */
  estimateDeliveryTime(_audioFile: AudioFile, options: DeliveryOptions): number {
    // Base time for processing
    let estimatedTime = 100; // 100ms base processing time

    if (options.delivery === 'stream') {
      // Streaming has minimal delay
      estimatedTime += 50;
    } else {
      // Link generation is very fast
      estimatedTime += 10;
    }

    // Add compression time if needed
    if (options.compression) {
      const compressionTime = {
        low: 50,
        medium: 100,
        high: 200,
      };
      estimatedTime += compressionTime[options.compression];
    }

    return estimatedTime;
  }

  /**
   * Get delivery statistics
   */
  getDeliveryStats(): {
    supportedFormats: string[];
    supportedDeliveryModes: string[];
    supportedQualities: string[];
    compressionLevels: string[];
    cloudFrontEnabled: boolean;
  } {
    return {
      supportedFormats: ['mp3', 'wav', 'ogg'],
      supportedDeliveryModes: ['link', 'stream'],
      supportedQualities: ['8kHz', '16kHz', '22kHz', '44kHz'],
      compressionLevels: ['low', 'medium', 'high'],
      cloudFrontEnabled: !!this.cloudFrontConfig,
    };
  }
}

// Export factory function
export const createDeliveryService = (cloudFrontConfig?: CloudFrontConfig): DeliveryService => {
  return new DeliveryService(cloudFrontConfig);
};