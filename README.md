# Allegedly.

A mobile-first, interactive magazine cover for the pre-launch storytelling platform. All story material is fictional and runs locally in the browser.

## Run locally

Use the Node.js version in `.node-version` and npm. From the repository root run:

```sh
npm ci
npm run dev
```

Open http://localhost:3000. For the Node.js production preview, run `npm run build:next` followed by `npm start`. Run `npm run lint` and `npm run typecheck` to check the source.

Set `SITE_URL` to the real public origin before building for deployment. This supplies the canonical origin for social images and the sitemap. No secrets or backend services are required.

## Explore

The cover leads into the group chat, three-step introduction, interactive story, eight template previews, creative tools, planned privacy features, FAQ and closing invitation. Get started, Log in and Spill the tea open the pre-launch invitation. The native story viewer supports keyboard and tap navigation, voting, scratch or button reveal, reactions, a verdict and restart.

See [architecture](docs/ARCHITECTURE.md), [design system](docs/DESIGN_SYSTEM.md), [assets and generation prompt](docs/ASSETS.md), [implementation plan](docs/implementation-plan.md) and [future roadmap](docs/future-roadmap.md).

[Testing results and screenshots](docs/TESTING.md) include the measured Lighthouse scores and responsive browser checks.

## Cloudflare Workers

For Workers Builds, use the repository root, set the build command to `npm run build`, and use the standard deploy command `npx wrangler deploy`. Set `SITE_URL` in the build environment to the published origin for the sitemap and sharing metadata.

`npm run preview` builds and runs the site in the local Workers runtime. `npm run deploy` builds and publishes it from an authenticated local shell. To verify packaging in CI without publishing, run `npm run build` followed by `npx wrangler deploy --dry-run`.

## Creator workspace

The authenticated pilot adds WorkOS sign-in, profile onboarding, the Desk, private receipts and Quick Spill stories. See [local configuration](docs/ENVIRONMENT.md), [API routes](docs/API.md) and [current handoff](docs/HANDOFF.md). The marketing site can still run independently with the pre-launch invitation enabled.
