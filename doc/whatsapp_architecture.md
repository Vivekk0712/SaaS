# WhatsApp Notification Architecture for School ERP

> Purpose: Complete architecture and spec document for implementing WhatsApp notifications in the School ERP application. This file is written so an AI developer agent (Codex, Cursor, etc.) can scaffold, implement, test, and deploy both a development (sandbox) and production-ready WhatsApp notification system using the WhatsApp Cloud API (Meta).

---

## Table of contents
1. Goals & scope
2. High-level overview
3. Components
4. Data models
5. Message templates
6. API design & sample endpoints
7. Message flow (sequence diagrams)
8. Environment variables / config
9. Development (sandbox) setup steps
10. Production setup steps
11. Error handling, retries & DLQ
12. Webhooks & event handling
13. Security & secrets management
14. Observability & monitoring
15. Scaling & rate-limiting
16. Multi-tenant considerations
17. Testing strategy (unit, integration, e2e)
18. Deployment & infra suggestions (IaC snippets)
19. Runbook and troubleshooting
20. Costs & pricing notes
21. Deliverables for AI agent

---

## 1. Goals & scope
- Implement a robust, secure WhatsApp notification service to send transactional and utility messages (attendance alerts, fee reminders, OTPs, circulars) from a multi-tenant School ERP SaaS.
- Provide a minimal developer-friendly sandbox flow and a hardened production flow with monitoring, retries, suppression lists, and templates.
- Produce code, infra, docs, tests, and deployment scripts that allow an AI agent to build the entire pipeline.

Assumptions:
- You have a Meta Developer account and Business Manager (for production).
- ERP backend is Node.js (TypeScript) or Python (specs will include both options). The AI can pick one, but must generate idiomatic code and tests.

---

## 2. High-level overview

```
[ERP App UI / Scheduler] -> [Notification API] -> [Message Queue (SQS/Rabbit/Kafka)] -> [Worker Pool (Lambda / ECS / Pods)] -> [WhatsApp Cloud API (Meta)] -> [Recipient WhatsApp]
                                      ↘-> [Retry Queue] -> [DLQ]
                                      ↘-> [Webhook Receiver (for inbound & statuses)]

Supporting: Identity (Business Manager), System User tokens, Templates, Secrets Manager, Monitoring (CloudWatch/Prometheus), Logging (ELK), DB for message/jobs & suppression
```

Key principles:
- Asynchronous sending via durable queue
- Idempotent message jobs
- Templates for outbound messages (approved by WhatsApp)
- Respect opt-ins and provide unsubscribe
- Monitor bounce/failure rates and pause offending tenants

---

## 3. Components

1. **Notification API (microservice)**
   - Receives send requests from ERP core (REST or RPC)
   - Validates payload, templates, and consent
   - Places message job into queue
   - Exposes admin endpoints for templates, metrics, and suppression

2. **Message Queue**
   - Durable broker (Amazon SQS FIFO suggested for AWS infra, RabbitMQ/Kafka reasonable alternatives)
   - Separate queues: `send-queue`, `retry-queue`, `dlq`

3. **Worker(s)**
   - Pull messages, render template, call WhatsApp Cloud API
   - Handle per-message retries, exponential backoff
   - Push failures to retry queue or DLQ after threshold

4. **Webhook Receiver**
   - Exposes endpoint to receive WhatsApp delivery reports, replies, and message statuses
   - Updates message/job status and suppression list

5. **Template Service**
   - Stores templates (DB + optional S3), versioning, localization
   - Renders templates safely (Jinja2 / Handlebars) with strict escaping and whitelist

6. **Suppression & Consent Store**
   - Per-tenant suppression lists (bounces, unsubscribes)
   - Record opt-in timestamp, method, and source

7. **Secrets Management**
   - Store WhatsApp tokens and other keys in AWS Secrets Manager / Vault

8. **Monitoring & Alerting**
   - Metrics (sent, delivered, failed, bounces, complaints)
   - Alerts on thresholds (e.g., bounce_rate > 2%)

9. **Admin UI**
   - Manage templates, view metrics, and handle suppression/unsubscribe actions

---

## 4. Data models (JSON/TypeScript types)

### MessageJob
```ts
interface MessageJob {
  id: string; // uuid
  tenantId: string;
  templateName: string;
  language: string;
  payload: Record<string,string|number>;
  recipients: string[]; // E.164 phone numbers
  priority: 'low'|'normal'|'high';
  scheduledAt?: string; // ISO timestamp
  attempts: number;
  status: 'pending'|'in_progress'|'sent'|'partial'|'failed'|'cancelled';
  createdAt: string;
}
```

### RecipientRecord
```ts
interface RecipientRecord {
  phone: string; // E.164
  tenantId: string;
  optedIn: boolean;
  lastBouncedAt?: string;
  lastComplaintAt?: string;
  disabled: boolean;
}
```

