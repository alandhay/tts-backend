# Text-to-Speech API Service - Integration Specification

## Overview

The Text-to-Speech (TTS) API Service provides high-quality speech synthesis using AWS Polly with intelligent caching and global CDN delivery. This document describes how external systems can integrate with the service.

## Base URL

```
https://babxb68ln5.execute-api.us-east-1.amazonaws.com/prod
```

## Authentication

Currently, the API is configured for testing without authentication. For production use, API key authentication will be required.

**Future Authentication (Production):**
```http
X-API-Key: your-api-key-here
```

## Content Type

All requests must include:
```http
Content-Type: application/json
```

## Rate Limits

- **Development**: 100 requests/second, 10,000 requests/month
- **Production**: 1,000 requests/second, 100,000 requests/month

## Endpoints

### 1. Health Check

Check the service health status.

**Endpoint:** `GET /health`

**Response:**
```json
{
  "success": true,
  "healthy": true,
  "timestamp": "2025-09-18T21:54:32.123Z",
  "request_id": "abc123-def456",
  "services": {
    "api": {
      "healthy": true,
      "latency": 5
    },
    "polly": {
      "healthy": true,
      "region": "us-east-1",
      "lastCheck": "2025-09-18T21:54:32.123Z"
    },
    "s3": {
      "healthy": true,
      "bucket": "tts-audio-files-dev-043309319786",
      "region": "us-east-1"
    }
  }
}
```

### 2. Text-to-Speech Synthesis

Convert text to speech and receive an audio file URL.

**Endpoint:** `POST /synthesize`

**Request Body:**
```json
{
  "text": "Hello world, this is a test of the text-to-speech service!",
  "voice": {
    "type": "neural",
    "gender": "female",
    "quality": "high",
    "tone": "friendly",
    "emotion": "neutral"
  },
  "output": {
    "format": "mp3",
    "delivery": "link",
    "quality": "22kHz"
  }
}
```

**Response:**
```json
{
  "success": true,
  "audio_url": "https://d1wwq63wx6asif.cloudfront.net/audio/2025/09/abc123def456.mp3",
  "duration": 3.45,
  "cache_hit": false,
  "processing_time": 1250,
  "request_id": "abc123-def456-ghi789",
  "voice_used": {
    "type": "neural",
    "gender": "female",
    "quality": "high"
  },
  "output_config": {
    "format": "mp3",
    "delivery": "link",
    "quality": "22kHz"
  }
}
```

### 3. System Metrics

Get system performance metrics.

**Endpoint:** `GET /metrics`

**Response:**
```json
{
  "success": true,
  "timestamp": "2025-09-18T21:54:32.123Z",
  "request_id": "abc123-def456",
  "uptime": 3600.5,
  "memory": {
    "used": 95,
    "total": 128,
    "external": 12
  },
  "requests": {
    "totalRequests": 1250,
    "successfulRequests": 1200,
    "failedRequests": 50,
    "averageLatency": 850
  },
  "cache": {
    "hitRate": "0.75",
    "totalHits": 900,
    "totalMisses": 300
  }
}
```

## Request Parameters

### Text Parameter

| Field | Type | Required | Description | Limits |
|-------|------|----------|-------------|---------|
| `text` | string | Yes | Text to convert to speech | 1-3000 characters |

### Voice Parameters

| Field | Type | Required | Default | Options |
|-------|------|----------|---------|---------|
| `type` | string | No | "neural" | "neural", "standard" |
| `gender` | string | No | "female" | "male", "female", "neutral" |
| `quality` | string | No | "high" | "low", "medium", "high" |
| `tone` | string | No | "friendly" | "formal", "casual", "friendly", "professional" |
| `emotion` | string | No | "neutral" | "neutral", "happy", "sad", "excited", "calm" |

### Output Parameters

| Field | Type | Required | Default | Options |
|-------|------|----------|---------|---------|
| `format` | string | No | "mp3" | "mp3", "wav", "ogg" |
| `delivery` | string | No | "link" | "link", "stream" |
| `quality` | string | No | "22kHz" | "8kHz", "16kHz", "22kHz", "44kHz" |

