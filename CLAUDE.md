# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**Alpha Cash 2.0** is a personal finance management app for Brazilian users. It supports importing bank statements from Nubank, PicPay, Banco do Brasil, Caixa, Inter, and Pluxee, and uses Google Gemini AI for financial analysis and chat.

## Monorepo Structure

```
Alpha Cash 2.0/
├── frontend/        # Next.js 16 app (port 3001)
├── supafinance/     # Fastify 4 backend API (port 3000)
└── *.sql            # Supabase database migrations
```

## Development Commands

**Run everything (recommended):**
```bash
npm run dev          # Starts both frontend (3001) and backend (3000) concurrently
```

**Frontend only:**
```bash
cd frontend && npm run dev
npm run lint         # ESLint
npm run build
```

**Backend only:**
```bash
cd supafinance && npm run dev    # tsx watch mode
npm run build                    # Compile TypeScript to dist/
npm start                        # Run from dist/ (production)
```

**Install all dependencies:**
```bash
npm run install:all
```

**Run backend tests:**
```bash
cd supafinance && npx tsx src/__tests__/test_nubank.ts
cd supafinance && npx tsx src/__tests__/test_picpay_import.ts
```

## Architecture

### Frontend (`frontend/src/`)

- **`app/`** — Next.js App Router. Auth-gated routes live under `(auth)/`. The middleware at `src/middleware.ts` handles auth guards.
- **`components/`** — 30+ shared React components (e.g., `AIChatModal`, `TransactionTable`, `DeepDiveModal`, `ImportButton`).
- **`lib/api-logic/`** — All business logic: parsers (`parse-nubank.ts`, `parse-picpay.ts`, etc.), AI clients (`gemini-client.ts`, `gemini-analyzer.ts`), and service modules.
- **`lib/supabase/client.ts`** — Supabase browser client.
- **`hooks/`** — Custom hooks for auto-logout, transaction actions, transfer analysis.

### Backend (`supafinance/src/`)

- **`server.ts`** — Fastify server entry point; registers all routes and middleware.
- **`ai-routes.ts`** — Largest file (42KB). Handles `/chat`, monthly/yearly analysis, deep dive, and insights endpoints.
- **`gemini-client.ts`** — Wrapper around Google Gemini API with fallback from `gemini-1.5-flash` to `gemini-2.5-flash`.
- **`parse-*.ts`** — Bank statement parsers. CSV for Nubank/Inter; PDF via pdfjs-dist for others.
- **`deep-dive-analyzer.ts`** — Multi-turn AI questionnaire that refines the user's financial profile.
- **`alert-engine.ts`** — Calculates spend vs goals and generates alerts.
- **`cron/`** — Daily cron jobs: `daily-alerts.ts` and `process-recurring.ts`.
- **`middleware/`** — CSRF, rate limiting (Redis-backed), security headers, Zod input validation.

### Database (Supabase/PostgreSQL)

Key tables: `accounts`, `transactions`, `goals`, `user_profiles`, `chat_histories`, `alerts`, `recurring_transactions`.

All tables use **Row-Level Security (RLS)** for per-user data isolation. SQL migration files are numbered `01_`–`04_` in the project root and must be run in order on a fresh Supabase project.

### AI System

5 AI personalities (Professor, Investment Expert, Friend, Financial Advisor, Data Analyst) defined in `ai-personalities.ts`. Context is preprocessed in `ai-data-functions.ts` before being sent to Gemini. Safety filters are intentionally disabled to avoid false positives on financial data.

## Environment Variables

- **Frontend** (`frontend/.env.local`): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_API_URL` (backend URL)
- **Backend** (`supafinance/.env`): `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `GEMINI_API_KEY`, `REDIS_URL`, `FRONTEND_URL`

See `DEPLOY-CHECKLIST.md` for full deployment variable list.

## Key Conventions

- The backend validates Supabase JWTs on every request — the user context is stored via `AsyncLocalStorage` in `supabase.ts`.
- Bank parsers normalize all transactions to a common shape: `{ date, description, amount, type: 'debit'|'credit' }`.
- The frontend duplicates some parser logic from the backend (`lib/api-logic/parse-*.ts`) for client-side preview before upload.
- Brazilian Portuguese is used throughout the UI and AI prompts.
