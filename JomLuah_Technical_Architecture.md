# JomLuah — Technical Architecture & System Specification

> **Project Name:** JomLuah (AI Emotional Companion & Counseling Triage PWA)  
> **Target Institution:** Universiti Tun Hussein Onn Malaysia (UTHM) — Pusat Kaunseling Universiti (PCU)  
> **Document Status:** Active Technical Specification — reviewed 11 December 2026

---

## 1. Executive Summary & Core Domain Context

**JomLuah** (*Malay:* "Let's Express") is a Progressive Web Application (PWA) designed as an AI-powered emotional reflection companion for university students, with separate counselor and admin portals.

### Current dashboard scope (13 December 2026)
* `/counselor` displays logged mood labels, scores, and Malaysia-local morning/evening periods for student accounts, with date-filtered trends and an individual downloadable PDF report. It does not expose chat, journal entries, narrative notes, or AI-inferred topics.
* The chat route alerts only the student's active assigned counselor when the current user message contains the exact whole word `suicide`, case-insensitively. Unassigned students create no alert. The dashboard shows only the student's identity, the fixed keyword label, time, and count; no chat or diary content is stored in the alert.
* `/admin` manages student/counsellor roles only. Admin accounts are provisioned through a trusted database operation; admin pages and APIs do not expose student mood check-ins.
* Bootstrap the first admin only through trusted Neon SQL after migration: `UPDATE public.profiles SET role = 'admin'::public.user_role WHERE email = '<verified-admin-email>';`. Never expose admin promotion through the app.
* `mood_checkins` and `admin_audit_log` remain part of the implemented data boundary. Migration `neon_migrations/014_suicide_keyword_alerts.sql` restores only the fixed-keyword alert operations and extends counselor mood analytics with mood labels. Apply it to the target Neon branch before deployment.
* Journal mood labels are copied into mood-only check-ins (latest mood per student/date/period); diary titles, notes, tags, and images are not copied or exposed. Reports contain only mood labels, scores, dates, periods, and averages.

### Key Objectives
* **Student-Facing**: Provides conversational reflection, private journaling, saved-memory recall, journal retrieval (RAG), localized crisis guidance, and clear disclosure of the exact-word counselor alert.
* **Counsellor-Facing**: Shows mood labels/scores, morning/evening mood trends, an individual PDF report, and exact `suicide` keyword alerts. It does not show chats, journals, AI-generated session summaries, appointments, assignments, or consent controls.
* **Admin-Facing**: Manages counsellor and student roles only; it does not show student mood check-ins or private content.
* **Retired scope**: Counsellor appointments, student/counsellor assignments, broad distress-pattern alerts, and counselor access to chat or journals are not part of the current product.
* **Domain Adaptation**: Custom-tailored to the Malaysian academic context (UTHM), featuring colloquial Malaysian Malay (*Bahasa Melayu Pasar*) and *Manglish* language capabilities.

---

## 2. Tech Stack & Framework Architecture

### 2.1 Core Framework & Libraries
| Component | Technology | Version | Description & Rationale |
| :--- | :--- | :--- | :--- |
| **Framework** | **Next.js** | `16.5.1` | React Full-Stack Framework with App Router & SSR support |
| **UI Library** | **React** | `19.2.4` | Modern component-based frontend framework |
| **Language** | **TypeScript** | `^5` | Strict static typing across API routes, UI, and Neon schemas |
| **Styling** | **Tailwind CSS** | `^4` | Utility-first CSS engine with PostCSS processing (`@tailwindcss/postcss`) |
| **Icons** | **Lucide / Phosphor** | `^1.17` / `^2.1` | Icon libraries for UI elements, mood tags, and action buttons |
| **Auth & Data** | **Neon Auth / Neon JS** | `^0.7` / `^0.9` | Managed Better Auth, signed Next.js sessions, and Neon Data API queries |
| **Security dependencies** | **Better Auth / Zod** | `^1.7.30` / `^4.6.7` via npm overrides | Patched authentication and validation dependency chain |

---

## 3. High-Level Solution Topology

