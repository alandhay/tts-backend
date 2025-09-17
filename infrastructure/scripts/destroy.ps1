# TTS API Service Destruction Script for Windows PowerShell
param(
    [string]$Environment = "dev",
    [string]$Region = "us-east-1",
    [string]$Profile = "",
    [switch]$Help
)

if ($Help) {
    Write-Host "Usage: .\destroy.ps1 [OPTIONS]"
    Write-Host "Options:"
    Write-Host "  -Environment   Environment to destroy (dev, staging, prod) [default: dev]"
    Write-Host "  -Region        AWS region [default: us-east-1]"
    Write-Host "  -Profile       AWS profile to use"
    Write-Host "  -Help          Show this help message"
    exit 0
}

Write-Host "🗑️  Destroying TTS API Service in $Environment environment" -ForegroundColor Red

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

# Confirmation for production
if ($Environment -eq "prod") {
    Write-Host "⚠️  WARNING: You are about to destroy the PRODUCTION environment!" -ForegroundColor Red
    $confirm = Read-Host "Are you sure you want to continue? (type 'yes' to confirm)"
    if ($confirm -ne "yes") {
        Write-Host "❌ Destruction cancelled" -ForegroundColor Yellow
        exit 1
    }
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

# Destroy the stack
Write-Host "🗑️  Destroying stack..." -ForegroundColor Red
npx cdk destroy "TTSApiStack-$Environment" --context environment=$Environment --context region=$Region --force
if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Error: Failed to destroy stack" -ForegroundColor Red
    exit 1
}

Write-Host "✅ Stack destroyed successfully!" -ForegroundColor Green

# Clean up outputs file
$outputsFile = "outputs-$Environment.json"
if (Test-Path $outputsFile) {
    Remove-Item $outputsFile
    Write-Host "🧹 Cleaned up outputs file" -ForegroundColor Yellow
}