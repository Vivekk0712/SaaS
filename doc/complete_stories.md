# School SAS — Full Epic Story (Backend Only: Payment, Notification, Study, AI)

## 🎯 Overview

This Epic Story defines the complete backend implementation of **School SAS** under the **BMAD – Developer (D)** phase.  
It is derived from the finalized PRD and Architecture specifications.

The backend is composed of **four independent microservices**:

1. **Payment Service** – Secure fee transactions and reconciliation.  
2. **Notification Service** – Outbound communication via WhatsApp and Email.  
3. **Study Service** – Core academic data (attendance, marks, syllabus, etc.).  
4. **AI Integration Service (Notebook LLM)** – Retrieval-augmented generation (RAG) engine for learning content.

All modules communicate through **REST APIs** and **RabbitMQ events**.  
Failure in one module must not affect any other. The frontend (React.js) is **entirely isolated** and interacts only through the API Gateway.

---

## 🧩 System Context Recap
- **Frontend:** React.js SPA → API Gateway  
- **Backend:** Node.js (Express microservices)  
- **Database:** MongoDB (shared cluster with per-tenant collections)  
- **Queues:** RabbitMQ for async tasks  
- **Vector Store:** Qdrant or Weaviate for AI embeddings  
- **Payments:** Razorpay  
- **Notifications:** WhatsApp BSP + SMTP  

---

## 1️⃣ PAYMENT SERVICE — “Finance Core”

### Objective
Provide a secure and auditable digital payment flow for parents and accountants.  
All financial logic must run independently from the frontend and be accessible via REST and internal events.

### Functional Scope
| Feature | Description |
|----------|--------------|
| **Payment Intent Creation** | Create Razorpay order and return keys to frontend. |
| **Webhook Validation** | Verify Razorpay signature, update payment status atomically. |
| **Invoice & Receipt** | Generate digital invoice (pre-payment) and receipt (post-payment). |
| **Due Tracking** | Compute outstanding dues per student and term. |
| **Reports** | Accountant exports CSV summaries and analytics. |
| **Refund Handling (V2)** | Partial/full refunds initiated by Accountant. |

### API Endpoints
POST /payments/intent → create Razorpay order
POST /payments/webhook → validate signature, mark status
GET /payments/receipt/:id → stream PDF
GET /payments/dues?student → list unpaid items
GET /payments/report → accountant CSV export

markdown
Copy code

### Events
| Event | Publisher | Payload | Consumers |
|-------|------------|----------|------------|
| `payments.webhook` | Payment Svc | `{studentId, amount, status}` | Notification Svc |
| `payments.receipt.ready` | Payment Svc | `{receiptId, url}` | Notification Svc, Admin Analytics |

### Data Model
Payment { tenantId, studentId, invoiceId, items[], amount, currency, status, razorpay:{orderId,paymentId,signature}, receiptUrl, timestamps }
Ledger { tenantId, accountHead, debit, credit, refId, date }

markdown
Copy code

### Acceptance Criteria
- ✅ Webhook updates atomic and idempotent.  
- ✅ Receipt stored in Object Storage (PDF).  
- ✅ Razorpay signature validation mandatory.  
- ✅ Emits correct queue events post-success.  
- ✅ Accountant reports downloadable without UI dependency.

### QA & Testing
- Unit tests for signature validation, webhook handler, DB writes.  
- Integration test: end-to-end Razorpay sandbox.  
- Load test: ≥1000 concurrent payment intents.  
- Chaos test: simulate payment failure; verify isolation.  

---

## 2️⃣ NOTIFICATION SERVICE — “Comms Engine”

### Objective
Provide asynchronous, templated, multi-channel messaging for circulars, diaries, receipts, and reminders.  
Must guarantee message delivery even when other modules are offline.

### Functional Scope
| Feature | Description |
|----------|--------------|
| **Template Management** | CRUD for per-tenant message templates (Email/WhatsApp). |
| **Message Dispatch** | Queue-based sending via adapters. |
| **Bulk Messaging** | Scheduled or on-demand broadcast to parents/students. |
| **Event Subscription** | Listens to payment, study, AI events to auto-notify users. |
| **Delivery Reports** | Persist provider responses (status, cost). |
| **Compliance Control** | Template approval IDs, opt-outs, rate limiting. |

### API Endpoints
POST /notify/send → send one message (templateId, vars)
POST /notify/bulk → send to multiple users
GET /notify/templates → list templates
POST /notify/template → create template
GET /notify/logs → message delivery logs

