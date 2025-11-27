# PhonePe Payment Plugin - Complete Setup Guide

## Overview

This plugin provides a standalone PhonePe payment gateway integration. It's designed to be independent of any database or ERP system, making it easy to integrate with any application.

## Architecture

```
┌─────────────┐         ┌──────────────┐         ┌─────────────┐
│   Client    │────────▶│   Backend    │────────▶│   PhonePe   │
│  (Browser)  │         │   (Express)  │         │     API     │
└─────────────┘         └──────────────┘         └─────────────┘
      │                        │                        │
      │                        │                        │
      │◀───────────────────────┴────────────────────────┘
      │              Callback & Redirect
      │
      ▼
┌─────────────┐
│   Status    │
│    Page     │
└─────────────┘
```

## Prerequisites

1. **Node.js 20+** - Check version: `node --version`
2. **npm** - Comes with Node.js
3. **PhonePe Merchant Account** - Or use test credentials

## Installation Steps

### Step 1: Navigate to Plugin Directory

```bash
cd phonepe_plugin
```

### Step 2: Install Dependencies

```bash
npm install
```

This will install:
- express - Web server
- axios - HTTP client for PhonePe API
- zod - Schema validation
- pino - Logging
- uuid - Transaction ID generation
- TypeScript and development tools

### Step 3: Configure Environment

#### For Testing (Recommended First)

```bash
copy .env.testing.example .env
```

This uses PhonePe's UAT environment with test credentials.

#### For Production

```bash
copy .env.example .env
```

Then edit `.env` and add your credentials:

```env
PHONEPE_MERCHANT_ID=your_merchant_id
PHONEPE_SALT_KEY=your_salt_key
PHONEPE_SALT_INDEX=1
PHONEPE_BASE_URL=https://api.phonepe.com/apis/hermes
PHONEPE_MODE=PRODUCTION
```

**Where to find credentials:**
1. Login to PhonePe Merchant Dashboard
2. Go to: Developer Settings → API Keys
3. Copy:
   - Merchant ID
   - Salt Key
   - Salt Index

### Step 4: Start the Server

**Development Mode** (with auto-reload):
```bash
npm run dev
```

**Production Mode**:
```bash
npm run build
npm start
```

You should see:
```
🚀 PhonePe Payment Plugin running on port 5000
📱 Test UI: http://localhost:5000
🔧 Mode: TEST
```

### Step 5: Test the Integration

#### Option 1: Use the Web UI

1. Open browser: `http://localhost:5000`
2. Click "Pay ₹1 using PhonePe"
3. Complete payment on PhonePe page
4. View payment status

#### Option 2: Use PowerShell Script

```powershell
.\test-payment.ps1
```

This script will:
- Check server health
- Initiate a test payment
- Open payment page in browser
- Check payment status

#### Option 3: Use API Directly

```bash
# Initiate payment
curl -X POST http://localhost:5000/api/phonepe/pay \
  -H "Content-Type: application/json" \
  -d "{\"amount\": 100}"

# Check status (replace TXN_123 with actual transaction ID)
curl http://localhost:5000/api/phonepe/status/TXN_123
```

## Configuration Options

### Environment Variables

| Variable | Description | Required | Default |
|----------|-------------|----------|---------|
| PHONEPE_MERCHANT_ID | Your merchant ID | Yes | - |
| PHONEPE_SALT_KEY | Your salt key | Yes | - |
| PHONEPE_SALT_INDEX | Salt index (usually 1) | Yes | 1 |
| PHONEPE_BASE_URL | PhonePe API URL | Yes | UAT URL |
| PHONEPE_MODE | TEST or PRODUCTION | No | TEST |
| PORT | Server port | No | 5000 |
| NODE_ENV | Environment | No | development |
| BACKEND_CALLBACK_URL | Callback endpoint | Yes | - |
| FRONTEND_REDIRECT_URL | Redirect after payment | Yes | - |
| LOG_LEVEL | Logging level | No | info |

### Callback URL Configuration

**For Local Development:**

PhonePe needs to reach your callback URL. For local testing:

1. Install ngrok: https://ngrok.com/
2. Run: `ngrok http 5000`
3. Update `.env`:
   ```env
   BACKEND_CALLBACK_URL=https://your-ngrok-url.ngrok.io/api/phonepe/callback
   ```

**For Production:**

Use your actual domain with HTTPS:
```env
BACKEND_CALLBACK_URL=https://yourdomain.com/api/phonepe/callback
```

