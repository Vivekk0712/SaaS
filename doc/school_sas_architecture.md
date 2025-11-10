# School SAS — Architecture (BMAD Architect Spec)

**Version:** 0.1 (Draft)  
**Owner:** Architect  
**Date:** 2025-10-29  
**Scope:** End-to-end design for the School SAS platform as specified in `School_SAS_PRD.md`.  
**Tech choices (V1):** Frontend React.js, Backend Node.js (Express), DB **MongoDB** (primary), Vector DB (Qdrant/Weaviate), Queue (RabbitMQ), Payments (Razorpay), Notifications (SMTP + WhatsApp BSP).  
**Tenancy:** Multi-tenant (per school) with class/role scoping.  
**MCP:** Not used (V1).  

---

## 1) BMAD Summary

**Business Goals**
- Digitize school ops (study, payments, notifications) with AI-enhanced learning.  
- Fault isolation between subsystems.  
- Cost-efficient to run for small-to-mid schools.

**Measures / SLOs**
- Availability ≥ 99.5% (monthly).  
- p95 latency: web API ≤ 300ms (cache hit), ≤ 900ms (DB read), ≤ 2.5s (RAG cached) / ≤ 6s (RAG cold).  
- AI groundedness ≥ 0.9; Retrieval Recall@10 ≥ 0.85.

**Assumptions & Constraints**
- Web first; mobile via responsive UI (native later).  
- Multi-tenant; RBAC with fine-grained ABAC for class/role.  
- WhatsApp constraints: template-based messaging; conversational AI lives in-app.

**Decisions (V1)**
- **MongoDB** primary because of heterogeneous academic data; **optional MySQL** read-model for finance reporting (future).  
- **RabbitMQ** for predictable ordering in ingestion/notifications.  
- **Razorpay** for India-first billing.  
- **No MCP**; REST APIs only.

---

## 2) C4 — System Context (L1)

**Primary users:** Student, Parent, Teacher, Accountant, Admin.  
**External systems:**
- **Razorpay** (payments, webhooks)
- **WhatsApp Business BSP** (template notifications)
- **SMTP provider** (emails)
- **Object Storage** (S3-compatible) for files

**System under design:** School SAS (multi-tenant web app with AI RAG module).

---

## 3) C4 — Containers (L2)

**Web Client (React.js)**
- SPA served via CDN.  
- Talks to **API Gateway** over HTTPS (JWT).  

**API Gateway (Express)**
- AuthN/AuthZ, rate-limits, request logging.  
- Routes to service layer via internal network.  

**Services (Express microservices)**
1. **Study Service** — timetables, marks, attendance, assignments, syllabus, PYQs.  
2. **Payment Service** — fee plans, invoices, Razorpay intents, webhooks, receipts.  
3. **Notification Service** — template management, WhatsApp + SMTP send, logs.  
4. **AI RAG Service** — chat, summary, quiz; orchestrates ingestion/retrieval/generation.  
5. **Ingestion Worker** — file processing, OCR, chunking, embeddings (async).  
6. **Auth Service** — user/role/tenant management, token issuance (or integrated within Gateway for V1).  

**Data Stores**
- **MongoDB (primary):** tenants, users, classes, attendance, marks, syllabus, notifications, payment metadata, AI artifacts.  
- **Vector DB:** per-tenant collections for embeddings (Qdrant/Weaviate).  
- **Redis:** cache (sessions, rate-limits, hot query results, feature flags).  
- **Object Storage:** documents, scans, exports, receipts.  
- **(Optional V2)** MySQL read-model for finance analytics/reporting.

**Async Infrastructure**
- **RabbitMQ** exchanges/queues:
  - `ingest.uploaded` → OCR/Chunk/Embed pipeline  
  - `notify.dispatch` → channel-adapters (WhatsApp/SMTP)  
  - `payments.webhook` → reconciliation worker  
  - `ai.answer.logged` → analytics data sink

