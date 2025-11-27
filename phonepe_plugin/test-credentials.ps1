# Test PhonePe Credentials
Write-Host "==================================" -ForegroundColor Cyan
Write-Host "PhonePe Credentials Test" -ForegroundColor Cyan
Write-Host "==================================" -ForegroundColor Cyan
Write-Host ""

# Load .env file
$envFile = Get-Content .env
$env = @{}
foreach ($line in $envFile) {
    if ($line -match '^([^#][^=]+)=(.*)$') {
        $key = $matches[1].Trim()
        $value = $matches[2].Trim()
        $env[$key] = $value
    }
}

Write-Host "Merchant ID: $($env['PHONEPE_MERCHANT_ID'])" -ForegroundColor Yellow
Write-Host "Salt Key: $($env['PHONEPE_SALT_KEY'])" -ForegroundColor Yellow
Write-Host "Salt Index: $($env['PHONEPE_SALT_INDEX'])" -ForegroundColor Yellow
Write-Host "Base URL: $($env['PHONEPE_BASE_URL'])" -ForegroundColor Yellow
Write-Host ""

# Check if salt key is base64
$saltKey = $env['PHONEPE_SALT_KEY']
Write-Host "Salt Key Length: $($saltKey.Length)" -ForegroundColor Gray

# Try to decode if it looks like base64
if ($saltKey -match '^[A-Za-z0-9+/]+=*$') {
    Write-Host "Salt key appears to be base64 encoded" -ForegroundColor Yellow
    try {
        $decoded = [System.Text.Encoding]::UTF8.GetString([System.Convert]::FromBase64String($saltKey))
        Write-Host "Decoded Salt Key: $decoded" -ForegroundColor Green
    } catch {
        Write-Host "Could not decode as base64" -ForegroundColor Red
    }
} else {
    Write-Host "Salt key appears to be plain text" -ForegroundColor Green
}

Write-Host ""
Write-Host "Testing server health..." -ForegroundColor Yellow
try {
    $health = Invoke-RestMethod -Uri "http://localhost:5000/health" -Method Get
    Write-Host "✓ Server is running" -ForegroundColor Green
    Write-Host "  Status: $($health.status)" -ForegroundColor Gray
} catch {
    Write-Host "✗ Server is not running" -ForegroundColor Red
    Write-Host "  Please start with: npm run dev" -ForegroundColor Gray
}
