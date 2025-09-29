export interface VoiceParameters {
    type: 'neural' | 'standard';
    gender: 'male' | 'female' | 'neutral';
    quality: 'low' | 'medium' | 'high';
    tone: 'formal' | 'casual' | 'friendly' | 'professional';
    emotion: 'neutral' | 'happy' | 'sad' | 'excited' | 'calm';
}
export interface OutputParameters {
    format: 'mp3' | 'wav' | 'ogg';
    delivery: 'link' | 'stream';
    quality: '8kHz' | '16kHz' | '22kHz' | '44kHz';
}
export interface TTSRequest {
    text: string;
    voice: VoiceParameters;
    output: OutputParameters;
}
export interface CacheEntry {
    audioUrl: string;
    duration: number;
    format: string;
    createdAt: Date;
    accessCount: number;
    lastAccessed: Date;
    ttl?: number;
}
export interface PollyConfig {
    voiceId: string;
    engine: 'neural' | 'standard';
    outputFormat: 'mp3' | 'pcm' | 'ogg_vorbis';
    sampleRate: string;
    ssmlTags: string[];
}
export interface TTSResponse {
    success: boolean;
    audio_url?: string;
    duration?: number;
    cache_hit?: boolean;
    processing_time?: number;
    error?: {
        code: string;
        message: string;
        details?: Record<string, any>;
    };
    request_id?: string;
}
export interface ErrorResponse {
    success: false;
    error: {
        code: string;
        message: string;
        details?: Record<string, any>;
    };
    request_id: string;
}
export interface SuccessResponse {
    success: true;
    audio_url: string;
    duration: number;
    cache_hit: boolean;
    processing_time: number;
}
//# sourceMappingURL=index.d.ts.map