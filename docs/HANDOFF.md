# Session handoff

2026-12-27. Phases 05 and 06 have a working first version. A signed-in creator can go from a title through Quick Spill to a private, tap-through preview. Nothing in this repository is committed yet beyond the marketing site.

## Where things are

- Story schema, generator and version upgrades: packages/contracts/story.ts and spill.ts.
- Draft answers and slide generation: apps/api/src/stories.ts. Titles and the draft list stay in workspace.ts.
- Shared renderer and player: src/features/story. Guided flow: src/components/workspace/Spill.tsx. Routes: /desk/gists/:id and /desk/gists/:id/spill.

## Before running locally

Run `npm run build -w @allegedly/contracts`, `npm run generate -w @allegedly/api`, `npm run migrate -w @allegedly/api` and `npm run api:build`, then restart Nest. An API process started before this session lacks the receipt and story routes.

## Blocked on the owner

Neon project lucky-smoke-97599233 is linked and both connections were checked from this machine. Local work uses the non-expiring development branch, which has all three migrations. Production has no tables. Do not migrate it without the owner’s approval.

WorkOS is configured and the custom account pages in src/app/(auth) work against staging. Account emails go through Resend. The owner still needs to set RESEND_API_KEY, turn off the default WorkOS emails and verify a sending domain. See AUTHENTICATION.md. R2 is configured and upload, processing, signed reads and deletion were checked against the real bucket. Its CORS rule was still missing, so browser uploads fail until the owner adds it. See ENVIRONMENT.md.

## Next, in order

1. Phase 07 editor on the existing document: text and element editing, slide order, undo, local recovery. Rebuilding from Quick Spill replaces all slides, so warn before discarding editor changes.
2. Phase 08: StoryVersion snapshots, publishing, invitations and guest sessions. Guests need their own asset access route.
