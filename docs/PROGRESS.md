# Development progress

## 2026-12-27 · Phases 02–04

- [x] Phase 00. Shared instructions, product specification, API and infrastructure notes, roadmap, decision record and session handoff exist. The product concept PDF includes the approved marketing and Desk references.
- [x] Phase 01 implementation. The public Issue 001 cover, demo, eight template previews and invitation modal exist. Historical browser results are in TESTING.md.
- [x] Foundation implementation. npm workspaces, Nest /v1 API, OpenAPI, Prisma schema and initial migration, WorkOS server routes and shared validation.
- [~] Authentication. Custom account pages, Google, email codes, password reset, sign-out and API user sync are implemented and checked against WorkOS staging. A completed Google sign-in remains outstanding.
- [~] Onboarding and Desk. Four onboarding stages, profile persistence, name greeting, layered folders, navigation and owned draft listing. Avatar selection, shared invitations, receipt counts and notifications remain open.
- [~] Gist management. Drafts can be created, listed, renamed, deleted, built and previewed. Publishing works. Slides can be edited. Duplicating and archiving a gist are pending.
- [x] WorkOS staging and the Neon development branch are configured locally. R2 works from the server and from the browser at http://localhost:3000.
- [ ] Rest of the editor and social phases, and production readiness. See ROADMAP.md.

Both agents share ownership. The previous design and backend assignments described the initial work split. Check HANDOFF.md before resuming any module.

- [~] Private image receipts. Owner-scoped reservation, processing, metadata stripping, signed reads, search, usage and deletion are wired through the Desk. Receipts can be reused across gists and cannot be deleted while a gist uses them. Voice notes joined the vault in Phase 07.

## 2026-12-27 · Phases 05–06

- [~] Story engine. Versioned document schema, upgrade path, 9:16 renderer and player. Classified, Hot Off The Press and Dear Diary are implemented. Elements: text, image, sticker, shape, character, reveal (scratch, envelope) and poll. Audio came with the editor. Drawing and frame elements are still to come. Auto-advance is in the schema but the player only advances on tap.
- [~] Quick Spill, since replaced by the gistboard. Eight steps with a save after each, resume, review, deterministic slides and preview. Start from a template and start from scratch are not offered yet. Preview votes are not stored.
- [x] Database migration 202612270003_story_documents. Tested on disposable PostgreSQL and applied to the Neon development branch.
- [x] Checks are recorded in TESTING.md.

## 2026-12-27 · Phase 08

- [x] Publish, republish and unpublish. Friends see a fixed StoryVersion until the creator publishes again.
- [x] Private links at /g/{token} with a name, optional PIN, optional expiry, turn off, copy and native share.
- [x] Guest viewing without an account: sealed envelope, scoped session, story, authorised images and the closing invitation.
- [x] My Gists lists published stories with sharing controls. Drafts lists the rest.
- [x] Generic link previews and no indexing.
- [x] Migration 202612270004_private_sharing. Tested on disposable PostgreSQL and applied to the Neon development branch.
- [x] Saved viewing progress and Shared With Me. See the last section.

## 2026-12-27 · Phase 09, first part

- [x] Saved votes, one per browser and changeable. Totals show after voting.
- [x] Nine branded reaction stickers per slide.
- [x] Comments at the end of the story, shared within one link. Authors delete their own and the creator deletes any.
- [x] Creator results page with vote totals, reactions by slide and comments.
- [x] Migration 202612270005_social. Tested on disposable PostgreSQL and applied to the Neon development branch.
- [ ] Inbox notifications, live updates, replies, predictions, reporting and blocking.

## 2026-12-27 · Phase 07, first part

- [x] Slide editor for every element type: move, resize, rotate, pinch, snapping, layers, copy, delete, and settings for text, colour, lettering, polls and reveals. Buttons and keys cover each gesture.
- [x] Add, copy, reorder, recolour and delete slides. Add images from the vault or upload new ones.
- [x] Undo and redo, autosave, offline recovery on the same device, and a choice between versions when two tabs disagree.
- [x] Quick Spill asks before replacing slides edited by hand.
- [x] Stamp and burst lettering scales with the sticker in every view.
- [x] Migration 202612270006_editor. Tested on disposable PostgreSQL and applied to the Neon development branch.
- [x] Permanent crop and cover for receipts. It replaces the image in every gist and published story and deletes the original file. Migration 202612270007_receipt_edits, tested on disposable PostgreSQL and applied to the Neon development branch.
- [x] Voice notes up to two minutes. Record or choose a file, listen back, place it on a slide, and add a title and written version. They also live in the Receipts vault. No migration.
- [ ] Person card and poll lettering has a fixed size.

