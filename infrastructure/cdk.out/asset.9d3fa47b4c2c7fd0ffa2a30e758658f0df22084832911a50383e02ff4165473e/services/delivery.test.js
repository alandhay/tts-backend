"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const stream_1 = require("stream");
const delivery_1 = require("./delivery");
describe('DeliveryService', () => {
    let deliveryService;
    let mockAudioFile;
    let mockCloudFrontConfig;
    beforeEach(() => {
        mockAudioFile = {
            buffer: Buffer.from('mock audio data'),
            contentType: 'audio/mpeg',
            size: 1024,
            duration: 5.5,
        };
        mockCloudFrontConfig = {
            domain: 'cdn.example.com',
            keyPairId: 'KEYPAIRID123',
            privateKey: 'mock-private-key',
            ttl: 3600,
        };
        deliveryService = new delivery_1.DeliveryService();
    });
    describe('deliverAudio', () => {
        it('should deliver audio as stream when delivery mode is stream', async () => {
            const options = {
                format: 'mp3',
                delivery: 'stream',
                quality: '22kHz',
            };
            const result = await deliveryService.deliverAudio(mockAudioFile, 'test-key.mp3', 'test-bucket', options);
            expect(result.success).toBe(true);
            expect(result.deliveryType).toBe('stream');
            expect(result.stream).toBeInstanceOf(stream_1.Readable);
            expect(result.contentType).toBe('audio/mpeg');
            expect(result.size).toBe(1024);
            expect(result.duration).toBe(5.5);
            expect(result.url).toBeUndefined();
        });
        it('should deliver audio as link when delivery mode is link', async () => {
            const options = {
                format: 'mp3',
                delivery: 'link',
                quality: '22kHz',
            };
            const result = await deliveryService.deliverAudio(mockAudioFile, 'test-key.mp3', 'test-bucket', options);
            expect(result.success).toBe(true);
            expect(result.deliveryType).toBe('link');
            expect(result.url).toBeDefined();
            expect(result.url).toContain('test-bucket.s3');
            expect(result.url).toContain('test-key.mp3');
            expect(result.stream).toBeUndefined();
            expect(result.contentType).toBe('audio/mpeg');
            expect(result.size).toBe(1024);
        });
        it('should apply compression when compression option is provided', async () => {
            const options = {
                format: 'mp3',
                delivery: 'stream',
                quality: '22kHz',
                compression: 'medium',
            };
            const result = await deliveryService.deliverAudio(mockAudioFile, 'test-key.mp3', 'test-bucket', options);
            expect(result.success).toBe(true);
            expect(result.compressed).toBe(true);
            expect(result.size).toBeLessThan(mockAudioFile.size);
            expect(result.size).toBe(Math.round(1024 * 0.7));
        });
        it('should handle different audio formats', async () => {
            const formats = ['mp3', 'wav', 'ogg'];
            const expectedContentTypes = ['audio/mpeg', 'audio/wav', 'audio/ogg'];
            for (let i = 0; i < formats.length; i++) {
                const options = {
                    format: formats[i],
                    delivery: 'stream',
                    quality: '22kHz',
                };
                const result = await deliveryService.deliverAudio(mockAudioFile, `test-key.${formats[i]}`, 'test-bucket', options);
                expect(result.success).toBe(true);
                expect(result.contentType).toBe(expectedContentTypes[i]);
            }
        });
        it('should handle errors gracefully', async () => {
            const faultyService = new delivery_1.DeliveryService();
            jest.spyOn(faultyService, 'deliverStream').mockImplementation(() => {
                throw new Error('Stream delivery failed');
            });
            const options = {
                format: 'mp3',
                delivery: 'stream',
                quality: '22kHz',
            };
            const result = await faultyService.deliverAudio(mockAudioFile, 'test-key.mp3', 'test-bucket', options);
            expect(result.success).toBe(false);
            expect(result.error).toContain('Stream delivery failed');
        });
    });
    describe('generateCloudFrontUrl', () => {
        it('should generate CloudFront URL without signing when no credentials provided', () => {
            const config = {
                domain: 'cdn.example.com',
            };
            const url = deliveryService.generateCloudFrontUrl('test-key.mp3', config);
            expect(url).toBe('https://cdn.example.com/test-key.mp3');
        });
        it('should generate signed CloudFront URL when credentials provided', () => {
            const url = deliveryService.generateCloudFrontUrl('test-key.mp3', mockCloudFrontConfig);
            expect(url).toContain('https://cdn.example.com/test-key.mp3');
            expect(url).toContain('Expires=');
            expect(url).toContain('Key-Pair-Id=KEYPAIRID123');
            expect(url).toContain('Signature=');
        });
        it('should use custom TTL when provided', () => {
            const config = {
                domain: 'cdn.example.com',
                keyPairId: 'KEYPAIRID123',
                privateKey: 'mock-private-key',
                ttl: 7200,
            };
            const url = deliveryService.generateCloudFrontUrl('test-key.mp3', config);
            const expiresMatch = url.match(/Expires=(\d+)/);
            expect(expiresMatch).toBeTruthy();
            if (expiresMatch) {
                const expires = parseInt(expiresMatch[1]);
                const now = Math.floor(Date.now() / 1000);
                const expectedExpires = now + 7200;
                expect(expires).toBeGreaterThanOrEqual(expectedExpires - 5);
                expect(expires).toBeLessThanOrEqual(expectedExpires + 5);
            }
        });
    });
    describe('validateDeliveryOptions', () => {
        it('should validate correct delivery options', () => {
            const options = {
                format: 'mp3',
                delivery: 'stream',
                quality: '22kHz',
                compression: 'medium',
            };
            const result = deliveryService.validateDeliveryOptions(options);
            expect(result.isValid).toBe(true);
            expect(result.errors).toHaveLength(0);
        });
        it('should reject invalid format', () => {
            const options = {
                format: 'invalid',
                delivery: 'stream',
                quality: '22kHz',
            };
            const result = deliveryService.validateDeliveryOptions(options);
            expect(result.isValid).toBe(false);
            expect(result.errors).toContain('Invalid format: invalid');
        });
        it('should reject invalid delivery mode', () => {
            const options = {
                format: 'mp3',
                delivery: 'invalid',
                quality: '22kHz',
            };
            const result = deliveryService.validateDeliveryOptions(options);
            expect(result.isValid).toBe(false);
            expect(result.errors).toContain('Invalid delivery mode: invalid');
        });
        it('should reject invalid quality', () => {
            const options = {
                format: 'mp3',
                delivery: 'stream',
                quality: 'invalid',
            };
            const result = deliveryService.validateDeliveryOptions(options);
            expect(result.isValid).toBe(false);
            expect(result.errors).toContain('Invalid quality: invalid');
        });
        it('should reject invalid compression level', () => {
            const options = {
                format: 'mp3',
                delivery: 'stream',
                quality: '22kHz',
                compression: 'invalid',
            };
            const result = deliveryService.validateDeliveryOptions(options);
            expect(result.isValid).toBe(false);
            expect(result.errors).toContain('Invalid compression level: invalid');
        });
        it('should accumulate multiple validation errors', () => {
            const options = {
                format: 'invalid',
                delivery: 'invalid',
                quality: 'invalid',
                compression: 'invalid',
            };
            const result = deliveryService.validateDeliveryOptions(options);
            expect(result.isValid).toBe(false);
            expect(result.errors).toHaveLength(4);
        });
    });
    describe('getOptimalCompression', () => {
        it('should recommend high compression for low quality streaming', () => {
            const options = {
                format: 'mp3',
                delivery: 'stream',
                quality: '8kHz',
            };
            const compression = deliveryService.getOptimalCompression(options);
            expect(compression).toBe('high');
        });
        it('should recommend medium compression for medium quality streaming', () => {
            const options = {
                format: 'mp3',
                delivery: 'stream',
                quality: '16kHz',
            };
            const compression = deliveryService.getOptimalCompression(options);
            expect(compression).toBe('medium');
        });
        it('should recommend low compression for high quality streaming', () => {
            const options = {
                format: 'mp3',
                delivery: 'stream',
                quality: '44kHz',
            };
            const compression = deliveryService.getOptimalCompression(options);
            expect(compression).toBe('low');
        });
        it('should not recommend compression for link delivery', () => {
            const options = {
                format: 'mp3',
                delivery: 'link',
                quality: '8kHz',
            };
            const compression = deliveryService.getOptimalCompression(options);
            expect(compression).toBeUndefined();
        });
    });
    describe('estimateDeliveryTime', () => {
        it('should estimate delivery time for streaming', () => {
            const options = {
                format: 'mp3',
                delivery: 'stream',
                quality: '22kHz',
            };
            const time = deliveryService.estimateDeliveryTime(mockAudioFile, options);
            expect(time).toBe(150);
        });
        it('should estimate delivery time for link delivery', () => {
            const options = {
                format: 'mp3',
                delivery: 'link',
                quality: '22kHz',
            };
            const time = deliveryService.estimateDeliveryTime(mockAudioFile, options);
            expect(time).toBe(110);
        });
        it('should add compression time when compression is used', () => {
            const options = {
                format: 'mp3',
                delivery: 'stream',
                quality: '22kHz',
                compression: 'high',
            };
            const time = deliveryService.estimateDeliveryTime(mockAudioFile, options);
            expect(time).toBe(350);
        });
    });
    describe('getDeliveryStats', () => {
        it('should return delivery statistics without CloudFront', () => {
            const stats = deliveryService.getDeliveryStats();
            expect(stats.supportedFormats).toEqual(['mp3', 'wav', 'ogg']);
            expect(stats.supportedDeliveryModes).toEqual(['link', 'stream']);
            expect(stats.supportedQualities).toEqual(['8kHz', '16kHz', '22kHz', '44kHz']);
            expect(stats.compressionLevels).toEqual(['low', 'medium', 'high']);
            expect(stats.cloudFrontEnabled).toBe(false);
        });
        it('should return delivery statistics with CloudFront enabled', () => {
            const serviceWithCloudFront = new delivery_1.DeliveryService(mockCloudFrontConfig);
            const stats = serviceWithCloudFront.getDeliveryStats();
            expect(stats.cloudFrontEnabled).toBe(true);
        });
    });
    describe('stream functionality', () => {
        it('should create readable stream that emits audio data', (done) => {
            const options = {
                format: 'mp3',
                delivery: 'stream',
                quality: '22kHz',
            };
            deliveryService.deliverAudio(mockAudioFile, 'test-key.mp3', 'test-bucket', options).then((result) => {
                expect(result.success).toBe(true);
                expect(result.stream).toBeInstanceOf(stream_1.Readable);
                if (result.stream) {
                    const chunks = [];
                    result.stream.on('data', (chunk) => {
                        chunks.push(chunk);
                    });
                    result.stream.on('end', () => {
                        const receivedData = Buffer.concat(chunks);
                        expect(receivedData.toString()).toBe('mock audio data');
                        done();
                    });
                    result.stream.on('error', (error) => {
                        done(error);
                    });
                }
            }).catch(done);
        });
    });
    describe('compression functionality', () => {
        it('should compress audio with different compression levels', async () => {
            const compressionLevels = ['low', 'medium', 'high'];
            const expectedSizes = [922, 717, 512];
            for (let i = 0; i < compressionLevels.length; i++) {
                const options = {
                    format: 'mp3',
                    delivery: 'stream',
                    quality: '22kHz',
                    compression: compressionLevels[i],
                };
                const result = await deliveryService.deliverAudio(mockAudioFile, 'test-key.mp3', 'test-bucket', options);
                expect(result.success).toBe(true);
                expect(result.size).toBe(expectedSizes[i]);
                expect(result.compressed).toBe(true);
            }
        });
    });
    describe('createDeliveryService factory', () => {
        it('should create delivery service without CloudFront config', () => {
            const service = (0, delivery_1.createDeliveryService)();
            const stats = service.getDeliveryStats();
            expect(stats.cloudFrontEnabled).toBe(false);
        });
        it('should create delivery service with CloudFront config', () => {
            const service = (0, delivery_1.createDeliveryService)(mockCloudFrontConfig);
            const stats = service.getDeliveryStats();
            expect(stats.cloudFrontEnabled).toBe(true);
        });
    });
    describe('edge cases', () => {
        it('should handle empty audio file', async () => {
            const emptyAudioFile = {
                buffer: Buffer.alloc(0),
                contentType: 'audio/mpeg',
                size: 0,
                duration: 0,
            };
            const options = {
                format: 'mp3',
                delivery: 'stream',
                quality: '22kHz',
            };
            const result = await deliveryService.deliverAudio(emptyAudioFile, 'empty-key.mp3', 'test-bucket', options);
            expect(result.success).toBe(true);
            expect(result.size).toBe(0);
        });
        it('should handle very large audio files', async () => {
            const largeAudioFile = {
                buffer: Buffer.alloc(10 * 1024 * 1024),
                contentType: 'audio/mpeg',
                size: 10 * 1024 * 1024,
                duration: 600,
            };
            const options = {
                format: 'mp3',
                delivery: 'link',
                quality: '44kHz',
            };
            const result = await deliveryService.deliverAudio(largeAudioFile, 'large-key.mp3', 'test-bucket', options);
            expect(result.success).toBe(true);
            expect(result.size).toBe(10 * 1024 * 1024);
            expect(result.duration).toBe(600);
        });
        it('should handle special characters in S3 keys', async () => {
            const options = {
                format: 'mp3',
                delivery: 'link',
                quality: '22kHz',
            };
            const specialKey = 'audio files/test-file (1).mp3';
            const result = await deliveryService.deliverAudio(mockAudioFile, specialKey, 'test-bucket', options);
            expect(result.success).toBe(true);
            expect(result.url).toContain(encodeURIComponent('audio files/test-file (1).mp3'));
        });
    });
});
//# sourceMappingURL=delivery.test.js.map