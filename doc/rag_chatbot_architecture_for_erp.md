# RAG Chatbot Architecture (Plugin) — Student PDF Uploads → LLM Answers

**Purpose:** A standalone RAG (Retrieval‑Augmented Generation) plugin that integrates into an existing School ERP. Students upload **PDFs only** via the ERP UI; the plugin ingests PDFs, indexes them in a vector store (Qdrant), and answers queries using an LLM (Gemini 2.5 Pro) via a retrieval pipeline. Frontend for testing is React; backend is Node.js + Express; we use LangChain (JavaScript flavor) to orchestrate retrieval and generation.

---

## Table of Contents
1. Overview
2. High level architecture diagram
3. Components & responsibilities
4. Data flow (detailed)
5. Data models / DB schema (metadata)
6. API contract (endpoints)
7. Ingestion pipeline
8. Retrieval + generation pipeline (LangChain)
9. Security & multi‑tenant design
10. Operational considerations (scaling / backups / monitoring)
11. Deployment notes (VM/GCP + Qdrant hosting requirements)
12. Migration path (Qdrant → Pinecone)
13. Env vars & sample config
14. Minimal code snippets (Node + LangChain pseudocode)
15. Appendix: chunking & embedding guidance

---

## 1. Overview
- **Goal:** Provide a plugin that can be dropped into an ERP system. Students upload PDFs within the ERP UI. The plugin extracts text, creates embeddings with a free embedding model (local / open‑source), stores vectors & metadata in Qdrant, and answers student/teacher queries using Gemini 2.5 Pro as the LLM.
- **Constraints:** PDFs only; minimal latency; secure per‑student / per‑class isolation; plugin must be integrable with the ERP auth/roles.

---

## 2. High level architecture diagram

```
[ERP UI (React)]
    └── Upload PDF  ──▶ [Plugin Frontend (React test UI)]
                                │
                                ▼
                       [Backend: Node.js / Express]
                        ├─ /upload -> PDF Extractor & Chunker
                        ├─ /embed  -> Embedding module (local/free model)
                        ├─ /index  -> Qdrant (vectors + metadata)
                        └─ /query  -> Retrieval (Qdrant) + LangChain -> Gemini 2.5 Pro

[ERP DB (MySQL / Mongo)] <─(store metadata links, user ids)─ Backend

[Qdrant (self-hosted on GCP VM)]  <─ vectors & payloads ─

[Gemini 2.5 Pro LLM] (via provider API) <- prompt + retrieved context

Optional: Redis (cache), MinIO / GCS (PDF storage & backups)
```

---

## 3. Components & responsibilities

### Frontend (React)
- Integration: small plugin UI that can be embedded in ERP or used standalone for testing.
- Features: upload PDF, show upload progress, show ingestion status, chat UI for queries, show citations (matched PDF/chapter + confidence).

### Backend (Node.js + Express)
- Endpoints for upload, ingestion status, query, admin operations.
- Orchestrates PDF processing, embedding, indexing, retrieval, and LLM calls.
- Persists metadata to ERP DB (MySQL / MongoDB) and vector entries to Qdrant.

### PDF Processor
- Extract text from PDFs: `pdf-parse`, `pdf.js` or `pdfplumber` (Node variants). If PDF contains images: use OCR (Tesseract or cloud OCR) — but PDFs only reduces OCR needs.
- Clean text, remove headers/footers if possible, split into chunks.

### Chunking + Embedding
- Chunking: size ~250–600 tokens (approx. 1–3 paragraphs) with overlap 50–100 tokens.
- Embeddings: use an open‑source embedding model (user said “not OpenAI embeddings for now but that free one”). Options: `sentence-transformers` via Hugging Face (e.g., `all-MiniLM-L6-v2`) hosted in a lightweight service or run via `@xenova/transformers` in Node if feasible.

### Vector DB (Qdrant)
- Store embeddings + payloads (metadata: upload_id, student_id, class_id, file_name, page, chunk_index).
- Use collections or namespaces per school/class to isolate tenants if required.

### Orchestration (LangChain JS)
- Use LangChain JS to build a retriever that queries Qdrant, builds context, and calls Gemini with a carefully constructed prompt template.

### LLM (Gemini 2.5 Pro)
- Use for answer generation only; instruct LLM not to hallucinate — include retrieved chunks + citations and instruct it to say "I don't know" when evidence is insufficient.

---