## 2026-12-27 · Test hosting

- [x] API live on Railway in US East, using development data. Settings are in .railway/railway.ts, with the railway package added for it.
- [x] Checked from outside: health, hidden API docs, refused signed-out requests, a database lookup, and no secrets in the service log.
- [ ] A signed-in request, an upload and a voice note on Railway.
- [x] Production API on Railway with the Neon production branch (migrations 1 to 7) and WorkOS production.
- [x] A separate production R2 bucket, set up by the owner on 2026-12-29.
- [x] Web app live on Cloudflare Workers. Backend calls no longer use a redirect option that Workers rejects.

## 2026-12-27 · Gistboard

- [x] A timeline replaces the eight Quick Spill steps. Tap any dot to add text, one picture, a voice note, people, a plot twist or a vote. Move, remove and undo.
- [x] Pictures and voice notes show on the board. Saves by itself, retries offline and refuses to overwrite another tab.
- [x] Old drafts open as a board. No migration.
- [ ] Dragging to reorder, and recovery of unsaved board changes after closing the tab offline.

## 2026-12-27 · Guest controls

- [x] Guest list on every link, with names when guests gave one.
- [x] Remove one guest with everything they left, and let them back in.
- [x] Approval per link: new guests give a name and wait. The Desk shows how many are waiting.
- [x] Reactions and comments can be switched off per link, before or after sending it.
- [x] Migration 202612270008_guest_controls. Tested on disposable PostgreSQL and applied to Neon development and production.
- [ ] Reporting a story and blocking someone. Both need a person who reads reports.

## 2026-12-27 · Inbox

- [x] The Inbox lists new comments, votes, stickers and waiting guests by gist, with the latest comment.
- [x] Count on the bell and the Inbox tab. Opening a gist's results, or Mark all as read, clears it. Waiting guests stay until answered.
- [x] Migration 202612270009_inbox. Tested on disposable PostgreSQL and applied to Neon development and production.
- [ ] Counts update when a page loads, not live. No email or push notifications.

## 2026-12-27 · Shared With Me and saved place

- [x] A story reopens on the slide where the guest stopped, with Start over. No account needed.
- [x] Signed-in friends can keep a story from its last page. It opens from the Desk on any device, with stickers, votes and comments.
- [x] Stories leave the folder when their link closes or the guest is removed.
- [x] Migration 202612270010_shared. Tested on disposable PostgreSQL and applied to Neon development and production.
- [ ] Signing in from a friend's link does not lead back to the story yet.

## 2026-12-27 · Live updates

- [x] Comments, votes and stickers appear on open stories, the results page and the Inbox without reloading.
- [x] Waiting guests show up at once, and are let in at once.
- [x] An open story closes when its guest is removed, its link goes off or it is unpublished. A republish offers the new version.
- [x] Pages check on a timer when sockets are blocked: 8 seconds while waiting, 30 on a story, 60 for creators.
- [ ] Works with one API replica only. No database change.

## 2026-12-27 · Replies

- [x] Friends reply to comments on their link, and creators reply from the results page as The storyteller.
- [x] Replies appear live and count as news in the creator's Inbox. Deleting a comment deletes its replies.
- [x] Migration 202612270011_replies. Tested on disposable PostgreSQL and applied to Neon development and production.
- [ ] Friends are not told about a reply unless the story is open.

## 2026-12-27 · Tabs open their own screens

- [x] Gists, + Spill, Inbox and Profile are pages of their own, and so are the Drafts, Shared With Me and Receipts folders. The Desk keeps the greeting, folders and three recent drafts.
- [x] The header and bottom tabs stay in place between them. Old /desk?folder= addresses redirect.
- [x] Checked in Chrome at 320, 390 and 1280px with made-up data. No migration.
- [ ] Not yet tried with a signed-in account or on a phone.

## 2026-12-27 · Drawing and screenshot markup

