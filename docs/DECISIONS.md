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

## 2026-12-27 · Slide editor

Edits are pure functions in the contracts package, and the API validates the whole document on every save. Zustand holds editor state, as the approved stack specifies.

A save names the revision it was based on. When another tab or device saved first, the creator picks one version. Merging was left out because it could combine two slides in ways nobody chose.

Unsaved edits are stored in IndexedDB without encryption and removed once the API has them. Anyone using that browser profile could read them.

Gist.edited records that slides were changed by hand, so Quick Spill can ask before replacing them. The API does not enforce this.

## 2026-12-27 · Permanent crop and cover

Covering or cropping replaces the image behind the receipt instead of making a copy. Every gist and published story changes at once, because a copy would leave the uncovered image on links friends already have. This is the one exception to published versions staying fixed.

There is no undo and no kept original. Cropping works the same way, so cropped-out details are gone too.

If storage refuses to delete the original, Asset.staleKey keeps its key. No route serves that file. Deletion is retried when the owner loads receipts, and the creator is told.

## 2026-12-27 · Voice notes

Phones record in different formats, and some browsers cannot play the others'. The browser converts every recording to 16 kHz mono WAV, and the API encodes that as 40 kbit/s MP3. Two minutes come to about 600 KB. Only the sound is carried over, so file metadata is dropped.

@breezystack/lamejs does the encoding, because Node has no audio encoder and the alternative was shipping an ffmpeg binary. It is LGPL-3.0, runs only on the server and is used unmodified.

Voice notes share the Asset table and vault limits with images. They never play by themselves. The written version is optional, and the creator types it.

The guest route /images/:id became /media/:id, because it now serves both.

## 2026-12-27 · Gistboard replaces the Quick Spill steps

The owner asked for a timeline, because a fixed set of steps and one batch of screenshots lost the order of the story. A board is an ordered list of up to 40 moments: text, picture, voice note, people, plot twist or vote. Each can say when it happened. Guides only suggest.

The board is stored in Gist.brief, so there is no migration. readBoard turns old answers into moments when they are read. Unfinished moments are saved but get no slide. The API refuses to build an empty board or more than 60 slides.

## 2026-12-27 · Guest controls

Approval, reactions and comments are settings on a link, because each link is already its own audience. Turning approval on spares guests already inside. Turning it off lets in everyone waiting. Switching comments off hides them without deleting them.

Removal keeps the session row and marks it, because deleting it would let the same browser return as new. No device fingerprinting is used to recognise people across browsers.

Waiting guests ask again every 8 seconds while their tab is visible. Live updates can replace this later.

Reporting and blocking are left out until someone is named to read reports and there is a way to act on them. A form that nobody reads would be a false promise.

## 2026-12-27 · Inbox without a Notification table

What is new is counted from the answers themselves, compared with Gist.seenAt. Deleted comments and removed guests drop out by themselves, and a busy gist is one entry instead of hundreds. PollVote and Reaction gained createdAt for this. Add the planned Notification table when something needs to notify a person about more than their own gists.

Pages send back the moment they were loaded when marking as read, so answers that arrive while the creator is reading stay unread. Votes and stickers stay anonymous in the Inbox.

## 2026-12-27 · Keeping a shared story

Keeping is a button, never automatic, because it ties an account to an anonymous guest. Creators are told neither who kept a story nor how far anyone read.

Link tokens are stored only as hashes, so the Desk cannot rebuild a link. A kept story opens with its guest session ID and the account that kept it. The session stays the same guest, so removal, approval and link rules apply unchanged.

The saved place is the slide's content fingerprint, like votes. If a republish drops that slide, the story starts from the beginning.

## 2026-12-27 · Live updates

The socket only says that something changed. Pages then fetch through the same checked routes as before, so there is one place that decides who may see what.

Browsers connect to the API directly, because holding sockets open through Workers needs Durable Objects. They cannot send headers with a socket, so the web app fetches a single-use ticket first. It goes in the first message, never in the address, which hosts may log.

Rooms and tickets live in the memory of one API process. Before adding a second Railway replica, move pings to a shared channel. Postgres LISTEN was avoided because it keeps Neon awake.

Creator pages check that the site and API answer before refreshing. A failed Next.js refresh replaces the page and loses what is being typed.

## 2026-12-27 · Replies

Replies go one level deep, so a thread stays readable on a phone. They are rows in Comment with a parent, which keeps one set of rules for limits, removal and per-link comments.

Deleting a comment, or removing the guest who wrote it, deletes the replies under it. An answer to something nobody can read makes no sense.

Creators reply but do not start comments, because the story is their say. Replies are signed The storyteller, since a friend may not have been told whose account it is.

## 2026-12-27 · No predictions

The owner removed predictions from the roadmap. This overrides the mentions in PRODUCT_SPEC.md. Do not build them unless the owner asks.

## 2026-12-27 · Drawings are strokes, not pictures

