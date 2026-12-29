# Testing results

Production build, strict TypeScript check and ESLint all passed.

Headless Google Chrome checked page overflow at 320, 360, 375, 390, 414, 430, 768, 1024, 1280, 1440 and 1920 CSS pixels. No overflow or page errors occurred in the final pass. Screenshots are saved at [390 px](cover-390.png) and [1440 px](cover-1440.png).

Browser checks covered mobile contents navigation and focus transfer, opening and closing the pre-launch modal, all nine story slides, poll selection, pointer scratching, tap reveal, reaction selection, verdict selection and restart. Checks also covered template selection and preview, an FAQ disclosure and the desk envelope. Axe reported zero WCAG A/AA violations in the tested landing-page state.

## Mobile Lighthouse

Local production preview, simulated mobile throttling, Lighthouse 13.9.1, headless Chrome. Results vary with device and machine load.

| Metric | Result |
| --- | --- |
| Performance | 97/100 |
| Accessibility | 100/100 |
| Largest contentful paint | 2.3 s |
| Cumulative layout shift | 0.004 |
| Total blocking time | 130 ms |
| First contentful paint | 1.1 s |

The earlier run measured performance 60 and accessibility 100 with 8.23 s of blocking time. The second run followed cover refinements and ran separately from browser interaction tests. These are local lab measurements. Real-device iOS and in-app browser testing, production field metrics and visual comparison against the outstanding approved reference images remain open.

## Creator workspace, 2026-12-27

Thirteen API tests passed on disposable PostgreSQL with all three migrations. They cover ownership, stale and simultaneous saves, receipt processing, quota, receipts in use, account deletion and generator limits. Receipt tests use a local S3 stand-in. Type checking, lint (one existing warning) and `next build --webpack` passed. The Workers build was not run.

Headless Chrome ran a production build at 390px from onboarding through Quick Spill, upload, resume, preview, scratch or envelope reveal and a vote. A second account got the not-found page and a stale tab was refused. All three templates were checked with long answers. Preview, Quick Spill and Desk had no page overflow at 320, 360, 768, 1024 and 1440px. Axe reported no WCAG A/AA violations on the slides, Desk and Quick Spill steps scanned.

The browser session was signed with a local test key. Hosted WorkOS sign-in, Neon, real R2 (signatures, CORS, lifecycle) and physical phones remain untested.

### Account pages

Checked in headless Chrome against WorkOS staging and the Neon development branch with throwaway accounts that were deleted afterwards: weak password, sign-up, wrong, resent and correct codes, onboarding, sign-out with revocation, wrong password, duplicate email, reset request, bad and valid reset tokens, and sign-in with the new password. Axe found no WCAG A/AA violations at 390px. Google was checked up to its own sign-in page. The code, reset and password changed emails were captured from a production build and used to finish each flow. A failed send shows a message. Real Resend delivery and rendering in Gmail, Apple Mail and Outlook were not checked.

### Publishing and private links

All 23 API tests passed on disposable PostgreSQL with four migrations. The ten sharing tests cover ownership, fixed versions, republish, unpublish, expired and turned-off links, one guest trying another story, unpublished images, parallel PIN guesses, lock lengths, hashed storage, receipts in use and deletion.

Headless Chrome passed 46 checks against a production build, a separate API, disposable PostgreSQL and real R2 images. They cover publish to unpublish, copy, native share (stubbed), wrong and locked PINs, the envelope, all slides, the ending, republish reaching a guest, images stopping when a link is turned off, previews for two links, noindex and another creator's access. The sharing page, My Gists, envelope and dead-link page had no page overflow at 320, 360, 390, 768, 1024 and 1440px. Axe found no WCAG A/AA violations on those pages, the first guest slide or the ending. Server logs held no tokens, PINs or story text.

Owner sessions were signed with a local test key, with WorkOS and Resend blocked. Not tested: physical phones, WhatsApp, Instagram and Snapchat browsers, and real link previews.