```
                               ┌────────────────────────────────────────┐
                               │           User Client (PWA)            │
                               │ Next.js 16 + React 19 + Tailwind v4    │
                               └───────────────────┬────────────────────┘
                                                   │
                                ┌──────────────────┴──────────────────┐
                                │        Edge Middleware Layer        │
                                │ proxy.ts (Neon session validation) │
                                └──────────────────┬──────────────────┘
                                                   │
                ┌──────────────────────────────────┴──────────────────────────────────┐
                │                                                                     │
┌───────────────▼────────────────────────┐                         ┌───────────────────▼──────────────────┐
│         App Router API Services        │                         │     Database & Storage Layer         │
│     /api/chat Route & Controllers      │                         │           Neon Postgres              │
│ • System Prompt Engineering            │                         │ • Row Level Security (RLS)           │
│ • Malaysian Localization Rules         │                         │ • Data Tables (Journal, Folders, Chat)│
│ • Safety Hotline Interceptors          │                         │ • JSONB Embeddings + Cosine Ranking  │
└───────────────┬────────────────────────┘                         └───────────────────▲──────────────────┘
                │                                                                      │
┌───────────────▼──────────────────────────────────────────────────────────────────────┴──────────────────┐
│                              AI Inference Engine & Memory/RAG Pipeline                                  │
│  • DeepSeek API: https://api.deepseek.com/chat/completions                                               │
│  • Configured model: deepseek-v4-flash                                                                  │
└─────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 4. Performance & Security Architecture (Edge Middleware)

The application uses Next.js route protection in [`proxy.ts`](./proxy.ts).

### Key Features
* **Signed Session Validation**: Neon Auth middleware validates protected routes and refreshes the signed session cache when required.
* **Same-Origin Auth Proxy**: `/api/auth/[...path]` keeps browser and server sessions on the application origin.
* **Onboarding Guard**: Checks a lightweight client cookie (`jl_ob=1`) set upon onboarding completion to direct users between `/onboarding` and `/moodanalysis`.

### 4.1 Authentication and password recovery

The active authentication entry points are `/login` for students and general users and `/counselor/login` for counsellors. Both use the shared Neon Auth client wrapper in [`app/lib/neonClient.ts`](./app/lib/neonClient.ts). Google sign-in remains available where the account has a linked Google identity.

Password recovery is implemented through two public client routes:

1. `/forgot-password` accepts an email address and calls Neon Auth `requestPasswordReset` with the application reset URL.
2. `/reset-password` receives the emailed token and calls Neon Auth `resetPassword` after validating the new password and confirmation field.

The recovery UI uses a generic response so it does not disclose whether an email is registered. The reset flow sends a link rather than an OTP code. Google-only accounts that have never set a JomLuah password must continue with Google sign-in. Email delivery is provided by the configured Neon Auth deployment and must be enabled in the environment used for UAT or production.

The corresponding UC-01 Login and Registration activity diagram is available at [`docs/diagrams/UC01-login-registration.png`](./docs/diagrams/UC01-login-registration.png). The editable SVG source is stored beside it at [`docs/diagrams/UC01-login-registration.svg`](./docs/diagrams/UC01-login-registration.svg).

```typescript
// proxy.ts (Core Excerpt)
const authResponse = await auth.middleware({ loginUrl: "/login" })(request);
if (authResponse.headers.has("location")) return authResponse;
```

---

## 5. AI Engine, Localization & Safety Protocols

### 5.1 DeepSeek Chat Provider ([`app/api/chat/route.ts`](./app/api/chat/route.ts), [`app/lib/chatProviderClient.ts`](./app/lib/chatProviderClient.ts))
The chat provider uses DeepSeek's OpenAI-compatible Chat Completions API. It uses
`DEEPSEEK_BASE_URL` (default `https://api.deepseek.com`), `DEEPSEEK_MODEL`
(default `deepseek-v4-flash`), and the secret `DEEPSEEK_API_KEY`.
Replies stream from the server to the client. The request disables GLM reasoning
so the configured response-token budget is used for visible reply text. The
provider switch has passed a live text/stream smoke check and an isolated
synthetic-data agent test; production configuration and authenticated
`/api/chat` verification remain pending.

