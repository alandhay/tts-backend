# Deploy Web Interface to S3
param(
    [string]$Environment = "dev",
    [string]$Profile = "",
    [switch]$Help
)

if ($Help) {
    Write-Host "Usage: .\deploy-web.ps1 [OPTIONS]"
    Write-Host "Options:"
    Write-Host "  -Environment   Environment to deploy to (dev, staging, prod) [default: dev]"
    Write-Host "  -Profile       AWS profile to use"
    Write-Host "  -Help          Show this help message"
    exit 0
}

Write-Host "🌐 Deploying Web Interface to $Environment environment" -ForegroundColor Green

# Set AWS profile if provided
if ($Profile) {
    $env:AWS_PROFILE = $Profile
    Write-Host "Using AWS profile: $Profile" -ForegroundColor Yellow
}

# Get stack outputs
Write-Host "📋 Getting stack information..." -ForegroundColor Blue
try {
    $stackOutputs = aws cloudformation describe-stacks --stack-name "TTSApiStack-$Environment" --query "Stacks[0].Outputs" --output json | ConvertFrom-Json
    
    $webBucketName = ($stackOutputs | Where-Object { $_.OutputKey -eq "WebBucketName" }).OutputValue
    $apiEndpoint = ($stackOutputs | Where-Object { $_.OutputKey -eq "ApiEndpoint" }).OutputValue
    $cloudFrontDomain = ($stackOutputs | Where-Object { $_.OutputKey -eq "CloudFrontDomain" }).OutputValue
    
    if (-not $webBucketName) {
        throw "Could not find WebBucketName in stack outputs"
    }
    
    Write-Host "Web Bucket: $webBucketName" -ForegroundColor Yellow
    Write-Host "API Endpoint: $apiEndpoint" -ForegroundColor Yellow
    Write-Host "CloudFront Domain: $cloudFrontDomain" -ForegroundColor Yellow
    
} catch {
    Write-Host "❌ Error: Could not get stack outputs. Make sure the stack is deployed." -ForegroundColor Red
    Write-Host "Run: npm run infra:deploy:$Environment" -ForegroundColor Yellow
    exit 1
}

# Check if web files exist
$webDir = Join-Path $PSScriptRoot "..\..\web"
if (-not (Test-Path $webDir)) {
    Write-Host "❌ Error: Web directory not found at $webDir" -ForegroundColor Red
    exit 1
}

$requiredFiles = @("index.html", "styles.css", "script.js")
foreach ($file in $requiredFiles) {
    $filePath = Join-Path $webDir $file
    if (-not (Test-Path $filePath)) {
        Write-Host "❌ Error: Required file not found: $file" -ForegroundColor Red
        exit 1
    }
}

# Create a temporary directory for processed files
$tempDir = Join-Path $env:TEMP "tts-web-deploy-$(Get-Date -Format 'yyyyMMdd-HHmmss')"
New-Item -ItemType Directory -Path $tempDir -Force | Out-Null

