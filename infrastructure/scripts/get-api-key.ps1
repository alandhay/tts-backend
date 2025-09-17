# Script to retrieve API key value for Windows PowerShell
param(
    [string]$Environment = "dev",
    [string]$Profile = "",
    [switch]$Help
)

if ($Help) {
    Write-Host "Usage: .\get-api-key.ps1 [OPTIONS]"
    Write-Host "Options:"
    Write-Host "  -Environment   Environment (dev, staging, prod) [default: dev]"
    Write-Host "  -Profile       AWS profile to use"
    Write-Host "  -Help          Show this help message"
    exit 0
}

# Set AWS profile if provided
if ($Profile) {
    $env:AWS_PROFILE = $Profile
}

# Check if outputs file exists
$outputsFile = "outputs-$Environment.json"
if (-not (Test-Path $outputsFile)) {
    Write-Host "❌ Error: Outputs file $outputsFile not found. Deploy the stack first." -ForegroundColor Red
    exit 1
}

# Get API key ID from outputs
try {
    $outputs = Get-Content $outputsFile | ConvertFrom-Json
    $apiKeyId = $outputs."TTSApiStack-$Environment".ApiKeyId
    
    if (-not $apiKeyId -or $apiKeyId -eq "null") {
        Write-Host "❌ Error: API Key ID not found in outputs file" -ForegroundColor Red
        exit 1
    }
} catch {
    Write-Host "❌ Error: Failed to parse outputs file" -ForegroundColor Red
    exit 1
}

# Get API key value
Write-Host "🔑 Retrieving API key value..." -ForegroundColor Blue
try {
    $apiKeyValue = aws apigateway get-api-key --api-key $apiKeyId --include-value --query 'value' --output text
    if ($LASTEXITCODE -ne 0) {
        throw "AWS CLI error"
    }
} catch {
    Write-Host "❌ Error: Failed to retrieve API key value" -ForegroundColor Red
    exit 1
}

Write-Host "✅ API Key Information:" -ForegroundColor Green
Write-Host "Key ID: $apiKeyId" -ForegroundColor White
Write-Host "Key Value: $apiKeyValue" -ForegroundColor White
Write-Host ""
Write-Host "💡 Use this key in the X-API-Key header for API requests" -ForegroundColor Yellow