### Template
```ts
interface Template {
  id: string;
  tenantId: string | null; // null = global
  name: string; // must match WhatsApp approved template name
  language: string;
  subject?: string;
  bodyText: string;
  bodyWhatsAppInteractive?: any; // optional interactive template structure
  version: number;
  status: 'draft'|'submitted'|'approved'|'rejected';
}
```

---

## 5. Message templates
- Templates must be approved by WhatsApp to initiate conversations outside 24 hours.
- Keep templates small and parameterized: `Hello {{name}}, your child {{student_name}} was marked {{status}} on {{date}}.`
- Store example payload for each template for testing.
- AI agents can generate template candidates, but **human review required** before submission.

---

## 6. API design & sample endpoints

### Public/ERP-facing
```
POST /api/v1/whatsapp/message-jobs
  - body: { tenantId, templateName, recipients, payload, scheduledAt? }
  - response: { jobId }

GET /api/v1/whatsapp/message-jobs/:id
  - response: MessageJob
```

### Admin
```
POST /api/v1/whatsapp/templates
  - create template (admin + validation)

GET /api/v1/whatsapp/templates
GET /api/v1/whatsapp/templates/:name
PATCH /api/v1/whatsapp/templates/:name
POST /api/v1/whatsapp/tenants/:id/consent
POST /api/v1/whatsapp/suppression
```

### Webhook
```
POST /api/v1/whatsapp/webhook
  - receives message statuses, inbound messages
  - verify signature (X-Hub-Signature-256) if using app secret
```

Sample send (backend worker → WhatsApp Cloud API):
```
POST https://graph.facebook.com/v{version}/{PHONE_NUMBER_ID}/messages
Authorization: Bearer {ACCESS_TOKEN}
Content-Type: application/json
{
  "messaging_product":"whatsapp",
  "to":"+919XXXXXXXXX",
  "type":"template",
  "template":{ "name":"attendance_alert","language":{"code":"en_US"},"components":[{"type":"body","parameters":[{"type":"text","text":"Rahul"},{"type":"text","text":"Absent"},{"type":"text","text":"10 Nov 2025"}]}]}
}
```

---

## 7. Message flow (sequence)
1. ERP UI schedules message → Notification API validates and writes MessageJob to DB.
2. Notification API enqueues job into `send-queue` (chunking large recipient lists).
3. Worker(s) poll queue, render per-recipient template, check suppression and consent, then call WhatsApp Cloud API.
4. On success: update DB, emit metric.
5. On failure: depending on error type (rate-limit vs client error) retry or DLQ.
6. WhatsApp sends delivery receipts to webhook URL → Webhook updates status and handles replies.

Include idempotency tokens (one per job) so retries don’t create duplicates.

---

## 8. Environment variables / config
```env
APP_ENV=development
PORT=4000
LOG_LEVEL=info
WHATSAPP_REGION=ap-south-1
WHATSAPP_PHONE_NUMBER_ID=   # production phone number id
WHATSAPP_TEST_PHONE_NUMBER_ID=  # test sms number from dev app
WHATSAPP_ACCESS_TOKEN=  # temporary (dev) or system-user token (prod)
WHATSAPP_BUSINESS_ID=
WHATSAPP_VERIFY_TOKEN= # webhook verify token
WHATSAPP_APP_SECRET=
SEND_QUEUE_URL=
RETRY_QUEUE_URL=
DLQ_QUEUE_URL=
QUEUE_BATCH_SIZE=10
QUEUE_VISIBILITY_TIMEOUT=30
TEMPLATE_DIR=./templates
SECRETS_MANAGER_ARN=
DB_URL=
ENABLE_METRICS=true
METRICS_NAMESPACE=school-erp-whatsapp
```

---

## 9. Development (sandbox) setup steps
1. Create Meta Developer App (App Dashboard). Choose **Business** app type.
2. Add **WhatsApp** product to the App.
3. Create Business Portfolio if prompted.
4. Use the **Getting Started** section to grab the test phone number and temporary access token.
5. Verify your developer Facebook account phone if needed and set webhook verify token.
6. Implement Notification API and worker using temporary token; ensure `WHATSAPP_TEST_PHONE_NUMBER_ID` used.
7. Test send to verified recipient numbers (add test recipient(s) to Verified Identities if using SES etc.).
8. Use local queue or an AWS SQS FIFO for development. You can use localstack or a dev SQS emulator.
9. Log outgoing message JSON and store response.MessageId in DB.

Notes:
- Temporary token expires every 24 hours — regenerate as needed.
- Test templates locally by rendering before calling WhatsApp API.

---

## 10. Production setup steps
1. Create/claim Business Manager portfolio, complete Business Info.
2. Verify business (recommended before scale): upload docs via Business Settings → Security Center.
3. Add a real phone number in App → verify it via OTP. Record `PHONE_NUMBER_ID` and `WHATSAPP_BUSINESS_ACCOUNT_ID`.
4. Create a System User in Business Settings → generate a permanent access token with required scopes (`whatsapp_business_messaging`, `whatsapp_business_management`). Store token in Secrets Manager.
5. Create and submit templates for approval in WhatsApp Manager. Wait for approval.
6. Set up the webhook endpoint and verify using the token and app secret.
7. Replace test token with permanent token and test with a small pilot group.
8. Monitor quality metrics (delivery, bounce/complaint), and scale worker concurrency gradually.