markdown
Copy code

### Events
| Event | Source | Purpose |
|-------|---------|----------|
| `notify.dispatch` | Notification Svc | Send job to adapter worker |
| `payments.webhook` | Payment Svc | Trigger payment confirmation |
| `study.updated` | Study Svc | Send progress/attendance update |

### Data Model
Template { tenantId, name, type:email|whatsapp, content, variables[], category, providerId }
MessageLog { tenantId, templateId, channel, recipients[], status, cost, timestamps }

markdown
Copy code

### Acceptance Criteria
- ✅ Email and WhatsApp adapters independently deployable.  
- ✅ Retry on transient failures (3 exponential backoffs).  
- ✅ Delivery logs persisted per tenant.  
- ✅ Rate-limit configurable per tenant.  
- ✅ Works offline from frontend (triggered only by backend events).

### QA & Testing
- Mock SMTP + WhatsApp BSP sandbox tests.  
- Event simulation from payment and study modules.  
- SLA verification: 99% delivery within 10 seconds of trigger.  

---

## 3️⃣ STUDY SERVICE — “Academic Core”

### Objective
Serve as the authoritative academic data layer for classes, subjects, attendance, marks, and syllabus.  
Must remain operational even if AI or payments are offline.

### Functional Scope
| Feature | Description |
|----------|-------------|
| **Timetable Management** | CRUD for class schedules. |
| **Attendance** | Teachers mark daily attendance per class. |
| **Marks & Grades** | Input and view student results. |
| **Assignments & Notes** | Teachers upload study material and past papers. |
| **Analytics** | Aggregate stats (attendance %, class avg, toppers). |
| **Event Publishing** | Emit `study.updated` events to AI Service. |

### API Endpoints
GET /study/timetable?classId
POST /study/attendance
GET /study/attendance?studentId
POST /study/marks
GET /study/marks?studentId
POST /study/notes
GET /study/notes?subjectId

perl
Copy code

### Events
| Event | Payload | Consumers |
|--------|----------|-----------|
| `study.updated` | `{tenantId, classId, subjectId, docKey}` | AI Service (RAG index update) |

### Data Model
Class { tenantId, grade, section, subjects[], teachers[] }
Attendance { tenantId, classId, date, entries:[{studentId, status}] }
Marks { tenantId, studentId, subjectId, examId, score, max }
Note { tenantId, subjectId, ownerId, storageKey, checksum, visibility }

markdown
Copy code

### Acceptance Criteria
- ✅ Attendance and marks atomic per class/day.  
- ✅ Files stored in Object Storage; metadata in DB.  
- ✅ Emits event on update for downstream AI ingestion.  
- ✅ Aggregation queries under 1 sec for ≤1000 records.  
- ✅ No dependency on Notification or Payment modules.  

### QA & Testing
- Unit tests: CRUD ops, role access.  
- Integration: bulk uploads.  
- Load: simulate 10k attendance records/day.  
- Failure drill: bring down AI service; study must remain stable.  

---

## 4️⃣ AI INTEGRATION SERVICE — “Notebook LLM / RAG Engine”

### Objective
Implement Retrieval-Augmented Generation (RAG) for student notes, enabling contextual question answering, summaries, and quiz generation.

### Functional Scope
| Feature | Description |
|----------|--------------|
| **Ingestion Pipeline** | Upload → Virus Scan → OCR → Chunk → Embed → Store. |
| **Retrieval Engine** | Hybrid search (dense + lexical) with re-ranking. |
| **Answer Composer** | LLM-based answer synthesis with citations. |
| **Study Pack Tools** | Generate summaries, flashcards, and quizzes. |
| **Feedback & Metrics** | User ratings, groundedness scoring, hallucination tracking. |

### API Endpoints
POST /ai/ingest → upload job start
GET /ai/ingest/:jobId → status
POST /ai/chat → query RAG index (answer + citations)
POST /ai/summary → summarize a doc
POST /ai/quiz → generate quiz set

markdown
Copy code

### Events
| Event | Payload | Consumers |
|--------|----------|-----------|
| `rag.ingest.completed` | `{tenantId, docId, status}` | Analytics |
| `ai.answer.logged` | `{tenantId, question, score, sources}` | Admin Dashboard |

