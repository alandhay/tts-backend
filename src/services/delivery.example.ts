/**
 * Example usage of the Audio Delivery Service
 * Demonstrates both link and stream delivery modes with various options
 */

import { createDeliveryService, DeliveryOptions, AudioFile, CloudFrontConfig } from './delivery';

/**
 * Example: Basic audio delivery
 */
async function basicDeliveryExample() {
  console.log('=== Basic Audio Delivery Example ===');
  
  // Create delivery service
  const deliveryService = createDeliveryService();
  
  // Mock audio file (in real usage, this would come from TTS synthesis)
  const audioFile: AudioFile = {
    buffer: Buffer.from('mock audio data for basic example'),
    contentType: 'audio/mpeg',
    size: 2048,
    duration: 3.5,
  };
  
  // Delivery options for link delivery
  const linkOptions: DeliveryOptions = {
    format: 'mp3',
    delivery: 'link',
    quality: '22kHz',
  };
  
  try {
    const result = await deliveryService.deliverAudio(
      audioFile,
      'examples/basic-audio.mp3',
      'my-tts-bucket',
      linkOptions
    );
    
    if (result.success) {
      console.log('✅ Link delivery successful!');
      console.log(`📎 Audio URL: ${result.url}`);
      console.log(`📊 File size: ${result.size} bytes`);
      console.log(`⏱️  Duration: ${result.duration} seconds`);
      console.log(`🎵 Content type: ${result.contentType}`);
    } else {
      console.error('❌ Delivery failed:', result.error);
    }
  } catch (error) {
    console.error('❌ Error:', error);
  }
}

/**
 * Example: Streaming audio delivery
 */
async function streamingDeliveryExample() {
  console.log('\n=== Streaming Audio Delivery Example ===');
  
  const deliveryService = createDeliveryService();
  
  const audioFile: AudioFile = {
    buffer: Buffer.from('streaming audio data example'),
    contentType: 'audio/wav',
    size: 4096,
    duration: 7.2,
  };
  
  // Delivery options for streaming
  const streamOptions: DeliveryOptions = {
    format: 'wav',
    delivery: 'stream',
    quality: '44kHz',
    compression: 'medium', // Compress for better streaming performance
  };
  
  try {
    const result = await deliveryService.deliverAudio(
      audioFile,
      'examples/stream-audio.wav',
      'my-tts-bucket',
      streamOptions
    );
    
    if (result.success && result.stream) {
      console.log('✅ Stream delivery successful!');
      console.log(`📊 Compressed size: ${result.size} bytes (was ${audioFile.size})`);
      console.log(`🗜️  Compression applied: ${result.compressed}`);
      console.log(`🎵 Content type: ${result.contentType}`);
      
      // Example of consuming the stream
      let receivedData = Buffer.alloc(0);
      
      result.stream.on('data', (chunk) => {
        receivedData = Buffer.concat([receivedData, chunk]);
        console.log(`📥 Received ${chunk.length} bytes`);
      });
      
      result.stream.on('end', () => {
        console.log(`✅ Stream complete! Total received: ${receivedData.length} bytes`);
      });
      
      result.stream.on('error', (error) => {
        console.error('❌ Stream error:', error);
      });
    } else {
      console.error('❌ Stream delivery failed:', result.error);
    }
  } catch (error) {
    console.error('❌ Error:', error);
  }
}

/**
 * Example: CloudFront delivery with signed URLs
 */
async function cloudFrontDeliveryExample() {
  console.log('\n=== CloudFront Delivery Example ===');
  
  // CloudFront configuration
  const cloudFrontConfig: CloudFrontConfig = {
    domain: 'cdn.myttsservice.com',
    keyPairId: 'APKAEIBAERJR2EXAMPLE',
    privateKey: 'mock-private-key-content',
    ttl: 7200, // 2 hours
  };
  
  const deliveryService = createDeliveryService(cloudFrontConfig);
  
  const audioFile: AudioFile = {
    buffer: Buffer.from('high quality audio for CloudFront delivery'),
    contentType: 'audio/ogg',
    size: 8192,
    duration: 12.8,
  };
  
  const cloudFrontOptions: DeliveryOptions = {
    format: 'ogg',
    delivery: 'link',
    quality: '44kHz',
  };
  
  try {
    const result = await deliveryService.deliverAudio(
      audioFile,
      'premium/high-quality-audio.ogg',
      'my-tts-bucket',
      cloudFrontOptions
    );
    
    if (result.success) {
      console.log('✅ CloudFront delivery successful!');
      console.log(`🌐 CloudFront URL: ${result.url}`);
      console.log(`🔒 Signed URL with 2-hour expiration`);
      console.log(`📊 File size: ${result.size} bytes`);
      console.log(`🎵 Format: ${result.contentType}`);
    } else {
      console.error('❌ CloudFront delivery failed:', result.error);
    }
  } catch (error) {
    console.error('❌ Error:', error);
  }
}

/**
 * Example: Compression optimization
 */
