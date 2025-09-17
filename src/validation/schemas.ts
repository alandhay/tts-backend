/**
 * JSON schemas for TTS request validation
 */

export const TTSRequestSchema = {
  type: 'object',
  required: ['text', 'voice', 'output'],
  properties: {
    text: {
      type: 'string',
      minLength: 1,
      maxLength: 3000, // AWS Polly limit
      pattern: '^[\\s\\S]*$', // Allow any characters including newlines
    },
    voice: {
      type: 'object',
      required: ['type', 'gender', 'quality', 'tone', 'emotion'],
      properties: {
        type: {
          type: 'string',
          enum: ['neural', 'standard'],
        },
        gender: {
          type: 'string',
          enum: ['male', 'female', 'neutral'],
        },
        quality: {
          type: 'string',
          enum: ['low', 'medium', 'high'],
        },
        tone: {
          type: 'string',
          enum: ['formal', 'casual', 'friendly', 'professional'],
        },
        emotion: {
          type: 'string',
          enum: ['neutral', 'happy', 'sad', 'excited', 'calm'],
        },
      },
      additionalProperties: false,
    },
    output: {
      type: 'object',
      required: ['format', 'delivery', 'quality'],
      properties: {
        format: {
          type: 'string',
          enum: ['mp3', 'wav', 'ogg'],
        },
        delivery: {
          type: 'string',
          enum: ['link', 'stream'],
        },
        quality: {
          type: 'string',
          enum: ['8kHz', '16kHz', '22kHz', '44kHz'],
        },
      },
      additionalProperties: false,
    },
  },
  additionalProperties: false,
} as const;

export const VoiceParametersSchema = {
  type: 'object',
  required: ['type', 'gender', 'quality', 'tone', 'emotion'],
  properties: {
    type: {
      type: 'string',
      enum: ['neural', 'standard'],
    },
    gender: {
      type: 'string',
      enum: ['male', 'female', 'neutral'],
    },
    quality: {
      type: 'string',
      enum: ['low', 'medium', 'high'],
    },
    tone: {
      type: 'string',
      enum: ['formal', 'casual', 'friendly', 'professional'],
    },
    emotion: {
      type: 'string',
      enum: ['neutral', 'happy', 'sad', 'excited', 'calm'],
    },
  },
  additionalProperties: false,
} as const;

export const OutputParametersSchema = {
  type: 'object',
  required: ['format', 'delivery', 'quality'],
  properties: {
    format: {
      type: 'string',
      enum: ['mp3', 'wav', 'ogg'],
    },
    delivery: {
      type: 'string',
      enum: ['link', 'stream'],
    },
    quality: {
      type: 'string',
      enum: ['8kHz', '16kHz', '22kHz', '44kHz'],
    },
  },
  additionalProperties: false,
} as const;