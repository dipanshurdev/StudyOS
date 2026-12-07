<img width="1889" height="844" alt="Screenshot 2026-12-07 135447" src="https://github.com/user-attachments/assets/11911a0c-63b9-4d72-876e-001c20eda35c" />

# StudyOS – AI-Powered Study Platform

A modern Neo-Brutalist SaaS learning workspace that helps students turn notes and PDFs into exam-ready material. Create summaries, explanations, interactive practice quizzes, SM-2 flashcards, mind maps, and Socratic AI tutor conversations in one place. Built with Next.js, Supabase, and Groq/HuggingFace AI.

---

## Features

### AI Study Tools
- **Summarize** – Condense chapters and lecture notes into structured takeaways
- **Explain** – Get plain-language breakdowns and intuitive analogies
- **Practice Questions** – Interactive MCQs and short-answer quiz mode with answer checking and tutor handoff
- **Flashcards** – Flip deck with SM-2 spaced repetition (`Hard` / `Good` / `Easy`) and keyboard shortcuts
- **Mind Maps** – Collapsible topic trees with direct AI Tutor exploration per concept
- **AI Tutor Chat** – Context-aware Q&A and guided follow-up drills

### Workspace & Study Experience
- **Neo-Brutalist Design System** – Distinct Warm Paper light mode and Matte Charcoal dark mode with sharp borders and responsive layouts across mobile, tablet, and desktop
- **Personalized Sidebar** – Collapsible navigation featuring Favorites, Recent Documents, Pinned AI Tools, and `Cmd/Ctrl+K` Command Palette
- **Document Library & Editor** – Search, filter (`All`, `Favorites`, `Recent`), sort (`Recent`, `Title`, `Words`), grid/list views, auto-save, Reader mode, and PDF/DOCX/Markdown export
- **PDF Import** – Client-side text extraction from PDF files via `pdfjs-dist`
- **Analytics, Profile & Settings** – Daily study streaks, 6-tool usage breakdown charts, editable display profile, theme switching, and workspace preferences

### Platform & Reliability
- **Authentication** – Email/password and Google OAuth via Supabase Auth
- **Atomic Credit Reservations** – Idempotent AI usage tracking and lease recovery via Supabase PostgreSQL RPCs
- **Plans** – Free (10 AI actions/day), Pro (100/day), Enterprise
- **Preview Showcase** – Static UI preview routes under `/preview/*` for quick inspection without authentication

---

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | Next.js 16 (App Router), React 19, TypeScript |
| Styling | Tailwind CSS v4, shadcn/ui, Radix UI, Lucide Icons, Recharts |
| Database | Supabase (PostgreSQL + RLS + RPCs) |
| Auth | Supabase Auth (Email + Google OAuth) |
| AI | Groq (`qwen/qwen3.8-27b` primary, `openai/gpt-oss-20b` fallback), optional HuggingFace fallback |
| Testing | Node built-in test runner with `tsx` |
| Hosting | Vercel |

---

## Getting Started

### Prerequisites
- Node.js 18+
- A Supabase project
- A Groq API key (and optional HuggingFace API key)

### Environment Variables

Create `.env.local` in the project root:

```env
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# Public site URL (recommended for production OAuth & metadata)
NEXT_PUBLIC_APP_URL=http://localhost:3000

# AI (server-only)
GROQ_API_KEY=your-groq-api-key
# Optional overrides:
# GROQ_MODEL=qwen/qwen3.8-27b
# GROQ_FALLBACK_MODEL=openai/gpt-oss-20b
# HUGGINGFACE_API_KEY=your-huggingface-token
```

For production on Vercel, configure the same variables in your Vercel project settings (keep `SUPABASE_SERVICE_ROLE_KEY`, `GROQ_API_KEY`, and `HUGGINGFACE_API_KEY` server-only without `NEXT_PUBLIC_` prefixes).

### Database Setup

Run the SQL migrations in order via Supabase Dashboard → SQL Editor:

1. `supabase/migrations/20240101_init.sql` – `users`, `documents`, and `ai_requests` schema + RLS
2. `supabase/migrations/20240102_saas_features.sql` – `flashcards`, `mind_maps`, `study_plans`, `document_shares`, `ai_conversations`, and streak functions
3. `supabase/migrations/20261122_track4_credit_reservations.sql` – credit reservation/lease/finalization/refund RPCs and idempotency support

### Install and Run Locally

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Run Tests & Production Build

```bash
npx tsx --test tests/*.test.ts
npm run build
npm start
```

---

## API Overview

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/ai` | Generate summaries, explanations, quizzes, flashcards, or mind maps |
| `POST` | `/api/chat` | Send Socratic AI tutor messages in context |
| `GET` / `POST` | `/api/documents` | List documents (`?view=sidebar` for lightweight metadata) or create a document |
| `GET` / `PATCH` / `DELETE` | `/api/documents/[docId]` | Read, update, or delete a user-owned document |
| `GET` / `POST` | `/api/flashcards` | List or create flashcards |
| `PATCH` | `/api/flashcards/[id]` | Record SM-2 recall quality (`0`–`5`) |
| `PATCH` | `/api/profile` | Update authenticated user's display name |
| `GET` | `/api/usage` | Fetch current daily AI usage and plan limit |

---

## Project Structure

```text
app/
├── api/              # Route handlers (ai, chat, documents, flashcards, profile, usage)
├── auth/             # OAuth callback & sign-out handlers
├── dashboard/        # Workspace home, [docId] editor, analytics, profile, settings, new
├── preview/          # Static UI preview routes (dashboard, analytics, document, profile, settings)
├── login/            # Email + Google OAuth sign-in / sign-up
├── pricing/          # Plan tiers and FAQ
├── page.tsx          # Public marketing landing page
└── layout.tsx        # Root layout, fonts & theme provider

components/
├── dashboard/        # Sidebar, header, editor, quiz, flashcards, mind map, tutor, profile, settings
└── ui/               # Neo-Brutalist UI primitives (Button, Card, Dialog, Sheet, Badge, etc.)

hooks/                # Workspace personalization & state hooks
lib/                  # AI providers, credit reservation limits, DB helpers, library/profile utilities
supabase/             # SQL migrations & setup scripts
tests/                # Unit & route-boundary integration tests
```

---

## Deployment (Vercel)

1. Connect the repository to Vercel and deploy.
2. Add the required Supabase and AI environment variables in Vercel Project Settings, including `NEXT_PUBLIC_APP_URL` set to your production domain.
3. In **Supabase** → Authentication → URL Configuration:
   - Set **Site URL** to your production URL (e.g., `https://your-domain.com`)
   - Add `https://your-domain.com/**` and `https://your-domain.com/auth/callback` to **Redirect URLs**
4. Redeploy after saving environment changes.

---

Study smarter, not harder.
