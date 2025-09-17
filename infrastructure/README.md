# TTS API Infrastructure

This directory contains the AWS CDK infrastructure code for the TTS API service.

## Setup

The CDK stack requires AWS CDK dependencies to be installed. To set up the infrastructure:

1. Navigate to the infrastructure directory:
   ```bash
   cd infrastructure
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Build the TypeScript code:
   ```bash
   npm run build
   ```

4. Deploy the stack:
   ```bash
   npm run deploy
   ```

## Dependencies

The infrastructure has its own `package.json` with CDK-specific dependencies:
- `aws-cdk-lib`: AWS CDK library
- `constructs`: CDK constructs library

## Current Status

The CDK stack code has been updated to fix TypeScript compilation issues:
- ✅ Fixed `this.account` → `cdk.Aws.ACCOUNT_ID`
- ✅ Fixed `this.region` → `cdk.Aws.REGION`  
- ✅ Fixed subnet parameter typing

## Note

The CDK dependencies are not installed in the main project to keep the core application lightweight. The infrastructure is designed to be deployed separately from the application code.

## Security Integration

The CDK stack includes:
- API Gateway with API key authentication
- Usage plans and throttling
- CORS configuration
- Security groups and VPC setup
- CloudWatch monitoring and alarms

The security features defined in the CDK stack work together with the application-level security middleware implemented in the main codebase.