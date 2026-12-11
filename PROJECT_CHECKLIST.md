# JomLuah Project Checklist

> Project memory and active checklist. Updated 11 December 2026 (MYT).
> Keep this document current when a task is completed, blocked, or reprioritised.

## Critical academic deadlines

- [ ] Complete all remaining PSM2 report chapters. Chapters 1–4 are complete; identify and finish the remaining chapters.
- [ ] Review senior PSM2 reports/examples for structure, expected content, formatting, and scope.
- [ ] Complete the report draft for lecturer review this week (8–13 December 2026).
- [ ] Submit the draft to the lecturer for comments this week.
- [ ] Submit the report to Turnitin this week and reduce the similarity index to the required level.
- [ ] Prepare and submit the final PSM2 documents on 15–16 December 2026.

## Presentation

- [ ] Prepare the JomLuah system presentation for the IT team.
- [ ] Presentation: Wednesday, 9 December 2026 at 2:30 PM MYT.
- [ ] Explain what JomLuah does, the student workflow, Companion AI, journaling, memories/RAG, mood tracking, privacy/encryption, counselor portal, and current limitations.
- [ ] Verify the demo path before presenting: landing page → login → mood analysis (`/moodanalysis`) or Companion AI (`/chat`) → journal/memories → counselor/admin overview.

## UI/UX decisions and redesign

- [ ] Review the full UI/UX; it is not finalised yet.
- [ ] Redesign the chat experience first under Companion AI.
- [ ] Decide whether the dashboard should be replaced by or centred around the Companion AI chat experience.
- [ ] Choose and implement the Companion AI avatar/visual identity.
- [ ] Give the AI a proper name and character/personality.
- [ ] Replace the dull mood-writing font with a more attractive handwriting font; verify readability and Malay/Manglish text rendering.
- [ ] Revisit the landing page and chat visual consistency after the chat redesign.

## AI, data, and privacy validation

- [ ] Test client-side chat encryption, unlock, remembered-device behavior, and legacy-history migration.
- [ ] Test for data leaks and cross-user access: chat, journal, memories, embeddings, counselor views, and admin views.
- [ ] Try counselor RAG with uploaded PDF material: implement/verify PDF processing, confirm the AI can read the full document, and test grounded answers and citations.
- [ ] Document what counselor RAG is allowed to access and prevent private student chat/journal leakage.
- [ ] Verify crisis guidance and counselor-facing wording with the appropriate lecturer/UTHM/PCU reviewer.

## Mood and insight logic

- [ ] Fix the weekly Mood Spectrum calculation.
- [ ] Define the daily dominant mood rule clearly.
- [ ] Do not combine multiple dominant moods into one result unless the product decision explicitly requires it.
- [ ] Add tests for ties, missing days, multiple entries per day, and weekly aggregation.

## Known bugs to fix

- [x] Fix login timing: the first single press completes login and reaches Companion AI without requiring a refresh.
- [x] Verify login redirect into Companion AI after authentication.
- [ ] Test login on a fresh browser session and on a returning session with chat encryption enabled.
- [x] Confirm no browser console errors during the deployed UAT walkthrough.

## Current project status reference

- Completed: PSM2 Chapters 1–4.
- Completed locally: core JomLuah app, Companion AI chat, journal, memories/RAG foundation, counselor/admin portals, and client-side chat encryption implementation.
- UAT status: conditional pass for controlled student testing. Chat, Journal, Memories, Mood Analysis, and Idea Board were exercised on desktop and mobile-sized layouts; no horizontal overflow or console errors were observed.
- Still requiring project verification: controlled provider-quality testing, encryption migration, counsellor/admin authorization tests for analytics/report access, clinical review, and isolated RAG/security checks.
- Security status: Next.js 16.5.1 and patched Neon/Better Auth dependencies are pushed; `npm audit --omit=dev` reports 0 vulnerabilities.

## Working rule

Academic submission and presentation tasks take priority this week. Do not treat the product backlog as a reason to delay the PSM2 draft, Turnitin submission, lecturer review, or the 15–16 December submission.