After the owner added the R2 CORS rule, headless Chrome uploaded a JPEG to the real bucket from the http://localhost:3000 origin through the Receipts vault and Quick Spill. The vault image was processed and opened again, and the Quick Spill image was saved to the draft. An unlisted origin was refused. The incoming/ expiry rule could not be checked, because the bucket token cannot read bucket settings.

### Votes, reactions and comments

All 32 API tests passed on disposable PostgreSQL with five migrations. The nine new ones cover remembered browsers, one changeable vote, results after voting, answers across a republish, stale pages, sticker limits, comment privacy between links, parallel comment floods, turned-off links, the creator's view, full links and deletion.

Headless Chrome passed 65 checks on the same setup as private links, 16 of them with two friends on one link, a third on another and the creator. The story page is now checked for width at 320, 360, 390, 768 and 1440px, after the sticker strip was found pushing it off screen. Axe found no WCAG A/AA violations on the first slide, the ending with comments or the results page.

### Slide editor

All 38 API tests passed on disposable PostgreSQL with six migrations. The six new ones cover the edit functions, ownership, invalid and stale documents, receipts in use, and the edited flag.

Headless Chrome passed 103 checks on the same setup, 38 of them for the editor. They cover touch drag, pinch, handles, mouse, keyboard, undo, slides, polls, vault images, reload, empty text, going offline and closing the tab, two tabs in conflict, the Quick Spill warning, and publishing straight after an edit. The editor fits at 320, 360, 390, 768, 1024 and 1440px. Axe found no WCAG A/AA violations in the editor or the five panels scanned.

Touch was simulated. Physical phones, Safari and the on-screen keyboard were not tested.

### Permanent crop and cover

All 43 API tests passed on disposable PostgreSQL with seven migrations. The five new ones decode the stored file to check that no covered or cropped pixels remain, and cover ownership, simultaneous edits, refused deletions and invalid marks.

Headless Chrome passed 126 checks, 23 of them new, using real R2 images. A friend's published story lost the covered pixels at once, and the original's signed address returned 404. The checks also cover touch, keyboard, two tabs, uploading inside the editor and opening from Quick Spill and Receipts. The screen fits at 320, 360, 390, 768 and 1024px and in phone landscape. Axe found no WCAG A/AA violations. Very tall screenshots appear small, because the screen has no zoom. Physical phones were not tested.

### Voice notes

All 45 API tests passed. The two new ones check the MP3 output, dropped metadata, access, and refusal of long, short, stereo, wrong-rate and corrupt files.

Headless Chrome passed 148 checks, 22 of them new, with a simulated microphone and real R2 files. They cover recording, listening back, a blocked microphone, unreadable and long files, the microphone switching off, placing, publishing, a friend playing, pausing, seeking and reading, and the vault. Axe found no WCAG A/AA violations on the six screens scanned.

Real microphones, iPhones, Safari and WhatsApp .opus files were not tested.

## Gistboard

API tests cover order, unfinished moments, old answers, other people's files, limits and saving. Headless Chrome builds a gist from a dot at a time at 390px: text, an uploaded picture, a recorded voice note from a fake microphone, and a vote slotted in between. It also checks moving, undo, reload, offline retry, two tabs, old drafts, 320px, 1440px and the finished slides. Not tested on physical phones.

### Guest controls

All 55 API tests passed on disposable PostgreSQL with eight migrations. The six new ones cover waiting, approval, removal, answers sent during a removal, per-link switches, changing rules later and ownership.

Headless Chrome passed 25 guest-control checks against a production build with real R2 images: asking to be let in, a wrong PIN, waiting across a reload, approval, being turned away, a quiet link at 320px, rules changed mid-story, and removal from the comments page. axe found no problems on the new-link form, guest list, name request or waiting screen. The ten earlier browser suites passed too, two of them after a rerun because the computer was overloaded. Not tested: real phones, Safari and in-app browsers.

### Inbox

All 60 API tests passed on disposable PostgreSQL with nine migrations. The five new ones cover counting and reading, changed votes, old pages, deleted answers, removed and waiting guests, and one creator reaching another's inbox. Headless Chrome passed seven inbox checks at 320, 390 and 1280px, axe included, and all eleven earlier browser suites.

