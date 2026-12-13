# JomLuah — AI-Powered Emotional Management Assistant

JomLuah is a Progressive Web Application (PWA) developed as an AI-powered emotional management assistant for university students. It is specifically tailored to the context of Pusat Kaunseling Universiti (PCU) at Universiti Tun Hussein Onn Malaysia (UTHM).

JomLuah acts as a digital complement to human counselling, giving students a safe, private, and intelligent space to express and reflect on their emotional state outside of PCU operating hours.

---

## 🌟 Key Features

*   **Mood analysis**: A grounding view of the user's emotional state, journal streak, and recent logs.
*   **AI Conversational Reflection**: Real-time chat interface with an LLM that remembers past conversations and surfaces insights using a RAG (Retrieval-Augmented Generation) pipeline.
*   **Private Journaling**: A seamless journal module that allows users to reflect on their thoughts, which can also be transitioned into an AI reflection session.
*   **Counsellor Dashboard**: Mood trends and individual PDF reports containing mood-only data, plus exact `suicide` keyword alerts. Private chats and journals are never shown.
*   **Admin Dashboard**: Manage student and counsellor roles, with role checks and an audit trail. Admin accounts are bootstrapped through a trusted database operation.

### Current counsellor scope

Counsellors can monitor each student's logged mood by date and morning/evening period, review trends, and download an individual PDF containing mood data only. When an assigned student's latest chat message contains the exact word `suicide` (case-insensitive), only that student's currently assigned counsellor sees a keyword alert with the student's identity and time; an unassigned student creates no alert. The alert contains no chat text, diary content, or other detected terms. Words such as `stress` do not trigger an alert. Students see this rule in chat. Migration `neon_migrations/014_suicide_keyword_alerts.sql` re-enables only these narrowly scoped alert operations and adds mood-only reporting; apply it to the target Neon branch before deployment.

### Current student navigation

The authenticated student workspace has five primary destinations. The short mobile labels map to the same pages as the desktop navigation:

| Label | Route | Purpose |
|---|---|---|
| Mood | `/moodanalysis` | Mood trends, check-ins, streaks, and personal insights |
| Chat | `/chat` | Companion AI conversations, history, and User personalisation |
| Journal | `/journal` | Private journal entries and folders |
| Ideas | `/ideaboard` | Idea Board notebooks and ideas |
| Memory | `/memories` | Throwback and journal timeline |

Saved-memory management is not a separate student page. It is available inside the Companion AI **User personalisation** modal. The old standalone settings and saved-memory manager routes are removed.

### Current authentication and account recovery

JomLuah uses Neon Auth through the same-origin `/api/auth/[...path]` proxy. Students and counsellors can sign in with email and password, or use Google where that method is linked to the account. The login screens now include **Forgot password?** links:

| Route | Purpose |
|---|---|
| `/login` | Student and general user sign-in |
| `/counselor/login` | Counsellor sign-in |
| `/forgot-password` | Request a password-reset email |
| `/reset-password` | Set a new password from the emailed reset link |

Password recovery uses a secure email link rather than an in-app code. The request is handled by Neon Auth through `requestPasswordReset`, and the reset page completes the flow with `resetPassword`. The UI deliberately shows a generic success message so it does not reveal whether an email belongs to an account. Google-only accounts that have never added a JomLuah password should continue using Google sign-in. Neon Auth email delivery must be enabled for the deployment.

The complete UC-01 Login and Registration activity diagram, including sign-in and password recovery branches, is stored at [`docs/diagrams/UC01-login-registration.png`](./docs/diagrams/UC01-login-registration.png). Its editable source is [`docs/diagrams/UC01-login-registration.svg`](./docs/diagrams/UC01-login-registration.svg).

---

## 🛠️ Tech Stack

*   **Frontend**: Next.js 16.5.1 (App Router), React 19.2.4, TypeScript, Tailwind CSS 4.
*   **Backend & Database**: Neon Postgres, Neon Auth, and Neon Data API.
*   **Retrieval**: Adaptive memory/journal routing searches private history only when a message refers to saved information, journal content, or earlier conversations. Provider-neutral embeddings are stored in PostgreSQL JSONB with cosine ranking and lexical fallback; a pgvector migration remains a future scale optimization.
*   **LLM Integration**: Direct DeepSeek API using the configured Flash model, with token streaming, tool calling, saved memory, journal retrieval, and a separate safety layer.

### JomLuah Recall Agent

**In simple words:** When a student asks about something they shared before, the Recall Agent looks through that student's allowed saved memories or journal excerpts, checks what it found, and may try one different search before JomLuah replies. It does not search every ordinary chat message.

**Why it belongs in the RAG system:** Adaptive routing decides *whether* past information is needed. The Recall Agent decides *what to search next* when recall is difficult. Each search still uses JomLuah's existing semantic-plus-keyword ranking (or keyword-only fallback); this does not add BM25 or a separate vector database.

The agent uses the `DEEPSEEK_API_KEY`, `DEEPSEEK_BASE_URL`, and `DEEPSEEK_MODEL` settings. It has only read-only `search_memories` and `search_journal` tools, is limited to two searches per reply, and can access only the signed-in student's records permitted by their memory/journal settings. Urgent-safety replies bypass it. It cannot search browser-encrypted chat history, view counselor/admin records, or change user data. Searches currently inspect at most the 100 most recent records per source; older records need a future indexed-search design.

The agent runs by default in local development. Production uses the existing adaptive retrieval path until `RECALL_AGENT_ENABLED=true` is set after consented live evaluation. Automated tests cover routing, search limits, disabled sources, and irrelevant-result rejection; real-model recall quality, citation accuracy, latency, cost, and user-isolation testing against Neon still require validation before enabling production.

## Data Security and Privacy

* Chat message bodies, reply text/options, conversation titles, rolling summaries, and journal photo data are encrypted in the browser with AES-256-GCM before database writes. A random per-user data key is wrapped with a password-derived PBKDF2-SHA-256 key (600,000 iterations); only its salt and wrapped value are stored in Neon.
* On a user's first sign-in, legacy chat history is encrypted in the browser. By default, the browser remembers a non-exportable Web Crypto key in IndexedDB, so future visits on that device unlock automatically. Users can turn off device remembering on shared devices; a new device still needs the account password. Losing or resetting the password without access to a remembered device makes older encrypted chat unrecoverable; there is no recovery key.
* Journal photo data is stored as encrypted strings in `journal_entries.images`; existing plaintext photos are encrypted during the next successful unlock. Journal text (title, excerpt, mood, tags), saved memories/embeddings, feedback, and preferences are not client-side encrypted, so privileged database operators may still read those values.
* Database operators can still see ownership, message sender, timestamps, and ciphertext size. Photos are encrypted before they reach Neon; the app does not use object storage for journal photos.
* Chat plaintext is decrypted in the browser and sent to the application and configured LLM provider when generating replies. This protects persisted chat from database-only access, not from a compromised browser/application or the model provider. Do not describe JomLuah as fully end-to-end encrypted or zero-knowledge.
* Applied `neon_migrations/003_client_side_chat_encryption.sql` to the JomLuah Neon production branch and verified owner-only RLS. The photo-encryption code in this change still needs deployment; existing chat and photo rows are migrated during user unlock.
* Counsellor APIs return mood check-in dates, periods, labels, and scores only. Journal mood metadata is mirrored into a separate mood-only table; journal titles, notes, tags, and images are not returned to counsellors. Migration `neon_migrations/014_suicide_keyword_alerts.sql` adds the `suicide_keyword` alert and counselor-only listing and acknowledgement functions. Earlier alert categories are not displayed by the current counselor dashboard.

