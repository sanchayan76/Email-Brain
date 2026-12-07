# Email Brain

**Multi-account read-only Gmail triage dashboard that turns noisy inboxes into structured JSON summaries, prioritized action items, and a daily top-5 briefing.**

Built with React 19, TypeScript, Tailwind CSS v4, Firebase Google OAuth (`gmail.readonly`), IndexedDB, and an Express proxy for Notion exports—styled in a high-contrast editorial **"Blueprint HUD"** aesthetic.

---

## Key Features

- **Multi-Account Read-Only Gmail Sync**
  - Connect multiple Gmail accounts via Google OAuth restricted strictly to `https://www.googleapis.com/auth/gmail.readonly` (never requests send, delete, or modify permissions).
  - Switch between **24H**, **3D**, and **7D** fetch windows, with Promotions and Social categories excluded by default (`in:inbox -category:promotions -category:social`) and optionally toggleable in Settings.
- **High-Throughput Triage Pipeline**
  - Pre-filters already-processed message IDs against IndexedDB **before** calling `messages.get?format=full`.
  - Fetches connected accounts in parallel (`Promise.all`) with an 8-worker concurrency pool per account.
  - Strips HTML, reply chains, and email signatures locally, caps triage bodies at 1,200 characters, and sends **minified JSON chunks of 10 emails** (up to 3 chunks concurrently) with deterministic `ref` (`e1`–`e10`) mapping.
  - Streams each completed chunk directly into the dashboard and persists records + dedupe keys in a single IndexedDB transaction (`saveEmailBatch`).
- **Multi-Provider AI & Key Switching**
  - Works with **OpenRouter**, **OpenAI**, or any OpenAI-compatible `/chat/completions` endpoint.
  - **Saved Models Dropdown**: Remembers previously used and custom model names (`localStorage`) for one-click reuse, with built-in embedding-model guardrails.
  - **Saved API Keys Switcher**: Save multiple labeled provider keys + Base URLs in `sessionStorage` with masked previews (`sk-or-••••a1b2`) to switch across APIs and models effortlessly.
- **Privacy-First Local Filtering**
  - Automatically skips sensitive categories locally—including bank alerts, OTPs/2FA codes, password resets, health records, and legal notices—before any text leaves the browser.
- **Action Dashboard, Daily Briefing & Exports**
  - Filter by account, priority (`high`, `medium`, `low`), category (`bill`, `deadline`, `meeting`, `work`, `personal`, `promo`, `other`), or search query; sort by priority, due date, or recency.
  - Generate an AI-synthesized **Top-5 Daily Briefing**, export filtered views to **CSV** or **Markdown**, push items to **Notion** via `/api/notion`, or clear all summaries with **Clear Dashboard**.

---

## Architecture & Data Flow

```text
+-----------------------------------------------------------------------------+
| Browser SPA (React 19 + TypeScript + Tailwind CSS v4)                       |
|                                                                             |
|  1. Google OAuth (gmail.readonly) ---> In-Memory Token Map (never persisted)|
|  2. Gmail API (messages.list -> dedupe -> 8-worker messages.get pool)       |
|  3. Local Sanitizer (strip HTML/quotes/signatures, privacy skip filter)     |
|  4. Chunked AI Triage (minified JSON, 10 emails/chunk, 3 parallel chunks)   |
|     - Auto json_object response_format + fallback + 429 exponential backoff |
|  5. IndexedDB (single-transaction batch write: records + processedIds)      |
+--------------------------------------+--------------------------------------+
                                       | POST /api/notion (CORS proxy)
                                       v
+-----------------------------------------------------------------------------+
| Express Server (server.ts)                                                  |
|  - Dev: Vite middleware HMR-free SPA on port 3000                           |
|  - Prod: Static dist/ serving + sanitized Notion API forwarding             |
+-----------------------------------------------------------------------------+
```

### Security & Storage Boundaries

