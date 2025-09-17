#!/bin/bash

# Script to test the deployed TTS API
set -e

# Default values
ENVIRONMENT="dev"
PROFILE=""

# Parse command line arguments
while [[ $# -gt 0 ]]; do
  case $1 in
    -e|--environment)
      ENVIRONMENT="$2"
      shift 2
      ;;
    -p|--profile)
      PROFILE="$2"
      shift 2
      ;;
    -h|--help)
      echo "Usage: $0 [OPTIONS]"
      echo "Options:"
      echo "  -e, --environment  Environment (dev, staging, prod) [default: dev]"
      echo "  -p, --profile      AWS profile to use"
      echo "  -h, --help         Show this help message"
      exit 0
      ;;
    *)
      echo "Unknown option $1"
      exit 1
      ;;
  esac
done

# Set AWS profile if provided
if [ ! -z "$PROFILE" ]; then
  export AWS_PROFILE=$PROFILE
fi

# Check if outputs file exists
OUTPUTS_FILE="outputs-$ENVIRONMENT.json"
if [ ! -f "$OUTPUTS_FILE" ]; then
  echo "❌ Error: Outputs file $OUTPUTS_FILE not found. Deploy the stack first."
  exit 1
fi

# Get API endpoint and key from outputs
API_ENDPOINT=$(jq -r '.["TTSApiStack-'$ENVIRONMENT'"].ApiEndpoint' $OUTPUTS_FILE)
API_KEY_ID=$(jq -r '.["TTSApiStack-'$ENVIRONMENT'"].ApiKeyId' $OUTPUTS_FILE)

if [ "$API_ENDPOINT" = "null" ] || [ "$API_KEY_ID" = "null" ]; then
  echo "❌ Error: API endpoint or key ID not found in outputs file"
  exit 1
fi

# Get API key value
API_KEY_VALUE=$(aws apigateway get-api-key --api-key $API_KEY_ID --include-value --query 'value' --output text)

echo "🧪 Testing TTS API..."
echo "Endpoint: $API_ENDPOINT"

# Test health check endpoint
echo ""
echo "1. Testing health check endpoint..."
HEALTH_RESPONSE=$(curl -s -w "\nHTTP_CODE:%{http_code}" "${API_ENDPOINT}health")
echo "Response: $HEALTH_RESPONSE"

# Test TTS synthesis endpoint
echo ""
echo "2. Testing TTS synthesis endpoint..."
TTS_RESPONSE=$(curl -s -w "\nHTTP_CODE:%{http_code}" \
  -X POST \
  -H "Content-Type: application/json" \
  -H "X-API-Key: $API_KEY_VALUE" \
  -d '{
    "text": "Hello, this is a test of the text-to-speech API service.",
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
  }' \
  "${API_ENDPOINT}synthesize")

echo "Response: $TTS_RESPONSE"

echo ""
echo "✅ API testing completed!"