---

## 📚 Official Technical Documentation

The primary, official technical documentation for building, deploying, and maintaining the website/application is located here:
**[JomLuah_Documentation.md](./JomLuah_Documentation.md)**

This comprehensive documentation covers:
*   **Project Overview & Objectives:** Alignment with Pusat Kaunseling Universiti (PCU), UTHM.
*   **System Architecture & Flow:** Detailed request flows, system prompts, sentiment analysis, and risk detection.
*   **Database Schema:** PostgreSQL schemas, tables, indices, and constraints.
*   **Feature Modules:** Detailed breakdown of all student and counsellor modules.
*   **Sprint & Deployment Plan:** Key roadmap milestones from Sprint 1 to Sprint 11.

---

## 📂 Project Assets & Reference Files

*   **[JomLuah_Documentation.md](./JomLuah_Documentation.md)** — Core project specification and system architecture.
*   **[JomLuah_Technical_Architecture.md](./JomLuah_Technical_Architecture.md)** — Current implementation architecture and runtime behavior.
*   **[AI_IMPLEMENTATION_TODO.md](./AI_IMPLEMENTATION_TODO.md)** — Detailed AI completion and deployment checklist.
*   **[PROJECT_CHECKLIST.md](./PROJECT_CHECKLIST.md)** — Active whole-project checklist, including PSM2 chapters, lecturer/Turnitin/submission deadlines, the IT presentation, UI/UX decisions, validation work, and known bugs.
*   **[brainstorming_ideas.md](./brainstorming_ideas.md)** — Advanced engineering concepts under exploration (Cognitive Distortion Classifiers, Semantic Topic Clustering, and Distress Escalation UIs).

### Current project priority

The active checklist is the project-level source for unfinished work. As of 8 December 2026, PSM2 completion and submission work takes priority: finish the remaining chapters, review senior examples, submit the lecturer draft and Turnitin version this week, prepare the 9 December IT presentation, and submit the final documents on 15–16 December 2026.

### Parallel development boundaries

The student product and counselor product share one Next.js repository and the same authentication/database infrastructure, but their feature code is intentionally separated:

* **Student workspace:** `/`, `/chat`, `/journal`, `/moodanalysis`, `/ideaboard`, and `/memories`.
* **Counselor/admin workspace:** `/counselor`, `/admin`, `app/api/counselor`, and counselor-specific database migrations.

For simultaneous work by different ChatGPT accounts, use separate Git worktrees and branches. A counselor worktree may edit the counselor routes and related migrations while the main worktree continues student-facing changes. Do not edit the same checkout from both accounts. Changes touching shared auth, `proxy.ts`, package configuration, or shared migrations should be coordinated before merging.

### Current UAT and release status — 11 December 2026

* The deployed student workspace was walked through with the dummy UAT account on desktop and mobile-sized layouts.
* Chat, Journal, Mood Analysis, Idea Board, and Memories loaded successfully without horizontal overflow or browser console errors during the walkthrough.
* The production build, TypeScript check, targeted auth/chat/mobile tests, and production dependency audit passed. `npm audit --omit=dev` reports **0 vulnerabilities**.
* UAT is a conditional pass: the app is suitable for controlled participant testing, while repository-wide lint cleanup, isolated backend-provider tests, counselor/admin authorization testing, and clinical review remain follow-up work.
* The UAT feedback form was completed once using the tested flows. No new chat or journal data was submitted during the walkthrough.

---

## Development Change Log

### 13 December 2026 — Five-minute idle sign-out for every role

* Students, counsellors and administrators are all signed out after 5 minutes without activity (`app/lib/sessionTimeout.ts`). This replaces the earlier 30 minutes for students and 1 minute for staff portals.

### 13 December 2026 — Companion AI remembers recent chats

* A new chat now gets short context from the student's three most recent other chats (last 14 days, last 8 turns each, 400 characters per turn).
* Chats stay end-to-end encrypted: the browser decrypts them for the history list, trims them with `app/lib/recentChatContext.ts`, and sends the digest with each message. The server uses it for that reply only and never stores it.
* Turned off by the existing "Use saved memory" switch, and skipped when the safety check flags concern or urgent risk.

### 13 December 2026 — Removed unused design previews and dead code

* Removed the `/preview/*` and `/journal-redesign/*` design concept routes; they were never linked from the app and are no longer built or deployed.
* Moved the live Home page from `app/preview/design1/page.tsx` to `app/components/LandingPage.tsx` and dropped its preview-only controls and styles.
* Removed the old, never-rendered chat history sidebar, including the "Conversation memory" dropdown. Companion AI keeps the Balanced context budget by default; the `ai_preferences.context_profile` column stays (migration `002`).
* Deleted unused `IdeaBoardIllustration`, `illustrations/Decor` and `useScrollReveal` files.

### 13 December 2026 — Suicide keyword alerts and individual mood PDFs

* Added a case-insensitive whole-word `suicide` check for the current user chat message. Alerts store only a fixed keyword category, student identity, timestamps, and match count; they never store or expose message content. Other terms, including `stress`, do not create alerts.
* Added a counsellor dashboard alert feed with 30-second refresh and acknowledgement.
* Mood saves sync only the mood label, score, Malaysia-local date, and time-of-day period into mood analytics. Migration `014` backfills the latest existing journal mood for each student/date/period without copying diary content.
* Replaced the per-student CSV download with an individual PDF report containing mood labels, scores, dates, period, and an average.
* Apply `neon_migrations/014_suicide_keyword_alerts.sql` to the target Neon database before deploying these app changes.

### 12 December 2026 — Login, registration, and password recovery flow

* Added the student and counsellor **Forgot password?** entry points while keeping the existing login visual themes.
* Added `/forgot-password` and `/reset-password` pages using Neon Auth password-reset links.
* Added shared client wrappers for requesting a reset email and applying a new password.
* Documented the Google-only account limitation: a JomLuah password must be added before password recovery can be used.
* Added the updated UC-01 Login and Registration activity diagram at `docs/diagrams/UC01-login-registration.png`, with a maintained SVG source. Only successful sign-in reaches the authorised workspace and final node; sign-up and password recovery loop back to email/password sign-in.

### 12 December 2026 — Counsellor scope reduced to analytics and reports

* Removed the active mood-sharing consent, counsellor appointment, student/counsellor assignment, and counsellor safety-alert UI and API paths.
* Counsellors now see a student directory, numeric mood trends, date-filtered check-ins, and a downloadable CSV report containing mood analytics only.
* Simplified the admin portal to role management only; it no longer assigns or unassigns students.
* Added `neon_migrations/013_counselor_analytics_only.sql`, which allows counsellor analytics for student accounts and revokes the obsolete RPC permissions. Earlier migrations remain unchanged as migration history.

Entries below this point record earlier implementations and are superseded where they describe consent, assignments, appointments, or safety alerts.

### 11 December 2026 — UAT readiness and authentication security

* Completed an interactive UAT walkthrough of the deployed student workspace on desktop and mobile-sized layouts.
* Verified the five student destinations: Companion AI, Journal, Memories, Mood Analysis, and Idea Board.
* Upgraded Next.js to 16.5.1 and enabled the required security upgrade configuration.
* Upgraded Neon Auth/Neon JS and pinned patched Better Auth and Zod dependency versions through npm overrides.
* Confirmed `npm audit --omit=dev` reports 0 production vulnerabilities.
* Confirmed the production build and 29 targeted auth/chat/mobile regression tests pass.

