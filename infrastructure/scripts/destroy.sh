#!/bin/bash

# TTS API Service Destruction Script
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
      echo "  -e, --environment  Environment to destroy (dev, staging, prod) [default: dev]"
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

echo "🗑️  Destroying TTS API Service in $ENVIRONMENT environment"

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

# Confirmation for production
if [ "$ENVIRONMENT" = "prod" ]; then
  echo "⚠️  WARNING: You are about to destroy the PRODUCTION environment!"
  read -p "Are you sure you want to continue? (type 'yes' to confirm): " confirm
  if [ "$confirm" != "yes" ]; then
    echo "❌ Destruction cancelled"
    exit 1
  fi
fi

# Check if AWS CLI is configured
if ! aws sts get-caller-identity > /dev/null 2>&1; then
  echo "❌ Error: AWS CLI is not configured or credentials are invalid"
  exit 1
fi

# Destroy the stack
echo "🗑️  Destroying stack..."
npx cdk destroy TTSApiStack-$ENVIRONMENT \
  --context environment=$ENVIRONMENT \
  --context region=$REGION \
  --force

echo "✅ Stack destroyed successfully!"

# Clean up outputs file
if [ -f "outputs-$ENVIRONMENT.json" ]; then
  rm "outputs-$ENVIRONMENT.json"
  echo "🧹 Cleaned up outputs file"
fi