## 4. Data flow (detailed)
1. Student uploads `notes.pdf` via ERP UI → ERP stores file in object store (MinIO / GCS) and sends upload webhook to plugin backend.
2. Backend fetches PDF, extracts text, splits into chunks & normalizes text.
3. Embedding module converts chunks into vectors (batching to avoid memory spikes).
4. Backend upserts vectors into Qdrant with payload: `{ school_id, class_id, student_id, file_id, page, chunk_index, text_excerpt }`.
5. Backend records in ERP DB a mapping entry: `{ file_id, upload_timestamp, student_id, qdrant_collection }`.
6. When a user asks a question: frontend sends query to plugin backend; backend performs:
   - Embed query
   - Retrieve top_k chunks from Qdrant (with metadata filters if requested — e.g., only user's class)
   - Build prompt with retrieved chunks and user question
   - Call Gemini 2.5 Pro to generate answer
   - Return answer + citations to frontend

---

## 5. Data models / DB schema (metadata)
Store metadata inside the ERP primary DB (MySQL or Mongo) and only vector payloads in Qdrant.

### Example MySQL tables (simplified)
```sql
CREATE TABLE users (
  id BIGINT PRIMARY KEY,
  name VARCHAR(255),
  role ENUM('student','teacher','principal','admin'),
  class_id INT,
  -- other ERP fields
);

CREATE TABLE uploads (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  file_name VARCHAR(512),
  file_path VARCHAR(1024), -- object store path
  student_id BIGINT,
  class_id INT,
  qdrant_collection VARCHAR(128),
  uploaded_at DATETIME
);

CREATE TABLE ingestion_jobs (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  upload_id BIGINT,
  status ENUM('pending','processing','done','failed'),
  processed_at DATETIME,
  chunks_count INT
);
```

### Qdrant payload (per vector)
```json
{
  "upload_id": 123,
  "student_id": 456,
  "class_id": 10,
  "file_name": "notes.pdf",
  "page": 3,
  "chunk_index": 7,
  "text_excerpt": "..."
}
```

---

## 6. API contract (minimal)

### Auth: Use ERP auth tokens (JWT / session) passed to plugin backend.

### Endpoints
- `POST /api/upload` — Upload PDF (returns upload_id) (or webhook if ERP uploads to object store)
- `GET  /api/upload/:id/status` — Get ingestion status
- `POST /api/query` — `{ question, context_filters }` (returns `{ answer, citations[] }`)
- `GET  /api/conversations/:user_id` — chat history
- `POST /api/admin/reindex` — admin reindex trigger

Security: Only users with appropriate roles can query across classes; students limited to their own or permitted scopes.

---

## 7. Ingestion pipeline (step-by-step)
1. Download PDF from object store.
2. Text extraction: `pdf-parse` (Node) → full text by pages.
3. Clean text (remove non‑text junk), detect language.
4. Chunking: sliding window (size ~400 tokens, overlap 80). Save chunk metadata.
5. Embedding: use local embedding service (huggingface sentence-transformer) — batch size 64 recommended.
6. Upsert vectors to Qdrant: include payloads and use `pointIds` mapped to `upload_id:chunk_index`.
7. Mark ingestion job as `done` and store counts.

---

## 8. Retrieval + generation pipeline (LangChain)
- **Retriever:** LangChain connector to Qdrant that returns top_k chunks and their payloads.
- **Prompt template:** system prompt instructing Gemini to answer concisely, cite chunk sources, and refuse when uncertain.
- **Answering flow:**
  1. Receive question and user identity + filters
  2. Embed question
  3. Query Qdrant with filter (e.g., `class_id = X`) and `top_k` (e.g., 6)
  4. Deduplicate overlapping chunks
  5. Compose context with chunk excerpts and short citations
  6. Call Gemini 2.5 Pro (temperature low: 0.0–0.2)
  7. Return answer with citations + link to original PDF pages

**Prompt safety:** Add instruction: "Only use the provided context. If insufficient, say 'I don't have enough information in the uploaded notes to answer that.'"

---

## 9. Security & multi‑tenant design
- **Namespaces / Collections:** Use a qdrant collection per school or per major tenant, or use a single collection with `class_id`/`school_id` filters.
- **Access control:** ERP issues JWT tokens; backend validates and uses `user_id` and `role` to apply metadata filters when querying Qdrant.
- **Row‑level security:** Keep ERP DB as the source of truth for permissions. Qdrant should not be queried directly by clients.
- **Encryption:** Store PDFs in encrypted object store (GCS with CMEK or MinIO + SSE), enable TLS for all services.
- **Audit logs:** Log queries and ingestion jobs for moderation/traceability.

---

## 10. Operational considerations
- **Batching & rate limiting**: Batch embeddings and upserts; rate limit queries to LLM provider.
- **Caching**: Use Redis to cache common queries and top_k results to reduce cost and latency.
- **Monitoring**: Prometheus + Grafana for Qdrant and backend metrics. Alert on ingestion failures and latency spikes.
- **Backups**: Periodically export Qdrant collections (or snapshot storage) and backup ERP DB.
- **Cost control**: Autoscale Qdrant VM, use preemptible VMs for non‑critical workloads.

---

## 11. Deployment notes: Qdrant on GCP VM (requirements)
**Minimal VM spec (starting point for ~1000 students moderate traffic):**
- CPU: 4 vCPU
- RAM: 16–32 GB (vectors are memory heavy; more RAM reduces latency)
- Disk: SSD 100–200 GB (fast I/O)
- Network: internal VPC for backend ↔ qdrant

**Software:**
- Qdrant Docker image or binary
- Node.js runtime (backend)
- Redis (optional)
- MinIO or GCS client for file storage

**Notes:** Qdrant performance depends on RAM — for 10GB of stored vector payloads, 16–32GB RAM is a safe starting point. Use vertical scaling as needed.

---

## 12. Migration path (Qdrant → Pinecone)
1. Export vectors from Qdrant (point ids, vectors, payloads) into JSON/NDJSON.
2. Transform payload keys into Pinecone metadata format.
3. Create an equivalent Pinecone index (dimension must match embedding size).
4. Bulk upsert into Pinecone using their batch API.
5. Update backend config to switch retriever from Qdrant client to Pinecone client, keep metadata filters logic.

Design the ingestion pipeline so point IDs and payloads are portable and versioned to ease migration.

---

## 13. Env vars & sample config
```env
# Backend
PORT=4000
JWT_PUBLIC_KEY=-----BEGIN...  # verify ERP tokens
ERP_API_URL=https://erp.example.com
OBJECT_STORE_URL=https://minio.example.com
OBJECT_STORE_ACCESS_KEY=...
OBJECT_STORE_SECRET_KEY=...

# Embedding service (local or HF endpoint)
EMBEDDING_URL=http://localhost:8000/embed
EMBEDDING_BATCH_SIZE=64
EMBEDDING_DIM=384IZE=64
EMBEDDING_DIM=384

# Qdrant
QDRANT_URL=http://qdrant.internal:6333
QDRANT_API_KEY=optional
QDRANT_COLLECTION=erp_notes

# LLM (Gemini) — placeholder
GEMINI_API_KEY=...
GEMINI_ENDPOINT=https://api.palm.google/v1/projects/..../models/gemini-2.5-pro

# Redis (optional)
REDIS_URL=redis://localhost:6379
```

---

## 14. Minimal code snippets (Node.js pseudocode)
**1) Upload & kick off ingestion**
```js
app.post('/api/upload', authMiddleware, async (req, res) => {
  const { file } = req.files; // from ERP or multipart
  const upload = await saveToObjectStore(file);
  const dbRow = await insertUploadRecord(upload, req.user.id);
  enqueueIngestionJob(dbRow.id);
  res.json({ uploadId: dbRow.id });
});
```