### Shared With Me and saved place

All 66 API tests passed on disposable PostgreSQL with ten migrations. The six new ones cover resuming, stale pages, other accounts, closed links, removal, duplicate links and deleted accounts. Headless Chrome passed 16 new checks and all twelve earlier suites. Some suites change the same test gists, so inbox and mark needed fresh data.

### Live updates

All 70 API tests passed. The four new ones use a real socket server and cover tickets, who hears about what, waiting guests and hanging up. Headless Chrome passed 13 live checks with up to eight pages open, including blocked sockets and going offline while typing, and all thirteen earlier suites. Changes reached other pages in under a second on one computer. Not tested: real phone networks and in-app browsers.

### Replies

All 74 API tests passed on disposable PostgreSQL with eleven migrations. The four new ones are in social.test.mjs. Headless Chrome passed 13 reply checks: focus, live arrival, markup shown as text, words kept while offline, the storyteller badge, deleting, 320px and the Inbox. axe found no problems on the story or the results page. The earlier browser suites have not been rerun with replies. Not tested: real phones, Safari and in-app browsers.

### Drawing and screenshot markup

All 79 API tests passed on disposable PostgreSQL. The five new ones, in editor.test.mjs, cover where strokes land, long scribbles, presses between lines, the size limit, saving and malformed strokes. Headless Chrome passed 25 checks with simulated touch and mouse, from drawing to a friend's view, at 320, 360, 390 and 1280px. axe found no problems. The receipt picture was a stand-in, not a file from R2. The slide editor suite was rerun and passed all 21 checks. Not tested: real phones, styluses, Safari and in-app browsers.

### Start from scratch

All 80 API tests passed on disposable PostgreSQL. The new one covers each look, renaming, bad input and drafts that use the gistboard. Headless Chrome passed 14 checks from the title to publishing, at 320, 390 and 1280px, with no axe problems. The drawing and slide editor suites passed on the same build. See the next section for the earlier suites.

### Animations and transitions

Headless Chrome passed 18 motion checks: each choice playing in the editor, undo, the same motion in the player, motion off, reduced motion and 320px. axe found no problems. The API did not change, and its 80 tests passed on the previous commit.

The drawing, start from scratch, replies, guest controls, Inbox, Shared With Me and live update suites passed on the same work, using stand-in pictures. Not rerun since replies, because they upload to R2 or were not restored after the test machine restarted: private links, gistboard, voice notes, crop and cover, two-tab conflicts, Desk and the page-width sweep.

### Account deletion

All 85 API tests passed on disposable PostgreSQL with twelve migrations. The five new ones cover what is deleted, stale sign-ins, answers left elsewhere, refused files and deletions racing with new work. Headless Chrome passed 17 checks at 320, 390 and 1280px: the warning, the typed username, a friend's open story, a second device, and a sign-in that could not be deleted at first. WorkOS was a stand-in and storage was switched off, so neither has been tried for real.

### Privacy, terms and age

All 85 API tests passed on disposable PostgreSQL with thirteen migrations, now including the age rule. Headless Chrome passed 25 checks: both pages at 320, 390 and 1280px, the links to them, setting up an account with and without agreeing, and the framing rules on four pages. axe found no problems.

### Detective Mode

All 97 API tests passed on disposable PostgreSQL with fourteen migrations. The 12 new ones cover membership, rights, invalid clues, strings, files, removal, full squads, chat limits, the gist, a picture covered during a copy, and account deletion during writes.

Headless Chrome passed 66 checks against a production build with in-memory storage and locally signed sessions: 40 for one person and 26 for a lead, a friend and a stranger. They cover touch, mouse and keyboard moves, upload, a recorded voice note from a fake microphone, strings, an invite kept through sign-in, live clues and chat, the gist, removal and deletion. Pages fit at 320, 390, 768 and 1440px. Axe found no new WCAG A/AA violations. It reports the wordmark link on every Desk page, whose label, My Desk, does not include the word shown.

