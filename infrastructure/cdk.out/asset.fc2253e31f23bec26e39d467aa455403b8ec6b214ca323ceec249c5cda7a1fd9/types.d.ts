export interface TTSRequest {
    text: string;
    voice: VoiceParameters;
    output: OutputParameters;
}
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
export interface TTSResponse {
    success: boolean;
    audio_url?: string;
    stream_url?: string;
    duration?: number;
    cache_hit?: boolean;
    processing_time?: number;
    request_id?: string;
    error?: {
        code: string;
        message: string;
    };
}
export interface PollyConfig {
    region: string;
    voiceId: string;
    engine: 'neural' | 'standard';
    outputFormat: 'mp3' | 'ogg_vorbis' | 'pcm';
    sampleRate: string;
    textType: 'text' | 'ssml';
}
export interface CacheEntry {
    audioUrl: string;
    duration: number;
    format: string;
    createdAt: Date;
    accessCount: number;
    lastAccessed: Date;
}
export interface AudioMetadata {
    text: string;
    voice: VoiceParameters;
    format: string;
    duration: number;
}
export interface S3UploadResult {
    url: string;
    key: string;
}
export interface ProcessingMetrics {
    startTime: number;
    endTime: number;
    duration: number;
    cacheHit: boolean;
    textLength: number;
    audioSize: number;
}
//# sourceMappingURL=types.d.ts.map