# GrowEasy · AI-Powered CSV Importer

Import CRM leads from **any** CSV format — no fixed column names required.

Upload a Facebook Leads export, a Google Ads report, another CRM's dump, or a hand-made spreadsheet. The app shows a preview, and once you confirm, an LLM (Google Gemini) intelligently maps whatever columns the file has into GrowEasy's fixed 15-field CRM schema — with strict, code-enforced business rules on top.

- **Hosted app:** https://groweasy-csv-importer-wm7n.vercel.app
- **Backend API:** https://groweasy-csv-importer-two-fawn.vercel.app ([health](https://groweasy-csv-importer-two-fawn.vercel.app/health))
- **Tech:** Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · Node.js · Express · Gemini (`gemini-2.5-flash`) · Docker

---

## Features

- **Upload** — drag & drop or file picker, client-side validation (`.csv`, max 5 MB)
- **Preview before AI** — the CSV is parsed in the browser and shown in a responsive table (sticky headers, horizontal + vertical scroll). No AI call happens until you confirm.
- **AI import with live progress** — rows are processed in batches of 20 (3 batches in parallel); progress streams to the UI over Server-Sent Events with a per-batch progress bar
- **Resilient batching** — failed AI batches retry twice with exponential backoff; a batch that still fails becomes *skipped rows with a reason*, never a failed import
- **Results view** — summary cards (total / imported / skipped), imported records in full CRM format, skipped rows with skip reasons, and a **Download CSV** export
- **Robust extraction rules** — enum whitelists, date validation, first-email/phone-wins, contact-less rows skipped (details below)

## How it works

```
┌────────────┐  1. upload + preview (client-side, no AI)    ┌────────────────┐
│  Next.js   │ ───────────────────────────────────────────▶ │    Express     │
│  frontend  │  2. Confirm → POST /api/import (multipart)   │    backend     │
│            │ ◀─────────────────────────────────────────── │                │
└────────────┘  3. SSE stream: progress per batch,          └───────┬────────┘
                   then the final result                            │ batches of 20,
                                                                    │ concurrency 3,
                                                                    │ retry w/ backoff
                                                              ┌─────▼──────┐
                                                              │   Gemini   │
                                                              │ structured │
                                                              │   output   │
                                                              └────────────┘
```

### Setup

**Prerequisites:** Node.js ≥ 20 (for local dev) **or** Docker (for containerized run), plus a free Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey).

Create the env file — **this single file is used by both run modes**:

```bash
cp backend/.env.example backend/.env
# open backend/.env and set GEMINI_API_KEY=<your key>
```

#### Option A — Run locally (dev mode)

```bash
# Terminal 1 — backend  → http://localhost:4000
cd backend
npm install
npm run dev

# Terminal 2 — frontend → http://localhost:3000
cd frontend
npm install
npm run dev
```

Open **http://localhost:3000** and try the files in [`samples/`](samples/).

#### Option B — Run with Docker

```bash
docker compose up --build
# frontend → http://localhost:3000
# backend  → http://localhost:4000
```

Compose reads `backend/.env` via `env_file` — no extra configuration needed. There is intentionally **no root-level `.env`**: `backend/.env` is the single source of truth for secrets in both run modes.

### Extraction guarantees (enforced in code, not just prompted)

The model receives detailed mapping rules, but the backend **re-validates every record** in `backend/src/services/validation.service.ts` — the AI is never blindly trusted:

| Rule | Enforcement |
|------|-------------|
| `crm_status` ∈ `GOOD_LEAD_FOLLOW_UP · DID_NOT_CONNECT · BAD_LEAD · SALE_DONE` | blanked if anything else |
| `data_source` ∈ `leads_on_demand · meridian_tower · eden_park · varah_swamy · sarjapur_plots` | blanked if no confident match |
| `created_at` must be valid for JS `new Date(created_at)` | blanked if not parseable |
| Rows with **neither email nor mobile** | skipped, with the reason shown in the UI |
| Multiple emails / phone numbers | first one wins; the rest are appended to `crm_note` as `Alt email:` / `Alt phone:` |
| CSV compatibility | every value flattened to a single line (`\n` escaped), so exports stay valid CSVs |
| Rows the model drops or mangles | surfaced as skipped — never silently lost |

### Prompt-engineering approach

The extraction prompt lives in `backend/src/prompts/extraction.prompt.ts`. Key ideas:

- **Semantic mapping, not name matching** — the prompt teaches the model what each CRM field *means* and gives realistic aliases (`assigned_to`/`agent` → `lead_owner`, `created_time`/`enquiry date` → `created_at`), so column names it has never seen still map correctly.
- **Meaning-based enum mapping** — source statuses like "not picking" or "booked" map onto the fixed status enum by intent; ambiguous values are left blank and the original text is preserved in `crm_note`.
- **First-wins + overflow to `crm_note`** — extra emails/phones and useful unmapped columns (budget, campaign, ad set, raw status) are appended to `crm_note` as labelled entries, so no data is lost.
- **Anti-hallucination rules** — "never invent values; unknown = empty string", temperature 0, and a strict Gemini `responseSchema` (structured output) so the output shape is guaranteed.
- **Stable row identity** — each row is tagged with a `row_index` the model must echo back, so results always map to their source rows even if the model reorders or drops rows.

---

## Environment variables

All backend variables live in `backend/.env` (see `backend/.env.example`):

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `GEMINI_API_KEY` | **yes** | — | Google AI Studio API key |
| `GEMINI_MODEL` | no | `gemini-2.5-flash` | Gemini model used for extraction |
| `PORT` | no | `4000` | Backend port |
| `FRONTEND_ORIGIN` | no | `*` | CORS allowlist (comma-separated) |

Frontend (only needed when the backend isn't on `http://localhost:4000`):

| Variable | Default | Description |
|----------|---------|-------------|
| `NEXT_PUBLIC_API_URL` | `http://localhost:4000` | Backend base URL, baked in at build time |

---

## API

### `POST /api/import`

Multipart form upload, field `file` (a `.csv`, ≤ 5 MB). Responds with a Server-Sent Events stream:

| Event | Payload |
|-------|---------|
| `start` | `{ totalRows }` |
| `progress` | `{ processedBatches, totalBatches, processedRows, totalRows }` |
| `complete` | `{ imported: CrmRecord[], skipped: [{ rowIndex, raw, reason }], summary: { totalRows, totalImported, totalSkipped } }` |
| `error` | `{ message }` |

`CrmRecord` contains the 15 GrowEasy CRM fields: `created_at, name, email, country_code, mobile_without_country_code, company, city, state, country, lead_owner, crm_status, crm_note, data_source, possession_time, description`.

### `GET /health`

Returns `{ "status": "ok" }` — used by Docker/platform health checks.

---

## Sample data

[`samples/`](samples/) contains ready-to-upload fixtures exercising different real-world shapes — see [`samples/README.md`](samples/README.md) for a row-by-row guide:

| File | What it exercises |
|------|-------------------|
| `demo.csv` | **Start here** — one small file demonstrating every extraction behavior (status mapping, multi-email/phone, skips, fuzzy project names) |
| `facebook-leads.csv` | FB-export headers (`created_time`, `full_name`), campaign → `data_source` mapping, phone splitting |
| `google-ads.csv` | Split first/last names, `DD/MM/YYYY` dates, combined "City, State" column, free-text statuses, a contact-less row (skipped) |
| `messy.csv` | Multiple phones/emails per cell, embedded newlines, inconsistent date formats, fuzzy project names, junk rows |
| `crm-standard.csv` | Already in GrowEasy format — round-trip sanity check |

---

## Project structure

```
backend/
  api/index.ts                # Vercel serverless entry (wraps the same Express app)
  src/
    index.ts, app.ts          # local bootstrap + express wiring
    routes/import.route.ts    # multer upload config (5 MB, .csv only)
    controllers/import.controller.ts   # SSE orchestration
    services/csv.service.ts   # CSV buffer → header-keyed row objects
    services/ai-mapper.service.ts      # batching, concurrency, retry
    services/validation.service.ts     # business-rule enforcement
    lib/gemini.ts             # Gemini client + structured-output schema
    prompts/extraction.prompt.ts       # the extraction system prompt
    types/crm.ts              # shared domain types
frontend/
  src/
    app/page.tsx              # Upload → Preview → AI Import → Results stepper
    components/               # FileDropzone, DataTable, PreviewStep, ImportProgress, ResultsStep
    hooks/useImport.ts        # SSE consumption over fetch streams
    lib/parseCsv.ts           # client-side preview parsing
samples/                      # test CSV fixtures
docker-compose.yml            # full stack: backend + frontend
```

---

## Deployment

**Vercel (both projects from one repo):**

1. **Backend** — Vercel project with root directory `backend`. `backend/api/index.ts` exposes the Express app as a serverless function (`backend/vercel.json` routes all paths to it, `maxDuration: 300`). Env vars: `GEMINI_API_KEY`, `FRONTEND_ORIGIN=<frontend URL>`.
2. **Frontend** — second Vercel project with root directory `frontend`. Env var: `NEXT_PUBLIC_API_URL=<backend URL>`.

> Note: Vercel serverless functions cap request bodies at ~4.5 MB, slightly below the app's 5 MB upload limit. For full 5 MB support, deploy the backend to Render/Railway instead: build `npm install && npm run build`, start `npm start`, health check path `/health` — same env vars.