### 11 December 2026 — Companion doodles across student entry points

* Added the shared `app/components/CompanionDoodles.tsx` renderer for the transparent companion assets in `public/assets/companions/`.
* Applied curated doodle companions to the Home hero, Sign-in screen, and Idea Board so the new character set is useful beyond Journal.
* Kept the full set of 20 expressive doodles available to the Journal mood experience, including afraid, anxious, angry, explaining, teaching, running, celebrating, listening, thinking, and sharing states.

### 11 December 2026 — Journal redesign variants

* Added three isolated, sample-data-only Journal concept previews for comparison:
  * `/journal-redesign/design-2` — pastel mood garden.
  * `/journal-redesign/design-3` — sticker notebook.
  * `/journal-redesign/design-4` — midnight cloud.
* Kept the current `/journal` route untouched; each preview has responsive desktop/mobile layouts and interactive mood selection.

### 11 December 2026 — Cartoon Journal concept

* Added `/journal-redesign/design-5`, a separate illustrated concept that keeps the Design 1 blue shell while making the mood buddies the main visual moment.
* Kept the concept sample-data-only with interactive mood selection, character cards, recent entries, and mobile navigation.

### 11 December 2026 — Journal redesign preview

* Added an isolated `/journal-redesign` preview route with a colorful blue Journal concept, playful mood buddies, sample entries, and responsive desktop/mobile layouts.
* Kept the preview public and sample-data-only so it does not read or alter the real Journal account data.

### 11 December 2026 — Responsive Mood Analysis

* Aligned the mobile Mood Analysis experience with the desktop information architecture.
* Reflowed the weekly mood context, reflection card, and yearly metrics into a mobile-safe single-column layout.
* Added the mobile logout control and bottom navigation spacing without changing Mood Analysis data or interactions.

### 11 December 2026 — Journal mobile shell

* Reworked the mobile Journal page with the blue JomLuah header treatment used by the existing Mood Analysis layout.
* Kept the Journal mood prompt from image 2 as the first elevated card: “Start with how you feel” and “What is on your mind today?”.
* Kept Mood Analysis unchanged for its later UI/UX redesign.

### 11 December 2026 — Companion AI sidebar motion

* Added a smooth eased transition for the desktop conversation-history sidebar when it expands and collapses.
* Added slide/fade entrance and matching exit timing for the mobile conversation-history drawer and its backdrop.

### 11 December 2026 — Mobile content simplification

* Removed the duplicate top logout shortcut from mobile Companion AI; logout remains available in its sidebar.
* Kept the Journal hero heading, description, and new-entry presentation for desktop while simplifying the mobile layout.
* Kept the Idea Board explanatory heading and description for desktop while leaving the mobile workspace focused on its controls and content.

### 11 December 2026 — Mobile conversation actions

* Added long-press support to mobile conversation rows.
* Added a mobile action sheet for Pin/Unpin, Rename, and Delete conversation actions.
* Preserved normal tap-to-open behavior and the existing desktop hover actions.

### 11 December 2026 — Student logout and mobile spacing

* Added a consistent mobile Logout action at the top of each student page and kept the chat drawer logout action at the bottom.
* Corrected student logout routing so both mobile and desktop flows return to `/login` after sign-out.
* Removed the unused Mood page profile icon.
* Repositioned the homepage Companion AI action into the card heading and added mobile composer insets so it does not touch the viewport edges.

### 11 December 2026 — Mobile drawer polish and navigation order

* Rounded the mobile Companion AI conversation drawer and removed its hard divider.
* Added a slide/fade closing transition for the drawer backdrop and close control.
* Added a bottom-pinned Logout action inside the mobile conversation drawer.
* Reordered mobile navigation to Chat, Journal, Memory, Mood, and Ideas.

### 11 December 2026 — Mobile chat shell cleanup

* Simplified the mobile Companion AI header to a single conversation-sidebar control.
* Removed the redundant JomLuah branding and user icon from the mobile chat header.
* Removed the duplicate JomLuah branding from the open conversation drawer.
* Hid the fixed mobile navigation while a sidebar/drawer is open so it does not sit behind the overlay.

### 11 December 2026 — Mobile Companion AI navigation and layout

* Added a focused mobile Companion AI header with conversation history and User personalisation actions.
* Added the shared mobile navigation to Companion AI so users can move between Mood, Chat, Journal, Ideas, and Memory pages.
* Added a readable mobile conversation drawer for browsing pinned and recent conversations.
* Reserved space above the fixed navigation so the message composer stays accessible while reading and replying.
* Removed the obsolete Settings route/link, standalone memory-settings page, saved-memory manager button, and mobile new-entry plus action.
* Added a compatibility fallback for older Data API preference schemas so Companion AI does not fail with a preferences 500 while the deployed schema catches up.
* Added regression coverage for mobile navigation, conversation history access, obsolete route removal, and preferences fallback behavior.

### 11 December 2026 — Login private-key recovery

* Restored a remembered device chat-encryption key before attempting password-based vault unlock, so a password change cannot turn a successful sign-in into a generic login failure.
* Added a useful post-authentication error message for devices that cannot unlock the existing private-chat vault; encrypted chat and journal data is preserved.
* Prevented chat startup from generating a replacement key when encrypted history already exists, which was causing real conversations to appear as an empty Recents list.
* Cleared in-memory chat keys on logout, inactivity timeout, and explicit sign-in resets so the next email/password login can recover the correct vault key.
* Kept a successfully authenticated encryption key available when one legacy protected row cannot be migrated, and made chat/journal loading skip only the unreadable item instead of locking or hiding the user's entire history.
* Made the login page the single private-data key gate: email/password sign-in must prepare the key before redirecting, while Chat, Journal, Mood analysis, and Memories no longer render a second diary-password form.

### 10 December 2026 — Authentication and protected-page fixes

* Fixed the Neon Auth JWT handoff used by profile preferences and saved memories so authenticated Data API requests no longer fail with `AuthRequiredError`.
* Changed student logout to complete sign-out before redirecting to `/login`.
* Added a unified email/password + Google authentication flow: an existing password account can securely link Google immediately after password sign-in, while a Google-first account can add a password during onboarding. Both methods remain attached to the same Neon Auth user ID; no manual Settings linking or duplicate account is created.
* Added Google OAuth success, new-user, and error callbacks so existing-account linking failures enter the automatic link flow instead of returning silently to the login page.
* Enabled inactivity sign-out after 30 minutes for student, admin, and counselor sessions.
* Fixed the mood-analysis desktop shell so the sidebar and scrollable content participate in the same flex layout.

### 10 December 2026 — Restored the fifth student navigation page

* Confirmed the student workspace has five primary destinations: Companion AI (`/chat`), Journal (`/journal`), Memories/throwback (`/memories`), Mood analysis (`/moodanalysis`), and Idea Board (`/ideaboard`).
* Restored the separate Idea Board page and added it back to the shared desktop and mobile navigation without replacing Journal.
* Kept `/journal` and `/moodanalysis` as separate destinations: journal writing lives in `/journal`, while mood trends and personal insights live in `/moodanalysis`.
* Added `/ideaboard` to the protected-route list and synchronized the mood-analysis page navigation.

### 10 December 2026 — Renamed student mood route