**2) Ingestion worker (simplified)**
```js
async function ingest(uploadId) {
  const file = await downloadFromStore(uploadId);
  const pages = await extractText(file); // pdf-parse
  const chunks = chunkText(pages);
  for (const batch of chunkBatches(chunks, BATCH_SIZE)) {
    const vectors = await embedBatch(batch);
    await qdrant.upsert(collection, vectorsWithPayload(batch, vectors));
  }
  markIngestionDone(uploadId);
}
```

**3) Query flow (simplified)**
```js
app.post('/api/query', authMiddleware, async (req, res) => {
  const { question, filters } = req.body;
  const qvec = await embed(question);
  const results = await qdrant.search({
    collection: process.env.QDRANT_COLLECTION,
    vector: qvec,
    filter: buildFilter(req.user, filters),
    top: 6
  });
  const context = results.map(r => r.payload.text_excerpt).join('\n---\n');
  const prompt = buildPrompt(context, question);
  const answer = await callGemini(prompt);
  res.json({ answer, citations: results.map(r => r.payload) });
});
```

---

## 15. Appendix: chunking & embedding guidance
- **Chunk size**: 250–600 tokens (~1500–3500 characters) with 15–30% overlap to preserve context across chunks.
- **Top_k**: 4–8 for short answer tasks; if longer answers or summaries needed, increase to 10–12 and use a 2‑stage summarization.
- **Embedding model**: free/open models like `all-MiniLM-L6-v2` (384 dims) are cheap and fast for many use cases. If you later switch to higher quality, reindex.
- **Deduplication**: avoid indexing duplicate chunks by detecting identical text excerpts.
- **Metadata fields**: `upload_id, student_id, class_id, file_name, page, chunk_index, checksum`.

---

## Final notes & next steps
1. Bootstrap a minimal PoC: React test UI + Express backend + local Qdrant docker + local embedding server (HF or `sentence-transformers`).
2. Validate retrieval quality, prompt design, and hallucination rate.
3. Add ERP integration entry points and an admin UI for reindexing & monitoring.
4. When load increases, size up Qdrant VM (RAM first), add Redis caching, and consider switching to Pinecone if you want a fully managed vector DB.