| Data | Storage Location | Notes |
| --- | --- | --- |
| Gmail OAuth Access Tokens | **In-memory `Map` only** | Cleared on page reload or sign-out; never written to disk |
| AI Provider API Keys & Notion Token | **`sessionStorage` only** | Cleared when the browser tab/session closes |
| Saved Model Names | `localStorage` | Non-secret convenience list for model dropdown |
| Triaged Summaries & Dedupe Keys | `IndexedDB` | Stored locally in the user's browser; wipeable via **Clear Dashboard** |

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons, Motion
- **Auth & Email API:** Firebase Auth (`GoogleAuthProvider` popup OAuth), Gmail REST API v1
- **AI Integration:** OpenAI-compatible Chat Completions (`fetch`, structured JSON parsing, deterministic `ref` correlation)
- **Backend Proxy:** Node.js + Express (`server.ts`) for production serving and Notion API proxying
- **Storage & Testing:** Browser IndexedDB, Web `sessionStorage`/`localStorage`, Node native test runner (`node:test`) via `tsx`

---

## Project Structure

```text
.
├── server.ts                       # Express server + Vite middleware + /api/notion proxy
├── firebase-applet-config.json       # Firebase client config for Google OAuth popup
├── index.html                      # Entry HTML + metadata + typography setup
├── src/
│   ├── App.tsx                     # Pipeline orchestration, state, timings, and modals
│   ├── types/email.ts              # Shared TypeScript interfaces (EmailRecord, AiSettings, etc.)
│   ├── components/
│   │   ├── HeroBlueprintHud.tsx    # Editorial Blueprint HUD hero, live metrics, terminal log
│   │   ├── EnvelopeSpecimen.tsx    # Interactive layered CSS/SVG envelope visual
│   │   ├── DashboardSection.tsx    # 1px-ruled triage table, filters, exports, Clear Dashboard
│   │   ├── SettingsModal.tsx       # Saved Models dropdown, Saved API Keys switcher, query toggle
│   │   ├── AccountsModal.tsx       # Multi-account Gmail OAuth manager
│   │   ├── BriefingModal.tsx       # AI Top-5 Daily Briefing view
│   │   └── EmailDetailModal.tsx    # Full sanitized email body & action inspector
│   └── lib/
│       ├── gmailClient.ts          # Read-only Gmail fetch, pre-fetch dedupe, 8-worker pool
│       ├── gmailQuery.ts           # Gmail search query builder (inbox / category filters)
│       ├── emailSanitizer.ts       # HTML/signature/quote stripping + sensitive-mail filter
│       ├── openaiClient.ts         # Chunked batch AI triage, json_object fallback, retry/backoff
│       ├── aiParser.ts             # Resilient JSON extraction, schema normalization, ref mapping
│       ├── asyncPool.ts            # Array chunking & bounded concurrency worker pool
│       ├── indexedDb.ts            # IndexedDB persistence & atomic saveEmailBatch transactions
│       ├── savedProfiles.ts        # Saved model list & session-scoped masked API key profiles
│       └── triageSelectors.ts      # HUD metrics, filtering/sorting, CSV & Markdown exporters
└── package.json
```

---

## Getting Started

### Prerequisites

- **Node.js** 20+
- A **Google Cloud / Firebase OAuth client** configured with `https://www.googleapis.com/auth/gmail.readonly`
- An **OpenAI-compatible API key** (e.g. OpenRouter or OpenAI), entered directly in the in-app **Settings** modal at runtime

### Installation & Local Development

```bash
# 1. Install dependencies
npm install

# 2. (Optional) Copy environment template
cp .env.example .env

# 3. Start Express + Vite dev server on http://localhost:3000
npm run dev
```

### Production Build & Verification

```bash
# Type-check with TypeScript
npm run lint

# Run unit tests (27 tests across parsing, sanitization, concurrency, query, and profile helpers)
npx tsx --test src/lib/*.test.ts

# Build optimized production bundle into dist/
npm run build

# Run production server
NODE_ENV=production npm start
```