* Renamed the student mood-analysis route from `/dashboard` to `/moodanalysis` to distinguish it from the counselor and admin dashboards.
* Updated onboarding redirects, protected-route middleware, sidebar links, landing-page links, tests, and route imports to use `/moodanalysis`.
* Updated the technical documentation and project route references so future development work uses the new route name.

### 10 December 2026 — Collapsed chat reading layout

* Centered and capped the active conversation column when the history sidebar is collapsed.
* Increased message line spacing and adjusted bubble widths so longer replies remain comfortable to read.
* Kept the composer centered with a wider, balanced reading layout while preserving the compact navigation rail.
* Aligned the AI typing indicator with the same centered message row as completed AI replies.

### 10 December 2026 — In-chat personalization modal

* Replaced the Companion AI sidebar link to the full Personalization page with a focused in-chat modal.
* Added separate **About you**, **Response style**, and **Saved memories** sections for faster navigation.
* Restyled the modal with JomLuah's white, neutral visual language instead of the previous blue-tinted full-page layout.
* Kept the existing account-scoped preference, memory, add, and delete API behavior.
* Renamed the visible entry point to **User personalisation** for clearer navigation.

### 10 December 2026 — Conversation topic navigator

* Added a right-side topic rail to active Companion AI conversations.
* Each marker represents a user question or topic and smoothly scrolls to that point in the conversation.
* Topic labels are generated locally from the existing message text, so this adds no extra model request or stored data.
* Fixed topic labels so they reliably appear on pointer hover and keyboard focus above the chat content.
* Rendered the hover label in a viewport overlay so the scrollable topic rail cannot clip it.

### 10 December 2026 — Companion AI sidebar toggle

* Added a desktop toggle to collapse the conversation-history sidebar for a cleaner, wider chat view.
* Added an expand control inside the chat view and persisted the sidebar preference locally.
* Added a smooth column-shrink and content-fade animation when collapsing the sidebar.

### 10 December 2026 — Pinned conversation feedback

* Added a lift-and-settle animation when a conversation is pinned into the pinned section.
* Automatically scrolls the conversation history back to the pinned area so the move is visible on desktop and mobile.
* Renamed the sidebar sections to **Pinned** and **Recents**, with stronger typography and color contrast.
* Added an animated loading indicator while the secure session and latest conversation are being restored.

### 10 December 2026 — Chat sidebar branding

* Replaced the chat history heading with **JomLuah** and its star logo for clearer product branding.
* Removed the duplicate standalone star home icon from the Companion AI rail.

### 10 December 2026 — Faster conversation restore

* Optimized chat startup so the latest conversation is identified with a lightweight activity query instead of loading and decrypting the entire history first.
* Restored the latest conversation before revealing the chat workspace, preventing the welcome screen from flashing during refresh.
* Loaded the sidebar's full recent-conversation list in parallel so history remains available without blocking the active chat.

### 9 December 2026 — Personalization and saved-memory manager

* Personalization is managed from the Companion AI user-personalisation modal; the obsolete standalone memory-settings page has been removed.
* Applied `neon_migrations/011_personalization_profile.sql` to add the personalization profile fields in Neon; users can now save their name, occupation or study, personal context, and response preferences.
* Users can review saved memories, add a new memory, edit an existing memory, or delete one.
* Added a memory on/off switch so users can control whether Companion AI uses saved memories.
* Kept the existing RAG flow: each memory is embedded when saved, then only relevant memories are ranked and provided to the AI for a reply.
* Kept `/memories` as the original throwback and journal timeline; saved-memory controls are accessed from the Companion AI User personalisation modal.
* Added a strict response boundary so ordinary questions do not trigger memory-related explanations.
* Added **User personalisation** under the Companion AI conversation sidebar so saved-memory controls are reachable from the chat workspace.
* Refined the page into clear **About you** and **Response preferences** subsections, replaced the duplicate clock icon with a book icon, and updated placeholders to use fictional examples.

### 9 December 2026 — Direct DeepSeek chat provider

* Removed the runtime dependency on FiqStore and switched chat responses, titles, tool planning, recall, and streaming back to the direct DeepSeek-compatible API.
* Configure `DEEPSEEK_API_KEY`, `DEEPSEEK_BASE_URL=https://api.deepseek.com`, and `DEEPSEEK_MODEL=deepseek-v4-flash` in local or deployment secrets. API keys are never committed.

### 9 December 2026 — Chat-first experience

* Students now open **Proxima Chat** first after signing in.
* The student mood-analysis page is available at `/moodanalysis` and sits at the bottom of the sidebar.
* Mood analysis is presented as a personal reflection view, not a traditional dashboard.
* Prompt Dock cards were added to the chat home. They are rounded, interactive, and gently lift when hovered.
* Recent conversations are ordered by the latest activity.
* Conversations can be renamed, pinned, and unpinned. A renamed conversation is automatically saved in **Pinned chats**.
* The latest chat history and pin preferences are kept private to the signed-in user.
* Added more save-memory wording, including “keep this in memory” and “keep this to memory.”
* Proxima now shows a small 💾 confirmation animation when a memory is successfully saved.

### Monday, 2 November 2026 — Better journal recall in everyday language

* Fixed three missed recall phrasings: a Malay “ingat tak” question, a Manglish assignment question, and an English question about what helped with speaking. The chat now checks the signed-in user's journal for these past-event questions.
* Ordinary support messages like “I feel overwhelmed today” do not start journal searching. Urgent safety replies still take priority.
* When no matching journal detail exists, the assistant now says it could not find that detail instead of saying the user has no journal entries.
* Tested 12 made-up conversations using a separate Neon test project: all 12 passed, the expected journal notes were found, no other test user's notes appeared, and the test notes were deleted afterward. No production data was used.
* Backend checks passed (36/36), and TypeScript passed. These tests are a good technical check, not proof that every real conversation is perfect or clinical validation.

### Monday, 2 November 2026 — Isolated AI conversation test

* Set up a separate Neon test project with two made-up student accounts. Real student data and the production database were not used.
* Ran a complete test conversation: the AI found User A's earlier fictional journal note about a walk and used it in the reply. User B's fictional note stayed private.
* Also tested an unknown question, a journal note containing malicious instructions, a crisis message, and a request with no sign-in. All five chat-route checks passed.
* Confirmed the AI selected its journal-search tool, and removed the temporary test journal entries afterward.
* Saved the plain-language results in `test-results/jomluah-live-validation/ISOLATED-E2E-RUN-2026-11-02.md` and updated the main report at `test-results/jomluah-live-validation/REPORT.md`.
* This is a small technical test, not proof that every situation is safe or clinically validated. Testing what happens when an AI provider is unavailable is still next.

All entries use Malaysia Time (`Asia/Kuala_Lumpur`, UTC+08:00). Newest entry stays first.

### Monday, 2 November 2026 — Adaptive retrieval

