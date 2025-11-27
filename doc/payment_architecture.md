# PhonePe Payment Plugin – Standalone Architecture

This plugin provides a **simple standalone payment module** to integrate PhonePe Payment Gateway.  
It is NOT coupled to any ERP database and serves as an independent service that any system (including ERP) can consume later.

---

# 1. Purpose

The plugin will:
- Generate PhonePe payment requests
- Redirect user to PhonePe checkout
- Receive callback from PhonePe
- Verify payment status
- Show “Payment Successful / Failed” on the test UI

No fee tracking or database entries are stored.

---

# 2. Tech Stack

### Backend
- Node.js (Express)
- Axios — for PhonePe API requests
- Crypto — for SHA256 signature validation
- dotenv — for environment variables

### Frontend (Test UI only)
- React (Simple test page)
- Axios — to call backend
- React Router — for status page

---

# 3. Required Credentials (From PhonePe Dashboard)

Store the following inside `.env`:

```
PHONEPE_MERCHANT_ID=<merchant_id>
PHONEPE_SALT_KEY=<salt_key>
PHONEPE_SALT_INDEX=<salt_index>
PHONEPE_BASE_URL=https://api-preprod.phonepe.com/apis/hermes
BACKEND_CALLBACK_URL=http://localhost:5000/api/phonepe/callback
FRONTEND_REDIRECT_URL=http://localhost:3000/status
```

These values are copied directly from:

```
Merchant Dashboard → Developer Settings → API Keys
```

---

# 4. Payment Flow Overview

```
React UI (Pay ₹1)
      ↓
Backend: /api/phonepe/pay
      ↓
PhonePe Checkout URL returned
      ↓
React redirects user to PhonePe payment page
      ↓
User completes payment
      ↓
PhonePe → Backend callback (server-to-server)
      ↓
Backend → React redirects user to final status page
      ↓
React calls /api/phonepe/status/:txnId
Display: Success / Failed / Pending
```

This plugin **only handles payments**, does not store them.

---

# 5. Backend Endpoints

### 1. `POST /api/phonepe/pay`
Purpose:  
Generate PhonePe payment link for testing.

Backend actions:
- Create a unique transactionId
- Make payload with:
  - merchantId  
  - transactionId  
  - amount (always 100 paise for test)  
  - callback URL  
- Base64 encode payload
- Create SHA256 checksum:
  ```
  sha256(base64_payload + "/pg/v1/pay" + saltKey)
  ```
- Send request to PhonePe `/pg/v1/pay`
- Receive checkoutUrl
- Return checkoutUrl to frontend

---

### 2. `POST /api/phonepe/callback`
Purpose:  
Receive payment result from PhonePe.

Backend actions:
- Validate the X-VERIFY signature
- Extract:
  - transactionId
  - status (SUCCESS / FAILURE)
- Redirect user to:
  ```
  FRONTEND_REDIRECT_URL?transactionId=123
  ```

---

### 3. `GET /api/phonepe/status/:transactionId`
Purpose:  
React UI hits this endpoint to check final payment result.

Backend actions:
- Query PhonePe `/pg/v1/status`
- Return:
  - SUCCESS
  - FAILURE
  - PENDING

---

# 6. Backend Folder Structure

```
payment-plugin/
│
├── backend/
│   ├── server.js
│   ├── routes/
│   │   └── phonepe.routes.js
│   ├── controllers/
│   │   └── phonepe.controller.js
│   ├── utils/
│   │   └── checksum.js
│   └── .env
│
└── frontend/
    ├── src/
    │   ├── pages/
    │   │   ├── PayTest.js
    │   │   └── Status.js
    │   └── App.js
    └── package.json
```

---

# 7. Test Frontend Flow (React)

### Page 1: `/pay`
- Has a button **“Pay ₹1 using PhonePe”**
- Calls:
  ```
  POST /api/phonepe/pay
  ```
- Receives checkoutUrl
- Redirects user to PhonePe

---

### Page 2: `/status`
- Reads `transactionId` from URL
- Calls:
  ```
  GET /api/phonepe/status/:txnId
  ```
- Displays:
  - Payment Successful
  - Payment Failed
  - Payment Pending

---

# 8. Security Notes

- Never expose saltKey on frontend.
- All PhonePe operations done server-side.
- Callback URL must always be HTTPS in production.
- Only backend checks signatures.

---

# 9. How a Future ERP System Can Integrate

Since this plugin is standalone, any system (ERP or another microservice) can use it later simply by:

```
POST /api/phonepe/pay
```

and read the final status using:

```
GET /api/phonepe/status/:txnId
```

This is why the plugin has no database dependency.

---

# End of Document
