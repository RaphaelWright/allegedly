# Test deployment

Status: both are live since 2026-12-27 with development data. The API runs on Railway and the web app on Cloudflare Workers at https://allegedly.0xt00thlesss.workers.dev.

- API address: https://api-development-267b9be9.up.railway.app
- Railway project allegedly, environment development, service api. The production environment is empty.

The API runs in US East beside Neon. wrangler.jsonc and .railway/railway.ts hold the settings. vercel.json is unused for now. railway.json is gone because Railway does not accept it for new services.

## Deploying the API

The service builds from main on GitHub, and Railway deploys each push, as does Cloudflare. Seen working on 2026-12-27. Apply migrations before pushing code that needs them.

To deploy by hand, link the Railway CLI to the development environment and run from the repository root:

- Code: `railway up --ci --service api`
- Settings: edit .railway/railway.ts, then `railway config plan` and `railway config apply`

Keys live only in Railway. The settings file does not read or change them.

It uses the Neon development branch, WorkOS staging and the development R2 bucket, so accounts and gists match local work. Never point it at Neon production. Apply migrations by hand before deploying code that needs them.

## Settings

- Railway: DATABASE_URL, DATABASE_URL_UNPOOLED, WORKOS_CLIENT_ID, R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY and R2_BUCKET. WORKOS_ISSUER is optional and unset. Do not set NODE_ENV as a variable, because the install would skip the build tools.
- Cloudflare: the names in .env.local. API_BASE_URL is the Railway address. SITE_URL and NEXT_PUBLIC_WORKOS_REDIRECT_URI use the web address.
- WorkOS staging: add the web address with /callback.
- R2 CORS: allow PUT with Content-Type from the web address, with no slash at the end.

## Web app on Cloudflare

- Set runtime values as secrets, because a deploy deletes plain text variables added in the dashboard. Set NEXT_PUBLIC_WORKSPACE_ENABLED, NEXT_PUBLIC_WORKOS_REDIRECT_URI and SITE_URL as build variables too.
- Workers rejects some fetch options that Node accepts, such as redirect "error". Test server changes with `npm run preview`.

## Before inviting anyone

- Request logging is off in wrangler.jsonc because invitation paths contain tokens. Keep it off.
- The API address is public. Every route except health checks for a signed-in creator or an invitation. The API docs page is off there.
