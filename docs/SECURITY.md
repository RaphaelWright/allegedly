# Security

Scope all writes and reads to the authenticated principal. Limit private routes to server-side access, exclude them from indexing and analytics, and never log bearer tokens, invitation URLs or story contents. Guest sessions, revocation, upload sanitisation, blocking and permanent redaction require verification before publishing opens.

## Private links

Link and guest session tokens are 32 random bytes, stored as SHA-256. PINs are 4 to 8 digits, stored with scrypt and a salt. Every fifth wrong PIN locks the link for 15 minutes, doubling up to a day. Attempts are counted before the PIN is checked, so parallel guesses cannot exceed the limit. Anyone with the link can trigger the lock, but guests already inside stay in.

Every guest request checks that the link is on, unexpired and leads to a published story, and that the session belongs to that link. Images must appear in the published version. Unknown, expired, turned-off and unpublished links give the same 404. Sessions last as long as the link, up to 400 days, in an httpOnly cookie limited to the path of the link. Anyone using that browser can reopen the story without the PIN.

Text and images already loaded in an open tab cannot be recalled, and screenshots cannot be prevented. Scratch and envelope text is in the document sent to every guest. The sharing page says so.

A link can mark each guest's copy with the name they gave and a code, the first eight characters of their session ID. That ID opens nothing without its token or account. Guests are told before the story opens. The mark is drawn by the page, so it discourages leaks and helps trace them but proves nothing: anyone can crop it, edit it out, fake another code, read the page data or save a picture on its own, unmarked. New links have it on. Links made before it existed have it off, because their guests were never told.

Tokens travel to Nest in headers. Next.js request logging skips /g in development. Hosting providers may log request paths, which include the token, so restrict or filter access logs before launch. /g sends noindex, no-referrer and no-store. robots.txt must not block /g, or crawlers never see noindex. Do not add analytics to /g.

Votes, reactions and comments pass the same checks as the story. A guest sends the version they are viewing and gets 409 after a republish, so an old page cannot vote on a different poll. Guests post at most 5 comments a minute and 50 in total. A link keeps at most 500 browsers and forgets idle ones first. Commenter names are chosen by the guest and are not verified. Comment text is never logged. Sending comments to the end of the story avoids spoilers but does not hide them from someone inspecting the page data.

Replies stay inside the link of the comment they answer and follow the same limits. The storyteller badge comes from the database, so a guest who types that name does not get it. Guests never receive the creator's name with a reply.

Permanent covers are solid boxes burned into the pixels, rounded outwards, before the image is encoded again. The original object is deleted from R2. Copies friends already loaded, saved or photographed cannot be recalled. Stickers and shapes placed over an image hide nothing, because the full image is still sent.

A voice can identify someone even after metadata is removed. The recorder says so. There is no voice disguise.

## Guest controls

A creator can make new guests wait for approval, remove one guest, and switch reactions or comments off per link. The API checks all of this on every guest request, images and voice notes included. A waiting guest receives none of the story.

Guests have no accounts, so a guest is a browser. Removing one deletes their votes, stickers and comments and refuses that browser. Someone who still has the link can clear their cookies or use another browser and arrive as a new guest. Approval or turning the link off closes that gap, and the sharing page says so. Names are chosen by guests and never verified.

Answers lock the guest's session row, so nothing can be saved while they are being removed. Removed sessions are never dropped to make room for new guests.

## Limits

An account can make 600 requests a minute and a visitor 1,200, each answered with a 429 beyond that. One address can bring 20 new guests to a link in ten minutes and 60 a day, and a link takes 100 new guests in ten minutes. An account holds 500 gists. Images are processed four at a time and voice notes one at a time. See limits.ts.

The web app passes the visitor's address to the API and proves itself with WEB_KEY. Direct callers are counted by the X-Real-IP that Railway sets. Railway's documentation does not say whether a caller can fake it, so check that. Without WEB_KEY on the API, limits per visitor are off. Addresses are only kept in memory and never logged. Counts are per API process, so a second replica keeps its own.

