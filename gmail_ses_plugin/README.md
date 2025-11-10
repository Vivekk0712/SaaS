# Gmail SES Plugin (Node.js)

Backend plugin module that prepares the School ERP notification system for Gmail-ready transactional and bulk emails using Amazon SES. This follows the architecture laid out in `gmail_implementation.md` and can be plugged into the wider notification platform when ready.

## Features

- Express-based API to accept message jobs and enqueue them onto SQS
- Queue-driven worker that renders templates and delivers email through Amazon SES
- Consent/suppression checks hook for tenant-level compliance
- Handlebars templating with pluggable template provider (local JSON files by default)
- Structured logging (pino) and idempotent job enqueuing

## Project Structure

```
src/
 ├─ config/               # Environment configuration loader (dotenv + zod)
 ├─ clients/              # AWS SES wrapper
 ├─ queues/               # SQS consumer to process MessageJobs
 ├─ routes/               # HTTP endpoints for message job intake & health
 ├─ services/             # Template rendering, consent store, email orchestration
 └─ utils/                # Helpers (logging, chunking, idempotency)
templates/email_templates # Sample JSON templates for development
```

## Getting Started

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy the example environment file and fill in required settings:

   ```bash
   cp .env.example .env
   ```

  Required values (see `gmail_implementation.md` for guidance):
  - `QUEUE_MODE`: set to `sqs` (default) to use AWS SQS or `inline` to bypass the queue during local testing.
  - `SES_SEND_QUEUE_URL`: FIFO queue for new message jobs (required when `QUEUE_MODE=sqs`).
  - `SES_REGION`, `SES_FROM_EMAIL`, credentials or IAM role.
  - Optional: retry/DLQ URLs, configuration set, source ARN, template bucket.

   For ad-hoc local testing without SQS, you can start from `.env.testing.example` which defaults `QUEUE_MODE=inline` and trims non-essential settings.

3. Run the development server (Express API + queue consumer):

   ```bash
   npm run dev
   ```

   The service exposes:
   - `POST /api/v1/message-jobs` to enqueue new jobs aligned with the MessageJob schema.
   - `GET /health/live` & `GET /health/ready` probes.
   - React-free demo UI at `http://localhost:4000/` (disable with `ENABLE_FRONTEND=false`).

### Frontend demo for manual testing

- Open `http://localhost:4000/` once the dev server is running.
- Fill in tenant, template, recipients, and payload JSON, then click **Send Test Email**.
- The page calls the `/api/v1/message-jobs` endpoint and shows the queued job ID or an error.
- To customize the default payload or appearance, edit the files under `public/` (`index.html`, `styles.css`, `script.js`).

## Message Flow

1. Core ERP creates a job via `POST /api/v1/message-jobs`.
2. `EmailQueueConsumer` pulls jobs from SQS (respecting visibility timeout & batching) *or* the API processes jobs immediately when `QUEUE_MODE=inline`.
3. `EmailService` checks tenant consent, renders templates via Handlebars, then calls SES.
4. SES responses are logged; future work can push metrics and update suppression lists.

## Extending

- Swap `InMemoryConsentStore` with persistent storage (DynamoDB/RDS) to track suppression.
- Implement bounce/complaint webhook processor under `src/webhooks/` per architecture doc.
- Add metrics publishing (CloudWatch/Prometheus) behind `config.metricsEnabled` flag.
- Integrate template admin UI by wiring a database-backed `TemplateProvider`.

## Testing

Use `vitest` (configured via `npm test`) to add unit tests for services, template rendering, and API routes. Add mocks for SQS/SES via `aws-sdk-client-mock` or localstack as needed.