- [x] Draw in the slide editor with a pen, highlighter, circle or arrow, in six colours and three widths. Open it from the toolbar or from a receipt's Draw on it.
- [x] Undo goes stroke by stroke. A finished drawing moves, turns, scales, recolours and deletes like other items, and can be described for screen readers.
- [x] Keyboard users can add a circle or arrow in the middle and arrange it with the buttons.
- [x] No migration and no new endpoint. Drawings are part of the story document.
- [ ] A drawing does not follow a receipt that is moved or cropped afterwards.
- [ ] Not tried with a real finger or stylus.

## 2026-12-27 · Start from scratch

- [x] + Spill offers Help me tell it, which opens the gistboard, or Start from scratch, which asks for a look and opens the slide editor.
- [x] A gist from scratch has a titled cover and one empty slide, made in the same request as the draft.
- [x] It counts as edited by hand, so the gistboard asks before replacing its slides. No migration.

## 2026-12-27 · Animations and transitions

- [x] Choose how each item arrives (just there, rise, drop or stamp) and how each slide arrives (cut, fade or slide in). Picking one plays it in the editor, and Play it repeats it.
- [x] Motion can be turned off for the whole story. The editor says so when this device is set to reduce motion.
- [x] Inbox headings no longer skip a level.
- [x] No migration and no API change. Stories already stored these settings.
- [ ] Rebuilding slides from the gistboard brings the template's motion back.

## 2026-12-27 · Account deletion

- [x] Profile has Delete my account. It lists what goes and asks for the username.
- [x] Gists, links, answers, receipts and the sign-in are deleted. Open stories and other signed-in devices close by themselves.
- [x] Files and sign-ins that cannot be deleted at once are finished later.
- [x] Migration 202612270012_close_account. Tested on disposable PostgreSQL and applied to Neon development and production.
- [ ] Not yet tried against real WorkOS or R2. No confirmation email is sent.

## 2026-12-27 · Privacy, terms and age

- [x] Plain-language /privacy and /terms pages, written from the code. Linked from the front page, sign-up and every private link.
- [x] New accounts confirm they are 18 or over and accept the terms. The time is stored.
- [x] Private links have Report this story, which leads to the contact address.
- [x] The front page and its questions describe what exists instead of what was planned.
- [x] No page can be framed by another site.
- [x] Migration 202612270013_agreement. Tested on disposable PostgreSQL and applied to Neon development and production.
- [ ] Both pages need a qualified review. The terms do not name a country yet.

## 2026-12-27 · Detective Mode

- [x] Case boards with notes, pictures, voice notes and people, each marked as seen, heard or a hunch, with an optional date and time.
- [x] Strings between clues with a reason. Move clues by finger, mouse or arrow keys. A timeline lists the same clues in order.
- [x] Up to 12 people share a board and a chat, live. Any message can be pinned. They join by invite with an account, even one made on the way.
- [x] The lead picks clues and a look, and the case becomes a gistboard to edit and publish as usual.
- [x] The privacy page and the delete-account warning cover cases.
- [x] Migration 202612270014_cases. Tested on disposable PostgreSQL and applied to Neon development and production.
- [ ] Reporting still covers stories only. People outside a case cannot see or report it.
- [ ] Not tried on a physical phone, with real WorkOS sign-in or with real R2 copies.

## 2026-12-27 · Detective Mode on the front page

- [x] A section with a made-up case. Each tap ties a string, and the last one solves it. Component: src/features/CaseDemo.tsx.
- [x] Linked from the mobile contents page and the footer. The questions explain it and say that joining a case needs an account.

## 2026-12-27 · Reporting and the admin panel

- [x] Report this story opens a form on every private link and kept story. It needs no account or PIN, and an email tells the owner.
- [x] The allegedly-admin panel: site numbers, reports, stories, accounts and a log.
- [x] Stories open only with a recorded reason. They can be taken down and put back.
- [x] Accounts can be suspended and let back in. A suspended person sees why and can still delete the account.
- [x] The creator sees that a story was taken down and why, never that it was reported.
- [x] /privacy and /terms describe all of this.
- [x] Migration 202612270015_moderation. Tested on disposable PostgreSQL and applied to Neon development and production.
- [ ] Not tried with real WorkOS sign-in, R2 or Resend.
- [ ] Nobody is emailed when their story is taken down or their account is suspended.
- [ ] Detective cases cannot be reported. Guests cannot be blocked across stories.

## 2026-12-28 · Installable app and push notifications

