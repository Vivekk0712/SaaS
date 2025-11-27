# Razorpay Payments Plugin — Architecture

**Target system:** School ERP (Node.js backend + React frontend), MySQL database

**Purpose:** Add a robust, secure, and auditable payments module that integrates Razorpay for fee collection, refunds, and reconciliation.

---

## 1. High-level overview

1.1 Goals
- Accept payments (card, UPI, netbanking, wallets) via Razorpay.
- Support invoices, partial payments, and refunds.
- Maintain strong audit trails and reconciliations in MySQL.
- Keep sensitive operations server-side; frontend uses Razorpay Checkout only for tokenized flows.
- Handle asynchronous events via webhooks (payment capture, refund, dispute).

1.2 Constraints & assumptions
- ERP currently uses MySQL. No switch to other DBs required.
- Node.js backend (Express / Fastify) and React frontend.
- PCI scope minimization — no raw card data is stored.

---

## 2. Components

2.1 Frontend (React)
- Fee UI: shows invoice/fee details, amount due, apply discounts.
- "Pay Now" flow that requests an order from backend and opens Razorpay Checkout.
- Success / failure UX and retries.

2.2 Backend (Node.js)
- API endpoints for creating orders, recording payment intents, verifying responses, and initiating refunds.
- Razorpay SDK client for server-side calls.
- Webhook endpoint to receive asynchronous events from Razorpay.
- Reconciliation service to match payments to invoices and flag mismatches.

2.3 Database (MySQL)
- Tables: `invoices`, `payments`, `payment_attempts`, `webhook_events`, `refunds`, `fee_adjustments` (see schema section).

2.4 External
- Razorpay (payment gateway + webhooks)
- Email/SMS provider for receipts and notifications
- Optional: Background job processor (BullMQ/Agenda) for retries and reconciliations

---

## 3. Sequence flows

### 3.1 Normal payment (recommended: Razorpay Orders + Checkout)
1. User clicks **Pay** on invoice in React UI.
2. Frontend calls backend: `POST /api/payments/create-order` with `{ invoiceId, amount, currency }`.
3. Backend: create internal `payment_attempt` row (status `created`) and call Razorpay Orders API to create an order (server-side) -> receive `order_id`.
4. Backend returns `order_id`, `amount`, `razorpay_key_id` to frontend.
5. Frontend opens Razorpay Checkout with the `order_id` and prefill data.
6. User completes payment in Checkout. Razorpay calls the success handler on the frontend with `razorpay_payment_id`, `razorpay_order_id`, and `razorpay_signature`.
7. Frontend posts these to backend: `POST /api/payments/verify`.
8. Backend verifies signature using Razorpay secret. If valid, mark `payment_attempt` as `completed` and store `payment` record (captured or authorized depending on flow).
9. If capture needs to be performed explicitly (if `capture=false`), backend calls Razorpay to capture the payment, then updates DB.
10. Razorpay also sends webhook `payment.captured` — webhook handler records the event in `webhook_events` and updates payment/invoice to `paid` (idempotent).
11. System sends receipts and updates student/accounting ledgers.

> Note: Rely on webhook as the source of truth for final state; but signature verification response from frontend can speed UX.

### 3.2 Refund
1. Admin triggers refund in ERP UI.
2. Backend calls Razorpay Refund API referencing `razorpay_payment_id` and amount.
3. Razorpay returns refund id; backend creates `refunds` record with status `processing`.
4. Razorpay sends webhook `refund.processed` or similar; webhook updates refund status to `successful` or `failed`.
5. Update invoices and ledgers accordingly.

---

## 4. Database model (recommended tables)

> Use migrations (e.g., Knex/Sequelize/TypeORM) to create/alter tables.

### 4.1 `invoices`
- `id` (PK)
- `student_id` (FK)
- `total_amount` (DECIMAL)
- `amount_paid` (DECIMAL) — derived or maintained
- `status` ENUM('draft','issued','partial','paid','cancelled')
- `due_date` DATETIME
- `created_at`, `updated_at`

