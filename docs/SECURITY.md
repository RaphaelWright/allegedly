# Security

Scope all writes and reads to the authenticated principal. Limit private routes to server-side access, exclude them from indexing and analytics, and never log bearer tokens, invitation URLs or story contents. Guest sessions, revocation, upload sanitisation, blocking and permanent redaction require verification before publishing opens.

## Private links

Link and guest session tokens are 32 random bytes, stored as SHA-256. PINs are 4 to 8 digits, stored with scrypt and a salt. Every fifth wrong PIN locks the link for 15 minutes, doubling up to a day. Attempts are counted before the PIN is checked, so parallel guesses cannot exceed the limit. Anyone with the link can trigger the lock, but guests already inside stay in.

Every guest request checks that the link is on, unexpired and leads to a published story, and that the session belongs to that link. Images must appear in the published version. Unknown, expired, turned-off and unpublished links give the same 404. Sessions last 12 hours at most, in an httpOnly cookie limited to the path of the link.

Text and images already loaded in an open tab cannot be recalled, and screenshots cannot be prevented. Scratch and envelope text is in the document sent to every guest. The sharing page says so.

Tokens travel to Nest in headers. Next.js request logging skips /g in development. Hosting providers may log request paths, which include the token, so restrict or filter access logs before launch. /g sends noindex, no-referrer and no-store. robots.txt must not block /g, or crawlers never see noindex. Do not add analytics to /g.