async function compressionOptimizationExample() {
  console.log('\n=== Compression Optimization Example ===');
  
  const deliveryService = createDeliveryService();
  
  const audioFile: AudioFile = {
    buffer: Buffer.alloc(50000), // 50KB audio file
    contentType: 'audio/mpeg',
    size: 50000,
    duration: 30.0,
  };
  
  // Test different compression levels
  const compressionLevels = ['low', 'medium', 'high'] as const;
  
  for (const compression of compressionLevels) {
    const options: DeliveryOptions = {
      format: 'mp3',
      delivery: 'stream',
      quality: '22kHz',
      compression,
    };
    
    try {
      const result = await deliveryService.deliverAudio(
        audioFile,
        `examples/compressed-${compression}.mp3`,
        'my-tts-bucket',
        options
      );
      
      if (result.success) {
        const compressionRatio = ((audioFile.size - result.size) / audioFile.size * 100).toFixed(1);
        console.log(`🗜️  ${compression.toUpperCase()} compression:`);
        console.log(`   Original: ${audioFile.size} bytes`);
        console.log(`   Compressed: ${result.size} bytes`);
        console.log(`   Saved: ${compressionRatio}%`);
        
        // Estimate delivery time
        const estimatedTime = deliveryService.estimateDeliveryTime(audioFile, options);
        console.log(`   ⏱️  Estimated delivery time: ${estimatedTime}ms`);
      }
    } catch (error) {
      console.error(`❌ Error with ${compression} compression:`, error);
    }
  }
}

/**
 * Example: Optimal compression recommendations
 */
function compressionRecommendationExample() {
  console.log('\n=== Compression Recommendation Example ===');
  
  const deliveryService = createDeliveryService();
  
  const scenarios = [
    { delivery: 'stream', quality: '8kHz', description: 'Low-quality streaming' },
    { delivery: 'stream', quality: '16kHz', description: 'Medium-quality streaming' },
    { delivery: 'stream', quality: '44kHz', description: 'High-quality streaming' },
    { delivery: 'link', quality: '22kHz', description: 'Link delivery' },
  ] as const;
  
  scenarios.forEach(scenario => {
    const options: DeliveryOptions = {
      format: 'mp3',
      delivery: scenario.delivery,
      quality: scenario.quality,
    };
    
    const recommendedCompression = deliveryService.getOptimalCompression(options);
    
    console.log(`📋 ${scenario.description}:`);
    console.log(`   Recommended compression: ${recommendedCompression || 'none'}`);
  });
}

/**
 * Example: Validation and error handling
 */
function validationExample() {
  console.log('\n=== Validation Example ===');
  
  const deliveryService = createDeliveryService();
  
  // Valid options
  const validOptions: DeliveryOptions = {
    format: 'mp3',
    delivery: 'stream',
    quality: '22kHz',
    compression: 'medium',
  };
  
  const validResult = deliveryService.validateDeliveryOptions(validOptions);
  console.log('✅ Valid options:', validResult.isValid ? 'PASS' : 'FAIL');
  
  // Invalid options
  const invalidOptions = {
    format: 'flac', // Invalid format
    delivery: 'download', // Invalid delivery mode
    quality: '96kHz', // Invalid quality
    compression: 'extreme', // Invalid compression
  } as any;
  
  const invalidResult = deliveryService.validateDeliveryOptions(invalidOptions);
  console.log('❌ Invalid options:', invalidResult.isValid ? 'PASS' : 'FAIL');
  if (!invalidResult.isValid) {
    console.log('   Validation errors:');
    invalidResult.errors.forEach(error => console.log(`   - ${error}`));
  }
}

/**
 * Example: Service statistics
 */
function serviceStatsExample() {
  console.log('\n=== Service Statistics Example ===');
  
  // Service without CloudFront
  const basicService = createDeliveryService();
  const basicStats = basicService.getDeliveryStats();
  
  console.log('📊 Basic Service Stats:');
  console.log(`   Supported formats: ${basicStats.supportedFormats.join(', ')}`);
  console.log(`   Delivery modes: ${basicStats.supportedDeliveryModes.join(', ')}`);
  console.log(`   Audio qualities: ${basicStats.supportedQualities.join(', ')}`);
  console.log(`   Compression levels: ${basicStats.compressionLevels.join(', ')}`);
  console.log(`   CloudFront enabled: ${basicStats.cloudFrontEnabled}`);
  
  // Service with CloudFront
  const cloudFrontConfig: CloudFrontConfig = {
    domain: 'cdn.example.com',
  };
  
  const cloudFrontService = createDeliveryService(cloudFrontConfig);
  const cloudFrontStats = cloudFrontService.getDeliveryStats();
  
  console.log('\n🌐 CloudFront Service Stats:');
  console.log(`   CloudFront enabled: ${cloudFrontStats.cloudFrontEnabled}`);
}

/**
 * Run all examples
 */
async function runAllExamples() {
  console.log('🚀 Audio Delivery Service Examples\n');
  
  try {
    await basicDeliveryExample();
    await streamingDeliveryExample();
    await cloudFrontDeliveryExample();
    await compressionOptimizationExample();
    compressionRecommendationExample();
    validationExample();
    serviceStatsExample();
    
    console.log('\n✅ All examples completed successfully!');
  } catch (error) {
    console.error('\n❌ Example execution failed:', error);
  }
}

// Export examples for use in other files
export {
  basicDeliveryExample,
  streamingDeliveryExample,
  cloudFrontDeliveryExample,
  compressionOptimizationExample,
  compressionRecommendationExample,
  validationExample,
  serviceStatsExample,
  runAllExamples,
};

// Run examples if this file is executed directly
if (require.main === module) {
  runAllExamples();
}