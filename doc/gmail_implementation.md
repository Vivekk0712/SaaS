# Amazon SES Email Architecture for School ERP Backend

> Purpose: A self-contained architecture document describing everything an AI (or developer) needs to know before coding the backend module that uses **Amazon SES** to send transactional and bulk emails (attendance alerts, fee reminders, circulars) for a multi-tenant School ERP SaaS.

---

## 1. Overview

This architecture targets a SaaS backend that must reliably send transactional and bulk emails to parents/students across multiple schools. It is designed for high deliverability, scalability, cost-efficiency, observability, and safe handling of opt-ins/consents.

Primary goals:
- Deliver transactional messages (attendance, OTPs, invoice, alerts) with high reliability.
- Support scheduled/bulk notifications (circulars, monthly reports) without hitting rate limits.
- Maintain compliance (opt-in/out), deliverability best practices (SPF/DKIM/DMARC), and observability.

Audience: Backend developers, Site Reliability Engineers, ML engineers building message generation models, QA, and security teams.

---

## 2. High-level architecture (components)

```
[ERP App] -> [Message Generator / Template Service] -> [Message Queue (SQS / PubSub)] -> [Email Worker Pool (Lambda/EC2/ECS)] -> [Amazon SES (API/SMTP)] -> [Recipient Inbox]
                                                  ↘-> [Retry & Dead-Letter Queue]

Other supporting components:
- Identity & DNS (Route53) for DKIM/SPF
- Secrets Manager / Parameter Store for credentials
- Monitoring: CloudWatch / Prometheus + Alerting
- Logging: Centralized logs (CloudWatch Logs / ELK)
- Bounce / Complaint Processor -> Update Suppression / Reputation DB
- Webhook endpoint for SES inbound (optional)
- Rate limiter & Throttling controller
- Admin UI for templates, consent, and reporting
```

---

## 3. Key design decisions

1. **Use Amazon SES (API or SMTP)** for delivery. Prefer the SES API (`SendEmail` / `SendBulkTemplatedEmail`) for programmatic control and metrics. SMTP can be used for legacy libs.
2. **Asynchronous sending with a durable queue** (Amazon SQS). This prevents throttling from affecting the main ERP flow and helps batch sends.
3. **Worker pool** implemented as serverless (AWS Lambda) for low ops or ECS/EKS for more control. Use concurrency limits and batch sizes to meet SES send-rate quotas.
4. **Use SES bulk templating for high-volume templated sends** (SendBulkTemplatedEmail) and `SendEmail` for single or small transactional sends.
5. **Maintain a suppression list & consent store** per tenant (school) to avoid sending to unsubscribed or hard-bounced addresses.
6. **Domain verification + DKIM/SPF + DMARC**: required for deliverability.
7. **Bounce & Complaint handling** via SNS subscription to SES notifications. Process and escalate into suppression/reputation DB.
8. **Idempotency keys** on messages to avoid double sends in retries.
9. **Template rendering** performed server-side, not in the client; allow localized templates and placeholders.

---

## 4. Data model (core entities)

```json
// MessageJob
{
  "id": "uuid",
  "tenant_id": "school_abc",
  "type": "transactional|bulk|otp",
  "template_name": "attendance_alert_v1",
  "language": "en_US",
  "payload": {"student_name":"Rahul","date":"2025-11-04","status":"Absent"},
  "recipients": ["parent1@example.com","parent2@example.com"],
  "priority": "high|normal|low",
  "scheduled_at": "2025-11-05T06:00:00Z",
  "attempts": 0,
  "status": "pending|sent|partial|failed",
  "idempotency_key": "sha256(...)"
}

// RecipientRecord
{
  "email": "parent1@example.com",
  "tenant_id": "school_abc",
  "consent": true,
  "last_bounced_at": null,
  "last_complaint_at": null,
  "disabled": false
}
```

---

## 5. Template design & format

- Store templates in a DB (Postgres / DynamoDB) with metadata:
  - `id`, `name`, `tenant_id`, `language`, `subject_template`, `html_body_template`, `text_body_template`, `version`, `status` (draft/approved)