* Added **JomLuah Recall Agent**, a bounded read-only two-search loop that lets the configured chat model choose a private memory or journal query, inspect results, and stop or try once more. It initially used DeepSeek and switched to FiqStore GLM-5.3-Flash on 2 November 2026. It replaces the journal tool's old behavior of returning preselected entries without using the requested query.
* Kept the agent behind `RECALL_AGENT_ENABLED=true` in production pending live evaluation; local development enables it by default. No new API key or database migration is required.
* Tightened memory-write intent checks so recall questions such as “Do you remember…?” cannot be mistaken for permission to save a new memory. Ranking no longer returns unrelated high-importance memories solely because of their importance score.
* Added a deterministic retrieval plan for companion chat: fresh messages use recent conversation and its rolling summary without loading saved memories or journals or calling the embedding provider. Memory, journal, and prior-conversation references retrieve only the relevant private sources.
* Existing user memory/journal preferences, ownership filters, tool permissions, and urgent-safety handling remain in place. Added backend tests for ordinary, English, and Malay recall requests.
* This is a rule-based first step, not BM25, a reranker, or a guarantee that every indirect reference will be detected. Review consented recall examples and expand routing rules based on measured misses.
* At the time of this entry, 13 backend tests passed and TypeScript, targeted ESLint, and the production build passed. Later isolated synthetic retrieval/agent results are recorded in the 2 November entries below; production activation stays off until current-provider production checks are complete.

### Sunday, 1 November 2026 — Admin access and staff approval

* Added a dedicated `/admin/login` page so administrator authentication is separate from student and counselor sign-in; access remains enforced by the database role.
* Updated admin route handling to send authenticated non-admin users to the admin sign-in page with a clear access explanation.
* Counselor staff registration now records an access request. The admin directory can approve only accounts that registered through the counselor staff flow; student accounts cannot be promoted through the dashboard.
* Added directory filters for student/counselor assignment status and counselor-specific student assignments, plus pagination, clearer role/status labels, and confirmation dialogs for sensitive changes.
* Applied `neon_migrations/008_counselor_access_requests.sql` to the Neon production database. The migration adds the staff-request marker, returns it from the protected admin directory function, and enforces the request requirement inside the role-change function.
* Added one-minute inactivity sign-out for admins and route-correct sign-out/timeout redirects. The counselor portal navigation is now a responsive top tab bar on desktop and mobile.
* Applied `neon_migrations/009_clear_promoted_staff_requests.sql` to clear stale staff-request markers from already-promoted counselors and enforce that only non-counselor accounts can have a pending request.
* Counselors can now add unassigned students from the Clients page. The picker lists only unassigned student accounts; a counselor-only database function rechecks availability atomically, records the assignment, and prevents competing counselors from claiming the same student. Students assigned to other counselors are not exposed by this list.
* Applied `neon_migrations/010_counselor_self_assign_students.sql` to the Neon production database and verified both self-assignment functions are present. Existing student mood-sharing consent remains required before counselors can view mood check-ins.

### Sunday, 1 November 2026 — Security audit status (incomplete)

* Started a full-scope, source-first security review at commit `0aba52e`, covering authentication, API authorization, database isolation, browser rendering, AI/provider use, resource exhaustion, dependencies, and deployment boundaries. This is an incomplete source-only review, not a penetration test or a security assurance.
* The required independent audit agents and strict OS-enforced execution sandbox were unavailable. No builds, tests, live requests, database queries, or deployment checks were run. The skill's findings and coverage validators failed before reading the audit files because this Windows host does not provide the required no-follow/nonblocking file protection. No confirmed findings are claimed.
* Source review identified a counselor-request provenance concern for follow-up. A staff request is not itself a role grant; counselor promotion still requires separate admin approval. Confirm that administrators verify staff eligibility rather than treating the request marker as proof.
* `/api/chat` rejects unauthenticated requests and bounds model context, but no app-level per-user rate/spend quota or explicit request-body byte limit is visible in source. Vercel/provider protections remain unverified. Cookie/CSRF behavior, response security headers, production migration state, and secret scopes also require owner-side review.
* Source search found no direct raw-HTML insertion sink. This is not a complete XSS test. Existing RLS and role controls are positive source patterns, not proof of deployed configuration.
* Keep any previously shared Neon connection credential rotated and stored only in local/deployment secret stores. Full audit status and source-only leads are recorded outside the repository at `security-audit-skill/JomLuahv2/run-3`.

### Sunday, 1 November 2026 — Security boundary hardening

* Require a signed-in user at `/api/chat` before parsing messages or calling the AI provider; anonymous requests now receive `401`.
* Applied `neon_migrations/006_profile_insert_role.sql` to the JomLuah Neon production branch. Read-back of `pg_policies.with_check` confirms new profiles may only insert with the `user` role.
* Applied `neon_migrations/005_counselor_appointments.sql` and `neon_migrations/007_counselor_cancel_assignment.sql` together in one production transaction after a rollback-only SQL test. Read-back confirms the appointments table exists with RLS enabled, authenticated users have no direct table `SELECT` grant, and cancellation checks active assignment. Refreshed the Neon Data API schema cache.
* A schema-only test branch could not be created through the Neon console, so dummy-account authorization tests on an isolated branch remain pending. Deployment-side AI rate/spend limits remain a separate control to verify.
* The documented privacy model is unchanged: journal text, notes, saved memories, and preferences are still readable by privileged database operators. Encrypting them requires a separate product design because journal retrieval and memory features currently depend on readable text.

### Saturday, 31 October 2026 — Google Calendar handoff

* Added **Add to Google Calendar** to each counselor appointment. The counselor reviews and saves a prefilled event; JomLuah sends only the time and generic title, never the student name or private content.
* This is a one-off handoff, not automatic synchronization. Editing or cancelling a JomLuah appointment does not update a saved Google event. Automatic two-way sync would require a Google Cloud OAuth app, counselor consent, securely stored refresh tokens, per-event ID mapping, revocation handling, and Google Calendar API operations. MCP access for the developer is not a substitute for each counselor connecting their own account.

### Saturday, 31 October 2026 — Counselor live data

* Replaced the counselor demo roster, charts, schedule, and appointment cards with authenticated Neon-backed data. Removed the public demo route and demo sign-in shortcut.
* Added counselor-only appointment listing, creation, and cancellation, restricted in the database to the signed-in counselor and actively assigned students. Appointment records contain scheduling metadata only, not chats or journal content.
* Added a database-backed multi-month mood trend view using only assigned students' consented morning/evening check-ins. Empty states appear until students submit and share check-ins.
* Added `neon_migrations/005_counselor_appointments.sql`. This migration was applied to production on 1 November 2026 together with the cancellation safeguard in migration `007`; dummy-account authorization tests on an isolated branch remain pending.

### Saturday, 31 October 2026 — 11:42 MYT

