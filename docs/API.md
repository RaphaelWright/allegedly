# Api

The Nest API uses /v1. The web server forwards a verified session access token as a bearer credential. Identity and resource ownership come from that credential. Route contracts are listed as they land.

| Method and path | Result |
| --- | --- |
| GET /v1/health | Process liveness |
| GET /v1/me | Create or load the signed-in creator profile |
| PATCH /v1/me | Save displayName, lowercase username and aesthetic. Needs agreed: true, for being 18 or over and accepting the terms |
| GET, PUT, DELETE /v1/me/avatar | Load, replace or remove your own profile picture. PUT takes mime and base64 image. GET /v1/me names its version as avatar |
| POST /v1/me/close | Delete the account and all it owns. Needs the username typed out |
| GET /v1/drafts | Current creator’s drafts ordered by latest change |
| POST /v1/drafts | Create a titled draft. Pass template for a cover and a blank slide, or outline for a gistboard with three editable section headings |
| PATCH /v1/drafts/:id | Rename an owned draft |
| DELETE /v1/drafts/:id | Remove an owned draft |
| GET /v1/drafts/:id | Title, revision, gistboard and story document |
| PUT /v1/drafts/:id/brief | Save the gistboard against a revision |
| PUT /v1/drafts/:id/document | Save edited slides against a revision. Returns 409 if stale |
| POST /v1/drafts/:id/generate | Replace the slides using the saved answers |
| GET /v1/drafts/:id/sharing | Publishing state, links and their guests, without tokens |
| POST /v1/drafts/:id/publish | Publish a draft revision |
| DELETE /v1/drafts/:id/publish | Unpublish and end guest sessions |
| POST /v1/drafts/:id/links | Create a link. The only response with its token |
| PATCH /v1/drafts/:id/links/:linkId | Change approval, reactions, comments or the watermark on a link |
| POST /v1/live | A single-use ticket for the creator's live connection |
| GET /v1/shared | Kept stories that still open, with the saved place |
| DELETE /v1/shared/:id | Take a story off the Desk |
| GET /v1/inbox | New comments, votes, stickers and waiting guests, one entry per gist |
| PUT /v1/inbox/seen | Mark one gist, or all, as read up to a moment |
| PUT /v1/drafts/:id/guests/:guestId | Let a guest in, or remove them and their answers |
| DELETE /v1/drafts/:id/links/:linkId | Turn a link off permanently |
| POST /v1/drafts/:id/leaks | Report a copy that got out, and learn whose code was on it. Works after unpublishing. 429 after 5 in a day |
| GET /v1/drafts/:id/responses | Vote totals, reactions and comments |
| DELETE /v1/drafts/:id/comments/:commentId | Delete any comment on an owned gist |
| POST /v1/drafts/:id/comments/:commentId/replies | Reply to a comment as the storyteller |

Detective boards. Every route needs a member of the case, and the ones marked lead need whoever opened it.

| Method and path | Result |
| --- | --- |
| GET /v1/cases | Cases the person is on, with counts and news |
| POST /v1/cases | Open a case |
| GET /v1/cases/:id | The whole board. Marks it as seen |
| PATCH, DELETE /v1/cases/:id | Rename or delete. Lead |
| POST, DELETE /v1/cases/:id/invite | Replace the invite, returning its token once, or turn it off. Lead |
| POST /v1/cases/invite/peek, /join | Read or accept an invite. The token goes in the body |
| POST, DELETE /v1/cases/:id/view | Replace the viewing link, returning its token once, or turn it off. Lead |
| DELETE /v1/cases/:id/members/:memberId | Remove someone (lead), or leave |
| POST /v1/cases/:id/clues | Pin a clue |
| PATCH, DELETE /v1/cases/:id/clues/:clueId | Edit (author) or take down (author or lead) |
| PUT /v1/cases/:id/clues/:clueId/place | Move a clue |
| PUT /v1/cases/:id/strings | Tie two clues, or change the label between them |
| DELETE /v1/cases/:id/strings/:stringId | Cut a string |
| POST /v1/cases/:id/messages | Send a chat message. 429 after 20 a minute |
| DELETE /v1/cases/:id/messages/:messageId | Delete a message (author or lead) |
| GET /v1/cases/:id/media/:assetId | Stream a pinned file. size=small gives a thumbnail |
| POST /v1/cases/:id/live | A single-use ticket for the live connection |
| POST /v1/cases/:id/story | Start a gist from chosen clues. Lead |

Viewing links need no account. The token goes in X-Board, never in the path. Unknown, replaced and turned-off links all get 404.

| Method and path | Result |
| --- | --- |
| GET /v1/boards | Title, clues and strings, without names or chat |
| POST /v1/boards/open | Count one opening. The lead reads the count as views on the board |
| GET /v1/boards/media/:assetId | Stream a pinned file. size=small gives a thumbnail |
| POST /v1/boards/live | A single-use ticket for the live connection |

