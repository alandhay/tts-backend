#!/bin/bash

# Script to retrieve API key value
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

# Get API key ID from outputs
API_KEY_ID=$(jq -r '.["TTSApiStack-'$ENVIRONMENT'"].ApiKeyId' $OUTPUTS_FILE)

if [ "$API_KEY_ID" = "null" ]; then
  echo "❌ Error: API Key ID not found in outputs file"
  exit 1
fi

# Get API key value
echo "🔑 Retrieving API key value..."
API_KEY_VALUE=$(aws apigateway get-api-key --api-key $API_KEY_ID --include-value --query 'value' --output text)

echo "✅ API Key Information:"
echo "Key ID: $API_KEY_ID"
echo "Key Value: $API_KEY_VALUE"
echo ""
echo "💡 Use this key in the X-API-Key header for API requests"