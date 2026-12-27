# Api

The Nest API uses /v1. The web server forwards a verified session access token as a bearer credential. Identity and resource ownership come from that credential. Route contracts are listed as they land.

| Method and path | Result |
| --- | --- |
| GET /v1/health | Process liveness |
| GET /v1/me | Create or load the signed-in creator profile |
| PATCH /v1/me | Save displayName, lowercase username and aesthetic |
| GET /v1/drafts | Current creator’s drafts ordered by latest change |
| POST /v1/drafts | Create a titled draft |
| PATCH /v1/drafts/:id | Rename an owned draft |
| DELETE /v1/drafts/:id | Remove an owned draft |
| GET /v1/drafts/:id | Title, revision, Quick Spill answers and story document |
| PUT /v1/drafts/:id/brief | Save Quick Spill answers against a revision |
| POST /v1/drafts/:id/generate | Replace the slides using the saved answers |

Profile and draft payload schemas live in packages/contracts. Invalid input returns 400, missing credentials 401, unavailable usernames 409 and inaccessible draft IDs 404. The API serves Swagger UI at /v1/docs.

Receipt endpoints under /v1/receipts require the creator session. GET lists available images. POST accepts label, MIME type and byte count and returns an upload ticket. After the browser PUT, POST /:id/finish validates and files the image. GET /:id/access returns a short-lived read ticket. DELETE /:id removes the private object and row.

Brief and generate requests carry the draft revision and return the new one. A stale revision returns 409. Generation without background text, or with a receipt the creator does not own, returns 400. Deleting a receipt that a draft uses returns 409.
