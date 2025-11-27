# PhonePe Payment Plugin - Quick Start Guide

## Prerequisites

- Node.js 20 or higher
- PhonePe Merchant Account (for production) or use test credentials

## Step 1: Install Dependencies

```bash
cd phonepe_plugin
npm install
```

## Step 2: Configure Environment

### For Testing (UAT Environment)

Copy the testing example:
```bash
copy .env.testing.example .env
```

The test credentials are already configured for PhonePe's UAT environment.

### For Production

Copy the example and add your credentials:
```bash
copy .env.example .env
```

Edit `.env` and add your PhonePe credentials from the Merchant Dashboard:

```env
PHONEPE_MERCHANT_ID=your_merchant_id
PHONEPE_SALT_KEY=your_salt_key
PHONEPE_SALT_INDEX=1
PHONEPE_BASE_URL=https://api.phonepe.com/apis/hermes
PHONEPE_MODE=PRODUCTION
```

## Step 3: Run the Server

Development mode (with auto-reload):
```bash
npm run dev
```

Production mode:
```bash
npm run build
npm start
```

## Step 4: Test the Payment Flow

1. Open your browser to: `http://localhost:5000`
2. Click "Pay ₹1 using PhonePe"
3. Complete the payment on PhonePe's page
4. You'll be redirected back with the payment status

## API Usage

### Initiate Payment

```bash
curl -X POST http://localhost:5000/api/phonepe/pay \
  -H "Content-Type: application/json" \
  -d "{\"amount\": 100}"
```

Response:
```json
{
  "success": true,
  "checkoutUrl": "https://...",
  "transactionId": "TXN_..."
}
```

### Check Payment Status

```bash
curl http://localhost:5000/api/phonepe/status/TXN_123
```

Response:
```json
{
  "success": true,
  "status": "SUCCESS",
  "transactionId": "TXN_123",
  "amount": 100
}
```

## Integration with Your System

This plugin is standalone and can be integrated with any system:

1. Call `/api/phonepe/pay` to initiate payment
2. Redirect user to the returned `checkoutUrl`
3. After payment, check status using `/api/phonepe/status/:transactionId`

No database setup required!

## Troubleshooting

### Port Already in Use
Change the PORT in `.env`:
```env
PORT=5001
```

### Invalid Credentials
Verify your credentials in the PhonePe Merchant Dashboard under Developer Settings → API Keys.

### Callback Not Working
Ensure your callback URL is accessible. For local testing, you may need to use ngrok or similar tools to expose your local server.

## Next Steps

- See `TROUBLESHOOTING.md` for common issues
- See `README.md` for detailed documentation
- Check PhonePe documentation: https://developer.phonepe.com/