Qwen3 Embedding 8B is configured separately through the embedding provider
settings. FiqStore is the chat/tool provider; it is not used to create journal
embeddings.

### 5.2 System Prompt & Language Normalization
To ensure empathetic, natural conversations for UTHM students, the system prompt strictly enforces colloquial Malaysian Malay (*Bahasa Melayu Pasar*) and *Manglish*, while forbidding formal textbook Malay and Indonesian vocabulary:

* **Banned Terms**: "nggak" $\rightarrow$ "tak", "kamu" $\rightarrow$ "you/kau", "bikin" $\rightarrow$ "buat", "ngobrol" $\rightarrow$ "borak", "rencana" $\rightarrow$ "plan".
* **Tone**: Warm, friendly, peer-like companion using chat particles like *"lah", "je", "weyy", "gempak"*.

### 5.3 Crisis & Distress Protocol
When high distress, depression, or self-harm keywords are detected, the system immediately presents local Malaysian counseling resources:
* **UTHM PCU**: `pcu.uthm.edu.my` | `+607-4537465`
* **Befrienders Malaysia**: `03-76272929` (24/7)
* **Talian Kasih**: `15999` (24/7)
* **Emergency**: `999`

### 5.4 Rolling Conversation Context (Implemented)
To control token usage during long conversations, the chat client keeps the complete
message history in Neon Postgres for display but sends only a bounded recent window to
the model. When the unsummarised portion grows beyond the configured threshold,
`app/api/chat/route.ts` asks the selected LLM for a compact summary and persists it
in `chat_sessions.context_summary` together with `summary_message_count`. Future
requests send that summary plus the latest turns instead of the full history.

### 5.5 Saved Memory, Tools, and Journal Retrieval (Implemented)
Explicit requests such as “remember that...” or “simpan...” can invoke controlled
memory tools. Saved memories live in `user_memories`, separate from chat history,
and remain available across sessions. RLS binds every memory to its authenticated
owner. The API validates explicit intent before any write or delete.

Relevant memories and journal entries are ranked with embeddings when a compatible
embedding endpoint is configured. A lexical scorer remains available as a fallback.
Journal evidence is supplied with `[Journal: title | date]` citations.

Adaptive routing skips private retrieval for fresh conversation. For recall requests,
the **JomLuah Recall Agent** can choose a user-scoped, read-only memory or journal
search, inspect the returned evidence, and make at most one additional search.
Each search uses the existing embedding/keyword ranker rather than a new index.
The configured DeepSeek-compatible provider powers planning and the final answer. The agent
cannot access encrypted chat history, counselor/admin data, or write tools; source
preferences and urgent-safety handling remain enforced outside the model.
Development enables the agent by default, while production requires
`RECALL_AGENT_ENABLED=true` after live recall, privacy, latency, and cost evaluation.

### 5.6 Safety, Feedback, and Observability (Implemented)
A deterministic English/BM classifier runs before the configured chat model. Urgent self-harm
matches bypass generative output and return reviewed Malaysian crisis resources.
Users can rate assistant messages; feedback and privacy-safe LLM metrics are stored
in RLS-protected tables. No raw prompt text is written to `llm_events`.

### 5.7 Backend APIs and Mobile/PWA Readiness (Implemented)
Authenticated `/api/memories` endpoints provide server-side list, create, update,
reactivate, and permanent-delete operations used by the Companion AI User personalisation
modal. `/api/ai/preferences`
controls cross-chat memory and journal retrieval. `/api/ai/backfill` generates missing
embeddings in bounded, repeatable batches.

Chat requests cap message count and message size, enforce a provider timeout, and
propagate client disconnects to upstream chat-provider and embedding requests. Private
management endpoints use `Cache-Control: private, no-store`. These choices make the
backend safe for mobile clients with limited bandwidth and unstable connections.
Offline queues, background sync, retry buttons, and service-worker behavior remain
frontend/PWA responsibilities for the UI phase.

---

## 6. Database Schema & Vector RAG Specification

