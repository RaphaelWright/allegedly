# Session handoff

2026-12-27. A signed-in creator can go from a title through Quick Spill to a preview, publish it, and send private links that friends open without an account. Work happens on the local branch creator-workspace. main and GitHub hold everything up to Quick Spill.

## Where things are

- Story schema, generator and version upgrades: packages/contracts/story.ts and spill.ts.
- Draft answers and slide generation: apps/api/src/stories.ts. Titles and the draft list stay in workspace.ts.
- Publishing and links: apps/api/src/sharing.ts. Guest access: guests.ts. Token and PIN hashing: secrets.ts. Web: Share.tsx, share-actions.ts, src/app/g and src/features/guest.
- Shared renderer and player: src/features/story. Guided flow: src/components/workspace/Spill.tsx. Routes: /desk/gists/:id and /desk/gists/:id/spill.

## Before running locally

Run `npm run build -w @allegedly/contracts`, `npm run generate -w @allegedly/api`, `npm run migrate -w @allegedly/api` and `npm run api:build`, then restart Nest. An API process started before a build lacks its new routes.

## Blocked on the owner

Neon project lucky-smoke-97599233 is linked and both connections were checked from this machine. Local work uses the non-expiring development branch, which has all four migrations. Production has no tables. Do not migrate it without the owner’s approval.

WorkOS is configured and the custom account pages in src/app/(auth) work against staging. Account emails go through Resend. The owner still needs to set RESEND_API_KEY, turn off the default WorkOS emails and verify a sending domain. See AUTHENTICATION.md. R2 is configured and upload, processing, signed reads and deletion were checked against the real bucket. Its CORS rule allows uploads from http://localhost:3000, and browser uploads were checked. Add the production origin before launch. See ENVIRONMENT.md.

## Next, in order

The owner chose publishing before the editor.

1. Social basics on published stories: saved votes, reactions and comments. Attach them to the guest session or invitation, and to a StoryVersion, because slides change on republish. Guest sessions last 12 hours, so decide first how a returning guest is recognised.
2. Phase 07 editor on the existing document: text and element editing, slide order, undo, local recovery. Rebuilding from Quick Spill replaces all slides, so warn before discarding editor changes.
3. Phase 08 leftovers: creator approval, removing one guest, saved viewing progress and Shared With Me.
