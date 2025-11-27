# PhonePe Payment Plugin - Troubleshooting Guide

## Common Issues and Solutions

### 1. Environment Configuration Errors

**Error:** `Environment validation failed`

**Solution:**
- Ensure all required environment variables are set in `.env`
- Check that there are no extra spaces in your `.env` file
- Verify credentials are copied correctly from PhonePe Dashboard

```bash
# Verify your .env file has these required fields:
PHONEPE_MERCHANT_ID=...
PHONEPE_SALT_KEY=...
PHONEPE_SALT_INDEX=1
BACKEND_CALLBACK_URL=http://localhost:5000/api/phonepe/callback
FRONTEND_REDIRECT_URL=http://localhost:3000/status
```

### 2. Payment Initiation Fails

**Error:** `Payment initiation failed`

**Possible Causes:**
1. Invalid merchant credentials
2. Incorrect base URL for environment
3. Network connectivity issues

**Solutions:**

Check your credentials:
```bash
# For UAT/Testing
PHONEPE_BASE_URL=https://api-preprod.phonepe.com/apis/hermes
PHONEPE_MERCHANT_ID=PGTESTPAYUAT

# For Production
PHONEPE_BASE_URL=https://api.phonepe.com/apis/hermes
PHONEPE_MERCHANT_ID=<your_merchant_id>
```

Verify API connectivity:
```bash
curl -X GET https://api-preprod.phonepe.com/apis/hermes/health
```

### 3. Callback Signature Verification Failed

**Error:** `Invalid callback signature`

**Causes:**
- Incorrect SALT_KEY
- Wrong SALT_INDEX
- Callback payload tampered

**Solution:**
- Double-check your `PHONEPE_SALT_KEY` and `PHONEPE_SALT_INDEX` from the dashboard
- Ensure they match exactly (no extra spaces)
- Verify the callback is coming from PhonePe's servers

### 4. Payment Status Shows PENDING

**Causes:**
- Payment is still processing
- User abandoned payment
- Network delay

**Solution:**
- Wait a few seconds and check again
- The test UI automatically retries every 3 seconds
- For manual checks:
```bash
curl http://localhost:5000/api/phonepe/status/TXN_123
```

### 5. Callback URL Not Reachable

**Error:** PhonePe cannot reach your callback URL

**For Local Development:**

Use ngrok or similar tool to expose your local server:

```bash
# Install ngrok
# Then run:
ngrok http 5000

# Update your .env with the ngrok URL:
BACKEND_CALLBACK_URL=https://your-ngrok-url.ngrok.io/api/phonepe/callback
```

**For Production:**
- Ensure your server is publicly accessible
- Use HTTPS (required by PhonePe)
- Verify firewall rules allow incoming connections

### 6. CORS Issues

**Error:** `CORS policy blocked`

**Solution:**
If integrating with a separate frontend, add CORS middleware:

```typescript
// In src/index.ts
import cors from 'cors';

app.use(cors({
  origin: 'http://localhost:3000', // Your frontend URL
  credentials: true,
}));
```

### 7. Port Already in Use

**Error:** `EADDRINUSE: address already in use`

**Solution:**
Change the port in `.env`:
```env
PORT=5001
```

Or kill the process using the port:
```bash
# Windows
netstat -ano | findstr :5000
taskkill /PID <PID> /F

# Linux/Mac
lsof -ti:5000 | xargs kill -9
```

### 8. TypeScript Compilation Errors

**Error:** Build fails with TypeScript errors

**Solution:**
```bash
# Clean and rebuild
rm -rf dist node_modules
npm install
npm run build
```

### 9. Amount Validation Issues

**Error:** `Invalid amount`

**Important:**
- Amount must be in **paise** (smallest currency unit)
- ₹1 = 100 paise
- Minimum amount: 100 paise (₹1)

```javascript
// Correct
{ amount: 100 }  // ₹1

// Incorrect
{ amount: 1 }    // ₹0.01 (may fail)
```

### 10. Test Payment Not Working

**For UAT Environment:**

Use PhonePe's test cards:
- Card Number: 4111 1111 1111 1111
- CVV: Any 3 digits
- Expiry: Any future date

Or use UPI test IDs provided by PhonePe.

## Debugging Tips

### Enable Debug Logging

Set in `.env`:
```env
LOG_LEVEL=debug
```

### Check Server Logs

The server logs all payment operations:
```bash
npm run dev
# Watch the console for detailed logs
```

### Test API Endpoints Manually

```bash
# Health check
curl http://localhost:5000/health

# Initiate payment
curl -X POST http://localhost:5000/api/phonepe/pay \
  -H "Content-Type: application/json" \
  -d '{"amount": 100}'

# Check status
curl http://localhost:5000/api/phonepe/status/TXN_123
```

## Getting Help

1. Check PhonePe documentation: https://developer.phonepe.com/
2. Review server logs for detailed error messages
3. Verify all environment variables are correctly set
4. Test with UAT credentials first before using production

## Production Checklist

Before going live:

- [ ] Use production credentials
- [ ] Set `PHONEPE_MODE=PRODUCTION`
- [ ] Use production base URL
- [ ] Ensure HTTPS for callback URL
- [ ] Test with real payment amounts
- [ ] Set `LOG_LEVEL=info` or `warn`
- [ ] Set `NODE_ENV=production`
- [ ] Implement proper error handling in your integration
- [ ] Set up monitoring and alerts
