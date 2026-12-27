# Session handoff

2026-12-27. A signed-in creator can go from a title through the gistboard to a preview, publish it, and send private links that friends open without an account. Friends can vote, react and comment, and the creator reads the results. The creator can also edit every slide by hand. Work happens on main, and every push deploys production.

## Where things are

- Desk, tabs and folders: one page each in src/app/desk/(tabs), sharing layout.tsx and src/components/workspace/StationNav.tsx.
- Story schema, generator and version upgrades: packages/contracts/story.ts and spill.ts.
- Draft answers and slide generation: apps/api/src/stories.ts. Titles and the draft list stay in workspace.ts.
- Publishing and links: apps/api/src/sharing.ts. Guest access: guests.ts. Token and PIN hashing: secrets.ts. Web: Share.tsx, share-actions.ts, src/app/g and src/features/guest.
- Guest approval, removal and per-link rules: changeLink and changeGuest in sharing.ts, refusals in guests.ts, src/components/workspace/Guests.tsx and Invitation.tsx.
- Votes, reactions, comments and replies: apps/api/src/social.ts. Web: GuestStory.tsx, Stickers.tsx, Comments.tsx, src/components/workspace/Reply.tsx and /desk/gists/:id/responses.
- Inbox: apps/api/src/inbox.ts and src/components/workspace/Inbox.tsx.
- Saved place and Shared With Me: progress in social.ts, keep and Kept in guests.ts, apps/api/src/shared.ts, src/components/workspace/Shared.tsx and src/app/desk/shared.
- Live updates: apps/api/src/live.ts, src/features/live.ts, src/lib/live.ts and src/components/workspace/Live.tsx.
- Slide editor: src/features/editor at /desk/gists/:id/edit. Pure edit functions: packages/contracts/edit.ts. Saving: saver.ts, with unsaved edits kept in IndexedDB by recovery.ts.
- Starting a gist: src/app/desk/(tabs)/spill/page.tsx, create in workspace.ts and blankStory in spill.ts.
- Account deletion: apps/api/src/account.ts, enrol in workspace.ts, DeleteAccount.tsx, endSignIn in auth-flow.ts, /auth/leave and /goodbye.
- Motion: src/features/editor/Motion.tsx, play in the editor store, and the entrances in story.css.
- Drawing: src/features/editor/Draw.tsx, packages/contracts/draw.ts and src/features/story/Drawing.tsx.
- Permanent crop and cover: edit() in apps/api/src/receipts.ts and src/components/workspace/MarkReceipt.tsx, opened from the editor, Receipts and the gistboard.
- Voice notes: recording and conversion in src/components/workspace/VoiceRecorder.tsx and voice.ts, encoding in apps/api/src/voice.ts, playback in src/features/story/VoiceNote.tsx.
- Detective Mode: packages/contracts/cases.ts, apps/api/src/cases.ts, copy() and thumbnail() in receipts.ts, src/features/cases, src/app/desk/case-actions.ts, /desk/cases, /desk/cases/:id and /desk/join/:token. An invite is held through sign-in by src/lib/case-invite.ts.
- Shared renderer and player: src/features/story. Gistboard: src/features/gistboard, saved in Gist.brief. Routes: /desk/gists/:id and /desk/gists/:id/spill.

## Before running locally

Run `npm run build -w @allegedly/contracts`, `npm run generate -w @allegedly/api`, `npm run migrate -w @allegedly/api` and `npm run api:build`, then restart Nest. An API process started before a build lacks its new routes.

## Blocked on the owner

Neon project lucky-smoke-97599233 is linked and both connections were checked from this machine. Local work uses the non-expiring development branch, which has all fourteen migrations. Production has the same fourteen and holds real accounts. Apply new migrations there before pushing code that needs them, and never migrate it without the owner’s approval.

WorkOS is configured and the custom account pages in src/app/(auth) work against staging. Account emails go through Resend. The owner still needs to set RESEND_API_KEY, turn off the default WorkOS emails and verify a sending domain. See AUTHENTICATION.md. R2 is configured and upload, processing, signed reads and deletion were checked against the real bucket. Its CORS rule allows uploads from http://localhost:3000, and browser uploads were checked. Add the production origin before launch. See ENVIRONMENT.md.

## Test deployment

The API is live on Railway and the web app on Cloudflare. Production has its own database and WorkOS environment, and still shares the R2 bucket with development. Not yet tried there: signing in, an upload or a voice note. See DEPLOYMENT.md.

## Next, in order

1. Launch readiness: error monitoring, speed and accessibility. Gestures, drawing and microphone recording still need physical phones, iPhones above all.
2. Reporting and blocking, see Pending below. The owner dropped predictions, see DECISIONS.md.

## Pending: reporting and blocking

The owner put this on hold on 2026-12-27. Do not start it until they ask. Until then, Report this story leads to /terms#report and the contact address in src/app/(legal)/legal.ts, and there is no tool for taking a story down.

Proposed scope, not yet approved:

- A report form on every private story: a reason, details and an optional email address for a reply. No account needed.
- An email to the owner for each report, with the reason and none of the story.
- A reports page for the owner only: view the reported story, dismiss the report, take the story down or suspend the account. Record each action.
- Tell the creator when a story is taken down, never who reported it.
- Blocking a guest from all of a creator's stories, by browser or account. Another browser gets around it, so say so.

Needed first:

- Which account may open the reports page.
- EMAIL_FROM on a domain verified in Resend, or the report emails will not arrive.
- A database migration, with the owner's approval for production.

When it ships, update /privacy and /terms, which describe reporting by email.

## Waiting on the owner

- The country Allegedly Inc. is based in, and that the name matches its registration.
- A qualified review of /privacy and /terms before inviting people.
- The R2 lifecycle rule for incoming/.
- One real account deletion with a spare account.
- A phone test of the live site, drawing and voice notes above all.