- [x] The site installs as an app and opens on the Desk. Profile has Install the app, or the Home Screen steps on an iPhone. Offline pages say so.
- [x] Notifications for new comments, first votes, guests at the door, replies to a friend who kept the story, and case clues and messages. Turned on per browser from Profile or the Inbox, and off by signing out.
- [x] They never show titles, names or what was written.
- [x] /privacy covers the browser's address and the companies that deliver notifications.
- [x] Migration 202612280001_push, tested on disposable PostgreSQL. Applied to Neon development and production.
- [ ] Needs VAPID keys on Railway. Until then the option is hidden. See DEPLOYMENT.md.
- [ ] Not tried on a physical phone, in Safari or Firefox, or on the Cloudflare build.
- [ ] Friends without an account cannot get notifications.
- [x] Added editorial photos of receipts, a reader’s reaction and a private invitation to the homepage, template previews, account screens and Desk. Checked the homepage at 390px and 1440px. Typecheck passed. Lint reported one existing navigation warning.

- [x] Updated the cast and phones across editorial imagery and rebuilt the interactive demo around Table Six. Checked both chat screenshots, audio playback, voting, tap-to-reveal, restart and closing in Chrome at 390px and 1440px.

- [x] Replaced Table Six with the 13-chapter fictional story Nobody Was Playing Poker. Chat screenshots and the birthday photo appear directly in the story. Verified every chapter, the audio, back navigation and restart at 390px and 1440px in Chrome.
- [x] Added a text-only cast list to the opening chapter and verified the names and roles on mobile and desktop.

## Story templates

- All eight original designs and the new Trotro Diaries and Wedding Programme formats support story generation, blank editor drafts and editable three-part outlines.
- Verified all ten public previews at 390px and 1440px. Checked draft creation through WorkspaceService with an in-memory database substitute and validated the resulting stories against the shared schema.

## Loading and reload recovery

- Added pending states to account navigation, Desk navigation and form actions, publishing, private links, receipt previews and invitation checks.
- The public deck remembers a template by name. Each gistboard keeps its unsent edits in tab storage, checks the server revision before retrying, and clears the copy after a successful save.
- Verified the template preference in Chrome. Exercised delayed submissions, media failure and retry, and gistboard reload and reconnect with simulated services. Checked concurrent revisions and unavailable storage in isolation.

## 2026-12-28 · Profile page

- [x] Profile opens with a staff card and links to gists, drafts and receipts with their counts. Component: src/components/workspace/PersonnelFile.tsx. Sign out and account deletion sit together at the bottom.
- Checked the components with sample data at 320px, 390px and 900px in Chrome. Typecheck and lint passed. Not checked with a signed-in account.
- [x] The bottom tabs hide while an on-screen keyboard is open, so they no longer drift up the page. Checked with a simulated keyboard, not on a physical phone.

## 2026-12-28 · Receipts shown as pictures

- [x] Receipts and the pickers in the gistboard, slide editor and case boards show thumbnails instead of file names. Component: src/components/workspace/ReceiptThumb.tsx.
- [x] New endpoint GET /v1/receipts/:id/small, for the owner only. Deploy the API before the web app, or pictures fall back to their names.
- [x] Pictures added in the slide editor are described as "Picture", not by file name. Existing slides keep their old description.
- Typecheck and lint passed. Checked the owner rule with an in-memory database, and the layout at 390px in Chrome with sample pictures. The API test suite was not run because no disposable PostgreSQL was available. Not checked with a signed-in account or real R2.

## 2026-12-29 · Connecting pins on a case board

- [x] Tap one pin, then another, to tie a string. Before, a string could only be started from inside a clue. Dragging a pin still moves it.
- Checked with real mouse and touch input in Chrome against a sample case. Not checked on a physical phone.
- [x] Voice notes play from a button on their card. The sound is fetched whole first, on the board and inside the clue, so it does not depend on range requests.

## 2026-12-29 · Profile pictures

- [x] Add, change or remove a photo on Profile. It shows on the staff card and in the header, to its owner only. Photos are cropped square on the device, then checked and stripped of hidden details by the API (apps/api/src/avatar.ts).
- [x] Replaced and removed photos, and those of deleted accounts, are deleted from storage through Leftover. /privacy mentions the photo.
- [x] All 123 API tests passed on a disposable PostgreSQL, including the receipt thumbnail check. Upload checked in Chrome with a stand-in server.
- [x] Migration 202612290001_avatar. Tested on disposable PostgreSQL and applied to Neon development and production.
- [ ] Not tried with real sign-in, R2 or a physical phone.