### Data Model
VectorMetadata { tenantId, classId, subjectId, docId, page, span, visibility }
AIArtifact { tenantId, type:summary|quiz, sourceRefs[], blobKey }
Feedback { tenantId, queryId, rating, comment }

yaml
Copy code

### Acceptance Criteria
- ✅ Supports PDF, DOC, and image ingestion with OCR.  
- ✅ Queries return citations (docId + page).  
- ✅ Retrieval Recall@10 ≥ 0.85; Groundedness ≥ 0.9.  
- ✅ Separate vector namespace per tenant/class.  
- ✅ No dependency on UI; test via REST + queue only.  

### QA & Testing
- Unit: OCR, chunking, embedding accuracy.  
- Integration: end-to-end RAG flow.  
- Eval: 100 test queries per subject; compute metrics.  
- Stress: ingest 1000 docs concurrently (scales horizontally).  

---

## 🔄 Cross-Service Event Map

| Publisher | Event | Consumer | Description |
|------------|--------|----------|--------------|
| Payment Svc | `payments.webhook` | Notification Svc | Trigger payment success message |
| Payment Svc | `payments.receipt.ready` | Notification Svc | Send receipt to parent |
| Study Svc | `study.updated` | AI Svc | Trigger document re-indexing |
| AI Svc | `rag.ingest.completed` | Analytics | Update success/failure metrics |
| Notification Svc | `notify.dispatch` | Channel Adapters | Execute WhatsApp/Email send |

---

## 🧠 Data Isolation & Fault Tolerance

- Each service has **its own DB schema and collections** (shared Mongo cluster).  
- **Queues decouple flows** — async retries prevent cascading failure.  
- **Gateway** routes based on service name; returns 5xx only for its scope.  
- Circuit-breaker at API layer (e.g., if AI fails, other modules unaffected).

---

## 🧪 End-to-End Testing Checklist

| Area | Test Type | Description |
|------|------------|--------------|
| Payment | Integration | Razorpay → webhook → ledger update → notification trigger |
| Notification | E2E | Event → queue → provider → delivery log |
| Study | CRUD & Event | Marks update → event emitted → AI picks job |
| AI | Ingestion & Query | File upload → OCR → retrieval → answer correctness |
| Global | Fault Injection | Stop one service → others continue working |

---

## 🧰 Deployment Deliverables

| Item | Description |
|------|--------------|
| `payment-svc/` | Express microservice with Razorpay integration |
| `notify-svc/` | Express microservice + worker adapters |
| `study-svc/` | Express microservice for academic data |
| `ai-svc/` | RAG microservice + ingestion worker |
| `common-lib/` | Shared auth, utils, schema validation |
| `docker-compose.yml` | Local orchestration with RabbitMQ, Mongo, Qdrant |
| `k8s/` manifests | Production deployment templates |
| `tests/` | Jest + Postman + k6 load tests |
| `docs/` | OpenAPI, ERD, and event schema files |

---

## 🧾 Completion Criteria (Definition of Done)
1. All four microservices deploy independently.  
2. API Gateway routes functional for each module.  
3. Queue communication verified end-to-end.  
4. Unit, integration, and load tests ≥ 90% pass.  
5. Observability stack collects logs, metrics, traces per service.  
6. No frontend dependency; mock clients validate responses.  

---

## 🧭 Roadmap & Milestones

| Sprint | Deliverables | Outcome |
|---------|--------------|----------|
| Sprint 1 | Study + Payment base services | Academic CRUD + Razorpay flow operational |
| Sprint 2 | Notification adapters + queues | Automated message dispatch working |
| Sprint 3 | AI ingestion + chat pipeline | Students can query uploaded notes |
| Sprint 4 | QA, metrics, and staging tests | Independent module reliability confirmed |

---

## 🔐 Security & Governance Summary
- JWT + Tenant ID required for all APIs.  
- Per-tenant DB filtering at middleware layer.  
- Sensitive fields (phone, email) encrypted at rest.  
- Audit logs for payment and AI queries.  
- Strict message template whitelisting (WhatsApp).  
- GDPR-style data deletion endpoint for tenant admins.  

---

## ✅ Outcome

At completion of this Epic:
- The backend of School SAS will consist of **four fully isolated, production-ready modules**.
- Each can scale, deploy, and recover independently.  
- The system meets the 99.5% uptime and 2.5s latency objectives.  
- The frontend can consume unified APIs without internal coupling.

---

**End of Document — BMAD D-Phase Full Epic Story**