Someone with many addresses can still fill a link. Approval is the answer for a sensitive story. Live connections are not limited per visitor yet.

A story takes 20 reports a day that are not urgent, and 5 from one visitor. Urgent ones are always filed. After 20 of those in a day they stop sending an email each.

## Kept stories

A kept story's ID is not a secret. The API accepts it only with a valid access token for the account that kept it. Kept stories return 404 once the link is off, expired or unpublished, and the list drops their titles too. Deleting an account clears the tie and leaves the guest's answers.

The sign-in proxy now also runs on /g/:token, but only for visitors who carry a sign-in cookie. Guests without one skip it.

## Live connection

Tickets are 32 random bytes, stored as hashes, valid for 30 seconds and used once. A socket without one is closed after 5 seconds. Waiting guests hear only about their own place and the link's rules, not activity. Removing a guest, turning off a link or unpublishing hangs up. An open story then hides itself, though anything already loaded can still have been copied.

## Deleted accounts

Everything the account owns goes in one transaction, so its links return 404 at once and open stories close. A device that is still signed in cannot bring the account back: ClosedAccount keeps a hash of the WorkOS user ID, and nothing else about the person. Files are deleted moments later, see STORAGE.md. Neon's restore history can hold deleted rows until its retention period ends, so the privacy notice must say so.

Comments, votes and stickers left as a guest on other people's stories stay, because they were made without the account. Only the tie to it is removed.

## Privacy notice

/privacy and /terms describe what the code does. When something it says changes, such as a new provider, cookie or field, change the page and its date in the same commit. The owner, contact address and date are in src/app/(legal)/legal.ts.

Every page refuses to be framed by another site, so nobody can be tricked into a click on their Desk or Profile.

## Detective boards

Every case route checks membership in the API and answers 404 to anyone else. Only the lead can rename, delete, invite, remove people or make a gist. Authors edit their own clues, and the lead can take any down. Members see display names, never account IDs. Files open only while pinned to that board.

Invite tokens are 32 random bytes, stored as SHA-256, and travel to Nest in the request body. /desk/join sends noindex and no-referrer, and is left out of development request logs. Signed-out visitors learn nothing about the case. An httpOnly cookie keeps the token for up to 30 minutes while they sign in. Removing someone deletes their place, cancels the invite and hangs up their connection.

A viewing link lets anyone look without an account. Its token is made, stored and hashed like an invite, travels to Nest in the X-Board header and cannot be used to join. Every request checks it again, files included. Viewers never receive the chat, names, member or account IDs. Replacing or turning off the link, deleting the case, and closing or suspending the lead's account all stop it and hang up open pages. /b/ sends noindex and no-referrer, has the same preview for every case, and is left out of development request logs. Opens are counted per link, without anything about who opened it. Only the lead sees the count. Anyone with the link can inflate it.

Copying a file for a gist fails if the original was covered or deleted meanwhile, so an uncovered copy cannot be left behind.

## Admins

AdminGuard runs after WorkOSGuard on every /v1/admin route, and a test calls each one as a stranger. An empty ADMIN_SUBJECTS means nobody. The panel itself decides nothing. Opening a story or its files is refused without a logged reason, but the log cannot stop someone with database access.

WorkOSGuard looks up the account on every signed-in request, so a suspension works at once and not when the session ends. Someone suspended can still open other people's links as a guest without an account, or sign up again with another email address.

A report from a guest holds no guest session or IP address. A leak report comes from the creator and points at the guest whose code they typed, searched only among that story's guests. An admin can suspend that guest's account from the report, if they kept the story on their Desk. Creators can file five a day per story, counted apart so they cannot use up the room for reports about them. Report emails go to the address in legal.ts with the reason only.

## Push notifications

A push endpoint is a secret address, so it is never logged. The API only posts to known push services over HTTPS on the usual port, or a made-up endpoint could aim it at an internal address. Payloads are encrypted for one browser and hold no story content. The service worker only opens pages of this site. Signing out removes the browser on both sides, and suspended accounts are not notified.
