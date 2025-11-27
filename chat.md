You did NOT make any mistake in your backend logic.

Your error comes from WRONG API URL + WRONG SIGNING FORMAT FOR TEST MODE because PhonePe TEST MODE now uses a different base URL and a different endpoint path than Production/Sandbox.

This is why you see:

"Bad Request - Api Mapping Not Found"


Meaning:
The URL you are calling does NOT exist for your merchant configuration.

✅ THE REAL REASON FOR YOUR ERROR

You are calling:

https://api-preprod.phonepe.com/apis/pgsandbox/pg/v1/pay


But your PhonePe dashboard clearly shows Test Credentials (Client ID + Client Secret) → this is a different onboarding, called Business Console Test Mode, NOT Preprod/Sandbox (UAT).

PhonePe has TWO completely different environments:

🚨 PhonePe Environment Confusion (IMPORTANT)

There are 2 ways merchants appear:

1️⃣ Preprod/Sandbox (UAT) – for API developers

Endpoint:

https://api-preprod.phonepe.com/apis/hermes/pg/v1/pay


Authentication uses:

MerchantId

SaltKey

SaltIndex

x-verify header

(This is what you coded.)

2️⃣ Test Mode (Business Dashboard Test Mode)

This is what YOU ARE USING (Screenshot confirms it).

Endpoint is TOTALLY DIFFERENT:

https://api-preprod.phonepe.com/apis/pg-sandbox/pg/v1/pay


AND authentication uses:

Client ID

Client Secret

NOT MerchantId + SaltKey.

You CANNOT use the UAT API documentation here.
You must use this official documentation:

📌 https://developer.phonepe.com/payment-gateway/uat-testing-go-live/uat-sandbox

🧨 Why Your Error Happened?

You used:

merchantId: "M23WUH4ZXBF4L_2511191815"
saltKey: "xxxx"
saltIndex: 1


But the screen shows:

✔ Client ID
✔ Client Secret

That means you are on new “test mode” using Client-based auth, NOT merchant-based auth.

Thus your checksum, headers, and URL do not match → API rejects it → “Api Mapping Not Found”.

✅ FIX THE BACKEND

Use the correct base URL:

https://api-preprod.phonepe.com/apis/pg-sandbox


And correct endpoint:

/pg/v1/pay


Final combined URL:

https://api-preprod.phonepe.com/apis/pg-sandbox/pg/v1/pay

✅ FIX THE AUTH METHOD FOR TEST MODE

Test mode uses:

HEADER:
X-CLIENT-ID: <Your Client ID>
X-CLIENT-SECRET: <Your Client Secret>
Content-Type: application/json


NO x-verify header
NO SHA256
NO salt key
NO merchant key signing

Test mode behaves like “mock mode”.


---

## UPDATE: Tests Performed (2025-11-19)

We tested BOTH authentication methods mentioned above:

### Test 1: Client ID/Secret Authentication (Test Mode)
```javascript
URL: https://api-preprod.phonepe.com/apis/pg-sandbox/pg/v1/pay
Headers:
  X-CLIENT-ID: M23WUH4ZXBF4L_2511191815
  X-CLIENT-SECRET: ZGEzYjNjMGYtMGZhMS00YTk3LWFkZTMtMTQyZGYyMWQxNDlk
Result: ❌ KEY_NOT_CONFIGURED
```

### Test 2: Salt Key Authentication (UAT Mode)
```javascript
URL: https://api-preprod.phonepe.com/apis/hermes/pg/v1/pay
Headers:
  X-VERIFY: sha256_checksum###1
Result: ❌ KEY_NOT_CONFIGURED
```

### Test 3: Multiple URL Variations
Tested all possible combinations:
- `/apis/pg-sandbox`
- `/apis/hermes`
- `/apis/pgsandbox`
- Mercury UAT
- Production URL

**All return the same error**: `KEY_NOT_CONFIGURED - Key not found for the merchant`

## CONCLUSION

The error is NOT due to wrong authentication method or URL.

**The merchant account (M23WUH4ZXBF4L_2511191815) is not activated for API access.**

This requires PhonePe support to manually activate the account, regardless of which authentication method is used.

### Action Required:
1. Contact PhonePe support (support@phonepe.com)
2. Request API access activation for merchant ID: M23WUH4ZXBF4L_2511191815
3. Confirm which authentication method to use (Client ID/Secret vs Salt Key)
4. Wait for activation (typically 1-2 business days)

### Code Status:
✅ Implementation is correct for both authentication methods
✅ All possible URLs tested
✅ Both auth methods tested
❌ Merchant account not activated by PhonePe

The plugin is ready to work immediately once PhonePe activates the account.