The database is built on Neon Postgres. Rolling conversation summaries
are implemented in `chat_sessions`. The current implementation stores
provider-neutral embeddings in JSONB and uses cosine ranking with a lexical
fallback. A pgvector migration remains an optional future scale optimization,
not a prerequisite for the current product.

### 6.1 Core Relational Tables
1. **`public.profiles`**: Stores user attributes, role values (`user`, `counselor`, `admin`), onboarding questionnaire state, and profile fields. Its UUID references `neon_auth.user`; registration/onboarding performs the profile upsert.
2. **`public.journal_entries`**: User journal entries with title, excerpt, mood tags, favorite status, and an `images TEXT[]` column containing client-side AES-GCM ciphertext for photo data. The browser decrypts photos after unlocking the user's data key; journal text and metadata remain readable in the database.
3. **`public.folders` & `public.notes`**: Personal organization board (todo lists, journal categorization).
4. **`public.chat_sessions` & `public.chat_messages`**: Historical AI chat records. Each session also stores a compact `context_summary` and the number of messages already summarised, so the full transcript does not need to be resent to the LLM.
5. **`public.user_memories` & `public.ai_preferences`**: RLS-protected cross-chat memories and user-controlled AI personalization switches.
6. **`public.chat_feedback` & `public.llm_events`**: Response ratings and privacy-conscious operational telemetry.

### 6.2 Security & Row Level Security (RLS)
All database tables enforce strict RLS policies to guarantee data isolation:

```sql
-- RLS Policy Example: Journal Entries Isolation
ALTER TABLE public.journal_entries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view their own entries" 
ON public.journal_entries 
FOR SELECT USING (auth.uid() = user_id);
```

---

## 7. Folder Structure & Application Layout

```
JomLuahv2/
├── app/
│   ├── api/
│   │   ├── auth/[...path]/      # Same-origin Neon Auth handler
│   │   └── chat/route.ts        # FiqStore streaming, tools, memory, RAG, safety
│   ├── chat/                    # AI Conversational interface
│   ├── moodanalysis/            # Student mood analysis and personal insights
│   ├── counselor/               # Student mood analytics and report dashboard
│   ├── admin/                   # Student/counsellor role management
│   ├── journal/                 # Private diary & reflection tools
│   ├── memories/                # Kenangan image attachments & throwback memories
│   ├── ideaboard/               # Personal notes, folders, and idea organization
│   ├── onboarding/              # User profile & mental history onboarding
│   ├── login/ & register/       # Auth pages
│   ├── layout.tsx               # Root layout & global providers
│   └── page.tsx                 # Landing page
├── app/lib/neonClient.ts        # Browser Auth + Data API compatibility client
├── app/lib/serverNeon.ts        # Authenticated server Data API client
├── proxy.ts                     # Neon Auth protected-route middleware
└── neon_migrations/             # Versioned Neon schema and RLS migrations
```

Staff API routes:
* `app/api/admin/route.ts` — role management; privileged operations are checked by database functions.
* `app/api/counselor/route.ts`, `app/api/counselor/checkins/route.ts`, and `app/api/counselor/trends/route.ts` — student directory and numeric mood analytics.
* `neon_migrations/013_counselor_analytics_only.sql` — active counsellor scope migration and revocation of retired RPC access.

---

## 8. Summary of Technical Features

* ✅ **Next.js 16 App Router & React 19** architecture.
* ✅ **Neon Auth route guarding** with signed session caching.
* ✅ **DeepSeek-compatible chat backend** with streaming, bounded context, controlled tool calls, and safety interception.
* ✅ **Colloquial Manglish & BM Pasar System Prompt Tuning**.
* ✅ **Malaysian Crisis Hotline Interception Logic**.
* ✅ **Persisted rolling conversation summaries for lower token usage**.
* ✅ **Cross-chat saved memory** with explicit user control and RLS.
* ✅ **Embedding-ready memory and journal RAG**, with lexical fallback and journal citations.
* ✅ **Separate urgent-risk classifier**, response feedback, evaluations, and LLM telemetry.
* ✅ **Full Row-Level Security (RLS)** data privacy.
* ✅ **UAT readiness checks** for the deployed student routes on desktop and mobile-sized layouts.