* Replaced the project-local anti-slop agent skills with [unslop](https://github.com/heydamir/unslop), created by Damir Sokolovsky and licensed under CC BY 4.0. The existing landing-page comparison preview and `DESIGN.md` remain project assets; only the agent skills changed.

### Friday, 30 October 2026 — 19:20 MYT

#### Counselor and admin foundations

* Added the counselor dashboard at `/counselor` with assigned-student selection, date filters, morning/evening mood-score chart, and score table.
* Added the admin dashboard at `/admin` for counselor role changes and one-active-counselor-per-student assignments; role and assignment changes are audit logged.
* Added `neon_migrations/004_counselor_mood_sharing.sql` with isolated mood-check-in, consent, assignment, and audit tables plus database-enforced access rules. Student consent defaults off. Counselors receive only mood score, period, and date for their assigned students after consent; admins receive no mood data.
* Added authenticated APIs for check-in submission and consent management so a future student-side UI can use the schema. The student dashboard and check-in UI were not changed; consequently, no new check-in records are created by this release and counselor charts remain empty until the student UI is implemented.
* Existing journal moods are not copied or exposed. No chat, journal text, tags, photos, or inferred conversation topics are shared with counselors.
* Staff sign-in routes admins and counselors to their respective pages and does not send them through student onboarding or chat-key unlock.
* Applied migration `004` to the Neon `JomLuah` production branch after validating the same migration on a development branch. Production verification confirmed all four tables have RLS enabled, all eight dashboard functions and five mood-sharing policies exist, the `admin` role is available, and there are currently no mood check-in records.
* Bootstrap the first admin only through trusted Neon SQL after applying the migration: `UPDATE public.profiles SET role = 'admin'::public.user_role WHERE email = '<verified-admin-email>';`. Do not expose this operation through the web app or commit a real email address.

#### Next steps

* Build the student mood check-in and explicit sharing-consent UI without sharing journal entries.
* Exercise counselor assignment boundaries, consent revocation, and admin/counselor access with test accounts; provision the first admin through trusted Neon SQL.

### Friday, 30 October 2026 — 01:26 MYT

#### Client-side encryption for chat history

* Added browser-side AES-256-GCM encryption for saved chat messages, reply payloads, conversation titles, and rolling summaries; the random data key is password-wrapped and never stored unwrapped in Neon.
* Added a per-user encryption-key table with owner-only RLS and a resumable, paginated migration of existing plaintext chat history during unlock.
* Added a chat unlock screen for returning sessions without the in-memory key and initialize/unlock the vault after successful sign-in.
* Improved repeat-visit usability: remember the non-exportable key in browser IndexedDB by default, restore it automatically after reload, and let users opt out on shared devices.
* Applied `neon_migrations/003_client_side_chat_encryption.sql` to JomLuah's Neon production branch. Verified the table exists, RLS is enabled, its `authenticated` policy is scoped by `auth.uid() = user_id`, and the key table has zero rows so far.
* Chat encryption has previously been deployed. This change adds client-side encryption for journal photos; legacy plaintext photos are encrypted after the update is deployed and each user unlocks their account.
* Journal text, saved memories/embeddings, feedback, and preferences are not client-side encrypted. Chat plaintext is still sent to the app and configured LLM provider to generate replies.

#### Encryption and privacy model

* Documented the existing standard encryption model: Neon-managed encryption at rest and HTTPS transport, combined with application-level RLS. This does not provide end-to-end encryption or hide plaintext from privileged service/database operators.
* Recorded that chat context is sent to the configured model provider and embeddings may be sent to the configured embedding provider; review provider access, retention, and production console controls separately.

#### Landing page redesign and design tooling

* Made the selected interactive Design 1 landing page the main `/` page and removed the obsolete alternative landing-page previews. The anti-slop comparison preview remains available for reference.
* Reworked the hero with a looping Companion AI conversation, a two-dimensional cartoon room illustration, and a layout that keeps the student's face and hand visible beside the chat card.
* Rebuilt the feature section around Companion AI, Private Journal, and Mood Spectrum using custom illustrated assets and vector icons instead of emoji-style graphics.
* Added the anti-slop project skills and recorded the landing-page visual direction in `DESIGN.md`.

#### Next steps

* Deploy the client-side chat-encryption code, then test key creation, unlock, and existing-history encryption with a user account.
* Inspect and refine the dashboard UI/UX.
* Inspect and refine the Companion AI chat UI/UX.
* Provider switch: the local backend now uses FiqStore with GLM-5.3-Flash. Configure `FIQSTORE_API_KEY`, `FIQSTORE_BASE_URL`, and `FIQSTORE_MODEL` in each deployment environment before deploying; never commit provider keys.

### Monday, 2 November 2026 — FiqStore chat provider

* Switched local AI chat and recall-agent requests from the direct DeepSeek API to FiqStore's GLM-5.3-Flash model. The provider key stays in ignored local environment settings and is not included in Git.
* Disabled GLM's internal reasoning for chat requests so it returns visible reply text within the app's output limits.
* Verified a live text response and streaming response, then ran the isolated fictional-data agent checks: 4/4 passed. Deterministic backend checks passed 36/36 and TypeScript passed.
* The production deployment has not been switched; add the FiqStore settings to deployment configuration and run an authenticated `/api/chat` check before deploying.
* Refreshed the AI checklist, architecture guide, and isolated-test setup instructions; kept dated reports and exploratory ideas as historical records.

### Monday, 19 October 2026 — 12:41 MYT

#### Companion foundation and context controls

* Completed the Neon production migration for the per-user conversation context profile and schema-verified it after application. Users can select Quick (8K), Balanced (16K default), or Deep (32K) working context budgets; the server enforces each budget with bounded recent history, rolling summaries, relevant private retrieval, safety instructions, and reply allowance.
* Completed and locally verified the current production chat fixes: the DeepSeek runtime configuration, independent message-pane scrolling, stable dynamic viewport behavior, and removal of the unintended dark header strip.
* Added the production chat-history experience: a collapsible secondary history area on desktop, a mobile slide-over, compact recent-session rows, and scrolling for older conversations.
* Confirmed secret values remain excluded from Git tracking. Credentials are never recorded in this change log.

### Monday, 19 October 2026 — 10:52 MYT

#### Remove the dark strip below the chat header

* Traced the visible black strip to the active-chat `Premium Gradient Top Fade` overlay, not to Chrome or a border-rendering issue.
* Removed the opaque dark gradient so the header divider transitions directly into the chat area.
* Added a regression test; backend tests pass (8/8) and the production build succeeds locally.

### Monday, 19 October 2026 — 00:06 MYT

#### Prevent chat background from shifting the viewport

* Live Chrome geometry showed the decorative background extended below the viewport and made the outer chat wrapper programmatically scroll by 73 px after the composer received focus.
* Changed both viewport wrappers from scrollable overflow hiding to `overflow-clip`, keeping the header and composer fixed while the dedicated message pane remains independently scrollable.
* Strengthened the layout regression test to cover both wrappers. Backend tests pass (7/7) and the production build succeeds locally.

### Sunday, 18 October 2026 — 23:59 MYT

#### Restore production AI chat and contain chat scrolling

* Reproduced the live fallback response and traced it through Vercel runtime logs to a missing production `DEEPSEEK_API_KEY`; added the existing key as a Vercel Production secret and redeployed.
* Verified the configured `deepseek-flash` model and request payload directly, then verified a successful streamed response in the deployed Chrome chat.
* Traced the displaced chat layout to `scrollIntoView()` moving the entire document after each message; chat autoscroll now targets only the message pane and the shell is locked to the dynamic viewport.
* Added chat layout regression tests. Backend tests pass (7/7) and the production build succeeds locally.

### Sunday, 18 October 2026 — 23:44 MYT

#### Read JWT directly from Neon Auth proxy

* Reproduced the live onboarding failure with the signed-in test account: the profile request still received an opaque session token.
* Browser token retrieval now reads the same-origin `set-auth-jwt` response header and rejects non-JWT values before calling Neon Data API.
* Local production build passes; commit pushed for Vercel deployment.

### Sunday, 18 October 2026 — 23:36 MYT

#### Fix cached Neon session token on onboarding

* Traced the production `Provided authentication token is not a valid JWT encoding` error to the Next.js Neon Auth session cache returning the opaque cookie token to the browser Data API client.
* Updated token retrieval to bypass the session cache and read the JWT-bearing Auth response before each Data API request.
* `npm run build` passes locally; authenticated production verification remains pending until this commit is deployed.

### Sunday, 18 October 2026 — 22:54 MYT

#### Fix onboarding Data API authentication

* Traced production onboarding failure: session loaded, but profile query returned `AuthRequiredError` because the client used Better Auth `token()` output instead of Neon Auth's Data API JWT accessor.
* Switched browser Data API token retrieval to `getJWTToken()` with a narrow SDK compatibility type.
* Verified backend tests (5/5), TypeScript, and production build locally.
* Production authenticated onboarding verification remains pending until Vercel deploys and a signed-in test session is available.

### Sunday, 18 October 2026 — 23:00 MYT

#### Harden Neon Data API URL configuration

* Investigated the production login `HTTP 404` using the auth route and deployment boundary.
* Confirmed the same-origin Neon Auth proxy is reachable (`get-session` returns `200`; sign-in returns the expected `401` for invalid credentials).
* Updated the browser Neon client to accept either a Neon base URL or the full `apirest/.../rest/v1` URL copied from the Neon dashboard, preventing duplicate Data API path construction.
* Local production build passes. Redeploy and retry sign-in to verify the authenticated production path.

### Sunday, 18 October 2026 — 23:30 MYT

#### Pin browser auth proxy URL

* Reproduced the production login failure in a fresh Chrome session: the browser SDK failed during `getSession()` with `HTTP 404`, while the same deployed auth route returned `200` directly and invalid sign-in returned the expected `401`.
* Pinned the browser Neon Auth client to the same-origin `/api/auth` proxy instead of relying on automatic Better Auth URL discovery.
* Production build passes. Redeploy and retry login; this removes hidden deployment URL overrides as a failure source.

### Sunday, 18 October 2026 — 21:14 MYT

#### Performance baseline before hosting changes

* Added a Vercel baseline checklist for homepage, dashboard, chat rendering, API TTFB, and chat time-to-first-token.
* Hosting changes will be considered only after application-level optimization and repeat measurements on mobile and desktop.

### Sunday, 18 October 2026 — 19:07 MYT

#### Performance phase added

* Added Phase 13 to track LLM latency, website rendering, Core Web Vitals, regional deployment comparisons, load testing, and VPS migration decisions.

### Saturday, 17 October 2026 — 22:26 MYT

#### Backend verification workflow

* Added GitHub Actions checks for backend unit tests, TypeScript, and the production build.
* Verified locally: 5 backend tests passed, TypeScript passed, and the production build passed.
* The provider-backed chat evaluation is currently blocked by the DeepSeek account returning HTTP 402 (`Insufficient Balance`), not by an application error.

### Saturday, 17 October 2026 — 22:05 MYT

#### Vercel Analytics enabled

* Installed `@vercel/analytics`.
* Mounted the Next.js `<Analytics />` component in the root app layout so page analytics load across the app.
* Verified the production build passes.

### Saturday, 17 October 2026 — 22:01 MYT

#### First production deployment ready

* Fixed the Vercel TypeScript failure where `sessionId` could be `null` at the `simulateBotResponse` call site.
* Found and corrected a Vercel project mismatch: Git was deploying `jomluahv2`, while environment variables had been attached to the unavailable `jom-luah` project.
* Added the production Neon variables to the actual Git-connected `jomluahv2` project and redeployed successfully.
* Production alias is now `https://jomluahv2.vercel.app`.
* Added and verified the actual production origin in the Neon Auth `production` trusted-domain list.
* Smoke-tested the homepage (`200`), protected dashboard redirect (`307` to `/login`), unauthenticated memories API (`401`), and auth session endpoint (`200 null`).

#### Remaining production limitation

* DeepSeek and Gemini API keys are not in Vercel yet, so authenticated live chat and embedding backfill still require provider-key configuration and testing.

### Saturday, 17 October 2026 — 21:49 MYT

#### GitHub connected to Vercel

* Connected `https://github.com/afuqaero/jomluahv2` to `afuqaeros-projects/jom-luah` and verified Vercel reports the repository is already connected.
* Confirmed there are no Vercel deployments yet.
* Confirmed local `main` is two commits ahead of `origin/main`, with the Neon/AI migration still present as 21 tracked changes and 19 untracked paths. Git deployment cannot contain those changes until they are reviewed, committed, and pushed.

#### Remaining audit findings

* Production Vercel still lacks `DEEPSEEK_API_KEY` and `GEMINI_API_KEY`; the locally configured copies were exposed in chat and should be rotated before production upload.
* Production deployment and post-deployment authentication, CRUD, RLS, memory, embedding, and live-chat smoke tests remain pending.
* Backend tests, targeted backend lint, TypeScript, production build, and production dependency audit are green.
* Repository-wide lint still reports pre-existing UI debt: 23 errors and 46 warnings. Errors are concentrated in dashboard, memories, and journal code (`no-explicit-any`, render purity, and synchronous state updates in effects); UI remediation remains in the UI phase.

### Saturday, 17 October 2026 — 21:35 MYT

#### DeepSeek Flash and Gemini embedding adapter

* Checked the current official provider documentation and changed the configured model from the retired `deepseek-v4-flash` alias to the canonical `deepseek-flash` ID.
* Added native Gemini `batchEmbedContents` support for `gemini-embedding-001`, while preserving the existing generic OpenAI-compatible embedding fallback and lexical-only fallback.
* Updated the embedding backfill route to accept either Gemini or the generic provider configuration.
* Added safe non-secret model settings locally and in Vercel. The DeepSeek and Gemini keys pasted into chat were treated as exposed and were not stored or deployed.
* Backend tests pass 5/5, including the new Gemini request-contract test. TypeScript, targeted ESLint, the production build, and `git diff --check` pass.

#### Security action required

* Revoke both exposed provider keys and create replacements in their respective dashboards.
* Add only the replacement keys to `.env.local`; they can then be uploaded securely to Vercel before deployment.

### Saturday, 17 October 2026 — 21:31 MYT

#### Vercel production project prepared

* Authenticated Vercel CLI under `afuqaero` and linked this repository to `afuqaeros-projects/jom-luah`.
* Confirmed the previous `jom-luah` project record was unavailable and its public URL returned `404`, then recreated the project and linked its new exact project ID.
* Uploaded the Neon `production` branch database, Auth, JWKS, Data API, public client URL, and branch variables to Vercel without printing their values.
* Generated a separate strong production-only Neon Auth cookie secret and stored database/cookie credentials as protected Vercel secrets.
* Added the DeepSeek base URL and initial model setting to the production environment; the canonical Flash model update is recorded above.
* Added and verified `https://jom-luah.vercel.app` in the Neon `production` branch trusted-domain allowlist.

#### Remaining deployment blocker

* `DEEPSEEK_API_KEY` is still unavailable locally and in Vercel. Deployment remains paused so the production chat route is not released in a known-broken state.
* After the key is configured: deploy and run production authentication, CRUD, RLS, memory, and live-chat smoke tests.

### Saturday, 17 October 2026 — 21:22 MYT

#### Neon credentials hardened

* Rotated the previously exposed `neondb_owner` password independently on the Neon `production` and migration branches using the official password-reset API.
* Waited for every Neon operation to finish before refreshing local credentials.
* Verified the rotated migration connection still contains 11 application tables.
* Verified the rotated production connection contains 11 application tables and 24 RLS policies.
* Refreshed `.env.local` with only the migration branch connection values; no database password was printed or committed.

#### Deployment blocker

* Vercel CLI 64.5.0 is available through `npx` but reports `Logged out`, and the repository has no `.vercel` project link.
* `DEEPSEEK_API_KEY` is not configured locally, so live AI production verification cannot run yet.
* Next action: authenticate/link Vercel, configure the production Neon and DeepSeek variables, register the deployed origin as a Neon Auth trusted domain, deploy, and run production smoke tests.

### Saturday, 17 October 2026 — 21:13 MYT

#### Application runtime cut over to Neon

* Replaced legacy backend packages with `@neondatabase/auth` and `@neondatabase/neon-js`.
* Added a same-origin Neon Auth handler, signed session middleware, browser data client, and authenticated server Data API client.
* Preserved existing auth and `.from(...)` query behavior through a small compatibility facade while removing the previous backend runtime dependency.
* Pointed local development at the isolated Neon migration branch and removed obsolete backend environment variables.
* Preserved registration profile metadata across verification/sign-in and connected profiles to Neon Auth UUIDs.
* Upgraded Next.js from 16.2.6 to 16.4.2 to resolve the critical production dependency advisory.

#### Runtime verification

* Verified unauthenticated protected pages redirect to `/login` and private APIs return `401`.
* Verified branch-only sign-up, session restoration, JWT issuance, profile creation, owned folder CRUD, memory CRUD, and AI preference updates.
* Verified a cross-user insert is rejected with `403` by RLS.
* TypeScript, targeted backend ESLint, 4/4 backend tests, `git diff --check`, and the Next.js 16.4.2 production build passed.
* Production dependency audit reports zero known vulnerabilities. The full repository lint still reports pre-existing UI lint debt outside the Neon backend cutover.
* Applied the same migration twice to Neon `production`, then verified 11/11 tables have RLS, 24 policies exist, nine user foreign keys target Neon Auth, and 15 quotes are present.
* Application deployment remains pending until the Neon variables are configured in Vercel and production smoke tests are run.

### Saturday, 17 October 2026 — 21:00 MYT

#### Neon database migration branch ready

* Linked this repository to the existing Neon `JomLuah` project and created an isolated migration branch.
* Added [`neon_migrations/001_initial_schema.sql`](./neon_migrations/001_initial_schema.sql), consolidating profiles, journals, folders, notes, quotes, chat history/context, saved memory, preferences, feedback, and LLM telemetry.
* Replaced legacy auth-user foreign keys with Neon Auth `neon_auth."user"` references.
* Preserved ownership isolation with Neon `auth.uid()`, `authenticated`, and `anonymous` Data API roles.
* Removed the legacy auth trigger from the Neon migration; profile creation remains part of authenticated onboarding.
* Tightened profile privacy from globally readable profiles to self-only access.

#### Migration verification

* Applied the migration twice through the direct, unpooled Neon connection; both passes succeeded.
* Verified 11 application tables all have RLS enabled and 24 policies are installed.
* Verified all user foreign keys target Neon Auth, 15 initial quotes seed idempotently, anonymous users can read only quotes, and unauthenticated writes are rejected.
* Completed the Neon Auth and Data API cutover; the active runtime uses Neon.

### Saturday, 17 October 2026 — 06:53 MYT

#### Backend phase continued

* **2026-10-19 MYT:** Added user-selectable conversation context profiles: Quick (8K), Balanced (16K, default), and Deep (32K). The chat API now enforces the selected application-level working budget across recent conversation, retrieved private context, rolling summary, and answer allowance. Balanced reserves 4.5K recent chat, 2.5K relevant memory/journal context, 1K summary, 1.2K system/safety reserve, and 2K response allowance. `neon_migrations/002_add_context_profile.sql` was applied and schema-verified on the Neon production branch.
* **2026-10-19 MYT:** Reworked chat history into a collapsible secondary sidebar. On desktop it sits beside the conversation; on mobile it becomes a slide-over. It presents up to 10 compact recent conversations at once and scrolls to older sessions without extending the chat page.
* Added authenticated `/api/memories` CRUD endpoints for future memory-management UI.
* Added RLS-backed `ai_preferences` with `memory_enabled` and `journal_rag_enabled` controls.
* Connected AI preferences to chat retrieval and memory writes.
* Added authenticated `/api/ai/backfill` for bounded, repeatable memory/journal embedding batches.
* Added `get_mood_history` DeepSeek tool with bounded 7–365 day aggregation.
* Added message-count and message-size limits at chat API boundary.
* Added 90-second upstream timeout and browser-disconnect propagation to DeepSeek and embedding calls.
* Added private `no-store` responses for memory, preference, and backfill routes.
* Kept exact duplicate memory writes idempotent.
* Added backend unit tests for memory policy, secret rejection, safety levels, false-positive handling, and retrieval ranking.

#### Backend verification

* `npm run test:backend`: 4/4 passed.
* Targeted backend ESLint: passed.
* TypeScript: passed.
* Next.js production build: passed; new routes detected successfully.
* Protected-route smoke tests: unauthenticated memory, preference, and backfill calls correctly returned `401`.
* Invalid empty chat correctly returned `400`.
* DeepSeek-compatible streaming smoke test passed.

#### Backend work still requiring environment access

* Configure DeepSeek and optional embedding-provider environment variables.
* Confirm signed-in RLS and CRUD behavior against the active Neon production branch.
* Run real DeepSeek evaluations after API key configuration.

UI/UX, offline service-worker outbox, retry/cancel controls, memory settings screens, and clickable journal citations remain deferred to the UI phase.

### Saturday, 17 October 2026 — 06:33 MYT

#### Implemented in code

* Replaced Ollama/OpenRouter chat routing with the official DeepSeek OpenAI-compatible endpoint and default model `deepseek-v4-pro`.
* Added real token streaming from DeepSeek through `/api/chat` into Proxima Chat.
* Kept rolling per-session context summaries: full transcripts remain in Neon while bounded context reaches the LLM.
* Added cross-chat saved memory with explicit save, list, and forget tools.
* Added explicit English/BM intent gates so memory writes require phrases such as “remember”, “store memory”, or “simpan”.
* Added secret-data rejection for passwords, PINs, bank credentials, and API keys.
* Added RLS-protected `user_memories`, `chat_feedback`, and `llm_events` database definitions.
* Added embedding-ready memory retrieval using cosine similarity, lexical relevance, and importance scoring.
* Added lexical retrieval fallback when no embedding provider is configured.
* Added journal RAG with lazy embeddings and `[Journal: title | YYYY-MM-DD]` source citations.
* Added DeepSeek tool calling for memory management and journal search.
* Added separate English/BM distress classifier. Urgent matches bypass generative output and return fixed Malaysian crisis resources.
* Added thumbs-up/down response feedback.
* Added privacy-conscious telemetry for model, latency, token use, status, and safety level. Raw prompts are not logged in `llm_events`.
* Added route-level evaluation cases and `npm run eval:chat`.
* Updated technical architecture for DeepSeek, memory, retrieval, safety, streaming, feedback, and telemetry.

#### Current AI status (2 November 2026)

* Local chat uses FiqStore GLM-5.3-Flash; Qwen embeddings remain a separate provider. The FiqStore production settings and signed-in production `/api/chat` test are still pending.
* After the provider switch, deterministic backend checks passed 36/36, TypeScript passed, and the isolated synthetic-data agent checks passed 4/4.
* Remaining product work includes memory controls, clickable journal citations, cancel/retry controls, PCU review of crisis guidance, production latency/quality monitoring, and completing student mood check-in/consent UI.
* See [`AI_IMPLEMENTATION_TODO.md`](./AI_IMPLEMENTATION_TODO.md) for the current prioritized checklist. Older dated entries above document historical provider states and test results.
