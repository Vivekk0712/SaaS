# PhonePe Payment Test Script (PowerShell)
# Tests the payment initiation endpoint

Write-Host "==================================" -ForegroundColor Cyan
Write-Host "PhonePe Payment Plugin - Test" -ForegroundColor Cyan
Write-Host "==================================" -ForegroundColor Cyan
Write-Host ""

$baseUrl = "http://localhost:5000"

# Test 1: Health Check
Write-Host "Test 1: Health Check" -ForegroundColor Yellow
try {
    $response = Invoke-RestMethod -Uri "$baseUrl/health" -Method Get
    Write-Host "✓ Server is running" -ForegroundColor Green
    Write-Host "  Status: $($response.status)" -ForegroundColor Gray
    Write-Host ""
} catch {
    Write-Host "✗ Server is not running" -ForegroundColor Red
    Write-Host "  Please start the server with: npm run dev" -ForegroundColor Gray
    exit 1
}

# Test 2: Initiate Payment
Write-Host "Test 2: Initiate Payment (₹1)" -ForegroundColor Yellow
try {
    $body = @{
        amount = 100
    } | ConvertTo-Json

    $response = Invoke-RestMethod -Uri "$baseUrl/api/phonepe/pay" `
        -Method Post `
        -ContentType "application/json" `
        -Body $body

    if ($response.success) {
        Write-Host "✓ Payment initiated successfully" -ForegroundColor Green
        Write-Host "  Transaction ID: $($response.transactionId)" -ForegroundColor Gray
        Write-Host "  Checkout URL: $($response.checkoutUrl)" -ForegroundColor Gray
        Write-Host ""
        Write-Host "Opening payment page in browser..." -ForegroundColor Cyan
        Start-Process $response.checkoutUrl
        
        # Save transaction ID for status check
        $txnId = $response.transactionId
        
        Write-Host ""
        Write-Host "Complete the payment in your browser, then press Enter to check status..." -ForegroundColor Yellow
        Read-Host
        
        # Test 3: Check Payment Status
        Write-Host "Test 3: Check Payment Status" -ForegroundColor Yellow
        try {
            $statusResponse = Invoke-RestMethod -Uri "$baseUrl/api/phonepe/status/$txnId" -Method Get
            Write-Host "✓ Status retrieved successfully" -ForegroundColor Green
            Write-Host "  Status: $($statusResponse.status)" -ForegroundColor Gray
            Write-Host "  Transaction ID: $($statusResponse.transactionId)" -ForegroundColor Gray
            Write-Host "  Amount: ₹$([math]::Round($statusResponse.amount / 100, 2))" -ForegroundColor Gray
            
            if ($statusResponse.status -eq "SUCCESS") {
                Write-Host ""
                Write-Host "🎉 Payment completed successfully!" -ForegroundColor Green
            } elseif ($statusResponse.status -eq "PENDING") {
                Write-Host ""
                Write-Host "⏳ Payment is still pending" -ForegroundColor Yellow
            } else {
                Write-Host ""
                Write-Host "❌ Payment failed" -ForegroundColor Red
            }
        } catch {
            Write-Host "✗ Failed to check status" -ForegroundColor Red
            Write-Host "  Error: $($_.Exception.Message)" -ForegroundColor Gray
        }
    } else {
        Write-Host "✗ Payment initiation failed" -ForegroundColor Red
        Write-Host "  Message: $($response.message)" -ForegroundColor Gray
    }
} catch {
    Write-Host "✗ Payment initiation failed" -ForegroundColor Red
    Write-Host "  Error: $($_.Exception.Message)" -ForegroundColor Gray
    Write-Host ""
    Write-Host "Troubleshooting:" -ForegroundColor Yellow
    Write-Host "  1. Check your .env file has valid credentials" -ForegroundColor Gray
    Write-Host "  2. Ensure server is running (npm run dev)" -ForegroundColor Gray
    Write-Host "  3. Check server logs for detailed errors" -ForegroundColor Gray
}

Write-Host ""
Write-Host "==================================" -ForegroundColor Cyan
Write-Host "Test Complete" -ForegroundColor Cyan
Write-Host "==================================" -ForegroundColor Cyan
