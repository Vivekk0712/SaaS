# AI Integration Module Epic — School SAS

## Summary
Embed responsible AI to personalize learning, assist teachers, and enhance operations: recommendations, tutoring assistance, grading support, and early-risk indicators.

## Vision & Objectives
- Improve learning outcomes through targeted content and practice recommendations.
- Reduce teacher workload via grading assistance and authoring aids (v2).
- Maintain strict privacy and human-in-the-loop controls for critical decisions.

## Scope
- In: Recommendations, tutor assistant, grading assistance, early-risk indicators, governance dashboards.
- Out (initial): Fully autonomous grading, advanced identity verification/proctoring, unsafe automation.

## Personas
- Teacher: Uses AI to prepare materials, grade, and support students.
- Student: Receives personalized practice and guided explanations.
- Admin: Oversees AI usage, privacy controls, and impact metrics.

## Assumptions
- Retrieval-Augmented Generation (RAG) grounded on internal course content.
- Human-in-the-loop: teacher review required before publishing grades or plans.
- Privacy-preserving data use; tenant isolation; opt-in where applicable.

## Functional Requirements
- MVP
  - Recommendations: Content/quiz practice based on course/grade and performance.
  - Tutor assistant: Guided hints, step-by-step explanations, citations to course materials.
  - Grading assistance: Objective items auto-graded; feedback drafts for subjective with rubric support.
  - Early-risk indicators: Attendance and assignment trend analysis; nudge hooks.
- Next (v2+)
  - Authoring aids: Summarize, simplify/expand, generate practice; multilingual translation.
  - Adaptive practice with spaced repetition and mastery tracking.

## Detailed User Stories
- As a Student, I receive recommended practice sets after a quiz so I can improve weak areas.
  - Acceptance: Transparent “why” explanation; difficulty adapts; opt-out available.
- As a Student, I ask the tutor for help and get step-by-step hints.
  - Acceptance: Grounded responses with citations to internal content; safety filters.
- As a Teacher, I get suggested rubric scores and comment drafts to speed grading.
  - Acceptance: Manual override; tracked edits; never auto-publish.
- As an Admin, I view AI usage and impact dashboards to ensure responsible use.
  - Acceptance: Opt-in rates, outcome improvements, bias/drift alerts.

## Workflows
1) Signals → Feature store → Model/retriever → Suggestion → Human review (teacher) → Publish.
2) Tutor: Retrieve relevant lessons → Generate guided hints → Cite sources → Safety filter → Display.

## Data Model (Overview)
- EmbeddingIndex(id, tenantId, contentRef, vectorRef, updatedAt)
- Recommendation(id, userId, courseId, items[], rationale, createdAt, accepted)
- TutorSession(id, userId, courseId, turns[], citations[], safetyFlags)
- GradingAssist(id, submissionId, rubricDraft, scoreSuggestions[], reviewerId, status)
- RiskSignal(id, userId, courseId, features, riskScore, explanation, createdAt)

## API Surface (Draft)
- POST /api/ai/recommendations/:userId
- POST /api/ai/tutor/sessions
- POST /api/ai/grading-assist/:submissionId
- GET  /api/ai/risks?courseId=...
- GET  /api/ai/usage/metrics

## Integrations
- Education Content for grounding data; Notification for nudges; Data platform/feature store.

## Events & Notification Hooks
- ai.recommendation.ready, ai.grading.draft.ready, ai.risk.high.

## Security, Privacy & Compliance
- Tenant-isolated indices and storage; PII redaction in prompts/logs.
- Consent management; data retention controls; export/delete data subject requests.
- Safety filters (toxicity, PII leak) and usage policy gates.

## Non-Functional Requirements
- Reliability: Graceful degradation when AI unavailable; clear fallbacks.
- Performance: Tutor first-token < 2s; recommendation generation < 5s p95.
- Observability: Prompt/response logs (redacted), evaluation harness, drift monitoring.

## Operations & Runbook
- Model/provider health checks; token and cost monitoring; rate limits.
- Index rebuild jobs and freshness SLAs; rollback of embeddings.

## Dependencies
- Education Content (grounding), Notification (nudges), Data/Signals.

## Risks & Mitigations
- Hallucinations → RAG grounding, strict constraints, citations, user feedback loop.
- Bias/drift → Evaluation sets, periodic audits, fairness metrics.
- Privacy concerns → Data minimization, opt-in, access reviews.

## Migration & Rollout
- Start with recommendations and tutor in limited pilot; enable grading assist after teacher feedback.

## Testing Strategy
- Grounding coverage tests; red-team safety tests; rubric draft accuracy checks; latency/load tests.

## Metrics & KPIs
- Teacher grading time reduction; student mastery improvement; tutor CSAT; grounding citation rate; safety incident rate.

## Roadmap
- M0–M2: RAG setup, recommendations, tutor MVP.
- M2–M4: Grading assist, risk indicators, dashboards.
- M4+: Authoring aids, multilingual, adaptive practice.

## Open Questions
- Per-tenant model configuration vs. global policies?
- Storage of tutor transcripts—how long and who can view?

## Glossary
- RAG: Retrieval-Augmented Generation. CSAT: Customer Satisfaction.