---

## 11. Error handling, retries & DLQ
- Errors classification:
  - Client errors (4xx): template mismatch, invalid recipient; do not retry; mark failed and alert.
  - Server errors / rate limits (429, 5xx): retry with exponential backoff.
- Retry policy:
  - Attempt up to 5 retries, with exponential backoff starting at 1 minute.
  - After max attempts, push to DLQ and mark recipient/tenant for manual review.
- Idempotency:
  - Use `MessageJob.id` + recipient phone to compute idempotency key; store sent messageId mapping.

---

## 12. Webhooks & event handling
- Configure webhooks in App Dashboard → WhatsApp → Webhooks
- Verify webhook using `hub.verify_token` flow and respond with challenge.
- Handle inbound events:
  - `message` (user replies) → route to conversation handler in ERP
  - `message_status` (delivered, read) → update job status
  - `errors` → record and possibly escalate
- Security: verify `X-Hub-Signature-256` if App Secret is available.

---

## 13. Security & secrets management
- Store tokens in AWS Secrets Manager or HashiCorp Vault; do not use plain .env in production.
- Limit IAM/Meta roles: System User token only has WhatsApp scopes; rotate tokens on schedule.
- Use HTTPS + TLS for webhook endpoints; restrict inbound traffic via WAF if possible.
- Log only non-sensitive data: mask PII and phone numbers in public logs; keep full logs encrypted in S3.

---

## 14. Observability & monitoring
- Metrics to collect:
  - messages_sent, messages_delivered, messages_failed, bounce_rate, complaint_rate, avg_send_latency
- Dashboards: CloudWatch / Grafana
- Alerts:
  - bounce_rate > 2% (warning)
  - complaint_rate > 0.1% (critical)
  - send failure spike or webhook failures
- Tracing: instrument worker and API with OpenTelemetry for request tracing.

---

## 15. Scaling & rate-limiting
- Implement global and per-tenant rate limits to avoid account-level quality issues.
- Workers should honor WhatsApp send-rate limits returned by API and backoff on 429.
- Consider dedicated IPs (for email) — not applicable for WhatsApp, but monitor phone reputation.

---

## 16. Multi-tenant considerations
- Template approval is at WABA level — coordinate tenants templates mapping.
- Tenant isolation: track metrics per tenant, enforce per-tenant quotas, and suppress bad tenant activity without affecting others.
- Optionally use sub-domains or per-tenant phone numbers if tenant needs brand separation (higher operational cost).

---

## 17. Testing strategy
- Unit tests: template rendering, payload validation, consent checks
- Integration tests: worker calling WhatsApp Cloud API (mock API for CI), webhook reception
- End-to-end tests: use test phone number and temporary tokens in a staging environment
- Load tests: simulate sending spikes and confirm worker throttling/backoff
- Chaos tests: simulate webhook downtime, SNS failures, and message duplication

---

## 18. Deployment & infra suggestions
- Use Terraform or CloudFormation to provision:
  - IAM roles and policies
  - SQS queues (send/retry/dlq)
  - ECS/EKS or Lambda for workers
  - API Gateway / ALB for Notification API and Webhook endpoint
  - Secrets Manager entries
- Minimal Terraform example (pseudo):
```hcl
resource "aws_sqs_queue" "send_queue" { name = "whatsapp-send-queue" }
resource "aws_lambda_function" "worker" { ... }
resource "aws_iam_role" "worker_role" { ... }
```

---

## 19. Runbook & troubleshooting
- Token expired: rotate system user token in Secrets Manager and restart workers.
- Template not approved: check template name & placeholders and resubmit.
- High bounce/complaints: pause tenant, inspect opt-in records, escalate to support.
- Webhook 403: confirm verify token and X-Hub-Signature validation.

---

## 20. Costs & pricing notes
- Meta: WhatsApp Cloud API pricing is per conversation/message (check latest Meta docs for country-specific rates).
- Infrastructure costs: SQS, compute (Lambda/ECS), DB, monitoring
- Pilot estimate: begin with small pilot (<= 10k messages/month) and monitor cost per message.

---

## 21. Deliverables for AI agent
To hand off to an AI coding agent, provide these artifacts:
1. This `whatsapp_architecture.md` file
2. Project skeleton: monorepo or repo with service template for Notification API and worker
3. `env.example` with placeholders for secrets
4. Template examples for 3 message types (attendance, fee_reminder, otp)
5. DB schema migrations (MessageJob, RecipientRecord, Templates, OptIn)
6. Terraform skeleton for SQS, IAM, ECS/Lambda
7. Postman collection for API & sample WhatsApp API calls
8. Test plan (unit/integration/e2e) and CI config for running mocks

---

# End of document