### 4.2 `payment_attempts`
- `id` (PK)
- `invoice_id` (FK)
- `attempt_reference` (string) — internal id / idempotency key
- `razorpay_order_id` (string|null)
- `razorpay_payment_id` (string|null)
- `amount` DECIMAL
- `currency` varchar
- `status` ENUM('created','pending','completed','failed','captured')
- `metadata` JSON (store raw response)
- `created_at`, `updated_at`

### 4.3 `payments`
- `id` (PK)
- `payment_attempt_id` (FK)
- `razorpay_payment_id` (string)
- `method` varchar
- `status` ENUM('authorized','captured','refunded','failed')
- `amount` DECIMAL
- `fee_charged` DECIMAL (gateway fee if you capture it)
- `response_json` JSON
- `captured_at`, `created_at`

### 4.4 `refunds`
- `id` (PK)
- `payment_id` (FK)
- `razorpay_refund_id` (string)
- `amount` DECIMAL
- `status` ENUM('processing','successful','failed')
- `response_json` JSON
- `created_at`, `updated_at`

### 4.5 `webhook_events`
- `id` (PK)
- `event_type` varchar
- `event_payload` JSON
- `received_at` DATETIME
- `processed` BOOLEAN
- `processing_log` TEXT

### 4.6 Optional: `reconciliations` / `fee_adjustments`
- To track manual adjustments and bank reconciliation differences.

---

## 5. API endpoints (suggested)

1. `POST /api/payments/create-order` — create `payment_attempt`, call Razorpay Orders API, return `order_id`.
2. `POST /api/payments/verify` — verify signature from frontend and update DB.
3. `POST /api/webhooks/razorpay` — webhook receiver, verify webhook signature, store event, and process business logic.
4. `POST /api/payments/refund` — admin endpoint to initiate refund.
5. `GET /api/invoices/:id/payments` — list payments for an invoice.
6. `GET /api/payments/:id` — payment details (for admin).

Include role-based access control: students vs admin vs accountant.

---

## 6. Security & compliance

6.1 Secrets & env vars
- `RAZORPAY_KEY_ID` — public key used in frontend
- `RAZORPAY_KEY_SECRET` — server-side secret
- `RAZORPAY_WEBHOOK_SECRET` — used to verify incoming webhooks
- Store in secure secret manager / environment. Never check into source control.

6.2 Signature verification
- Use SHA256 HMAC signature verification for both Checkout payload (frontend-provided signature) and webhook signatures. Reject requests that fail verification.

6.3 Idempotency & tamper prevention
- Use `attempt_reference` or idempotency key for every create-order call to avoid double charges.
- Webhook handlers must be idempotent. Record event `id` and ignore duplicates.

6.4 Sensitive data
- Do NOT log card data. Only store payment IDs and gateway responses. Mask any PII in logs.

6.5 Access control
- Only authorized backend services should call Razorpay with `RAZORPAY_KEY_SECRET`.

---

## 7. Reliability & operational concerns

7.1 Webhooks as source of truth
- Treat webhooks as final state: while frontend verify speeds up UX, eventual confirmation should be based on webhook events.

7.2 Retries & background jobs
- Use a job queue (BullMQ/Agenda) for: webhook processing retries, reconciliation jobs, refund retries.

7.3 Monitoring & alerts
- Monitor failed webhooks, signature failures, refund failures, and reconciliation mismatches.
- Log in structured JSON and ship to a logging system (ELK, Datadog).

7.4 Database transaction boundaries
- When moving invoice -> payment state, use DB transactions where possible. Because webhooks are async, use optimistic updates and reconcile later.

---

## 8. Implementation notes & pseudocode

### 8.1 Create order (Node/Express)

