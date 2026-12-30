# Deployment

Status: live since 2026-12-27. The web app runs on Cloudflare Workers at https://allegedly.0xt00thlesss.workers.dev. The API runs on Railway in project allegedly, service api, with two environments:

| Environment | Address                                         | Neon branch | WorkOS     |
| ----------- | ----------------------------------------------- | ----------- | ---------- |
| production  | https://api-production-e75bd0b2.up.railway.app  | production  | production |
| development | https://api-development-267b9be9.up.railway.app | development | staging    |

The live web app belongs with production. Its client ID, API key and API_BASE_URL must all come from the same row.

The API runs in US East beside Neon. wrangler.jsonc and .railway/railway.ts hold the settings. vercel.json is unused for now. railway.json is gone because Railway does not accept it for new services.

## Deploying the API

The service builds from main on GitHub, and Railway deploys each push to both environments, as does Cloudflare. Seen working on 2026-12-27. Apply migrations to both Neon branches before pushing code that needs them.

To deploy by hand, link the Railway CLI to the right environment and run from the repository root:

- Code: `railway up --ci --service api`
- Settings: edit .railway/railway.ts, then `railway config plan` and `railway config apply`

Keys live only in Railway. The settings file does not read or change them.

Production has migrations 1 to 7, applied with the owner's approval. Ask before running new ones there. Production has its own private R2 bucket since 2026-12-29. Development and local work share the older one. Each bucket needs its own token, limited to that bucket, so a development key cannot reach real files.

## Settings

- Railway: DATABASE_URL, DATABASE_URL_UNPOOLED, WORKOS_CLIENT_ID, R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY and R2_BUCKET. WORKOS_ISSUER is optional and unset. Do not set NODE_ENV as a variable, because the install would skip the build tools.
- Cloudflare: the names in .env.local. API_BASE_URL is the production API address. SITE_URL and NEXT_PUBLIC_WORKOS_REDIRECT_URI use the web address.
- WorkOS production: add the web address with /callback.
- R2, on the production bucket: public access off. CORS allows PUT with Content-Type from the web address, with no slash at the end. A lifecycle rule deletes incoming/ after one day. Always give that rule its prefix, or it deletes everyone’s files.
- WEB_KEY: the same value on Cloudflare, as a secret, and on Railway. Cloudflare first. See ENVIRONMENT.md.

## Turning on push notifications

Migration 202612280001_push is on both Neon branches since 2026-12-28. Make a key pair for each Railway environment and set VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT there. See ENVIRONMENT.md.

Migrations 202612290001_avatar, 202612290002_board_links and 202612290003_board_views are on both Neon branches since 2026-12-29. Migration 202612290004_leaks is on both since 2026-12-30.

## Web app on Cloudflare

- Set runtime values as secrets, because a deploy deletes plain text variables added in the dashboard. Set NEXT_PUBLIC_WORKSPACE_ENABLED, NEXT_PUBLIC_WORKOS_REDIRECT_URI and SITE_URL as build variables too.
- Workers rejects some fetch options that Node accepts, such as redirect "error". Test server changes with `npm run preview`.
- Accounts that are created but never reach the code page mean WorkOS refused the sign-in. Check that the client ID and API key share an environment, and that email and password sign-in is on there.
- EMAIL_FROM must use a domain verified in Resend. The resend.dev sender only reaches the Resend account's own address.

## Before inviting anyone

- Request logging is off in wrangler.jsonc because invitation paths contain tokens. Keep it off.
- The API address is public. Every route except health checks for a signed-in creator or an invitation. The API docs page is off there.
