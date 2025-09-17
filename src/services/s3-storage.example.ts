/**
 * Example usage of S3StorageService
 * This file demonstrates how to use the S3 storage service for TTS audio files
 */

import { S3StorageService, S3StorageConfig } from './s3-storage';

// Example configuration
const config: S3StorageConfig = {
  bucketName: 'my-tts-audio-bucket',
  region: 'us-east-1',
  accessKeyId: process.env.AWS_ACCESS_KEY_ID,
  secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  urlExpirationSeconds: 3600, // 1 hour
};

// Initialize the service
const s3Storage = new S3StorageService(config);

async function exampleUsage() {
  try {
    // Example: Upload an audio file
    const audioBuffer = Buffer.from('fake audio data'); // In real usage, this would be actual audio data
    const text = 'Hello, this is a test message for text-to-speech conversion.';
    const voiceParams = {
      type: 'neural' as const,
      gender: 'female' as const,
      quality: 'high' as const,
      tone: 'friendly' as const,
      emotion: 'happy' as const,
    };
    const format = 'mp3';
    const duration = 3.2; // seconds

    console.log('Uploading audio file...');
    const uploadResult = await s3Storage.uploadAudioFile(
      audioBuffer,
      text,
      voiceParams,
      format,
      duration
    );

    console.log('Upload successful:', {
      key: uploadResult.key,
      url: uploadResult.url,
      bucket: uploadResult.bucket,
      duration: uploadResult.metadata.duration,
    });

    // Example: Retrieve the same file
    console.log('Retrieving audio file...');
    const retrieveResult = await s3Storage.retrieveAudioFile(uploadResult.key);
    
    if (retrieveResult.exists) {
      console.log('File retrieved successfully:', {
        url: retrieveResult.url,
        originalText: retrieveResult.metadata.originalText,
        format: retrieveResult.metadata.format,
      });
    }

    // Example: Check if file exists
    const exists = await s3Storage.fileExists(uploadResult.key);
    console.log('File exists:', exists);

    // Example: Generate cache key for lookup
    const cacheKey = s3Storage.generateCacheKey(text, voiceParams, format);
    console.log('Cache key:', cacheKey);

    // Example: Get CloudFront URL
    const cloudFrontUrl = s3Storage.generateCloudFrontUrl(
      uploadResult.key,
      'd123456789.cloudfront.net'
    );
    console.log('CloudFront URL:', cloudFrontUrl);

    // Example: Configure bucket lifecycle (run once during setup)
    console.log('Configuring bucket lifecycle...');
    await s3Storage.configureBucketLifecycle();
    console.log('Lifecycle configuration applied successfully');

    // Example: Clean up - delete the file
    console.log('Deleting audio file...');
    await s3Storage.deleteAudioFile(uploadResult.key);
    console.log('File deleted successfully');

  } catch (error) {
    console.error('Error in S3 operations:', error);
  }
}

// Example: Error handling patterns
async function errorHandlingExample() {
  try {
    // This will fail if the file doesn't exist
    const result = await s3Storage.retrieveAudioFile('non-existent-key');
    console.log('File exists:', result.exists); // Will be false
  } catch (error) {
    console.error('Unexpected error:', error);
  }

  try {
    // This will fail if bucket doesn't exist or no permissions
    const audioBuffer = Buffer.from('test');
    await s3Storage.uploadAudioFile(audioBuffer, 'test', {}, 'mp3');
  } catch (error) {
    console.error('Upload failed:', error);
    // Handle upload failure (retry, fallback, etc.)
  }
}

// Export for use in other modules
export { exampleUsage, errorHandlingExample };

// Uncomment to run examples
// exampleUsage();
// errorHandlingExample();