**Observability**
- Central **Log** stack, Tracing (OpenTelemetry), Metrics (Prometheus) with Grafana.

**CDN & Edge**
- CDN for static assets; edge cache for API GETs where safe (tenant-scoped).

---

## 4) C4 — Components (L3) per Service

### 4.1 API Gateway
- **JWT validator**, **Tenant Resolver** (from subdomain/header), **RBAC/ABAC policy engine**, **Rate limiter**, **Request ID** injector, **Audit logger**.

### 4.2 Study Service
- **Controllers:** Attendance, Marks, Timetable, Syllabus, Assignments, PYQs.  
- **DAO layer:** Mongo collections per tenant.  
- **Reports module:** Aggregations with materialized views (cache).  

**Key Endpoints**
- `GET /study/timetable?classId=`  
- `GET /study/marks?studentId=`  
- `POST /study/attendance`  
- `GET /study/notes?subjectId=`  

### 4.3 Payment Service
- **Billing Engine:** fee plan, discounts, dues calculation.  
- **Checkout:** creates Razorpay order, returns key+orderId.  
- **Webhook Handler:** verifies signature, updates ledger, emits receipt job.  
- **Receipt Generator:** PDF service (wkhtmltopdf/Chromium).  

**Endpoints**
- `POST /payments/intent`  
- `POST /payments/webhook`  
- `GET /payments/receipt/:id`  
- `GET /payments/dues?studentId=`

### 4.4 Notification Service
- **Template Store:** per-tenant templates + variables.  
- **Dispatchers:** WhatsApp adapter, SMTP adapter.  
- **Scheduler:** cron-like for reminders.  
- **Compliance:** template categories; opt-out list.  

**Endpoints**
- `POST /notify/send` (templateId, audience, variables)  
- `POST /notify/bulk`  
- `GET /notify/logs`  

### 4.5 AI RAG Service
- **Query Orchestrator:** builds retriever pipeline per query (hybrid→rerank).  
- **Answer Composer:** structured JSON with citations (docId,page,span).  
- **Quiz Builder:** MCQ/short-answer with rationales and answer key.  
- **Summary Builder:** chapter/section condensed notes; glossary.  
- **Eval Hooks:** logs for groundedness/hallucination checks.

**Endpoints**
- `POST /ai/chat` (query, scope) → {answer, citations[]}  
- `POST /ai/summary` (docId|scope)  
- `POST /ai/quiz` (topic|docId; n=10)  

### 4.6 Ingestion Worker
- **Upload Guard:** mime/size/virus scan.  
- **OCR:** Tesseract + layout preservation.  
- **Normalizer:** cleaning, heading detection, tables extraction.  
- **Chunker:** semantic 400–800 tokens with 10–15% overlap.  
- **Embedder:** embedding model (configurable).  
- **Indexer:** insert into Vector DB with metadata (tenant, class, subject, owner, page).

**Endpoints** (sync control-plane)
- `POST /ai/ingest` (file) → jobId  
- `GET /ai/ingest/:jobId` → status

---

## 5) Data Model (high-level)

**Tenant** `{ _id, name, domain, plan, settings, createdAt }`

**User** `{ _id, tenantId, role, profile, classes[], parents[], status }`

**Class** `{ _id, tenantId, grade, section, subjects[], teachers[], roster[] }`

**Attendance** `{ _id, tenantId, classId, date, entries:[{studentId, status}] }`

**Marks** `{ _id, tenantId, studentId, subjectId, examId, score, max, remarks }`

**Notes/Docs** `{ _id, tenantId, subjectId, ownerId, storageKey, checksum, pages[], visibility }`

**AI_Artifact** `{ _id, tenantId, type:summary|quiz|flashcards, sourceRefs[], blobKey }`

**Payment** `{ _id, tenantId, studentId, invoiceId, items[], amount, currency, status, razorpay:{orderId,paymentId,signature}, receiptKey }`

**NotificationLog** `{ _id, tenantId, channel, templateId, audience, status, providerIds, cost, meta }`

