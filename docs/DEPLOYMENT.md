# Test deployment

Status: the API is live on Railway since 2026-12-27. The web app is not deployed.

- Address: https://api-development-267b9be9.up.railway.app
- Railway project allegedly, environment development, service api. The production environment is empty.

The web app will go to a Vercel preview. Both run in US East beside Neon. vercel.json and .railway/railway.ts hold the build settings. railway.json is gone because Railway does not accept it for new services.

## Deploying the API

The service builds from main on GitHub, and Railway is set to deploy each push. That was turned on 2026-12-27 and has not yet been seen working. Apply migrations before pushing code that needs them.

To deploy by hand, link the Railway CLI to the development environment and run from the repository root:

- Code: `railway up --ci --service api`
- Settings: edit .railway/railway.ts, then `railway config plan` and `railway config apply`

Keys live only in Railway. The settings file does not read or change them.

It uses the Neon development branch, WorkOS staging and the development R2 bucket, so accounts and gists match local work. Never point it at Neon production. Apply migrations by hand before deploying code that needs them.

## Settings

- Railway: DATABASE_URL, DATABASE_URL_UNPOOLED, WORKOS_CLIENT_ID, R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY and R2_BUCKET. WORKOS_ISSUER is optional and unset. Do not set NODE_ENV as a variable, because the install would skip the build tools.
- Vercel, preview only: the names in .env.local. API_BASE_URL is the Railway address. SITE_URL and NEXT_PUBLIC_WORKOS_REDIRECT_URI use the fixed test address and are read at build time.
- WorkOS staging: add the test address with /callback, and the logout return address.
- R2 CORS: add the test origin for GET and PUT.

## Before inviting anyone

- The owner also connected the web app to Cloudflare Workers Builds, from main. Request logging is off in wrangler.jsonc because invitation paths contain tokens. Keep it off.
- Keep Vercel Authentication on. Friends without access need a shareable link from Vercel.
- Vercel request logs include paths, and an invitation path contains its token. The app cannot turn this off. Use test stories only, and settle it before launch.
- The API address is public. Every route except health checks for a signed-in creator or an invitation. The API docs page is off there.
