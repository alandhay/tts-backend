/**
 * Test data for TTS API service tests
 */

export const testTexts = {
  short: "Hello world",
  medium: "This is a medium length text for testing text-to-speech functionality with various voice parameters.",
  long: "This is a much longer text that will be used to test the performance and handling of larger text inputs. ".repeat(10),
  withSSML: '<speak>Hello <break time="1s"/> world!</speak>',
  specialCharacters: "Hello! How are you? I'm fine, thanks. 123 & symbols @#$%",
  multiLanguage: "Hello world. Bonjour le monde. Hola mundo.",
  empty: "",
  maxLength: "a".repeat(3000) // Test near character limit
};

export const testVoiceParameters = {
  basic: {
    type: 'neural' as const,
    gender: 'female' as const,
    quality: 'high' as const,
    tone: 'friendly' as const,
    emotion: 'neutral' as const
  },
  male: {
    type: 'standard' as const,
    gender: 'male' as const,
    quality: 'medium' as const,
    tone: 'professional' as const,
    emotion: 'calm' as const
  },
  emotional: {
    type: 'neural' as const,
    gender: 'female' as const,
    quality: 'high' as const,
    tone: 'casual' as const,
    emotion: 'happy' as const
  }
};

export const testOutputParameters = {
  mp3Link: {
    format: 'mp3' as const,
    delivery: 'link' as const,
    quality: '22kHz' as const
  },
  wavStream: {
    format: 'wav' as const,
    delivery: 'stream' as const,
    quality: '44kHz' as const
  },
  oggLowQuality: {
    format: 'ogg' as const,
    delivery: 'link' as const,
    quality: '8kHz' as const
  }
};

export const validTTSRequests = [
  {
    text: testTexts.short,
    voice: testVoiceParameters.basic,
    output: testOutputParameters.mp3Link
  },
  {
    text: testTexts.medium,
    voice: testVoiceParameters.male,
    output: testOutputParameters.wavStream
  },
  {
    text: testTexts.long,
    voice: testVoiceParameters.emotional,
    output: testOutputParameters.oggLowQuality
  }
];

export const invalidTTSRequests = [
  {
    // Missing text
    voice: testVoiceParameters.basic,
    output: testOutputParameters.mp3Link
  },
  {
    text: testTexts.short,
    // Missing voice
    output: testOutputParameters.mp3Link
  },
  {
    text: testTexts.short,
    voice: testVoiceParameters.basic
    // Missing output
  },
  {
    text: "", // Empty text
    voice: testVoiceParameters.basic,
    output: testOutputParameters.mp3Link
  },
  {
    text: testTexts.short,
    voice: {
      ...testVoiceParameters.basic,
      type: 'invalid' as any
    },
    output: testOutputParameters.mp3Link
  }
];



export const performanceTestData = {
  concurrentRequests: Array.from({ length: 10 }, (_, i) => ({
    text: `Test request number ${i + 1}`,
    voice: testVoiceParameters.basic,
    output: testOutputParameters.mp3Link
  })),
  latencyTestTexts: [
    testTexts.short,
    testTexts.medium,
    testTexts.long.substring(0, 500) // Truncate for latency test
  ]
};