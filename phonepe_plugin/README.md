# PhonePe Payment Plugin

A standalone payment gateway integration module for PhonePe. This plugin is **NOT coupled to any ERP database** and serves as an independent service that any system can consume.

## Features

- Generate PhonePe payment requests
- Handle payment callbacks
- Verify payment status
- Simple test UI for payment flow testing
- No database dependency - pure payment processing

## Quick Start

### 1. Install Dependencies

```bash
cd phonepe_plugin
npm install
```

### 2. Configure Environment

Copy the example environment file:

```bash
copy .env.example .env
```

Edit `.env` with your PhonePe credentials from the Merchant Dashboard:

```
PHONEPE_MERCHANT_ID=<your_merchant_id>
PHONEPE_SALT_KEY=<your_salt_key>
PHONEPE_SALT_INDEX=<your_salt_index>
```

### 3. Run the Server

Development mode:
```bash
npm run dev
```

Production mode:
```bash
npm run build
npm start
```

### 4. Test the Payment Flow

Open the test UI:
```
http://localhost:5000
```

Click "Pay ₹1 using PhonePe" to test the payment flow.

## API Endpoints

### POST /api/phonepe/pay
Generate a payment request and get PhonePe checkout URL.

**Request Body:**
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
  "checkoutUrl": "https://...",
  "transactionId": "..."
}
```

### POST /api/phonepe/callback
Receives payment status from PhonePe (server-to-server).

### GET /api/phonepe/status/:transactionId
Check payment status.

**Response:**
```json
{
  "success": true,
  "status": "SUCCESS",
  "transactionId": "...",
  "amount": 100
}
```

## Integration with Other Systems

Since this is a standalone plugin, any system (ERP or microservice) can integrate by:

1. **Initiate Payment:**
   ```
   POST /api/phonepe/pay
   ```

2. **Check Status:**
   ```
   GET /api/phonepe/status/:transactionId
   ```

No database setup required!

## Security Notes

- Never expose `PHONEPE_SALT_KEY` on frontend
- All PhonePe operations are server-side only
- Callback URL must be HTTPS in production
- Signature verification on all callbacks

## Testing

For testing, use PhonePe's UAT credentials provided in `.env.testing.example`.

## Documentation

- See `QUICK_START.md` for detailed setup
- See `TROUBLESHOOTING.md` for common issues