Guest routes need no account. The link token goes in X-Invitation and the guest session in X-Guest-Session, never in the path. A known guest who is refused gets 403 with a reason: waiting, removed or closed. For a kept story, X-Invitation holds its ID and a bearer token replaces the guest session.

| Method and path | Result |
| --- | --- |
| GET /v1/guest/invitation | Whether a PIN or name is needed, and whether this guest is new, in, waiting or removed |
| POST /v1/guest/session | Check the PIN and start a session. On an approval link the guest gives a name and waits |
| GET /v1/guest/story | The published document, its version and the social state |
| GET /v1/guest/media/:id | Stream an image or voice note from the published document |
| GET /v1/guest/social | The version and social state, without the slides |
| POST /v1/guest/live | A single-use ticket for the live connection. Waiting guests may ask |
| PUT /v1/guest/progress | Save the slide on screen, or the end |
| POST /v1/guest/keep | Put the story on the signed-in friend's Desk. Needs a bearer token too |
| PUT /v1/guest/vote | Save or change a vote |
| PUT /v1/guest/reaction | Add or remove a sticker on a slide |
| POST /v1/guest/comments | Post a comment, or a reply when replyTo holds a comment ID |
| DELETE /v1/guest/comments/:id | Delete the guest's own comment |

The last four return the refreshed social state. Votes and reactions name the version on screen, and a republish in between returns 409. Too many comments return 429. Replying to a deleted comment returns 410. A creator's reply returns 409 when the link is closed or has comments off. Deleting a comment deletes its replies.

A bad link returns 404, a missing session or wrong PIN 401 and a locked link 429.

Every route returns 410 once the account behind a token has been deleted, instead of creating it again.

Profile and draft payload schemas live in packages/contracts. Invalid input returns 400, missing credentials 401, unavailable usernames 409 and inaccessible draft IDs 404. The API serves Swagger UI at /v1/docs.

Receipt endpoints under /v1/receipts require the creator session. GET lists available images. Each has a kind, image or voice. POST accepts label, MIME type (JPEG, PNG, WebP, or WAV for voice notes) and byte count and returns an upload ticket. After the browser PUT, POST /:id/finish validates and files it. GET /:id/small streams a thumbnail of an image. GET /:id/access returns a short-lived read ticket and the file version. POST /:id/edit permanently covers or crops that version, and returns 409 if the image has changed since. DELETE /:id removes the private object and row.

Brief and generate requests carry the draft revision and return the new one. A stale revision returns 409. Generation without background text, or with a receipt the creator does not own, returns 400. Deleting a receipt that a draft uses returns 409.

## Live connection

WebSocket at /v1/live. Send the ticket as the first and only message. The server answers `ready`, then sends `changed` whenever something the holder may see has changed. It never says what. Fetch it through the routes above. Tickets last 30 seconds and work once.

## Reports and moderation

| Method and path | Result |
| --- | --- |
| POST /v1/guest/report | Report the story behind a working link. No session or PIN needed. 429 after 20 in a day on one story |
| GET /v1/me/standing | Whether the account is suspended, and why. Works while suspended, as does POST /v1/me/close |

Every other signed-in route answers a suspended account with 403 and the reason suspended. Publishing a story that was taken down, or making a link to it, returns 403.

Admin routes need a user ID listed in ADMIN_SUBJECTS. Everyone else gets 403 with the reason not-admin. Lists take page and hold 30 rows. Changes return 204, or 409 when there is nothing to change.

| Method and path | Result |
| --- | --- |
| GET /v1/admin/me, /overview | Name and open reports. Site-wide counts |
| GET /v1/admin/accounts, /accounts/:id | Search with q and status=suspended. One account with its stories and history |
| POST /v1/admin/accounts/:id/suspend, /reinstate | Suspend with a message for the person, or undo it with a note |
| POST /v1/admin/stories/find | A story ID from a private link token or an ID, in the body |
| GET /v1/admin/stories/:id | Numbers, reports and history. No title |
| POST /v1/admin/stories/:id/open | What a published version says, and its comments. Needs why and note, and is logged |
| GET /v1/admin/stories/:id/media/:assetId | A file from a version this admin opened in the last hour |
| POST /v1/admin/stories/:id/take-down, /put-back | Take down with a message for the creator, or undo it with a note |
| GET /v1/admin/reports, /reports/:id | Open reports, urgent first, or status=closed |
| POST /v1/admin/reports/:id/close | Close with an outcome and a note. Erases the reporter's email address |
| GET /v1/admin/log | Everything admins did, newest first |

## Push notifications

| Method and path | Result |
| --- | --- |
| GET /v1/push | The public key browsers subscribe with, or null when none is set |
| POST /v1/push | Save this browser's subscription for the account and return the key. Moves it from any other account. Keeps the last ten browsers. 400 for an unknown push service |
| DELETE /v1/push | Remove a browser by endpoint. Works while suspended |
