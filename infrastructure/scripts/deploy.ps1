# TTS API Service Deployment Script for Windows PowerShell
param(
    [string]$Environment = "dev",
    [string]$Region = "us-east-1",
    [string]$Profile = "",
    [switch]$Help
)

if ($Help) {
    Write-Host "Usage: .\deploy.ps1 [OPTIONS]"
    Write-Host "Options:"
    Write-Host "  -Environment   Environment to deploy to (dev, staging, prod) [default: dev]"
    Write-Host "  -Region        AWS region [default: us-east-1]"
    Write-Host "  -Profile       AWS profile to use"
    Write-Host "  -Help          Show this help message"
    exit 0
}

Write-Host "🚀 Deploying TTS API Service to $Environment environment in $Region" -ForegroundColor Green

# Set AWS profile if provided
if ($Profile) {
    $env:AWS_PROFILE = $Profile
    Write-Host "Using AWS profile: $Profile" -ForegroundColor Yellow
}

# Validate environment
if ($Environment -notin @("dev", "staging", "prod")) {
    Write-Host "❌ Error: Environment must be one of: dev, staging, prod" -ForegroundColor Red
    exit 1
}

# Check if AWS CLI is configured
try {
    aws sts get-caller-identity | Out-Null
    if ($LASTEXITCODE -ne 0) {
        throw "AWS CLI error"
    }
} catch {
    Write-Host "❌ Error: AWS CLI is not configured or credentials are invalid" -ForegroundColor Red
    exit 1
}

# Build the Lambda function
Write-Host "📦 Building Lambda function..." -ForegroundColor Blue
Set-Location ..
npm run build
if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Error: Failed to build Lambda function" -ForegroundColor Red
    exit 1
}
Set-Location infrastructure

# Install CDK dependencies
Write-Host "📦 Installing CDK dependencies..." -ForegroundColor Blue
npm install
if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Error: Failed to install CDK dependencies" -ForegroundColor Red
    exit 1
}

# Bootstrap CDK if needed
Write-Host "🔧 Checking CDK bootstrap..." -ForegroundColor Blue
try {
    aws cloudformation describe-stacks --stack-name CDKToolkit --region $Region | Out-Null
    if ($LASTEXITCODE -ne 0) {
        throw "Stack not found"
    }
} catch {
    Write-Host "🔧 Bootstrapping CDK..." -ForegroundColor Yellow
    npx cdk bootstrap --region $Region
    if ($LASTEXITCODE -ne 0) {
        Write-Host "❌ Error: Failed to bootstrap CDK" -ForegroundColor Red
        exit 1
    }
}

# Synthesize the stack
Write-Host "🔍 Synthesizing CDK stack..." -ForegroundColor Blue
npx cdk synth --context environment=$Environment --context region=$Region
if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Error: Failed to synthesize stack" -ForegroundColor Red
    exit 1
}

# Deploy the stack
Write-Host "🚀 Deploying stack..." -ForegroundColor Blue
npx cdk deploy "TTSApiStack-$Environment" --context environment=$Environment --context region=$Region --require-approval never --outputs-file "outputs-$Environment.json"
if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Error: Failed to deploy stack" -ForegroundColor Red
    exit 1
}

Write-Host "✅ Deployment completed successfully!" -ForegroundColor Green
Write-Host "📄 Stack outputs saved to outputs-$Environment.json" -ForegroundColor Yellow

# Display important outputs
$outputsFile = "outputs-$Environment.json"
if (Test-Path $outputsFile) {
    $outputs = Get-Content $outputsFile | ConvertFrom-Json
    $stackOutputs = $outputs."TTSApiStack-$Environment"
    
    Write-Host ""
    Write-Host "🔑 Important Information:" -ForegroundColor Cyan
    Write-Host "API Endpoint: $($stackOutputs.ApiEndpoint)" -ForegroundColor White
    Write-Host "API Key ID: $($stackOutputs.ApiKeyId)" -ForegroundColor White
    Write-Host "CloudFront Domain: $($stackOutputs.CloudFrontDomain)" -ForegroundColor White
    Write-Host ""
    Write-Host "💡 To get the API key value, run:" -ForegroundColor Yellow
    Write-Host "aws apigateway get-api-key --api-key $($stackOutputs.ApiKeyId) --include-value --query 'value' --output text" -ForegroundColor Gray
}