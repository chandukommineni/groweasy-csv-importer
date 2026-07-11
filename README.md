# GrowEasy · AI-Powered CSV Importer

Import CRM leads from **any** CSV format. Upload a Facebook Leads export, a Google Ads report, another CRM's dump, or a hand-made spreadsheet — the app previews it, and on confirmation an LLM (Google Gemini) intelligently maps the arbitrary columns into GrowEasy's fixed CRM schema.

## How it works

```
┌────────────┐   1. upload + preview (client-side, no AI)   ┌────────────────┐
│  Next.js   │ ───────────────────────────────────────────▶ │    Express     │
│  frontend  │   2. Confirm → POST /api/import (multipart)  │    backend     │
│            │ ◀─────────────────────────────────────────── │                │
└────────────┘   3. SSE stream: progress per batch,         └───────┬────────┘
                    then the final result                           │ batches of 20,
                                                                    │ concurrency 3,
                                                                    │ retry w/ backoff
                                                              ┌─────▼──────┐
                                                              │   Gemini   │
                                                              │ structured │
                                                              │   output   │
                                                              └────────────┘
```

1. **Upload** — drag & drop or file picker (.csv, max 5 MB).
2. **Preview** — the CSV is parsed **in the browser** (papaparse) and shown in a scrollable, sticky-header table. No AI runs yet.
3. **Confirm Import** — the file is sent to the backend, which parses it, chunks rows into batches of 20, and sends each batch to Gemini with a **structured-output JSON schema**. Batches run 3-at-a-time; failed batches retry twice with backoff. Progress streams back over **Server-Sent Events**.
4. **Results** — imported records (all 15 CRM fields), skipped rows with reasons, summary counts, and a **Download CSV** export in GrowEasy CRM format.

### Extraction guarantees (enforced in code, not just prompted)

The model is prompted with detailed mapping rules, but the backend **re-validates every record** (`backend/src/services/validation.service.ts`):

- `crm_status` ∈ `GOOD_LEAD_FOLLOW_UP | DID_NOT_CONNECT | BAD_LEAD | SALE_DONE`, else blanked
- `data_source` ∈ `leads_on_demand | meridian_tower | eden_park | varah_swamy | sarjapur_plots`, else blanked
- `created_at` must satisfy `new Date(created_at)`, else blanked
- Rows with **neither email nor mobile are skipped** (with a reason shown in the UI)
- Every value is flattened to a single line (`\n` escaped) so exported CSVs stay valid
- Rows the model drops are surfaced as skipped — never silently lost

### Prompt-engineering approach

See `backend/src/prompts/extraction.prompt.ts`. Key ideas:

- **Semantic mapping, not name matching** — the prompt teaches the model what each CRM field *means* and gives realistic aliases (e.g. `assigned_to`/`agent` → `lead_owner`), so unseen column names still map correctly.
- **Meaning-based enum mapping** — source statuses like "not picking" or "booked" map onto the fixed status enum by intent; ambiguous values are left blank and the original text is preserved in `crm_note`.
- **First-wins + overflow to `crm_note`** — extra emails/phones and useful unmapped columns (budget, campaign, raw status) are appended to `crm_note` as labelled entries, so no data is lost.
- **Anti-hallucination rules** — "never invent values; unknown = empty string", temperature 0, and a strict `responseSchema` so output shape is guaranteed.
- **Stable row identity** — each row is tagged with a `row_index` the model must echo back, so results always map to their source rows even if the model reorders or drops rows.

## Tech stack

| Layer    | Tech |
|----------|------|
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 |
| Backend  | Node.js, Express, TypeScript, multer, papaparse |
| AI       | Google Gemini (`gemini-2.5-flash`) via `@google/genai`, structured output |
| Infra    | Docker + docker-compose; deployable to Vercel (frontend) + Render/Railway (backend) |

## Local setup