try {
    Write-Host "📝 Processing web files..." -ForegroundColor Blue
    
    # Copy all files to temp directory
    Copy-Item -Path "$webDir\*" -Destination $tempDir -Recurse -Force
    
    # Update the HTML file with the API endpoint if available
    if ($apiEndpoint) {
        $indexPath = Join-Path $tempDir "index.html"
        $indexContent = Get-Content $indexPath -Raw
        
        # Add a script to auto-configure the API endpoint
        $configScript = @"
<script>
// Auto-configure API endpoint from deployment
document.addEventListener('DOMContentLoaded', function() {
    const apiEndpointInput = document.getElementById('api-endpoint');
    if (apiEndpointInput && !apiEndpointInput.value) {
        apiEndpointInput.value = '$apiEndpoint';
        apiEndpointInput.dispatchEvent(new Event('input'));
    }
});
</script>
"@
        
        $indexContent = $indexContent -replace '</head>', "$configScript`n</head>"
        Set-Content -Path $indexPath -Value $indexContent -Encoding UTF8
        
        Write-Host "✅ Auto-configured API endpoint in web interface" -ForegroundColor Green
    }
    
    # Upload files to S3
    Write-Host "📤 Uploading files to S3..." -ForegroundColor Blue
    
    # Upload HTML files with proper content type
    Get-ChildItem -Path $tempDir -Filter "*.html" | ForEach-Object {
        aws s3 cp $_.FullName "s3://$webBucketName/$($_.Name)" --content-type "text/html" --cache-control "no-cache"
        if ($LASTEXITCODE -ne 0) {
            throw "Failed to upload $($_.Name)"
        }
        Write-Host "  ✅ Uploaded $($_.Name)" -ForegroundColor Green
    }
    
    # Upload CSS files with proper content type
    Get-ChildItem -Path $tempDir -Filter "*.css" | ForEach-Object {
        aws s3 cp $_.FullName "s3://$webBucketName/$($_.Name)" --content-type "text/css" --cache-control "max-age=86400"
        if ($LASTEXITCODE -ne 0) {
            throw "Failed to upload $($_.Name)"
        }
        Write-Host "  ✅ Uploaded $($_.Name)" -ForegroundColor Green
    }
    
    # Upload JS files with proper content type
    Get-ChildItem -Path $tempDir -Filter "*.js" | ForEach-Object {
        aws s3 cp $_.FullName "s3://$webBucketName/$($_.Name)" --content-type "application/javascript" --cache-control "max-age=86400"
        if ($LASTEXITCODE -ne 0) {
            throw "Failed to upload $($_.Name)"
        }
        Write-Host "  ✅ Uploaded $($_.Name)" -ForegroundColor Green
    }
    
    # Upload any other files
    Get-ChildItem -Path $tempDir | Where-Object { $_.Extension -notin @('.html', '.css', '.js') } | ForEach-Object {
        aws s3 cp $_.FullName "s3://$webBucketName/$($_.Name)"
        if ($LASTEXITCODE -ne 0) {
            throw "Failed to upload $($_.Name)"
        }
        Write-Host "  ✅ Uploaded $($_.Name)" -ForegroundColor Green
    }
    
    # Invalidate CloudFront cache
    if ($cloudFrontDomain) {
        Write-Host "🔄 Invalidating CloudFront cache..." -ForegroundColor Blue
        
        # Get distribution ID
        $distributionId = aws cloudfront list-distributions --query "DistributionList.Items[?DomainName=='$cloudFrontDomain'].Id" --output text
        
        if ($distributionId) {
            aws cloudfront create-invalidation --distribution-id $distributionId --paths "/*" | Out-Null
            if ($LASTEXITCODE -eq 0) {
                Write-Host "✅ CloudFront cache invalidation started" -ForegroundColor Green
            } else {
                Write-Host "⚠️  Warning: Could not invalidate CloudFront cache" -ForegroundColor Yellow
            }
        }
    }
    
    Write-Host ""
    Write-Host "🎉 Web interface deployed successfully!" -ForegroundColor Green
    Write-Host ""
    Write-Host "🌐 Access your web interface at:" -ForegroundColor Cyan
    if ($cloudFrontDomain) {
        Write-Host "   https://$cloudFrontDomain" -ForegroundColor White
    } else {
        Write-Host "   http://$webBucketName.s3-website-us-east-1.amazonaws.com" -ForegroundColor White
    }
    Write-Host ""
    Write-Host "💡 The web interface has been pre-configured with your API endpoint:" -ForegroundColor Yellow
    Write-Host "   $apiEndpoint" -ForegroundColor Gray
    Write-Host ""
    Write-Host "🔑 Don't forget to get your API key:" -ForegroundColor Yellow
    Write-Host "   npm run infra:key:$Environment" -ForegroundColor Gray
    
} catch {
    Write-Host "❌ Error: $($_.Exception.Message)" -ForegroundColor Red
    exit 1
} finally {
    # Clean up temp directory
    if (Test-Path $tempDir) {
        Remove-Item -Path $tempDir -Recurse -Force
    }
}