## Response Fields

### Success Response

| Field | Type | Description |
|-------|------|-------------|
| `success` | boolean | Always true for successful requests |
| `audio_url` | string | CDN URL to the generated audio file |
| `duration` | number | Audio duration in seconds |
| `cache_hit` | boolean | Whether the audio was served from cache |
| `processing_time` | number | Processing time in milliseconds |
| `request_id` | string | Unique request identifier |
| `voice_used` | object | Actual voice parameters used |
| `output_config` | object | Actual output configuration used |

### Error Response

| Field | Type | Description |
|-------|------|-------------|
| `success` | boolean | Always false for error responses |
| `error` | object | Error details |
| `error.code` | string | Error code identifier |
| `error.message` | string | Human-readable error message |

## Error Codes

| Code | HTTP Status | Description |
|------|-------------|-------------|
| `MISSING_BODY` | 400 | Request body is required |
| `INVALID_JSON` | 400 | Request body must be valid JSON |
| `VALIDATION_ERROR` | 400 | Invalid request parameters |
| `TTS_GENERATION_FAILED` | 500 | Speech synthesis failed |
| `PROCESSING_ERROR` | 500 | Internal processing error |
| `INTERNAL_ERROR` | 500 | Unexpected server error |

## Integration Examples

### cURL Example

```bash
curl -X POST "https://babxb68ln5.execute-api.us-east-1.amazonaws.com/prod/synthesize" \
  -H "Content-Type: application/json" \
  -d '{
    "text": "Hello from the TTS API!",
    "voice": {
      "type": "neural",
      "gender": "female",
      "quality": "high"
    },
    "output": {
      "format": "mp3",
      "quality": "22kHz"
    }
  }'
```

### Python Example

```python
import requests
import json

url = "https://babxb68ln5.execute-api.us-east-1.amazonaws.com/prod/synthesize"
headers = {
    "Content-Type": "application/json"
}

payload = {
    "text": "Hello from Python!",
    "voice": {
        "type": "neural",
        "gender": "male",
        "quality": "high",
        "tone": "professional"
    },
    "output": {
        "format": "mp3",
        "delivery": "link",
        "quality": "22kHz"
    }
}

response = requests.post(url, headers=headers, json=payload)
data = response.json()

if data["success"]:
    audio_url = data["audio_url"]
    duration = data["duration"]
    print(f"Audio generated: {audio_url} ({duration}s)")
else:
    print(f"Error: {data['error']['message']}")
```

### JavaScript Example

```javascript
const synthesizeSpeech = async (text, voiceConfig = {}) => {
  const url = "https://babxb68ln5.execute-api.us-east-1.amazonaws.com/prod/synthesize";
  
  const payload = {
    text: text,
    voice: {
      type: "neural",
      gender: "female",
      quality: "high",
      tone: "friendly",
      emotion: "neutral",
      ...voiceConfig
    },
    output: {
      format: "mp3",
      delivery: "link",
      quality: "22kHz"
    }
  };

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify(payload)
    });

    const data = await response.json();
    
    if (data.success) {
      return {
        audioUrl: data.audio_url,
        duration: data.duration,
        cacheHit: data.cache_hit,
        processingTime: data.processing_time
      };
    } else {
      throw new Error(data.error.message);
    }
  } catch (error) {
    console.error("TTS API Error:", error);
    throw error;
  }
};

// Usage
synthesizeSpeech("Hello from JavaScript!")
  .then(result => {
    console.log("Audio URL:", result.audioUrl);
    console.log("Duration:", result.duration + "s");
  })
  .catch(error => {
    console.error("Failed to generate speech:", error);
  });
```

### Java Example