**Vector Metadata** `{ vectorId, tenantId, classId, subjectId, docId, page, span, visibility, ownerId }`

---

## 6) Security & Privacy

**Authentication**
- Username/password with salted hashing (Argon2/bcrypt).  
- OAuth 2.0 (Google SSO) optional per tenant.  
- JWT access tokens (short TTL) + refresh tokens (ROTATE).  

**Authorization**
- RBAC (roles: admin, accountant, teacher, parent, student) + ABAC (tenantId, classId, ownership).  
- Policy checks at Gateway + per-service guards.  

**Multi-Tenancy Isolation**
- TenantId scoped in every record.  
- API enforces tenant from domain/header → denies cross-tenant access.  
- Vector DB collections per tenant or namespacing enforced at query + post-filter.

**Data Protection**
- HTTPS-only; HSTS.  
- At-rest encryption (DB-native), Object Storage SSE.  
- Secrets in vault/parameter store.  
- PII minimization; data retention policies per tenant.  

**Abuse & Rate-Limits**
- Per-IP and per-user
token buckets.  
- Web Application Firewall (WAF) in front of Gateway.  

**AI Safety**
- Prompt-injection filters; allow-listed tool invocations.  
- Grounded answers only (citations required); redaction for exports.  
- Human-in-the-loop for grading assist.

---

## 7) RAG Architecture (Detailed)

**Ingestion Flow**
1. Client uploads file to signed URL (Object Storage).  
2. Client calls `POST /ai/ingest` with file pointer.  
3. Gateway publishes `ingest.uploaded(jobId)` to RabbitMQ.  
4. Ingestion Worker pulls → Virus scan → OCR → Normalize → Chunk → Embed → Index (Vector DB) → writes `rag.ingest.completed(jobId)`.

**Retrieval & Answering**
- Hybrid search: lexical (BM25) + dense ANN → union → **reranker** (cross-encoder).  
- Apply permission filters at query time (tenant, class, subject, visibility, owner).  
- Compose answer with inline citation markers (docId:page:span).  
- Stream tokens to client; include sources panel.

**Study Tools**
- **Summary:** extractive + abstractive with length/complexity controls.  
- **Quiz:** MCQ/short-answer; configurable difficulty; answer key with rationale.  
- **Flashcards (V2):** generate spaced-repetition decks (CSV/Anki export).

**Evaluation**
- Labeled query set per subject; metrics: Recall@k, nDCG, groundedness score, hallucination rate.  
- Drift detection on embedding quality; periodic re-chunking for large docs.

---

## 8) Performance & Caching

- **Edge/CDN** for static & public metadata (tenant theme, template lists).  
- **Redis** for session store, hot dashboards, study lookups.  
- **Batching** in DAO layer to reduce round-trips.  
- **Backpressure**: queue lengths, worker concurrency tuning.  
- **P95 budgets** documented per endpoint; synthetic checks from multiple regions.

---

## 9) Deployments & Environments

**Envs:** `dev`, `staging`, `prod` (per-tenant theming in prod).  
**Infra:** Containers; Orchestrator (Kubernetes) or managed container service.  
**Zero-downtime** rolling updates; blue/green for risky changes.  
**Secrets:** managed (SSM/Secrets Manager).  
**Object Storage:** S3-compatible with lifecycle rules (cold storage after 90d).  

**Cost Controls**
- Right-size instance classes; autoscale limits.  
- Spot/Graviton where supported.  
- Vector DB tiering: hot vs archive.  
- Logs retention with downsampling.

---

## 10) CI/CD & QA

**CI**
- Lint, type-check (TS recommended in services), unit tests, contract tests.  
- Build Docker images; sign & SBOM attach.  

**CD**
- Deploy via pipeline per service; run migrations and smoke tests.  

**Testing levels**
- Unit, Integration (DB, queue), Contract (OpenAPI), E2E (Playwright), Load tests, AI eval suite (offline), Chaos drills.

