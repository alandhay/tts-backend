# TTS API Service Deployment Guide

This guide covers the deployment of the TTS API Service to AWS using AWS CDK.

## Prerequisites

### Required Software
- **Node.js 18+** and npm
- **AWS CLI** configured with appropriate credentials
- **AWS CDK CLI** installed globally: `npm install -g aws-cdk`
- **PowerShell** (for Windows deployment scripts)

### AWS Requirements
- AWS account with appropriate permissions
- AWS CLI configured with credentials that have permissions for:
  - Lambda functions
  - API Gateway
  - S3 buckets
  - CloudFront distributions
  - ElastiCache
  - VPC and networking resources
  - IAM roles and policies
  - CloudFormation stacks

## Quick Start

### 1. Install Dependencies
```bash
# Install main project dependencies
npm install

# Install infrastructure dependencies
npm run infra:install
```

### 2. Build the Application
```bash
# Build the Lambda function code
npm run build
```

### 3. Deploy to Development Environment
```bash
# Deploy infrastructure to dev environment
npm run infra:deploy:dev
```

### 4. Deploy Web Interface
```bash
# Deploy the web testing interface
npm run web:deploy:dev
```

### 5. Get API Key
```bash
# Retrieve the API key for authentication
npm run infra:key:dev
```

### 6. Test the Deployment
```bash
# Test the deployed API
npm run infra:test:dev
```

### 7. Access Web Interface
Open the web interface URL provided in the deployment output to test the API with a user-friendly interface.

## Environment-Specific Deployment

### Development Environment
```bash
npm run infra:deploy:dev     # Deploy infrastructure
npm run web:deploy:dev       # Deploy web interface
npm run infra:key:dev        # Get API key
npm run infra:test:dev       # Test API
npm run infra:destroy:dev    # Clean up (when done)
```

### Staging Environment
```bash
npm run infra:deploy:staging     # Deploy infrastructure
npm run web:deploy:staging       # Deploy web interface
npm run infra:key:staging        # Get API key
npm run infra:test:staging       # Test API
npm run infra:destroy:staging    # Clean up (when done)
```

### Production Environment
```bash
npm run infra:deploy:prod     # Deploy infrastructure
npm run web:deploy:prod       # Deploy web interface
npm run infra:key:prod        # Get API key
npm run infra:test:prod       # Test API
# Note: Production destruction requires manual confirmation
npm run infra:destroy:prod    # Clean up (requires confirmation)
```

## Manual Deployment (Advanced)

If you prefer to use the PowerShell scripts directly:

```powershell
# Navigate to infrastructure directory
cd infrastructure

# Deploy with custom options
.\scripts\deploy.ps1 -Environment dev -Region us-west-2 -Profile myprofile

# Get API key
.\scripts\get-api-key.ps1 -Environment dev -Profile myprofile

# Test API
.\scripts\test-api.ps1 -Environment dev -Profile myprofile

# Destroy stack
.\scripts\destroy.ps1 -Environment dev -Profile myprofile
```

## Architecture Overview

The deployment creates the following AWS resources:

### Core Services
- **AWS Lambda**: Serverless compute for TTS processing
- **API Gateway**: RESTful API with authentication and throttling
- **AWS Polly**: Text-to-speech synthesis service
- **S3 Bucket**: Storage for generated audio files
- **CloudFront**: CDN for fast global audio delivery

### Performance & Caching
- **ElastiCache Redis**: Distributed caching layer
- **Lambda Memory Cache**: In-function caching
- **CloudFront Edge Cache**: Global edge caching

### Security & Networking
- **VPC**: Network isolation with public/private subnets
- **Security Groups**: Network access control
- **IAM Roles**: Least-privilege access policies
- **API Keys**: Request authentication

### Monitoring & Logging
- **CloudWatch Logs**: Centralized logging
- **X-Ray Tracing**: Distributed request tracing
- **CloudWatch Metrics**: Performance monitoring

## Environment Configurations

Each environment has different resource configurations:

### Development (dev)
- **Lambda**: 512MB memory, 30s timeout
- **API Gateway**: 100 req/sec rate limit, 10K/month quota
- **S3**: 7-day lifecycle, destroy on stack deletion
- **ElastiCache**: t3.micro single node
- **CloudFront**: North America + Europe only

### Staging (staging)
- **Lambda**: 1024MB memory, 30s timeout
- **API Gateway**: 500 req/sec rate limit, 50K/month quota
- **S3**: 14-day lifecycle, retain on stack deletion
- **ElastiCache**: t3.small single node
- **CloudFront**: North America + Europe only

### Production (prod)
- **Lambda**: 1024MB memory, 30s timeout
- **API Gateway**: 1000 req/sec rate limit, 100K/month quota
- **S3**: 30-day lifecycle, retain on stack deletion
- **ElastiCache**: t3.medium with 2 nodes
- **CloudFront**: Global distribution

## Web Interface

The deployment includes a modern web interface for testing the TTS API without needing command-line tools.