```java
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.URI;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.JsonNode;

public class TTSApiClient {
    private static final String API_URL = "https://babxb68ln5.execute-api.us-east-1.amazonaws.com/prod/synthesize";
    private final HttpClient client = HttpClient.newHttpClient();
    private final ObjectMapper mapper = new ObjectMapper();

    public TTSResponse synthesizeSpeech(String text) throws Exception {
        String requestBody = """
            {
                "text": "%s",
                "voice": {
                    "type": "neural",
                    "gender": "female",
                    "quality": "high"
                },
                "output": {
                    "format": "mp3",
                    "quality": "22kHz"
                }
            }
            """.formatted(text);

        HttpRequest request = HttpRequest.newBuilder()
            .uri(URI.create(API_URL))
            .header("Content-Type", "application/json")
            .POST(HttpRequest.BodyPublishers.ofString(requestBody))
            .build();

        HttpResponse<String> response = client.send(request, 
            HttpResponse.BodyHandlers.ofString());

        JsonNode jsonResponse = mapper.readTree(response.body());
        
        if (jsonResponse.get("success").asBoolean()) {
            return new TTSResponse(
                jsonResponse.get("audio_url").asText(),
                jsonResponse.get("duration").asDouble(),
                jsonResponse.get("cache_hit").asBoolean(),
                jsonResponse.get("processing_time").asInt()
            );
        } else {
            throw new RuntimeException(jsonResponse.get("error").get("message").asText());
        }
    }

    public static class TTSResponse {
        public final String audioUrl;
        public final double duration;
        public final boolean cacheHit;
        public final int processingTime;

        public TTSResponse(String audioUrl, double duration, boolean cacheHit, int processingTime) {
            this.audioUrl = audioUrl;
            this.duration = duration;
            this.cacheHit = cacheHit;
            this.processingTime = processingTime;
        }
    }
}
```

## Best Practices

### 1. Error Handling
Always check the `success` field in responses and handle errors appropriately:

```javascript
if (!response.success) {
  console.error(`TTS Error [${response.error.code}]: ${response.error.message}`);
  // Handle specific error codes
  switch (response.error.code) {
    case 'VALIDATION_ERROR':
      // Handle validation errors
      break;
    case 'TTS_GENERATION_FAILED':
      // Handle synthesis failures
      break;
    default:
      // Handle other errors
  }
}
```

### 2. Caching Strategy
The service implements intelligent caching. Identical requests (same text, voice, and output parameters) will return cached results with faster response times.

### 3. Audio File Handling
- Audio files are served via CloudFront CDN for fast global delivery
- Files are automatically cleaned up after 30 days
- URLs are permanent for the lifetime of the file

### 4. Rate Limiting
- Implement exponential backoff for rate limit errors
- Monitor your usage to stay within quotas
- Consider caching responses on your end for frequently requested content

### 5. Health Monitoring
Use the `/health` endpoint to monitor service availability:

```javascript
const checkHealth = async () => {
  try {
    const response = await fetch(`${API_BASE_URL}/health`);
    const health = await response.json();
    return health.healthy;
  } catch (error) {
    return false;
  }
};
```

## Performance Characteristics

- **Typical Response Time**: 200-2000ms (depending on cache hit/miss)
- **Cache Hit Response Time**: 100-300ms
- **Cache Miss Response Time**: 800-2000ms
- **Audio Quality**: High-quality neural voices
- **Supported Languages**: English (US/UK) - expandable
- **Maximum Text Length**: 3,000 characters
- **Audio Formats**: MP3, WAV, OGG
- **CDN Coverage**: Global via CloudFront

## Support and Troubleshooting

### Common Issues

1. **400 Bad Request**: Check request format and parameter values
2. **500 Internal Error**: Temporary service issue, retry with exponential backoff
3. **Audio URL not accessible**: File may have expired or CDN propagation delay

### Monitoring

Monitor these metrics for optimal integration:
- Response times
- Error rates
- Cache hit rates
- Audio file accessibility

### Contact

For integration support or issues, include:
- Request ID from error responses
- Timestamp of the issue
- Complete request payload (without sensitive data)
- Expected vs actual behavior

---

**Last Updated**: September 18, 2025  
**API Version**: 1.0.0  
**Service Status**: Production Ready