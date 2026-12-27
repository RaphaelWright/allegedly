# Decisions

## 2026-12-27 · Application foundation

Keep Next.js at the root and add apps/api as an npm workspace to preserve existing build paths, contributor tooling and lockfile. Vercel and Railway are the application deployment targets. Existing marketing Workers scripts remain available. Nest owns persistence and authorisation. WorkOS owns identity. Use private PostgreSQL tables and introduce models with their consumers.

## 2026-12-27 · Neon PostgreSQL

The project owner selected Neon for managed PostgreSQL, superseding the Supabase choice in the original concept PDF. Prisma uses a pooled runtime connection and a direct migration connection to the same Neon branch. The SQL schema and application API require no provider-specific changes. Authentication stays with WorkOS and media with Cloudflare R2.

## 2026-12-27 · Story documents and Quick Spill

One Zod schema in packages/contracts validates documents for Nest and Next.js. Stored documents pass through readStory, which upgrades old schema versions. Quick Spill answers are stored apart from the document, so slides can be rebuilt. Generation is a pure function run by Nest.

Draft writes name the revision they started from and return 409 when it is stale. AssetReference records the receipts a draft uses. Its asset foreign key uses NO ACTION so a receipt in use cannot be deleted while account deletion still cascades.

The editor will use the same document and renderer. Zustand and GSAP are not installed because nothing needs them yet.

## 2026-12-27 · Neon CLI

neon.ts links the project and writes credentials to apps/api/.env, keeping them out of the web app. Prisma reads DATABASE_URL and DATABASE_URL_UNPOOLED, the names Neon uses, so switching branches updates the runtime and migration connections together. This replaces DIRECT_URL. Neon Auth stays off.

## 2026-12-27 · Custom account pages

The owner asked for Allegedly pages in place of the hosted WorkOS pages. WorkOS remains the identity provider, and sessions still use the AuthKit cookie, so the API checks are unchanged.

## 2026-12-27 · Resend for account emails

The owner chose Resend so account emails match the brand and link to our own pages. The REST API is called directly, so there is no new package.

## 2026-12-27 · Publishing before the editor

The owner moved Phase 08 ahead of the Phase 07 editor. Saved votes, reactions and comments follow it.

## 2026-12-27 · Private links and guest images

Only hashes of link tokens and PINs are stored, so a link is shown once and cannot be copied again later. The creator makes a new one instead. Turning a link off is permanent. Unpublishing blocks every link, and publishing again restores the ones still on.

Guest images are streamed through Next.js and Nest rather than given signed R2 URLs. A signed URL keeps working until it expires, even after the link is turned off. This costs server bandwidth and buys immediate revocation. Owners still use signed URLs.

Old StoryVersion rows are kept until the gist or account is deleted. Only the published version's receipts are protected from deletion.

## 2026-12-27 · Votes, reactions and comments

The owner chose to remember a friend's browser for as long as the link works. GuestSession therefore doubles as the participant record, and sessions are kept when a link is turned off because answers belong to them. Clearing cookies or changing device allows a second vote.

Polls and slides exist only in the story document, so there are no Poll or PollOption tables. Votes and reactions are stored against a fingerprint of the poll or slide wording. A republish keeps them where the wording is unchanged, even if slides move. Styling does not count as a change.

Comments are visible only within one link, so separate friend groups do not see each other. Vote and reaction totals cover all links. The creator sees totals without names.
