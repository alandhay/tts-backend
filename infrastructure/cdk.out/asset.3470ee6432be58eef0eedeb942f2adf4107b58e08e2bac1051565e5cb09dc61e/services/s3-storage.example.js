"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.exampleUsage = exampleUsage;
exports.errorHandlingExample = errorHandlingExample;
const s3_storage_1 = require("./s3-storage");
const config = {
    bucketName: 'my-tts-audio-bucket',
    region: 'us-east-1',
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    urlExpirationSeconds: 3600,
};
const s3Storage = new s3_storage_1.S3StorageService(config);
async function exampleUsage() {
    try {
        const audioBuffer = Buffer.from('fake audio data');
        const text = 'Hello, this is a test message for text-to-speech conversion.';
        const voiceParams = {
            type: 'neural',
            gender: 'female',
            quality: 'high',
            tone: 'friendly',
            emotion: 'happy',
        };
        const format = 'mp3';
        const duration = 3.2;
        console.log('Uploading audio file...');
        const uploadResult = await s3Storage.uploadAudioFile(audioBuffer, text, voiceParams, format, duration);
        console.log('Upload successful:', {
            key: uploadResult.key,
            url: uploadResult.url,
            bucket: uploadResult.bucket,
            duration: uploadResult.metadata.duration,
        });
        console.log('Retrieving audio file...');
        const retrieveResult = await s3Storage.retrieveAudioFile(uploadResult.key);
        if (retrieveResult.exists) {
            console.log('File retrieved successfully:', {
                url: retrieveResult.url,
                originalText: retrieveResult.metadata.originalText,
                format: retrieveResult.metadata.format,
            });
        }
        const exists = await s3Storage.fileExists(uploadResult.key);
        console.log('File exists:', exists);
        const cacheKey = s3Storage.generateCacheKey(text, voiceParams, format);
        console.log('Cache key:', cacheKey);
        const cloudFrontUrl = s3Storage.generateCloudFrontUrl(uploadResult.key, 'd123456789.cloudfront.net');
        console.log('CloudFront URL:', cloudFrontUrl);
        console.log('Configuring bucket lifecycle...');
        await s3Storage.configureBucketLifecycle();
        console.log('Lifecycle configuration applied successfully');
        console.log('Deleting audio file...');
        await s3Storage.deleteAudioFile(uploadResult.key);
        console.log('File deleted successfully');
    }
    catch (error) {
        console.error('Error in S3 operations:', error);
    }
}
async function errorHandlingExample() {
    try {
        const result = await s3Storage.retrieveAudioFile('non-existent-key');
        console.log('File exists:', result.exists);
    }
    catch (error) {
        console.error('Unexpected error:', error);
    }
    try {
        const audioBuffer = Buffer.from('test');
        await s3Storage.uploadAudioFile(audioBuffer, 'test', {}, 'mp3');
    }
    catch (error) {
        console.error('Upload failed:', error);
    }
}
//# sourceMappingURL=s3-storage.example.js.map