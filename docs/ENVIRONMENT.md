# Environment

Use Node from .node-version and npm at the repository root. Configuration templates and setup commands are maintained alongside each service. Keep secrets in local ignored environment files or provider secret stores.

## Local creator workspace

1. Run `npm ci` at the root. Installation builds the shared validation package and generates Prisma Client.
2. Copy `.env.example` to `.env.local` for Next.js and `apps/api/.env.example` to `apps/api/.env` for Nest and Prisma.
3. In your WorkOS development environment register the callback and logout return URL. Set the same client ID in both services. Put the API key and a randomly generated cookie password of at least 32 characters in the web environment. Set WORKOS_ISSUER on the API when the environment uses a custom issuer. [WorkOS Next.js setup](https://workos.com/docs/authkit/nextjs)
4. Install the Neon CLI and run `neon login`, then `neon link` if .neon is missing. neon.ts sends the credentials to apps/api/.env only. Run `neon checkout <name> --create` to work on a development branch and `neon env pull` to refresh credentials. Both connection strings always come from the same branch. Migrations create the allegedly schema, so the URLs need no schema parameter. [Neon connection pooling](https://neon.com/docs/connect/connection-pooling)
5. Run `npm run migrate -w @allegedly/api` on the development database, then `npm run api:build` and `npm run api:start`. Start Next.js separately with `npm run dev`.
6. Enable NEXT_PUBLIC_WORKSPACE_ENABLED before starting or building Next.js to switch marketing entry points from the pre-launch experience to AuthKit. API_BASE_URL is a server-only origin. Production service URLs require HTTPS. Set SITE_URL for canonical public metadata.

## Private image uploads

Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY and R2_BUCKET on Nest only. Use a private development bucket and a bucket-scoped read/write token. Allow PUT from the exact web origin with Content-Type in the bucket CORS settings. Add an R2 lifecycle rule to expire incoming/ objects after one day so abandoned uploads are removed. [Cloudflare presigned URLs](https://developers.cloudflare.com/r2/api/s3/presigned-urls/)

## Limits per visitor

Set WEB_KEY to the same random value on the web app and on Nest, one per environment. Make it with `openssl rand -base64 32`. Set it on the web app first. If only Nest has it, all visitors count as one.

## API tests

Set DATABASE_URL and DATABASE_URL_UNPOOLED to a disposable, migrated PostgreSQL database, run `npm run api:build`, then `npm test -w @allegedly/api`. The tests create and remove their own users. Do not point them at shared data. Without DATABASE_URL in the shell, Prisma reads apps/api/.env and the tests run on the Neon development branch.

## Admin panel

The panel is the allegedly-admin repository. Set ADMIN_SUBJECTS on Nest to the WorkOS user IDs that may use it, separated by commas. Set ADMIN_URL on the web app so report emails link to it. Each WorkOS environment has its own user IDs.

## Push notifications

Set VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY and VAPID_SUBJECT on Nest only. Make a pair with `npx web-push generate-vapid-keys`, one per environment. The subject is the site's https address. Notifications stay hidden until all three are set. Changing the keys makes each browser subscribe again on its next visit.