---

## 11) Backup, DR, and Compliance

- **DB backups** daily + PITR.  
- **Object Storage** versioning; lifecycle to IA/Glacier.  
- **Disaster Recovery**: RPO ≤ 15m, RTO ≤ 2h (single-region + warm standby).  
- **Data export/delete** endpoints for tenant admins.  

---

## 12) API Contracts (selected)

### Auth
- `POST /auth/login` → {accessToken, refreshToken}  
- `POST /auth/refresh`  

### Study
- `GET /study/marks?studentId` → [{subjectId, examId, score, max, remarks}]  
- `POST /study/attendance` → {ok}  

### Payments
- `POST /payments/intent` → {orderId, amount, currency, key}  
- `POST /payments/webhook` (Razorpay signature) → {ok}  
- `GET /payments/receipt/:id` → PDF stream  

### Notifications
- `POST /notify/send` → {dispatchId}  
- `GET /notify/logs?templateId` → [logs]

### AI
- `POST /ai/ingest` → {jobId}  
- `GET /ai/ingest/:jobId` → {status, errors?}  
- `POST /ai/chat` → {answer, citations[]}  
- `POST /ai/summary` → {bullets[], sources[]}  
- `POST /ai/quiz` → {questions:[{q, options[], answer, rationale}], sources[]}

---

## 13) Roles & Access Matrix (excerpt)

| Resource        | Admin | Accountant | Teacher | Parent | Student |
|-----------------|:----:|:---------:|:------:|:-----:|:------:|
| Timetable (read)|  ✓   |     ✓     |   ✓    |   ✓   |   ✓    |
| Attendance (write)|  ✗  |     ✗     |   ✓    |   ✗   |   ✗    |
| Marks (write)   |  ✗   |     ✗     |   ✓    |   ✗   |   ✗    |
| Payment intent  |  ✓   |     ✓     |   ✗    |   ✓   |   ✗    |
| Notifications   |  ✓   |     ✓     |   ✓    |   ✗   |   ✗    |
| AI chat (notes) |  ✓   |     ✗     |   ✓    |   ✗   |   ✓    |

---

## 14) Frontend Architecture (React)

- **State:** RTK Query or React Query for data; minimal global store.  
- **Routing:** React Router; tenant via subdomain → theme config on load.  
- **UI:** Component library (e.g., shadcn/ui + Tailwind).  
- **Security:** Token storage in httpOnly cookies + CSRF token.  
- **Accessibility:** WCAG AA; semantic markup.

---

## 15) Risks & Mitigations

- **WhatsApp policy drift:** keep templates transactional; deep-link to app for AI.  
- **Vector DB costs:** tier indices; deduplicate; per-tenant quotas.  
- **OCR noise:** store page images; allow re-OCR with better models.  
- **PII exposure in AI:** strict metadata filters; egress redaction; human review flags.  
- **Scale hotspots (exams):** pre-aggregate, cache, and bulk endpoints.

---

## 16) Roadmap Alignment

**V1**
- Core study flows, payments, notifications, RAG chat/summaries/quizzes, ingestion.  

**V2**
- Spaced repetition, knowledge graph, teacher rubric-assist, parent billing Q&A, finance read-model.

---

## 17) Open Questions

- Do we need per-tenant custom domains with SSO (Google Workspace) in V1?  
- Minimum viable analytics for Admin in V1 (which dashboards first)?  
- Data residency requirements by tenant?  
- Will we add native mobile in V2 or rely on PWA?

---

## 18) Appendix — Example Sequence (RAG Chat)

```
Client → Gateway: POST /ai/chat {query, scope}
Gateway → AI RAG Service: authorize, attach tenant & role claims
AI RAG → Vector DB: hybrid search (dense + BM25)
AI RAG → Reranker: score top-K
AI RAG → Composer: stitch answer + citations
AI RAG → Analytics: emit ai.answer.logged
Gateway → Client: stream answer tokens + citations panel
```