- Use a secure templating engine (e.g., Jinja2 for Python, Handlebars for Node) that safely escapes content to avoid XSS.
- Templates must declare placeholders and parameter types.
- Templates intended for SES bulk templating should match SES template parameter patterns or be pre-rendered per recipient and sent via `SendEmail` if necessary.

Example template:
```text
Subject: Attendance Alert: {{student_name}} - {{date}}
Body: Dear {{parent_name}},
Your child {{student_name}} was marked {{status}} on {{date}}.
```

---

## 6. Message flow (sequence)

1. ERP triggers a MessageJob via API or scheduler.
2. MessageJob is validated (consent check, suppression check, template exists).
3. Job is placed onto SQS (or Pub/Sub). For bulk, jobs can be chunked into batches (e.g., 100 recipients per batch).
4. Worker picks up the batch, renders per-recipient templates, and calls Amazon SES `SendEmail` or `SendBulkTemplatedEmail`.
5. Worker logs success/failure, increments attempts; on transient failure, puts job back (with backoff) or to retry queue; on permanent failure, moves to DLQ and marks recipient as bounced for suppression.
6. SES sends feedback to SNS topics configured for bounces/complaints/delivery; a consumer service updates suppression and notifies admin if thresholds are crossed.

---

## 7. Technical implementation details

### 7.1 AWS Resources
- SES (verified domain, DKIM, configuration sets, sending quotas)
- SNS topics for `Bounce`, `Complaint`, `Delivery` (SES configuration points to SNS)
- SQS queue(s): `email-send-queue`, `email-retry-queue`, `email-dlq`
- Lambda / ECS service for worker
- IAM roles with least privilege (SES: `ses:SendEmail`, `ses:SendRawEmail`; SNS: `sns:Publish` for test components; SQS: `sqs:*` limited to queues)
- Secrets Manager / Systems Manager Parameter Store for SMTP creds / API keys
- CloudWatch Alarms & Metrics (send rate, bounce rate, error rate)

### 7.2 SES Settings & Best Practices
- **Verify sending domain** and enable DKIM (Easy DKIM). Add TXT records to DNS.
- Configure SPF record: `v=spf1 include:amazonses.com ~all` (plus any other mail-sending service).
- Use **Configuration Sets** to capture metrics and events (send, delivery, bounce, complaint) and forward to SNS.
- Use **Dedicated IP** if sending very high volumes and you need consistent reputation (optional).
- Start with sandbox, test verified recipient flows, then request production access.

### 7.3 API vs SMTP
- **API (AWS SDK)**: Preferred for structured calls, higher-level features, and metrics. Supports `SendBulkTemplatedEmail`.
- **SMTP**: Works with any SMTP-capable library; good if you have legacy code. Use SMTPS with username/password stored securely.

### 7.4 Quota & Rate-limit handling
- Get initial SES quotas after request; implement a **rate limiter** per tenant and global.
- Worker should adapt concurrency based on `maxSendRate` and `max24HourSend` returned by SES.
- Implement **exponential backoff** for throttling errors (HTTP 429 / `Throttling` errors).

### 7.5 Error handling & retries
- Transient errors: retry with exponential backoff (SQS visibility timeout + requeue)
- Permanent errors: record to DLQ and mark recipient/tenant as problematic.
- Implement idempotency (use `MessageIdempotencyKey`) to avoid duplicate sends.

### 7.6 Bounce & Complaint handling
- SES -> SNS topic for bounce/complaint/delivery. Subscribe a processor (Lambda or HTTP endpoint).
- On hard bounce: mark recipient `disabled=true` and add to suppression list.
- On complaint: mark recipient disabled and escalate if complaint rate > threshold.
- Maintain per-tenant metrics (bounce rate, complaint rate). If bounce rate > 5% for a tenant, pause sending and notify admin.

### 7.7 Monitoring & Observability
- Metrics to capture: emails_sent, emails_failed, bounce_rate, complaint_rate, delivery_rate, send_rate.
- CloudWatch dashboards + alerts for:
  - bounce_rate > 2% (warning)
  - complaint_rate > 0.1% (critical)
  - send failures spikes
- Log every SES response with minimal PII; store full logs in S3/Elasticsearch for audits.