## API Reference

### POST /api/phonepe/pay

Initiate a payment request.

**Request:**
```json
{
  "amount": 100,
  "merchantTransactionId": "optional-custom-id"
}
```

**Response:**
```json
{
  "success": true,
  "checkoutUrl": "https://mercury-uat.phonepe.com/...",
  "transactionId": "TXN_abc123"
}
```

### GET /api/phonepe/status/:transactionId

Check payment status.

**Response:**
```json
{
  "success": true,
  "status": "SUCCESS",
  "transactionId": "TXN_abc123",
  "amount": 100,
  "message": "Payment completed"
}
```

Status values:
- `SUCCESS` - Payment completed
- `FAILURE` - Payment failed
- `PENDING` - Payment in progress

### POST /api/phonepe/callback

Internal endpoint for PhonePe callbacks. Not called directly.

## Integration Examples

### Example 1: Simple Payment Flow

```javascript
// Initiate payment
const response = await fetch('http://localhost:5000/api/phonepe/pay', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ amount: 100 })
});

const { checkoutUrl, transactionId } = await response.json();

// Redirect user to PhonePe
window.location.href = checkoutUrl;

// After payment, check status
const statusResponse = await fetch(
  `http://localhost:5000/api/phonepe/status/${transactionId}`
);
const status = await statusResponse.json();
```

### Example 2: Integration with ERP System

```javascript
// In your ERP system
async function processPayment(studentId, feeAmount) {
  // 1. Initiate payment
  const payment = await fetch('http://localhost:5000/api/phonepe/pay', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      amount: feeAmount * 100, // Convert to paise
      merchantTransactionId: `FEE_${studentId}_${Date.now()}`
    })
  });
  
  const { checkoutUrl, transactionId } = await payment.json();
  
  // 2. Store transaction ID in your database
  await db.fees.create({
    studentId,
    transactionId,
    amount: feeAmount,
    status: 'PENDING'
  });
  
  // 3. Redirect user
  return checkoutUrl;
}

// After payment callback
async function verifyPayment(transactionId) {
  const response = await fetch(
    `http://localhost:5000/api/phonepe/status/${transactionId}`
  );
  const status = await response.json();
  
  // Update your database
  await db.fees.update({
    where: { transactionId },
    data: { status: status.status }
  });
  
  return status;
}
```

## Security Best Practices

1. **Never expose salt key** - Keep it server-side only
2. **Use HTTPS in production** - Required by PhonePe
3. **Verify callback signatures** - Already implemented
4. **Validate amounts** - Always in paise (smallest unit)
5. **Log all transactions** - For audit trail
6. **Rate limiting** - Implement in production
7. **Environment separation** - Use different credentials for test/prod

## Testing

### Test Payment Flow

1. Use UAT credentials (in `.env.testing.example`)
2. Test cards provided by PhonePe:
   - Card: 4111 1111 1111 1111
   - CVV: Any 3 digits
   - Expiry: Any future date

### Unit Tests

```bash
npm test
```

### Watch Mode

```bash
npm run test:watch
```

## Deployment

### Production Checklist

- [ ] Use production credentials
- [ ] Set `PHONEPE_MODE=PRODUCTION`
- [ ] Use production base URL
- [ ] Configure HTTPS callback URL
- [ ] Set `NODE_ENV=production`
- [ ] Set appropriate `LOG_LEVEL`
- [ ] Test with small amounts first
- [ ] Set up monitoring
- [ ] Configure error alerts
- [ ] Document transaction IDs

### Deployment Commands

```bash
# Build
npm run build

# Start
npm start

# Or use PM2 for process management
pm2 start dist/index.js --name phonepe-plugin
```

## Monitoring

The plugin logs all operations using Pino logger:

```typescript
// Logs include:
- Payment initiation
- Callback received
- Status checks
- Errors and failures
```

View logs in development:
```bash
npm run dev
# Logs appear in console with pretty formatting
```

## Troubleshooting

See `TROUBLESHOOTING.md` for detailed solutions to common issues.

Quick checks:
1. Verify `.env` file exists and has all required variables
2. Check server is running: `curl http://localhost:5000/health`
3. Verify credentials are correct
4. Check logs for detailed error messages
5. Ensure callback URL is accessible

## Support

- PhonePe Documentation: https://developer.phonepe.com/
- PhonePe Support: support@phonepe.com
- Plugin Issues: Check `TROUBLESHOOTING.md`

## License

This plugin is part of the School ERP system.