```js
// POST /api/payments/create-order
const { Razorpay } = require('razorpay');
const razorpay = new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: process.env.RAZORPAY_KEY_SECRET });

app.post('/api/payments/create-order', async (req, res) => {
  const { invoiceId, amount, currency = 'INR', idempotencyKey } = req.body;
  // 1. validate invoice and permissions
  // 2. create payment_attempt row with status 'created'
  const order = await razorpay.orders.create({ amount: Math.round(amount * 100), currency, receipt: `inv_${invoiceId}` });
  // 3. store order.id into payment_attempt
  res.json({ orderId: order.id, amount: order.amount, key: process.env.RAZORPAY_KEY_ID });
});
```

### 8.2 Verify signature and capture

```js
// POST /api/payments/verify
const crypto = require('crypto');
app.post('/api/payments/verify', async (req, res) => {
  const { razorpay_payment_id, razorpay_order_id, razorpay_signature } = req.body;
  const generated_signature = crypto.createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(razorpay_order_id + '|' + razorpay_payment_id)
    .digest('hex');
  if (generated_signature !== razorpay_signature) return res.status(400).json({ error: 'Invalid signature' });
  // update payment_attempt and payments table; optionally capture if not auto-captured
  res.json({ ok: true });
});
```

### 8.3 Webhook handler

```js
// POST /api/webhooks/razorpay
app.post('/api/webhooks/razorpay', (req, res) => {
  const signature = req.headers['x-razorpay-signature'];
  const payload = JSON.stringify(req.body);
  const expected = crypto.createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET).update(payload).digest('hex');
  if (signature !== expected) return res.status(400).end();
  // store event into webhook_events table (event id, type)
  // process types: payment.captured, payment.failed, refund.processed, etc.
  res.status(200).end();
});
```

---

## 9. Testing & sandbox

- Use Razorpay test keys to simulate flows.
- Test cases: successful payment, failed payment, network failure during capture, duplicate webhook, partial refunds, full refunds, disputes.
- Verify idempotency by resubmitting same webhook payload.

---

## 10. Reconciliation & accounting

- Implement nightly reconciliation job that compares Razorpay settlements and payout reports to your `payments` and `refunds` tables.
- Flag differences for manual review and create `reconciliations` records.
- Record gateway fees per settlement and update school ledger entries for net amounts.

---

## 11. Deployment & environment

- Deploy webhook endpoint on a stable public URL (HTTPS) and register with Razorpay dashboard.
- Protect webhook endpoint with signature verification and optional IP allow-listing.
- Maintain separate keys for `staging` and `production`.

---

## 12. Operational checklist (go-live)

1. Create Razorpay account and obtain `key_id`, `key_secret`.
2. Add `RAZORPAY_WEBHOOK_SECRET` and configure webhooks in Razorpay dashboard to point at `/api/webhooks/razorpay`.
3. Smoke test with test cards in staging.
4. Verify reconciliation daily for first two weeks.
5. Train admin/accounting staff on refunds and settlement timing.

---

## 13. Appendix — SQL migration examples

```sql
CREATE TABLE payment_attempts (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  invoice_id BIGINT NOT NULL,
  attempt_reference VARCHAR(128) NOT NULL,
  razorpay_order_id VARCHAR(128),
  razorpay_payment_id VARCHAR(128),
  amount DECIMAL(12,2) NOT NULL,
  currency VARCHAR(8) DEFAULT 'INR',
  status VARCHAR(24) DEFAULT 'created',
  metadata JSON,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE payments (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  payment_attempt_id BIGINT,
  razorpay_payment_id VARCHAR(128) UNIQUE,
  method VARCHAR(64),
  status VARCHAR(24),
  amount DECIMAL(12,2),
  fee_charged DECIMAL(12,2),
  response_json JSON,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE webhook_events (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  event_type VARCHAR(128),
  event_payload JSON,
  received_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  processed BOOLEAN DEFAULT FALSE,
  processing_log TEXT
);
```

---

## 14. Next steps (implementation roadmap)
1. Create DB migrations and models.
2. Implement `create-order` and `verify` endpoints with signature checks.
3. Implement webhook endpoint and idempotent event processor.
4. Add UI in React to call APIs and show flows.
5. Build nightly reconciliation job and dashboards for finance team.

---