---

## 8. Security & Compliance
- Use **least-privilege IAM roles** for workers to call SES and access SQS.
- Store secrets in **Secrets Manager** or SSM Parameter Store (encrypted). Avoid environment variables with plain secrets.
- Encrypt data at rest (RDS / S3) and in transit (TLS for SES SMTP/API endpoints).
- GDPR / Indian privacy considerations: store opt-ins, consent timestamps, and retention policies.
- Provide unsubscribe link/mechanism and honor it immediately.

---

## 9. Multi-tenancy & tenant isolation
- Each tenant (school) should be tracked by `tenant_id`.
- Optionally use **subdomains** per tenant for sending (e.g., `school1.yourdomain.com`) to isolate reputation — but this increases DNS management overhead.
- At minimum, maintain tenant-level reputation metrics and per-tenant suppression lists.

---

## 10. Bulk sending strategy
- Chunk recipients into batches (e.g., 50–100) depending on SES per-second send rate.
- Use `SendBulkTemplatedEmail` where possible to reduce API calls.
- For very large campaigns (100k+), use throttled concurrency and warm-up dedicated IPs.

---

## 11. Cost considerations (rough)
- SES send cost: ~$0.10 per 1,000 emails (region dependent).
- Small schools: cost negligible. Large multi-tenant SaaS: estimate per month: `emails_per_month / 1000 * $0.10`.
- Additional cost: SQS, Lambda/ECS compute, CloudWatch logs, S3 for archiving — factor these in.

---

## 12. Dev & Test checklist
- [ ] Create AWS account / IAM user with SES access
- [ ] Verify test domain & test email addresses
- [ ] Start in SES sandbox → send to verified recipients
- [ ] Set up SQS, SNS, and sample Lambda worker
- [ ] Implement template rendering unit tests
- [ ] Simulate bounces/complaints using SES test notifications
- [ ] Set up monitoring dashboard & alerts

---

## 13. ML-specific notes (if AI generates message content)
- Use templates for stable structure; AI only provides parameter values (e.g., summary text), not full raw HTML for security.
- Sanitize AI outputs to remove PII leakage, profanity, or unpredictable content.
- Keep a human-approval workflow for high-impact templates (fee disputes, legal notices).
- Log AI-generated content along with model version and prompt for auditability.

---

## 14. Sample endpoints (REST)
- `POST /api/v1/message-jobs` — create a MessageJob (supports bulk and scheduled)
- `GET /api/v1/message-jobs/:id` — status
- `POST /api/v1/templates` — create template (admin)
- `POST /api/v1/tenants/:id/consent` — record opt-in/out
- `POST /api/v1/ses/webhook` — SES SNS subscription endpoint to receive bounces/complaints/delivery

---

## 15. Example pseudocode (worker)

```
message = sqs.receive()
if not consent_store.allowed(message.tenant_id, recipient):
  mark_skipped()
  continue
rendered = render_template(message.template, recipient.payload)
try:
  if message.is_bulk:
    ses.send_bulk_templated_email(...)
  else:
    ses.send_email(...)
  log_success()
except ThrottleError:
  requeue_with_backoff(message)
except PermanentError as e:
  dlq.push(message)
  add_to_suppression(recipient)
```

---

## 16. What cannot / should not be done
- Do not use a personal Gmail / workspace SMTP as the primary bulk sender for large multi-tenant SaaS — you will hit limits and deliverability issues.
- Do not store plaintext SMTP credentials in source code or public repos.
- Do not allow AI to compose legally sensitive notices without review.

---

## 17. Next steps / Runbook
1. Purchase / verify domain and create Route53 entries.
2. Verify domain in SES and configure DKIM/SPF.
3. Create SNS topics + SQS + Lambda worker scaffold.
4. Build template service + admin UI.
5. Run end-to-end tests in SES sandbox.
6. Request SES production access and perform warm-up.

---

If you want, I can also generate:
- A Terraform script scaffold for SES + SNS + SQS resources.
- A sample Node.js or Python worker implementation.
- A set of message templates (attendance, fee reminder, OTP) in SES template format.

Which of these should I produce next?

