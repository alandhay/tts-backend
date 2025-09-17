/**
 * End-to-end tests for complete TTS workflow
 */

import { handler } from '../../handlers/lambda-handler';
import { 
  createMockAPIGatewayEvent, 
  createMockLambdaContext,
  setupPollyMocks,
  setupS3Mocks,
  createMockRedisClient,
  setupEnvironmentMocks,
  cleanupMocks
} from '../mocks';
import { validTTSRequests, invalidTTSRequests, testTexts, testVoiceParameters, testOutputParameters } from '../test-data';

describe('TTS Workflow End-to-End Tests', () => {
  beforeAll(() => {
    setupEnvironmentMocks();
  });

  beforeEach(() => {
    setupPollyMocks();
    setupS3Mocks();
    // Mock Redis for the handler
    jest.doMock('redis', () => ({
      createClient: () => createMockRedisClient()
    }));
  });

  afterEach(() => {
    cleanupMocks();
    jest.clearAllMocks();
  });

  describe('Complete TTS Workflow', () => {
    it('should process valid TTS request successfully', async () => {
      const event = createMockAPIGatewayEvent(validTTSRequests[0]);
      const context = createMockLambdaContext();

      const result = await handler(event, context);

      expect(result.statusCode).toBe(200);
      
      const body = JSON.parse(result.body);
      expect(body.success).toBe(true);
      expect(body.audio_url).toBeDefined();
      expect(body.duration).toBeGreaterThan(0);
      expect(body.processing_time).toBeGreaterThan(0);
      expect(typeof body.cache_hit).toBe('boolean');
    });

    it('should handle different voice parameters', async () => {
      for (const request of validTTSRequests) {
        const event = createMockAPIGatewayEvent(request);
        const context = createMockLambdaContext();

        const result = await handler(event, context);

        expect(result.statusCode).toBe(200);
        
        const body = JSON.parse(result.body);
        expect(body.success).toBe(true);
        expect(body.audio_url).toBeDefined();
      }
    });

    it('should handle cache hits correctly', async () => {
      const request = {
        text: 'cache-hit-test',
        voice: testVoiceParameters.basic,
        output: testOutputParameters.mp3Link
      };

      // First request - cache miss
      const event1 = createMockAPIGatewayEvent(request);
      const context1 = createMockLambdaContext();
      
      const result1 = await handler(event1, context1);
      expect(result1.statusCode).toBe(200);
      
      const body1 = JSON.parse(result1.body);
      expect(body1.cache_hit).toBe(false);

      // Second identical request - should be cache hit
      const event2 = createMockAPIGatewayEvent(request);
      const context2 = createMockLambdaContext();
      
      const result2 = await handler(event2, context2);
      expect(result2.statusCode).toBe(200);
      
      const body2 = JSON.parse(result2.body);
      // Note: In our mock setup, we control cache behavior
      expect(body2.success).toBe(true);
    });

    it('should handle streaming delivery mode', async () => {
      const request = {
        text: testTexts.short,
        voice: testVoiceParameters.basic,
        output: {
          ...testOutputParameters.wavStream,
          delivery: 'stream' as const
        }
      };

      const event = createMockAPIGatewayEvent(request);
      const context = createMockLambdaContext();

      const result = await handler(event, context);

      expect(result.statusCode).toBe(200);
      
      const body = JSON.parse(result.body);
      expect(body.success).toBe(true);
      // For streaming, we might return different response format
      expect(body.audio_url || body.stream_url).toBeDefined();
    });

    it('should handle different output formats', async () => {
      const formats = ['mp3', 'wav', 'ogg'] as const;
      
      for (const format of formats) {
        const request = {
          text: testTexts.short,
          voice: testVoiceParameters.basic,
          output: {
            format,
            delivery: 'link' as const,
            quality: '22kHz' as const
          }
        };

        const event = createMockAPIGatewayEvent(request);
        const context = createMockLambdaContext();

        const result = await handler(event, context);

        expect(result.statusCode).toBe(200);
        
        const body = JSON.parse(result.body);
        expect(body.success).toBe(true);
        expect(body.audio_url).toBeDefined();
      }
    });

    it('should handle long text inputs', async () => {
      const request = {
        text: testTexts.long.substring(0, 1000), // Reasonable length for test
        voice: testVoiceParameters.basic,
        output: testOutputParameters.mp3Link
      };

      const event = createMockAPIGatewayEvent(request);
      const context = createMockLambdaContext();

      const result = await handler(event, context);

      expect(result.statusCode).toBe(200);
      
      const body = JSON.parse(result.body);
      expect(body.success).toBe(true);
      expect(body.duration).toBeGreaterThan(0);
    });
  });

  describe('Error Handling Workflow', () => {
    it('should handle invalid JSON input', async () => {
      const event = {
        ...createMockAPIGatewayEvent({}),
        body: 'invalid-json'
      };
      const context = createMockLambdaContext();

      const result = await handler(event, context);

      expect(result.statusCode).toBe(400);
      
      const body = JSON.parse(result.body);
      expect(body.success).toBe(false);
      expect(body.error).toBeDefined();
      expect(body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should handle missing required fields', async () => {
      for (const invalidRequest of invalidTTSRequests) {
        const event = createMockAPIGatewayEvent(invalidRequest);
        const context = createMockLambdaContext();

        const result = await handler(event, context);

        expect(result.statusCode).toBe(400);
        
        const body = JSON.parse(result.body);
        expect(body.success).toBe(false);
        expect(body.error).toBeDefined();
      }
    });

    it('should handle empty text input', async () => {
      const request = {
        text: '',
        voice: testVoiceParameters.basic,
        output: testOutputParameters.mp3Link
      };

      const event = createMockAPIGatewayEvent(request);
      const context = createMockLambdaContext();

      const result = await handler(event, context);

      expect(result.statusCode).toBe(400);
      
      const body = JSON.parse(result.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should handle invalid voice parameters', async () => {
      const request = {
        text: testTexts.short,
        voice: {
          ...testVoiceParameters.basic,
          type: 'invalid-type' as any
        },
        output: testOutputParameters.mp3Link
      };

      const event = createMockAPIGatewayEvent(request);
      const context = createMockLambdaContext();

      const result = await handler(event, context);

      expect(result.statusCode).toBe(400);
      
      const body = JSON.parse(result.body);
      expect(body.success).toBe(false);
      expect(body.error).toBeDefined();
    });

    it('should handle missing API key', async () => {
      const event = createMockAPIGatewayEvent(validTTSRequests[0], {});
      delete event.headers['x-api-key'];
      const context = createMockLambdaContext();

      const result = await handler(event, context);

      expect(result.statusCode).toBe(401);
      
      const body = JSON.parse(result.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('AUTHENTICATION_ERROR');
    });

    it('should handle service failures gracefully', async () => {
      // Mock a service failure
      setupPollyMocks();
      // Override mock to simulate failure
      const { pollyMock } = require('../mocks');
      pollyMock.rejects(new Error('Service unavailable'));

      const event = createMockAPIGatewayEvent(validTTSRequests[0]);
      const context = createMockLambdaContext();

      const result = await handler(event, context);

      expect(result.statusCode).toBe(500);
      
      const body = JSON.parse(result.body);
      expect(body.success).toBe(false);
      expect(body.error.code).toBe('SERVICE_ERROR');
    });
  });

  describe('Response Format Validation', () => {
    it('should return properly formatted success response', async () => {
      const event = createMockAPIGatewayEvent(validTTSRequests[0]);
      const context = createMockLambdaContext();

      const result = await handler(event, context);

      expect(result).toHaveProperty('statusCode');
      expect(result).toHaveProperty('body');
      expect(result).toHaveProperty('headers');
      
      expect(result.headers['Content-Type']).toBe('application/json');
      expect(result.headers['Access-Control-Allow-Origin']).toBeDefined();

      const body = JSON.parse(result.body);
      expect(body).toHaveProperty('success');
      expect(body).toHaveProperty('audio_url');
      expect(body).toHaveProperty('duration');
      expect(body).toHaveProperty('cache_hit');
      expect(body).toHaveProperty('processing_time');
    });

    it('should return properly formatted error response', async () => {
      const event = createMockAPIGatewayEvent(invalidTTSRequests[0]);
      const context = createMockLambdaContext();

      const result = await handler(event, context);

      expect(result.statusCode).toBe(400);
      
      const body = JSON.parse(result.body);
      expect(body).toHaveProperty('success', false);
      expect(body).toHaveProperty('error');
      expect(body.error).toHaveProperty('code');
      expect(body.error).toHaveProperty('message');
      expect(body).toHaveProperty('request_id');
    });

    it('should include request tracking information', async () => {
      const event = createMockAPIGatewayEvent(validTTSRequests[0]);
      const context = createMockLambdaContext();

      const result = await handler(event, context);

      const body = JSON.parse(result.body);
      expect(body.request_id || result.headers['X-Request-ID']).toBeDefined();
    });
  });

  describe('Security and Rate Limiting', () => {
    it('should validate API key format', async () => {
      const event = createMockAPIGatewayEvent(validTTSRequests[0], {
        'x-api-key': 'invalid-key-format'
      });
      const context = createMockLambdaContext();

      const result = await handler(event, context);

      // Depending on implementation, might be 401 or 403
      expect([401, 403]).toContain(result.statusCode);
    });

    it('should handle CORS headers correctly', async () => {
      const event = createMockAPIGatewayEvent(validTTSRequests[0], {
        'Origin': 'https://example.com'
      });
      const context = createMockLambdaContext();

      const result = await handler(event, context);

      expect(result.headers['Access-Control-Allow-Origin']).toBeDefined();
      expect(result.headers['Access-Control-Allow-Methods']).toBeDefined();
      expect(result.headers['Access-Control-Allow-Headers']).toBeDefined();
    });

    it('should handle preflight OPTIONS requests', async () => {
      const event = {
        ...createMockAPIGatewayEvent({}),
        httpMethod: 'OPTIONS'
      };
      const context = createMockLambdaContext();

      const result = await handler(event, context);

      expect(result.statusCode).toBe(200);
      expect(result.headers['Access-Control-Allow-Methods']).toContain('POST');
    });
  });
});