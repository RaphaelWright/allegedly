# Test deployment

Status: prepared, not deployed. Waiting for the owner to sign in to Vercel and Railway.

The web app goes to a Vercel preview and the API to Railway, both in US East beside Neon. vercel.json and railway.json hold the build settings. Deploy from the command line, because GitHub does not have this branch.

It uses the Neon development branch, WorkOS staging and the development R2 bucket, so accounts and gists match local work. Never point it at Neon production. Apply migrations by hand before deploying code that needs them.

## Settings

- Railway: DATABASE_URL, DATABASE_URL_UNPOOLED, WORKOS_CLIENT_ID, WORKOS_ISSUER, R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY and R2_BUCKET. Do not set NODE_ENV as a variable, because the install would skip the build tools.
- Vercel, preview only: the names in .env.local. API_BASE_URL is the Railway address. SITE_URL and NEXT_PUBLIC_WORKOS_REDIRECT_URI use the fixed test address and are read at build time.
- WorkOS staging: add the test address with /callback, and the logout return address.
- R2 CORS: add the test origin for GET and PUT.

## Before inviting anyone

- Keep Vercel Authentication on. Friends without access need a shareable link from Vercel.
- Vercel request logs include paths, and an invitation path contains its token. The app cannot turn this off. Use test stories only, and settle it before launch.
- The API address is public. Every route except health checks for a signed-in creator or an invitation. The API docs page is off when NODE_ENV is production.
