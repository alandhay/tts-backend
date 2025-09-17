# Basic TTS API Service Deployment Script
param(
    [string]$Environment = "dev",
    [string]$Region = "us-east-1",
    [string]$Profile = ""
)

Write-Host "Deploying TTS API Service to $Environment environment" -ForegroundColor Green

# Set AWS profile if provided
if ($Profile) {
    $env:AWS_PROFILE = $Profile
    Write-Host "Using AWS profile: $Profile" -ForegroundColor Yellow
}

# Check AWS CLI
Write-Host "Checking AWS CLI..." -ForegroundColor Blue
aws sts get-caller-identity
if ($LASTEXITCODE -ne 0) {
    Write-Host "Error: AWS CLI not configured" -ForegroundColor Red
    exit 1
}

# Build Lambda function
Write-Host "Building Lambda function..." -ForegroundColor Blue
Set-Location ..
npm run build
if ($LASTEXITCODE -ne 0) {
    Write-Host "Error: Build failed" -ForegroundColor Red
    exit 1
}
Set-Location infrastructure

# Install CDK dependencies
Write-Host "Installing CDK dependencies..." -ForegroundColor Blue
npm install
if ($LASTEXITCODE -ne 0) {
    Write-Host "Error: CDK install failed" -ForegroundColor Red
    exit 1
}

# Bootstrap CDK
Write-Host "Bootstrapping CDK..." -ForegroundColor Blue
npx cdk bootstrap --region $Region
if ($LASTEXITCODE -ne 0) {
    Write-Host "Warning: CDK bootstrap may have failed, continuing..." -ForegroundColor Yellow
}

# Deploy stack
Write-Host "Deploying stack..." -ForegroundColor Blue
npx cdk deploy "TTSApiStack-$Environment" --context environment=$Environment --context region=$Region --require-approval never --outputs-file "outputs-$Environment.json"
if ($LASTEXITCODE -ne 0) {
    Write-Host "Error: Deployment failed" -ForegroundColor Red
    exit 1
}

Write-Host "Deployment completed successfully!" -ForegroundColor Green

# Show outputs
$outputsFile = "outputs-$Environment.json"
if (Test-Path $outputsFile) {
    $outputs = Get-Content $outputsFile | ConvertFrom-Json
    $stackOutputs = $outputs."TTSApiStack-$Environment"
    
    Write-Host ""
    Write-Host "Important Information:" -ForegroundColor Cyan
    Write-Host "API Endpoint: $($stackOutputs.ApiEndpoint)" -ForegroundColor White
    Write-Host "API Key ID: $($stackOutputs.ApiKeyId)" -ForegroundColor White
    Write-Host "CloudFront Domain: $($stackOutputs.CloudFrontDomain)" -ForegroundColor White
    Write-Host "Web Interface: $($stackOutputs.WebInterfaceUrl)" -ForegroundColor White
    Write-Host ""
    Write-Host "To get the API key value, run:" -ForegroundColor Yellow
    Write-Host "aws apigateway get-api-key --api-key $($stackOutputs.ApiKeyId) --include-value --query 'value' --output text" -ForegroundColor Gray
}