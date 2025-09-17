#!/bin/bash

# TTS API Service Deployment Script
set -e

# Default values
ENVIRONMENT="dev"
REGION="us-east-1"
PROFILE=""

# Parse command line arguments
while [[ $# -gt 0 ]]; do
  case $1 in
    -e|--environment)
      ENVIRONMENT="$2"
      shift 2
      ;;
    -r|--region)
      REGION="$2"
      shift 2
      ;;
    -p|--profile)
      PROFILE="$2"
      shift 2
      ;;
    -h|--help)
      echo "Usage: $0 [OPTIONS]"
      echo "Options:"
      echo "  -e, --environment  Environment to deploy to (dev, staging, prod) [default: dev]"
      echo "  -r, --region       AWS region [default: us-east-1]"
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

echo "🚀 Deploying TTS API Service to $ENVIRONMENT environment in $REGION"

# Set AWS profile if provided
if [ ! -z "$PROFILE" ]; then
  export AWS_PROFILE=$PROFILE
  echo "Using AWS profile: $PROFILE"
fi

# Validate environment
if [[ ! "$ENVIRONMENT" =~ ^(dev|staging|prod)$ ]]; then
  echo "❌ Error: Environment must be one of: dev, staging, prod"
  exit 1
fi

# Check if AWS CLI is configured
if ! aws sts get-caller-identity > /dev/null 2>&1; then
  echo "❌ Error: AWS CLI is not configured or credentials are invalid"
  exit 1
fi

# Build the Lambda function
echo "📦 Building Lambda function..."
cd ..
npm run build
cd infrastructure

# Install CDK dependencies
echo "📦 Installing CDK dependencies..."
npm install

# Bootstrap CDK if needed (only for first deployment)
echo "🔧 Checking CDK bootstrap..."
if ! aws cloudformation describe-stacks --stack-name CDKToolkit --region $REGION > /dev/null 2>&1; then
  echo "🔧 Bootstrapping CDK..."
  npx cdk bootstrap --region $REGION
fi

# Synthesize the stack
echo "🔍 Synthesizing CDK stack..."
npx cdk synth --context environment=$ENVIRONMENT --context region=$REGION

# Deploy the stack
echo "🚀 Deploying stack..."
npx cdk deploy TTSApiStack-$ENVIRONMENT \
  --context environment=$ENVIRONMENT \
  --context region=$REGION \
  --require-approval never \
  --outputs-file outputs-$ENVIRONMENT.json

echo "✅ Deployment completed successfully!"
echo "📄 Stack outputs saved to outputs-$ENVIRONMENT.json"

# Display important outputs
if [ -f "outputs-$ENVIRONMENT.json" ]; then
  echo ""
  echo "🔑 Important Information:"
  echo "API Endpoint: $(jq -r '.["TTSApiStack-'$ENVIRONMENT'"].ApiEndpoint' outputs-$ENVIRONMENT.json)"
  echo "API Key ID: $(jq -r '.["TTSApiStack-'$ENVIRONMENT'"].ApiKeyId' outputs-$ENVIRONMENT.json)"
  echo "CloudFront Domain: $(jq -r '.["TTSApiStack-'$ENVIRONMENT'"].CloudFrontDomain' outputs-$ENVIRONMENT.json)"
  echo ""
  echo "💡 To get the API key value, run:"
  echo "aws apigateway get-api-key --api-key $(jq -r '.["TTSApiStack-'$ENVIRONMENT'"].ApiKeyId' outputs-$ENVIRONMENT.json) --include-value --query 'value' --output text"
fi