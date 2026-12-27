# Frontend architecture

Next.js App Router renders the marketing page and editorial sections on the server. The Experience client provider accepts server-rendered children and centrally opens the contents page, invitation, template previews, legal/contact notices or lazy-loaded viewer. A native dialog handles modal focus and Escape. Launch is the replacement point for future app entry routes.

The nine-slide viewer keeps its answers in component state. Closing or restarting starts a new viewing session. Scratch gestures draw into a local canvas shared with the story renderer, with a button alternative. The deck and desk own their interaction state. Fictional template stories and FAQs live in src/features/content.ts. The desk voice sample uses browser speech synthesis after a user gesture and includes its transcript.

Set SITE_URL to the canonical origin before a production build. Metadata and sitemap use that origin. The sitemap is empty until configured. Local fonts, icons, images and textures ship with the project.

## Creator application

Next.js server components and server actions call the private Nest API via src/lib/workspace.ts. The AuthKit proxy handles the session for workspace routes. The API verifies bearer claims independently, resolves the WorkOS subject, and scopes Prisma queries to that identity. Both services consume packages/contracts. The public cover remains available before provider configuration. The root npm workspace owns builds and dependency locking.