### Features
- **User-friendly interface** for testing all API features
- **Real-time audio playback** of generated speech
- **Complete API configuration** with all voice and output options
- **Response inspection** with formatted JSON and cURL commands
- **Connection testing** and status monitoring
- **Auto-configuration** with deployed API endpoint

### Access
After deployment, the web interface is available at the CloudFront URL provided in the deployment output:
```
https://your-cloudfront-domain.cloudfront.net
```

The interface will be pre-configured with your API endpoint. You just need to:
1. Enter your API key (get it with `npm run infra:key:dev`)
2. Enter text to convert
3. Configure voice and output settings
4. Click "Generate Speech"

## API Usage

You can also use the API directly as follows:

### Authentication
Include the API key in the `X-API-Key` header:
```bash
curl -H "X-API-Key: YOUR_API_KEY" https://your-api-endpoint/health
```

### Health Check
```bash
GET /health
```

### Text-to-Speech Synthesis
```bash
POST /synthesize
Content-Type: application/json
X-API-Key: YOUR_API_KEY

{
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
}
```

## Monitoring and Troubleshooting

### View Logs
```bash
# View Lambda function logs
aws logs tail /aws/lambda/TTSApiStack-dev-TTSLambdaFunction --follow

# View API Gateway logs (if enabled)
aws logs tail API-Gateway-Execution-Logs_YOUR_API_ID/dev --follow
```

### Check Stack Status
```bash
aws cloudformation describe-stacks --stack-name TTSApiStack-dev
```

### Common Issues

1. **CDK Bootstrap Required**
   ```bash
   npx cdk bootstrap --region us-east-1
   ```

2. **Lambda Build Fails**
   - Ensure TypeScript compiles without errors: `npm run build`
   - Check that `dist/` directory exists after build

3. **API Key Not Working**
   - Verify API key is included in `X-API-Key` header
   - Check usage plan association in AWS Console

4. **VPC Deployment Issues**
   - Ensure sufficient IP addresses in subnets
   - Check NAT Gateway configuration for outbound access

5. **Redis Connection Issues**
   - Verify Lambda is deployed in VPC
   - Check security group rules allow Redis access

## Cost Optimization

The infrastructure is designed for cost efficiency:

- **Serverless Architecture**: Pay only for actual usage
- **Intelligent Caching**: Reduces Polly API calls
- **S3 Lifecycle Policies**: Automatic cleanup of old files
- **Regional Endpoints**: Reduces data transfer costs
- **Appropriate Instance Sizes**: Right-sized for each environment

### Estimated Monthly Costs (USD)

**Development Environment:**
- Lambda: $5-20 (depending on usage)
- API Gateway: $3-10
- S3: $1-5
- ElastiCache: $15
- CloudFront: $1-5
- **Total: ~$25-55/month**

**Production Environment:**
- Lambda: $20-100 (depending on usage)
- API Gateway: $10-50
- S3: $5-20
- ElastiCache: $60
- CloudFront: $5-30
- **Total: ~$100-260/month**

## Security Best Practices

The deployment implements several security measures:

- **API Key Authentication**: Required for all API calls
- **VPC Isolation**: Lambda and Redis in private subnets
- **Least Privilege IAM**: Minimal required permissions
- **S3 Private Access**: No public bucket access
- **HTTPS Only**: All traffic encrypted in transit
- **Request Validation**: Input validation at API Gateway
- **Rate Limiting**: Protection against abuse

## Backup and Disaster Recovery

- **Infrastructure as Code**: Complete infrastructure reproducible from code
- **Multi-AZ Deployment**: High availability across availability zones
- **S3 Versioning**: Can be enabled for audio file versioning
- **CloudFormation Stack**: Easy rollback capabilities
- **Environment Separation**: Isolated environments prevent cross-contamination

## Maintenance

### Regular Tasks
- Monitor CloudWatch metrics and logs
- Review and rotate API keys periodically
- Update Lambda runtime and dependencies
- Review S3 storage costs and lifecycle policies
- Monitor ElastiCache performance metrics

### Updates and Patches
1. Update application code
2. Run tests: `npm test`
3. Build application: `npm run build`
4. Deploy to staging: `npm run infra:deploy:staging`
5. Test staging deployment: `npm run infra:test:staging`
6. Deploy to production: `npm run infra:deploy:prod`

## Support and Troubleshooting

For issues with deployment:

1. Check AWS CloudFormation console for stack events
2. Review Lambda function logs in CloudWatch
3. Verify AWS credentials and permissions
4. Check CDK version compatibility
5. Review the infrastructure README for detailed troubleshooting

## Clean Up

To avoid ongoing charges, destroy resources when no longer needed:

```bash
# Development
npm run infra:destroy:dev

# Staging  
npm run infra:destroy:staging

# Production (requires confirmation)
npm run infra:destroy:prod
```

**Warning**: This permanently deletes all resources including stored audio files (unless retention policies are configured).