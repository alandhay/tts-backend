"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createDeliveryService = exports.DeliveryService = void 0;
const stream_1 = require("stream");
class DeliveryService {
    constructor(cloudFrontConfig) {
        this.cloudFrontConfig = cloudFrontConfig;
    }
    async deliverAudio(audioFile, s3Key, s3BucketName, options) {
        try {
            let processedAudio = audioFile;
            if (options.compression) {
                processedAudio = await this.compressAudio(audioFile, options.compression);
            }
            if (options.delivery === 'stream') {
                return await this.deliverStream(processedAudio, options);
            }
            else {
                return await this.deliverLink(processedAudio, s3Key, s3BucketName, options);
            }
        }
        catch (error) {
            return {
                success: false,
                deliveryType: options.delivery,
                contentType: this.getContentType(options.format),
                size: audioFile.size,
                error: error instanceof Error ? error.message : 'Unknown delivery error',
            };
        }
    }
    async deliverStream(audioFile, options) {
        try {
            const stream = new stream_1.Readable({
                read() {
                    this.push(audioFile.buffer);
                    this.push(null);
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
        }
        catch (error) {
            throw new Error(`Stream delivery failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }
    async deliverLink(audioFile, s3Key, s3BucketName, options) {
        try {
            let url;
            if (this.cloudFrontConfig) {
                url = this.generateCloudFrontUrl(s3Key, this.cloudFrontConfig);
            }
            else {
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
        }
        catch (error) {
            throw new Error(`Link delivery failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
        }
    }
    generateCloudFrontUrl(s3Key, config) {
        const baseUrl = `https://${config.domain}/${s3Key}`;
        if (config.keyPairId && config.privateKey) {
            return this.generateSignedCloudFrontUrl(baseUrl, config);
        }
        return baseUrl;
    }
    generateSignedCloudFrontUrl(baseUrl, config) {
        const ttl = config.ttl || 3600;
        const expires = Math.floor(Date.now() / 1000) + ttl;
        return `${baseUrl}?Expires=${expires}&Key-Pair-Id=${config.keyPairId}&Signature=PLACEHOLDER`;
    }
    generateS3Url(s3Key, bucketName) {
        const region = process.env.AWS_REGION || 'us-east-1';
        const encodedKey = encodeURIComponent(s3Key);
        return `https://${bucketName}.s3.${region}.amazonaws.com/${encodedKey}`;
    }
    async compressAudio(audioFile, compressionLevel) {
        const compressionRatios = {
            low: 0.9,
            medium: 0.7,
            high: 0.5,
        };
        const ratio = compressionRatios[compressionLevel];
        const compressedSize = Math.round(audioFile.size * ratio);
        const compressedBuffer = audioFile.buffer.slice(0, compressedSize);
        return {
            buffer: compressedBuffer,
            contentType: audioFile.contentType,
            size: compressedSize,
            duration: audioFile.duration,
        };
    }
    getContentType(format) {
        const contentTypes = {
            mp3: 'audio/mpeg',
            wav: 'audio/wav',
            ogg: 'audio/ogg',
        };
        return contentTypes[format] || 'audio/mpeg';
    }
    validateDeliveryOptions(options) {
        const errors = [];
        if (!['mp3', 'wav', 'ogg'].includes(options.format)) {
            errors.push(`Invalid format: ${options.format}`);
        }
        if (!['link', 'stream'].includes(options.delivery)) {
            errors.push(`Invalid delivery mode: ${options.delivery}`);
        }
        if (!['8kHz', '16kHz', '22kHz', '44kHz'].includes(options.quality)) {
            errors.push(`Invalid quality: ${options.quality}`);
        }
        if (options.compression && !['low', 'medium', 'high'].includes(options.compression)) {
            errors.push(`Invalid compression level: ${options.compression}`);
        }
        return {
            isValid: errors.length === 0,
            errors,
        };
    }
    getOptimalCompression(options) {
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
        return undefined;
    }
    estimateDeliveryTime(_audioFile, options) {
        let estimatedTime = 100;
        if (options.delivery === 'stream') {
            estimatedTime += 50;
        }
        else {
            estimatedTime += 10;
        }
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
    getDeliveryStats() {
        return {
            supportedFormats: ['mp3', 'wav', 'ogg'],
            supportedDeliveryModes: ['link', 'stream'],
            supportedQualities: ['8kHz', '16kHz', '22kHz', '44kHz'],
            compressionLevels: ['low', 'medium', 'high'],
            cloudFrontEnabled: !!this.cloudFrontConfig,
        };
    }
}
exports.DeliveryService = DeliveryService;
const createDeliveryService = (cloudFrontConfig) => {
    return new DeliveryService(cloudFrontConfig);
};
exports.createDeliveryService = createDeliveryService;
//# sourceMappingURL=delivery.js.map