Prerequisites: Node.js ≥ 20 and a Gemini API key (free at [Google AI Studio](https://aistudio.google.com/apikey)).

```bash
# 1. Backend
cd backend
npm install
cp .env.example .env        # then put your GEMINI_API_KEY in .env
npm run dev                 # http://localhost:4000

# 2. Frontend (new terminal)
cd frontend
npm install
npm run dev                 # http://localhost:3000
```

Open http://localhost:3000 and try the files in `samples/`.

### Environment variables

| Variable | Where | Description |
|----------|-------|-------------|
| `GEMINI_API_KEY` | backend | **Required.** Google AI Studio API key |
| `GEMINI_MODEL` | backend | Optional, defaults to `gemini-2.5-flash` |
| `PORT` | backend | Optional, defaults to `4000` |
| `FRONTEND_ORIGIN` | backend | Optional CORS allowlist (comma-separated), defaults to `*` |
| `NEXT_PUBLIC_API_URL` | frontend | Backend URL, defaults to `http://localhost:4000` |

## Docker

```bash
GEMINI_API_KEY=your_key docker compose up --build
# frontend → http://localhost:3000, backend → http://localhost:4000
```

## API

### `POST /api/import`

Multipart form upload, field `file` (a .csv, ≤ 5 MB). Responds with an SSE stream:

| Event | Payload |
|-------|---------|
| `start` | `{ totalRows }` |
| `progress` | `{ processedBatches, totalBatches, processedRows, totalRows }` |
| `complete` | `{ imported: CrmRecord[], skipped: [{ rowIndex, raw, reason }], summary: { totalRows, totalImported, totalSkipped } }` |
| `error` | `{ message }` |

### `GET /health`

Returns `{ "status": "ok" }` — used for platform health checks.

## Sample data

`samples/` contains four fixtures exercising different real-world shapes:

- `facebook-leads.csv` — FB-export style headers (`created_time`, `full_name`, campaign columns)
- `google-ads.csv` — split first/last name, `DD/MM/YYYY` dates, combined "City, State" column, free-text statuses
- `messy.csv` — multiple phones/emails per cell, embedded newlines, inconsistent dates, a row with no contact info (skipped), fuzzy project names
- `crm-standard.csv` — already in GrowEasy format (round-trip sanity check)

## Project structure

```
backend/src/
  index.ts, app.ts            # bootstrap + express wiring
  routes/import.route.ts      # multer upload config
  controllers/import.controller.ts  # SSE orchestration
  services/csv.service.ts     # CSV → row objects
  services/ai-mapper.service.ts     # batching, concurrency, retry
  services/validation.service.ts    # business-rule enforcement
  lib/gemini.ts               # client + structured-output schema
  prompts/extraction.prompt.ts      # the extraction system prompt
  types/crm.ts                # shared domain types
frontend/src/
  app/page.tsx                # Upload → Preview → AI Import → Results stepper
  components/                 # FileDropzone, DataTable, PreviewStep, ImportProgress, ResultsStep
  hooks/useImport.ts          # SSE consumption over fetch streams
  lib/parseCsv.ts             # client-side preview parsing
```

## Deployment (Vercel, two projects from one repo)

- **Backend**: create a Vercel project with root directory `backend`. `backend/api/index.ts` wraps the same Express app as a serverless function (`backend/vercel.json` routes all paths to it, `maxDuration: 300`). Env vars: `GEMINI_API_KEY`, `FRONTEND_ORIGIN=<frontend url>`.
- **Frontend**: create a second Vercel project with root directory `frontend`. Env var: `NEXT_PUBLIC_API_URL=<backend url>`.

> Note: Vercel serverless functions cap request bodies at ~4.5 MB, slightly below the app's 5 MB upload limit. For full 5 MB support use Render/Railway for the backend instead (build `npm install && npm run build`, start `npm start`, health check `/health`).

Alternative: **Render (backend) + Vercel (frontend)** — works unchanged with the same env vars.