Not tested: physical phones, Safari, real WorkOS sign-in and server-side copies on real R2.

### Detective Mode on the front page

Headless Chrome checked a production build at 320, 360, 390, 768 and 1440px: tying every string, starting again, the sign-up link, the mobile contents link and page width. Axe found no new WCAG A/AA violations. It reports the masthead link, whose label, Allegedly cover, does not include the words shown, ISSUE 001. Reduced motion was on. Not tested: physical phones and Safari.

### Reporting and the admin panel

The API tests ran on disposable PostgreSQL with fifteen migrations. The admin ones cover every admin route refused to strangers, suspension over HTTP, the report limit, logged openings, drafts staying closed, takedowns surviving a republish, and erased reporter addresses.

Headless Chrome drove production builds of both apps against the real API, with locally signed sessions and stand-ins for WorkOS keys, R2 and Resend. A friend reported a story, an admin opened it, took it down, closed the report, and suspended and reinstated its creator. Axe found no WCAG A/AA violations on the pages visited, and nothing overflowed at 320, 390 or 1280px.

### Installable app and push notifications

All 120 API tests passed on disposable PostgreSQL with sixteen migrations. The 11 new ones cover refused hosts, ownership, what notifications say, who gets them, the one-minute limit, unsubscribed browsers, suspension, deletion and missing keys.

Headless Chrome ran a production build with a locally signed session: the install requirements, turning on, a real notification delivered through Google's service, reload, the offline page, turning off during a slow request, and signing out. Profile fits at 320, 390 and 1280px and axe found no WCAG A/AA violations. Real deliveries usually took one to three seconds. At least two early ones never showed up within 20 to 40 seconds, with no error logged. The last 12 in a row all arrived, so the cause is unknown. Watch for it on real phones. Not tested: physical phones, Safari, Firefox and the Cloudflare build.

## Viewing links for case boards

All 126 API tests passed on disposable PostgreSQL with nineteen migrations. The three new ones cover the count of openings, who may share, what viewers are never sent, unpinned files, mixing up invites and viewing links, and links that are replaced, turned off, suspended or deleted.

Headless Chrome ran a production build with stand-in storage and locally signed sessions. It covered making a link, opening it without an account, a picture, following a string, the timeline, a clue arriving live, the count of openings with a second visitor, a reload and a fetch without a browser, and the open page closing when the link is turned off. Pages fit at 320, 390, 768 and 1440px. Axe found no WCAG A/AA violations on the viewer's board and timeline. Voice notes were not played on the shared page.

## Up to ten pictures at once

Headless Chrome ran a production build with stand-in storage, a slowed connection and a locally signed session. Eleven pictures were refused and ten were filed, two at a time, with the bar only moving forward. It also covered a refused file and a wrong type among good ones, one picture on its own, ten clues pinned in ten places, ten moments in the order chosen, and picking one of three in the editor. Pages fit at 320, 390 and 1280px. Axe found no WCAG A/AA violations on Receipts during an upload.

## Pinch to zoom a case board

Headless Chrome with simulated fingers at 390px, on a production build, for the squad's board and a viewing link: pinching both ways around a fixed point, both limits, two-finger panning, one-finger scrolling, a pinch that starts during a scroll or on a pin, dragging a pin while zoomed, tapping a clue, and the page itself staying put. The picture upload checks passed again on the same build.

## Marked copies and leak reports

All 143 API tests passed on disposable PostgreSQL with twenty migrations. The three new ones cover the notice, different codes per guest, switching the mark off, matching a code only within its story, reporting after unpublishing, suspending only the guest named, and both limits.

Headless Chrome ran the web app, API and admin panel in development mode with locally signed sessions: the notice before opening, approval, a name containing HTML, taps passing through the mark, the mark switched off and on in an open story, a mistyped code, a matched leak and the report in the panel. The story fits at 320 and 1280px, the sharing page at 320px and the panel at 390px. Email was off. Axe was not run.
