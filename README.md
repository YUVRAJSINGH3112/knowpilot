# KnowPilot — Backend API & Frontend Integration Guide

KnowPilot is an API-first, agentic Retrieval-Augmented Generation (RAG) system. It converts uploaded documents into a searchable knowledge base and allows users to ask questions in natural language, receive evidence-based answers, and view the sources used by an AI agent.

**Last updated:** 18 December 2026  
**API base URL (local):** `http://localhost:3000/api`  
**Implementation status:** Core RAG and asynchronous ingestion operational; pipeline monitoring, retry and deletion endpoints are pending.

> This is a frontend handoff for the current development build. Examples are illustrative unless explicitly marked as observed responses. The backend source was not available for a fresh contract test when this guide was prepared; confirm fields marked as provisional with the backend developer before production integration.

## Contents

- [Architecture](#architecture)
- [Technology stack](#technology-stack)
- [Local setup](#local-setup)
- [API reference](#api-reference)
- [Frontend integration](#frontend-integration)
- [UI behavior](#ui-behavior)
- [Error handling](#error-handling)
- [Testing with Postman](#testing-with-postman)
- [Backend design decisions and remaining work](#backend-design-decisions-and-remaining-work)

## Architecture

```mermaid
flowchart LR
    UI[Frontend] --> API[Express API]
    API --> DB[(MongoDB)]
    API --> Q[BullMQ queue]
    Q --> R[(Redis)]
    Q --> W[Ingestion worker]
    W --> E[Extract and preprocess]
    E --> C[Chunk text]
    C --> G[Gemini embeddings]
    G --> V[(Pinecone)]
    W --> P[Publish document]
    P --> DB
    API --> A[LangChain agent]
    A --> DB
    A --> V
    A --> L[Gemini chat model]
```

### Document ingestion

1. The client uploads a PDF, DOCX or TXT file.
2. Multer validates and saves the file to disk.
3. The API creates a document record in MongoDB and adds an ingestion job to BullMQ.
4. The API immediately returns HTTP **202 Accepted**, a document ID and a job ID.
5. A background worker extracts text, normalizes it, creates chunks, generates embeddings in batches and indexes those vectors in Pinecone.
6. Once indexing succeeds, the document is marked completed and published. Failed or unpublished documents are excluded from retrieval.

### Chat and retrieval

The agent selects tools dynamically based on the question. It can search the published knowledge base, list documents, retrieve document details or request clarification. Chat messages are stored in MongoDB using a session ID, enabling contextual follow-up questions.

## Technology stack

| Layer | Technology |
| --- | --- |
| API | Node.js, Express, TypeScript |
| Document upload | Multer (local disk storage) |
| Metadata and chat history | MongoDB, Mongoose |
| Background jobs | BullMQ, Redis / ioredis |
| AI orchestration | LangChain, Zod |
| Embeddings and chat | Google Gemini |
| Vector search | Pinecone |
| Local development | tsx, Docker (Redis), Postman |

## Local setup

### Prerequisites

- Node.js 22 (the development environment used v22.18.0)
- npm
- A running MongoDB instance
- A running Redis instance (Docker is used in local development)
- Gemini API key and Pinecone API key
- An existing Pinecone index compatible with the embedding model's vector dimensions
- The KnowPilot backend repository

### 1. Install dependencies

Run these commands from the backend repository root:

```bash
npm install
```

### 2. Start MongoDB and Redis

Start your local MongoDB service. The development database is named `knowpilot`.

For Redis, open Docker Desktop and run:

```bash
docker run -d --name knowpilot-redis -p 127.0.0.1:6379:6379 -v knowpilot-redis-data:/data redis:7 redis-server --appendonly yes --maxmemory-policy noeviction
```

If the Redis container already exists, start it instead:

```bash
docker start knowpilot-redis
docker exec knowpilot-redis redis-cli ping
```

Expected output:

```text
PONG
```

### 3. Configure environment variables

Create a `.env` file in the repository root. The following is a configuration template, not a verified copy of the repository's environment schema. Match the exact names in `src/config/env.ts` (particularly the MongoDB URI, chat model and Pinecone index settings).

```dotenv
PORT=3000
MONGODB_URI=mongodb://127.0.0.1:27017/knowpilot

REDIS_HOST=127.0.0.1
REDIS_PORT=6379

GEMINI_API_KEY=your_gemini_api_key
EMBEDDING_MODEL=your_embedding_model
EMBEDDING_BATCH_SIZE=10
CHAT_MODEL=your_gemini_chat_model

PINECONE_API_KEY=your_pinecone_api_key
PINECONE_INDEX=your_pinecone_index_name
```

The embedding model and Pinecone index dimensions must match. Do not expose these keys through the frontend or commit `.env` to Git.

### 4. Run the backend

```bash
npm run dev
```

Observed startup output (before worker logging):

```text
MongoDB connected: localhost
Redis connected successfully
Ingestion queue ready
Server running on port 3000
```

The current development architecture starts the ingestion worker with the server, after connecting to MongoDB. A separate worker command is not required for this setup.

### Frontend configuration

For a Vite frontend, create a frontend `.env` file:

```dotenv
VITE_API_BASE_URL=http://localhost:3000/api
```

For Next.js, use a public variable such as `NEXT_PUBLIC_API_BASE_URL` instead. Only the API URL belongs in the client environment.

If the browser reports a cross-origin error, the backend must allow the frontend's origin via CORS (for example, `http://localhost:5173` for Vite). The current CORS policy has not been verified.

## API reference

All routes below are relative to the server origin. The frontend base URL already includes `/api`, so do not append that prefix twice.

| Method | Endpoint | Availability | Purpose |
| --- | --- | --- | --- |
| POST | `/api/documents/upload` | Implemented | Queue document ingestion |
| GET | `/api/documents` | Implemented | List documents and status |
| POST | `/api/chat` | Implemented | Ask the AI agent |
| GET | `/api/chat/:sessionId/history` | Implemented, confirm exact response | Retrieve session history |
| GET | `/api/pipeline/jobs/:jobId` | Pending | Track job stage, progress and errors |
| POST | `/api/pipeline/jobs/:jobId/retry` | Pending | Retry a failed ingestion job |
| DELETE | `/api/documents/:id` | Pending | Remove document and associated vectors |

No authentication contract has been established for the current build. The examples therefore omit authorization headers. Session IDs identify conversations; they are not authorization credentials. Do not expose the development API publicly without access controls.

### 1. Upload a document

```http
POST /api/documents/upload
Content-Type: multipart/form-data
```

| Form field | Type | Required | Validation |
| --- | --- | --- | --- |
| `file` | File | Yes | One PDF, DOCX or TXT, maximum 10 MiB |

Do not send the file in a JSON body. When using browser `FormData`, do not set the Content-Type header manually; the browser supplies its multipart boundary.

**Request — cURL**

```bash
curl -X POST http://localhost:3000/api/documents/upload \
  -F "file=@./Experiment_1-DBMS.pdf"
```

**Observed response — 202 Accepted**

```json
{
  "message": "Document queued successfully",
  "documentId": "6b250a434b21038985d720c8",
  "jobId": "6b250a434b21038985d720c8",
  "status": "queued"
}
```

The document ID and job ID currently use the same value. Store both independently: they represent different resources and need not remain identical in future versions.

**Important:** HTTP 202 means the job has been accepted, not that the document is indexed. Display a queued/processing state and wait for publication before presenting the document as searchable.

Basic MIME and file-size checks are implemented. Content-hash duplicate detection and full file-content validation are pending. The current error response for unsupported types or Multer size limits is not yet standardized.

### 2. List documents

```http
GET /api/documents
```

```bash
curl http://localhost:3000/api/documents
```

**Response — 200 OK (illustrative)**

```json
[
  {
    "_id": "6b250a434b21038985d720c8",
    "filename": "Experiment_1-DBMS.pdf",
    "mimeType": "application/pdf",
    "size": 233924,
    "status": "completed",
    "totalChunks": 3,
    "isPublished": true,
    "isDeleted": false,
    "createdAt": "2026-12-18T04:55:00.000Z",
    "updatedAt": "2026-12-18T04:55:10.000Z"
  }
]
```

The endpoint returns an array, ordered newest first. Deleted records are filtered out. Internal storage paths and Mongoose's version field are excluded in the shared controller.

| Field | Frontend use |
| --- | --- |
| `_id` | Stable document identifier; use as the React list key |
| `filename` | Display name |
| `mimeType` | File-type icon or badge |
| `size` | Size in bytes; format for display |
| `status` | Ingestion state |
| `totalChunks` | Number of chunks produced |
| `isPublished` | Whether the document is available to retrieval |
| `createdAt`, `updatedAt` | Upload/last-update timestamps, convert to local time |

A successful response with no documents is `[]`.

Common document states:

| State | Suggested UI label |
| --- | --- |
| `pending` / `queued` | Queued |
| `processing` | Processing |
| `completed` with `isPublished: true` | Ready |
| `completed` with `isPublished: false` | Not published |
| `failed` | Failed |

The upload response uses `queued`; the database record may use `pending`. Handle both. Treat a document as ready only when both `status === "completed"` and `isPublished === true`.

### 3. Chat with KnowPilot

```http
POST /api/chat
Content-Type: application/json
```

| Field | Type | Notes |
| --- | --- | --- |
| `message` | string | Required; non-empty user question |
| `sessionId` | string | Existing MongoDB Session `_id` for follow-ups |

The current session schema uses MongoDB ObjectIds, not arbitrary strings such as `session-001`. For an existing session, send its server-issued ID. For the first message in a new chat, omit `sessionId` if the controller supports automatic session creation; confirm the exact new-session convention with the backend developer. Do not generate a random MongoDB ID in the browser.

**Example request — existing session**

```json
{
  "sessionId": "6b23cc51b2481051e8360ad11",
  "message": "What is a database management system?"
}
```

**Example response — 200 OK (illustrative)**

```json
{
  "sessionId": "6b23cc51b2481051e8360ad11",
  "answer": "A database management system (DBMS) is software used to create, manage and access databases.",
  "sources": [
    {
      "documentName": "Experiment_1-DBMS.pdf",
      "pageNumber": 1
    }
  ],
  "toolsUsed": ["search_knowledge_base"]
}
```

The answer and citation above are examples of the response shape, not verified extracts from the PDF.

**Observed behavior when no document is published**

```json
{
  "sessionId": "6b23cc51b2481051e8360ad11",
  "answer": "There are no published documents available in the knowledge base, so I cannot answer your question about the DBMS document.",
  "sources": [],
  "toolsUsed": ["search_knowledge_base", "list_documents"]
}
```

The session ID in this example is normalized to a valid 24-character ObjectId for documentation. A lack of evidence is a valid chat response, not necessarily an HTTP error.

**Response fields**

- `sessionId`: Save the returned session ID and reuse it for follow-up messages.
- `answer`: Display as assistant text. If formatting Markdown, sanitize it and do not execute HTML or scripts.
- `sources`: Zero or more source objects. A source may contain a `documentName`, `pageNumber` and/or `section`. Hide absent fields.
- `toolsUsed`: Names of tools selected by the agent. Useful for optional diagnostics or a collapsible activity panel.

| Tool | Purpose |
| --- | --- |
| `search_knowledge_base` | Semantic retrieval from published documents |
| `list_documents` | List available knowledge sources |
| `get_document_details` | Retrieve document metadata |
| `request_clarification` | Request more context for an ambiguous question |

Not all requests need tools. Render replies normally when sources or tools are empty. Do not invent citations or convert a filename into a download link: a file-download API is not currently documented.

### 4. Retrieve chat history

```http
GET /api/chat/:sessionId/history
```

```bash
curl http://localhost:3000/api/chat/6b23cc51b2481051e8360ad11/history
```

**Response — 200 OK (illustrative; confirm exact message fields)**

```json
{
  "sessionId": "6b23cc51b2481051e8360ad11",
  "messages": [
    {
      "role": "user",
      "content": "What is a database management system?",
      "createdAt": "2026-12-18T05:00:00.000Z"
    },
    {
      "role": "assistant",
      "content": "A DBMS is software used to manage databases.",
      "sources": [
        {
          "documentName": "Experiment_1-DBMS.pdf",
          "pageNumber": 1
        }
      ],
      "toolsUsed": ["search_knowledge_base"],
      "createdAt": "2026-12-18T05:00:04.000Z"
    }
  ]
}
```

Render messages chronologically by their `role`. History returns message `content`, whereas a chat reply uses `answer`. An unknown session is expected to return 404; malformed IDs should be handled as invalid requests.

### 5. Job status — planned contract (not implemented)

```http
GET /api/pipeline/jobs/:jobId
```

**Proposed response — 200 OK**

```json
{
  "jobId": "6b250a434b21038985d720c8",
  "documentId": "6b250a434b21038985d720c8",
  "status": "processing",
  "stage": "embedding",
  "progress": 60,
  "attemptsMade": 0,
  "error": null
}
```

Proposed stages: queued, extracting, preprocessing, chunking, embedding, indexing, publishing, completed or failed. Progress is proposed as 0–100; stage percentages are estimates of pipeline completion, not an ETA.

Until this endpoint is implemented, use the document-list status polling shown below. Do not display fabricated progress percentages.

### 6. Retry failed job — planned contract (not implemented)

```http
POST /api/pipeline/jobs/:jobId/retry
```

**Proposed response — 202 Accepted**

```json
{
  "message": "Job queued for retry",
  "jobId": "6b250a434b21038985d720c8",
  "documentId": "6b250a434b21038985d720c8",
  "status": "queued"
}
```

The API should retry only eligible failed jobs, reuse stable vector IDs and avoid duplicate processing. Keep the Retry action disabled until the backend endpoint is available.

### 7. Delete document — planned contract (not implemented)

```http
DELETE /api/documents/:id
```

**Proposed response — 200 OK**

```json
{
  "message": "Document deleted successfully",
  "documentId": "6b250a434b21038985d720c8"
}
```

Deletion must remove associated vectors and prevent an active worker from republishing the document. The response status/body is a proposed frontend contract; a 204 implementation would also be reasonable. Do not enable deletion until this behavior is implemented.

## Frontend integration

### Shared API client

Use the configured API base URL and a shared HTTP client for API requests. Send JSON for chat requests and multipart form data for uploads. Handle non-success HTTP status codes and display the server's error message when available.

### File upload

Client-side validation improves UX; backend validation remains mandatory. Accept PDF, DOCX and TXT files up to 10 MiB. The loading state ends when the upload returns 202, not at the end of ingestion. Store both the document ID and job ID returned by the API.

### Poll document status (works with current API)

Use the list endpoint until the dedicated job-status API is ready. Refresh the document list every 2–3 seconds, without overlapping requests, and match the uploaded document by its ID.

Stop polling when the document is completed and published, or when it fails. Cancel polling when the user leaves the screen. A polling timeout is not a failed ingestion job: keep displaying Processing unless the backend reports failure. For a document dashboard with several active jobs, prefer one polling loop that refreshes the entire document list rather than one loop per document.

### Chat integration

Preserve the server-issued session ID across refreshes for the active conversation. Use a separate session ID for each conversation. Disable send while a message is in flight to preserve message order. Show a typing/loading indicator, render the returned answer, and append the returned sources and tools to the assistant message. If chat fails, keep the input and offer an explicit retry rather than automatically resending POST requests.

Use the history endpoint to restore messages for an existing session. Confirm the new-session creation convention with the backend developer.

No session-list API or streaming/SSE response is currently specified.

### Render sources

Display the document name and its page number or section when present. Hide the sources section when the response contains no sources.

## UI behavior

| Screen or interaction | Recommended behavior |
| --- | --- |
| Knowledge base | Display documents, status badges, size, upload time and chunk count |
| Upload | File picker, format/size validation, upload spinner, queued acknowledgment |
| Processing | Indeterminate indicator until detailed progress API is available |
| Ready document | Show searchable status only after successful publication |
| Failed document | Show failure state; reserve Retry for the future retry API |
| Chat | Message list, input, send button, loading state and cited sources |
| New chat | Clear local session ID and create a new conversation on next send |
| Reload chat | Restore conversation using the saved session ID and history endpoint |
| Empty knowledge base | Explain that documents need to be uploaded and published |
| Network failure | Show a dismissible error and safe refresh/retry action |

## Error handling

The shared controllers typically return JSON with a `message` field for errors.

```json
{
  "message": "Document processing failed"
}
```

The table below gives expected handling, not a guarantee that every middleware error already uses these status codes.

| HTTP status | Meaning | Frontend handling |
| --- | --- | --- |
| 200 | Successful read or chat | Render returned data |
| 202 | Job queued | Show pending and begin status polling |
| 400 | Invalid input, missing file or invalid session ID | Show validation feedback |
| 404 | Resource/session not found | Refresh list or start a new conversation |
| 409 | Conflict, e.g. duplicate upload (planned) | Explain conflict; avoid duplicate upload |
| 413 | File too large (desired standardized response) | Ask for a smaller file |
| 415 / 422 | Unsupported or invalid content (desired response) | Explain accepted formats/content |
| 500 | Server-side failure | Show a generic retry-later message |

An upload may return 202 successfully and later fail in the worker. Detect that failure through status polling. A 200 chat response with no sources may represent a greeting, clarification or insufficient evidence, not an error.

## Testing with Postman

Set a collection variable:

```text
baseUrl = http://localhost:3000/api
```

### Happy-path test

1. **POST** `{{baseUrl}}/documents/upload` → Body → form-data → key `file`, type File → choose a small PDF/DOCX/TXT.
2. Confirm HTTP 202. Save `documentId` and `jobId`.
3. **GET** `{{baseUrl}}/documents` until the matching document is completed and published. Check MongoDB Compass or worker logs if it remains pending.
4. **POST** `{{baseUrl}}/chat` → JSON body containing a question about the uploaded file; include a known session ID for a follow-up.
5. Verify the answer references actual content and the expected source; save the returned session ID.
6. **GET** `{{baseUrl}}/chat/{{sessionId}}/history`. Verify both user and assistant messages are present and ordered.

### Reproducible sample knowledge base

Create a file called `leave-policy.txt` with the following fictional text, then upload it:

```text
Annual Leave Policy
Employees receive 24 days of annual leave each calendar year.
Leave requests must be submitted to the reporting manager.
Unused annual leave may not be carried forward.
```

| Question / scenario | Expected behavior |
| --- | --- |
| How many annual leave days do employees receive? | Answer 24 days; cite leave-policy.txt |
| Can unused annual leave be carried forward? | Answer no, based on the document |
| What is the company's travel reimbursement limit? | Abstain if no supporting document exists |
| Hi | Respond conversationally without unnecessary retrieval |
| Ask a follow-up in the same session | Use relevant previous conversation context |
| Ask that follow-up in a separate session | Do not rely on the first session's history |
| Upload file with invalid extension or oversize | Reject; no usable document should be published |
| Upload same bytes under a new name | Duplicate detection must reject/prevent duplicate indexing (pending) |
| Disconnect provider or interrupt worker | Verify failure/recovery behavior once resilience work is complete |
| Delete during ingestion | Verify vectors are removed and the document cannot republish (pending) |

Do not assume these acceptance tests pass merely because the core flow runs. Record actual responses in the final Postman collection.

## Backend design decisions and remaining work

- **Asynchronous API:** The upload request does not wait for expensive extraction, embedding and indexing work. BullMQ and Redis coordinate the worker.
- **Disk storage:** The worker reads the saved file path, keeping the queue payload lightweight. The API and worker must have access to the same files. A multi-host deployment would need shared storage.
- **MongoDB + Pinecone:** MongoDB stores document metadata, publication state and chat sessions/messages. Pinecone stores chunk embeddings and their searchable metadata.
- **Publication gate:** Search is limited to completed, published and non-deleted documents. Partially indexed documents should not be exposed.
- **Chunking:** Current pipeline calls use a chunk size of 1000 and overlap of 200; stable IDs are derived from the document ID and chunk index.
- **Agent tools:** Tools allow dynamic routing instead of forcing every query through retrieval. Grounding behavior, citation quality and session isolation require explicit evaluation.

### Before final production handoff

- [ ] Persistent stage/progress/error tracking and job status endpoint
- [ ] Bounded automatic retry/backoff, manual retry endpoint and interruption recovery testing
- [ ] SHA-256 content-hash duplicate detection, including concurrent uploads
- [ ] Actual file-content validation and empty-content cleanup
- [ ] Safe document deletion, vector cleanup and prevention of worker republication
- [ ] Configurable chunk size, overlap and retrieval Top-K; relevance filtering
- [ ] Verify multi-document citation accuracy, conflicting evidence and prompt-injection defenses
- [ ] Standardize API errors, confirm session creation and history response shape
- [ ] Confirm browser CORS policy; establish authentication/authorization before public deployment
- [ ] Final Postman collection, sample documents and end-to-end edge-case results

The frontend can start integrating the upload, list, chat and history flows immediately. Features dependent on the three pending endpoints should remain disabled or clearly labeled until the backend contracts are finalized.