Drawings are stored as strokes in the story document, so they stay sharp, save and undo like other items, and need no upload. They never change the receipt underneath and hide nothing. Only Crop or cover does that, and the draw panel says so.

Everything drawn before Done is one item, which keeps a busy slide within its 40 items.

## 2026-12-27 · Account deletion

Deletion is immediate, with no waiting period. The warning lists what goes and the username must be typed. The owner chose to leave a person's answers on other people's stories.

The web app deletes the WorkOS user, not Nest, because only the web app holds the WorkOS key. The database goes first: if a step fails, a leftover sign-in is harmless, but a leftover story is not.

## 2026-12-27 · 18 and over, and who runs it

The owner set the minimum age at 18 and named Allegedly Inc. as the operator, with one contact address for privacy questions and reports. That person reads reports, which reporting and blocking were waiting for.

Age is stated, not checked. New accounts must tick a box, and private links say 18 and over. Accounts made before this were not asked.

## 2026-12-27 · Detective Mode

The owner asked for a board where one person or a group connects evidence and turns it into a story. It holds only what members add. There is no location tracking, profile lookup or automatic collection, because the terms ban stalking and a partner is the likeliest subject. Do not add these without the owner's decision. Every clue says how sure its author is, and that label carries into the gist.

Squad members need accounts, unlike story guests, so everything on a board has an author. One invite works at a time, for 7 days. Removing someone cancels it.

Clues, strings and messages are rows, not one document, so people can work at the same time without revision conflicts. Two people moving one clue is settled by the last move.

Only the lead makes the gist. Friends' files are copied into the lead's vault, because a gist may use only its creator's files. Covering or deleting an original later does not change a copy, and the join and privacy pages say copies are made. Deleting a file from Receipts takes its clue off boards.

## 2026-12-27 · Moderation and the admin panel

The owner lifted the hold on reporting and asked for an admin panel. It lives in its own repository, allegedly-admin, and holds no rules: every check is in the API under /v1/admin.

Admins are the WorkOS user IDs in ADMIN_SUBJECTS on the API. Nobody can be made an admin from inside an app, so a stolen admin session cannot create more. Admins cannot be suspended until they are off the list.

Lists show numbers and dates, never titles or content. Opening a story needs one of the three reasons in /privacy and a note, saved before anything is sent. Only versions that were published can be opened, never drafts. The API sends a plain list of what each slide says instead of the slides, so the panel needs no copy of the renderer and hidden text cannot be missed.

Taking down and suspending are marks on the row, checked by openLink and WorkOSGuard. Nothing is deleted and both can be undone. The creator reads the admin's message and is never told about a report. Suspended people can still delete their account.

AdminAction has no foreign keys, so the record outlives what it is about. The reporter's email address is erased when a report is closed.

Blocking a guest from all of a creator's stories was not part of this and is still open.

## 2026-12-28 · Push notifications

Standard web push with the web-push package, sent from Nest. No push provider was added. This overrides the deferral in PRODUCT_SPEC.md, at the owner's request.

Notifications say what kind of thing happened and nothing else, because phones show them while locked.

Stickers do not notify, and changing a vote is not news. The first note about a gist or case goes at once, then at most one a minute. That count is in memory, like LiveHub, so a second replica would keep its own.

The API posts to an address the browser supplies, so it only accepts the hosts of known push services. A new browser with its own service must be added in push.ts.

The service worker caches nothing. Stories are private and links can be turned off, so no copy may stay behind on a device.

## 2026-12-29 · Viewing links for case boards

The owner asked for boards people can see without being invited as collaborators. A viewing link is separate from the squad invite, so neither can be used as the other. Only the lead makes one, and it works until it is turned off or replaced.

Viewers get clues and strings but no chat and no names, because the squad wrote those for each other. Everyone on the case sees a notice while a link is on, since their clues are being shown too.

The board is live, not a published copy like a gist. PIN, approval, expiry and comments were left to gists, which already have them.

Openings are counted by the page, not the server, because chat apps load a link to build its preview. One tab counts once. The count starts over with a new link.

## 2026-12-29 · Rate limits

Limits live in the API, because anyone can call it without the web app. They are held in memory, like LiveHub, so nothing about a visitor is stored and no provider was added. The numbers are generous because phone networks put many people behind one address.

Urgent reports are never refused because of what others sent. Otherwise someone could use up a story's reports to protect it.

## 2026-12-29 · Marked copies and leak reports

The owner asked for a way to block or report screenshots. A browser cannot block or detect them, so nothing here claims to. Tricks such as blurring the page when it loses focus were left out, because they miss phone cameras and bother everyone else.

Instead, each guest's copy carries their name and a code. The code is the start of the session ID, so nothing new is stored about a guest. Guests are told before they open the story, which is also what makes it a deterrent.

Leaks go to the same queue as other reports, with the reason "leak", which guests cannot pick. The panel offers no takedown or suspension of the creator there, since they are the one asking for help.
