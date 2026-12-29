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
- Choosing and uploading pictures, up to ten at once: PictureUpload.tsx and upload.ts in src/components/workspace.
- Voice notes: recording and conversion in src/components/workspace/VoiceRecorder.tsx and voice.ts, encoding in apps/api/src/voice.ts, playback in src/features/story/VoiceNote.tsx.
- Detective Mode: packages/contracts/cases.ts, apps/api/src/cases.ts, copy() and thumbnail() in receipts.ts, src/features/cases, src/app/desk/case-actions.ts, /desk/cases, /desk/cases/:id and /desk/join/:token. An invite is held through sign-in by src/lib/case-invite.ts. Viewing links: BoardController in cases.ts, src/lib/board.ts, /b/:token, and BoardView and ShareBoard in src/features/cases.
- Reports and moderation: packages/contracts/moderation.ts, report in guests.ts, apps/api/src/admin.ts and evidence.ts, /g/:token/report, /suspended, and the allegedly-admin repository.
- Marked copies and leaks: src/features/guest/Watermark.tsx, guestCode and leakInput in moderation.ts, reportLeak in sharing.ts, ReportLeak.tsx, and the report page in allegedly-admin.
- App install and notifications: apps/api/src/push.ts, src/app/manifest.ts, public/sw.js, /desk/push, and Pwa, Alerts, SignOut, push.ts and install.ts in src/components/workspace.
- Shared renderer and player: src/features/story. Gistboard: src/features/gistboard, saved in Gist.brief. Routes: /desk/gists/:id and /desk/gists/:id/spill.

## Before running locally

Run `npm run build -w @allegedly/contracts`, `npm run generate -w @allegedly/api`, `npm run migrate -w @allegedly/api` and `npm run api:build`, then restart Nest. An API process started before a build lacks its new routes.

## Blocked on the owner

Neon project lucky-smoke-97599233 is linked and both connections were checked from this machine. Local work uses the non-expiring development branch, which has all nineteen migrations. Production has the same nineteen and holds real accounts. Apply new migrations there before pushing code that needs them, and never migrate it without the owner’s approval.

WorkOS is configured and the custom account pages in src/app/(auth) work against staging. Account emails go through Resend. The owner still needs to set RESEND_API_KEY, turn off the default WorkOS emails and verify a sending domain. See AUTHENTICATION.md. R2 is configured and upload, processing, signed reads and deletion were checked against the real bucket. Its CORS rule allows uploads from http://localhost:3000, and browser uploads were checked. That is the development bucket. Production has its own. See ENVIRONMENT.md.

Migration 202612290004_leaks is on neither branch yet. It must reach production before the code that needs it is pushed.

## Test deployment

The API is live on Railway and the web app on Cloudflare. Production has its own database and WorkOS environment, and its own R2 bucket since 2026-12-29. The owner reports that storage works on the live site. See DEPLOYMENT.md.

## Next, in order

1. Launch readiness: error monitoring, speed and accessibility. Gestures, drawing and microphone recording still need physical phones, iPhones above all.
2. The admin panel, see below. The owner dropped predictions, see DECISIONS.md.

## Before the admin panel works anywhere but locally

The code is on main and both Neon branches have its migration. The panel is at https://allegedly-admin.0xt00thlesss.workers.dev, but nobody can sign in until this is done:

1. Build the panel with NEXT_PUBLIC_WORKOS_REDIRECT_URI set to its own /callback address, and give it the production WorkOS client ID, API key and API_BASE_URL.
2. Set ADMIN_SUBJECTS on both Railway environments. The panel shows people their ID when it turns them away.
3. In WorkOS, add the panel's /callback address and check that hosted sign-in works. The panel uses the hosted page, not ours.
4. Set ADMIN_URL on the web app.
5. Verify a domain in Resend, or report emails only reach the Resend account's own address.

Still open: blocking a guest from all of a creator's stories, and reporting a detective case.

## Waiting on the owner

- WEB_KEY on Cloudflare, then on both Railway environments, or limits per visitor stay off. See ENVIRONMENT.md.
- VAPID keys on both Railway environments, or notifications stay hidden. See DEPLOYMENT.md.
- A phone test of installing and notifications, iPhones above all.
- The country Allegedly Inc. is based in, and that the name matches its registration.
- A qualified review of /privacy and /terms before inviting people.
- Confirming that the production bucket has the lifecycle rule for incoming/, and that the development R2 token cannot reach that bucket.
- One real account deletion with a spare account.
- A phone test of the live site, drawing and voice notes above all.

## Editorial photography

The cover, social card and email header use the updated smartphone portrait. The 13-chapter Poker Night demo in src/features/Story.tsx uses public/assets/demo for its two fictional chats, birthday recording and photo. The recording plays on demand and includes a written description.

The opener lists the names and roles of Ama, Esi, Kwame and Kojo.

## Story templates

The homepage deck, draft form and gistboard use the ten-template catalog in packages/contracts/templates.ts. Each entry has a worked example and three editable headings. New drafts accept an outline for a guided board or a template for a blank editor document. Rebuild the shared contracts before starting Nest and Next.

## Loading and reload recovery

Workspace server-action forms use SubmitButton for pending feedback. Gistboard recovery is per draft and tab, and the existing server revision remains authoritative. The separate slide editor continues to use IndexedDB. Only the public template name is kept in localStorage.

The public cover pairs a chrome heart with its spark. The homepage group-chat section uses a pencil circle and paperclip, and the invitation illustration carries a postage stamp. These details live in Cover.tsx, app/page.tsx and globals.css. Type checking and lint passed.
