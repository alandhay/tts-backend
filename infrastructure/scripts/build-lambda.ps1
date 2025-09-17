# Build script for Lambda function
param(
    [switch]$Help
)

if ($Help) {
    Write-Host "Usage: .\build-lambda.ps1"
    Write-Host "Builds the Lambda function code for deployment"
    exit 0
}

Write-Host "📦 Building Lambda function..." -ForegroundColor Blue

# Navigate to project root
Set-Location ..

# Install dependencies if needed
if (-not (Test-Path "node_modules")) {
    Write-Host "📦 Installing dependencies..." -ForegroundColor Yellow
    npm install
    if ($LASTEXITCODE -ne 0) {
        Write-Host "❌ Error: Failed to install dependencies" -ForegroundColor Red
        exit 1
    }
}

# Build TypeScript
Write-Host "🔨 Compiling TypeScript..." -ForegroundColor Yellow
npm run build
if ($LASTEXITCODE -ne 0) {
    Write-Host "❌ Error: Failed to compile TypeScript" -ForegroundColor Red
    exit 1
}

# Check if dist directory exists
if (-not (Test-Path "dist")) {
    Write-Host "❌ Error: dist directory not found after build" -ForegroundColor Red
    exit 1
}

Write-Host "✅ Lambda function built successfully!" -ForegroundColor Green
Write-Host "📁 Output directory: dist/" -ForegroundColor Gray

# Return to infrastructure directory
Set-Location infrastructure