## 2026-12-29 · Viewing links for case boards

- [x] The lead can share a case board with a link that only lets people look. No account needed. Viewers see the board and timeline, live, with pictures and voice notes. Route: /b/:token. Component: src/features/cases/BoardView.tsx.
- [x] The chat and names are never sent. The whole squad sees when a link is on, and the lead can replace it or turn it off at once.
- [x] The privacy page, the join page and the front page questions describe it.
- [x] The lead sees how many times the link was opened, live. Previews and reloads are not counted, and nobody is identified.
- [x] All 126 API tests, typecheck, lint and the production build passed. See TESTING.md for the browser checks.
- [x] Migration 202612290003_board_views. Tested on disposable PostgreSQL and applied to Neon development and production.
- [x] Migration 202612290002_board_links. Tested on disposable PostgreSQL and applied to Neon development and production.
- [ ] Report this board opens an email. The admin panel cannot look up or take down a board, only suspend the account.
- [ ] Not tried with real sign-in, real R2, Safari or a physical phone.

## 2026-12-29 · Up to ten pictures at once

- [x] Receipts, the gistboard, case boards and the editor take up to ten pictures at a time, with a progress bar. Component: src/components/workspace/PictureUpload.tsx. Sending: uploadReceipts in upload.ts, two files at a time.
- [x] One picture failing does not stop the others. The message names the ones that did not go through.
- [x] On the gistboard each picture becomes a moment, in the order chosen. On a case board they are pinned together after a confirmation, without details. In the editor they are filed, then one is picked for the slide.
- [x] Typecheck, lint, the production build and browser checks passed. See TESTING.md. No API or database changes.
- [ ] Not tried with real sign-in, real R2, Safari or a physical phone.

## 2026-12-29 · Pinch to zoom a case board

- [x] Two fingers zoom and move the corkboard, from the whole width up to 1.6 times, for the squad and on viewing links. One finger still scrolls. The zoom buttons stay and gained a closer step. Code: src/features/cases/Corkboard.tsx.
- [x] The zoom buttons no longer cover the bar at the bottom of the screen.
- [ ] Checked with simulated touch in Chrome. Not tried in Safari or on a physical phone.

## 2026-12-29 · Limits, reports and upload cleanup

- [x] Request limits per account and visitor, limits on new guests per link, 500 gists per account, a queue for image and voice work, and thumbnails kept in memory. Code: apps/api/src/limits.ts.
- [x] Urgent reports are always filed. One visitor can report a story five times a day.
- [x] Refused and unfinished uploads are deleted from storage.
- [x] WorkOS now gets the visitor address Cloudflare vouches for, not one a visitor can make up. Code: src/lib/visitor.ts.
- [x] All 140 API tests passed on a disposable PostgreSQL, with typecheck, lint and the production build. The limits were also checked over HTTP against a local API. No database changes.
- [ ] WEB_KEY is not set anywhere yet. Not tried on Cloudflare, Railway or real R2.
- [ ] Live connections have no limit per visitor.

## 2026-12-29 · Marked copies and leak reports

- [x] A link can mark each guest's copy with their name and a code. On for new links, off for existing ones, changeable at any time, and live in open stories. Code: src/features/guest/Watermark.tsx, enter in guests.ts.
- [x] Creators see each guest's code on the sharing page and can report a leak there, also after unpublishing. Code: ReportLeak.tsx, reportLeak in sharing.ts.
- [x] The admin panel shows where the copy was, whose code it carried, and their account if there is one. Changed in the allegedly-admin repository.
- [x] /privacy describes both.
- [x] All 143 API tests, typecheck and lint passed. See TESTING.md for the browser checks.
- [ ] Migration 202612290004_leaks is tested on disposable PostgreSQL only. Apply it to Neon development and production before pushing.
- [x] /terms bans passing on copies of a private story without permission, except to report it, get help or advice, or where the law allows or requires it. Added at the owner's request.
- [ ] Tell people with an account about the new rule before it takes effect, as /terms promises.
- [ ] Pictures saved on their own carry no mark.
- [ ] Not tried with real sign-in, Safari or a physical phone.

## 2026-12-29 · Office gist on the landing page

- [x] A section after the templates invites people to develop an ongoing office story on Allegedly, with a fictional memo. It promises only what works today: editing, publishing again and keeping the same link. Code: Office in src/app/page.tsx.
