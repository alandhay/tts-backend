# Script to test the deployed TTS API for Windows PowerShell
param(
    [string]$Environment = "dev",
    [string]$Profile = "",
    [switch]$Help
)

if ($Help) {
    Write-Host "Usage: .\test-api.ps1 [OPTIONS]"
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

# Get API endpoint and key from outputs
try {
    $outputs = Get-Content $outputsFile | ConvertFrom-Json
    $stackOutputs = $outputs."TTSApiStack-$Environment"
    $apiEndpoint = $stackOutputs.ApiEndpoint
    $apiKeyId = $stackOutputs.ApiKeyId
    
    if (-not $apiEndpoint -or $apiEndpoint -eq "null" -or -not $apiKeyId -or $apiKeyId -eq "null") {
        Write-Host "❌ Error: API endpoint or key ID not found in outputs file" -ForegroundColor Red
        exit 1
    }
} catch {
    Write-Host "❌ Error: Failed to parse outputs file" -ForegroundColor Red
    exit 1
}

# Get API key value
try {
    $apiKeyValue = aws apigateway get-api-key --api-key $apiKeyId --include-value --query 'value' --output text
    if ($LASTEXITCODE -ne 0) {
        throw "AWS CLI error"
    }
} catch {
    Write-Host "❌ Error: Failed to retrieve API key value" -ForegroundColor Red
    exit 1
}

Write-Host "🧪 Testing TTS API..." -ForegroundColor Blue
Write-Host "Endpoint: $apiEndpoint" -ForegroundColor White

# Test health check endpoint
Write-Host ""
Write-Host "1. Testing health check endpoint..." -ForegroundColor Yellow
try {
    $healthResponse = Invoke-RestMethod -Uri "${apiEndpoint}health" -Method Get -ErrorAction Stop
    Write-Host "✅ Health check passed" -ForegroundColor Green
    Write-Host "Response: $($healthResponse | ConvertTo-Json -Compress)" -ForegroundColor Gray
} catch {
    Write-Host "❌ Health check failed" -ForegroundColor Red
    Write-Host "Error: $($_.Exception.Message)" -ForegroundColor Red
}

# Test TTS synthesis endpoint
Write-Host ""
Write-Host "2. Testing TTS synthesis endpoint..." -ForegroundColor Yellow

$requestBody = @{
    text = "Hello, this is a test of the text-to-speech API service."
    voice = @{
        type = "neural"
        gender = "female"
        quality = "high"
        tone = "friendly"
        emotion = "neutral"
    }
    output = @{
        format = "mp3"
        delivery = "link"
        quality = "22kHz"
    }
} | ConvertTo-Json

$headers = @{
    "Content-Type" = "application/json"
    "X-API-Key" = $apiKeyValue
}

try {
    $ttsResponse = Invoke-RestMethod -Uri "${apiEndpoint}synthesize" -Method Post -Body $requestBody -Headers $headers -ErrorAction Stop
    Write-Host "✅ TTS synthesis passed" -ForegroundColor Green
    Write-Host "Response: $($ttsResponse | ConvertTo-Json -Compress)" -ForegroundColor Gray
} catch {
    Write-Host "❌ TTS synthesis failed" -ForegroundColor Red
    Write-Host "Error: $($_.Exception.Message)" -ForegroundColor Red
    if ($_.Exception.Response) {
        $reader = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())
        $responseBody = $reader.ReadToEnd()
        Write-Host "Response Body: $responseBody" -ForegroundColor Red
    }
}

Write-Host ""
Write-Host "✅ API testing completed!" -ForegroundColor Green