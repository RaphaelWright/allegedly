# Frontend architecture

Next.js App Router renders the marketing page and editorial sections on the server. The Experience client provider accepts server-rendered children and centrally opens the contents page, invitation, template previews, legal/contact notices or lazy-loaded viewer. A native dialog handles modal focus and Escape. Launch is the replacement point for future app entry routes.

The nine-slide viewer keeps its answers in component state. Closing or restarting starts a new viewing session. Scratch gestures draw into a local canvas, with a button alternative. The deck and desk own their interaction state. Fictional template stories and FAQs live in src/features/content.ts. The desk voice sample uses browser speech synthesis after a user gesture and includes its transcript.

Set SITE_URL to the canonical origin before a production build. Metadata and sitemap use that origin. The sitemap is empty until configured. Local fonts, icons, images and textures ship with the project.
