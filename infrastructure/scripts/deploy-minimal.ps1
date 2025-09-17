# Minimal TTS API Service Deployment Script
param(
    [string]$Environment = "dev",
    [string]$Region = "us-east-1"
)

Write-Host "Deploying TTS API Service to $Environment environment" -ForegroundColor Green

# Check AWS CLI
aws sts get-caller-identity
if ($LASTEXITCODE -ne 0) {
    Write-Host "Error: AWS CLI not configured" -ForegroundColor Red
    exit 1
}

# Create minimal dist directory with just the handler
Write-Host "Creating minimal build..." -ForegroundColor Blue
Set-Location ..

# Create dist directory
if (!(Test-Path "dist")) {
    New-Item -ItemType Directory -Path "dist" -Force
}

# Copy just the essential files for Lambda
Copy-Item "src/handlers/lambda-handler.js" "dist/index.js" -ErrorAction SilentlyContinue
if (!(Test-Path "dist/index.js")) {
    # If JS file doesn't exist, create a minimal one
    @"
const { handler } = require('./lambda-handler');
module.exports = { handler };
"@ | Out-File -FilePath "dist/index.js" -Encoding UTF8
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

# Deploy stack
Write-Host "Deploying stack..." -ForegroundColor Blue
npx cdk deploy "TTSApiStack-$Environment" --context environment=$Environment --context region=$Region --require-approval never --outputs-file "outputs-$Environment.json"
if ($LASTEXITCODE -ne 0) {
    Write-Host "Error: Deployment failed" -ForegroundColor Red
    exit 1
}

Write-Host "Deployment completed!" -ForegroundColor Green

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
    if ($stackOutputs.WebInterfaceUrl) {
        Write-Host "Web Interface: $($stackOutputs.WebInterfaceUrl)" -ForegroundColor White
    }
}