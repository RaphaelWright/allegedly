# Development progress

## 2026-12-27 · Phases 02–04

- [x] Phase 00. Shared instructions, product specification, API and infrastructure notes, roadmap, decision record and session handoff exist. The product concept PDF includes the approved marketing and Desk references.
- [x] Phase 01 implementation. The public Issue 001 cover, demo, eight template previews and invitation modal exist. Historical browser results are in TESTING.md.
- [x] Foundation implementation. npm workspaces, Nest /v1 API, OpenAPI, Prisma schema and initial migration, WorkOS server routes and shared validation.
- [~] Authentication. Custom account pages, Google, email codes, password reset, sign-out and API user sync are implemented and checked against WorkOS staging. A completed Google sign-in and account deletion remain outstanding.
- [~] Onboarding and Desk. Four onboarding stages, profile persistence, name greeting, layered folders, navigation and owned draft listing. Avatar selection, shared invitations, receipt counts and notifications remain open.
- [~] Gist management. Drafts can be created, listed, renamed, deleted, built and previewed. Publishing works. Slide editing, duplication and archiving are pending.
- [x] WorkOS staging and the Neon development branch are configured locally. R2 works from the server and awaits its CORS rule for browser uploads.
- [ ] Visual editor, social and production readiness. See ROADMAP.md.

Both agents share ownership. The previous design and backend assignments described the initial work split. Check HANDOFF.md before resuming any module.

- [~] Private image receipts. Owner-scoped reservation, processing, metadata stripping, signed reads, search, usage and deletion are wired through the Desk. Receipts can be reused across gists and cannot be deleted while a gist uses them. Browser uploads and audio are outstanding.

## 2026-12-27 · Phases 05–06

- [~] Story engine. Versioned document schema, upgrade path, 9:16 renderer and player. Classified, Hot Off The Press and Dear Diary are implemented. Elements: text, image, sticker, shape, character, reveal (scratch, envelope) and poll. Drawing, audio and frame elements wait for the editor. Auto-advance is in the schema but the player only advances on tap.
- [~] Quick Spill. Eight steps with a save after each, resume, review, deterministic slides and preview. Start from a template and start from scratch are not offered yet. Preview votes are not stored.
- [x] Database migration 202612270003_story_documents. Tested on disposable PostgreSQL and applied to the Neon development branch.
- [x] Checks are recorded in TESTING.md.

## 2026-12-27 · Phase 08

- [x] Publish, republish and unpublish. Friends see a fixed StoryVersion until the creator publishes again.
- [x] Private links at /g/{token} with a name, optional PIN, optional expiry, turn off, copy and native share.
- [x] Guest viewing without an account: sealed envelope, scoped session, story, authorised images and the closing invitation.
- [x] My Gists lists published stories with sharing controls. Drafts lists the rest.
- [x] Generic link previews and no indexing.
- [x] Migration 202612270004_private_sharing. Tested on disposable PostgreSQL and applied to the Neon development branch.
- [ ] Creator approval, removing one guest, saved viewing progress, Shared With Me, and saved votes, reactions and comments.
