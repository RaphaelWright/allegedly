# Allegedly — AI Engineering Instructions

You are contributing to Allegedly, a mobile-first private
interactive storytelling platform.

## Required reading

Before beginning any development task, read:

- PRODUCT_SPEC.md
- docs/ARCHITECTURE.md
- docs/DESIGN_SYSTEM.md
- docs/PROGRESS.md
- docs/DECISIONS.md

Read additional documentation relevant to your task.

These documents establish the shared product vision,
technical architecture and implementation progress.

Inspect the current codebase before making changes.

## Technology stack

Frontend:
- Next.js App Router
- TypeScript
- Tailwind CSS
- Motion for React
- GSAP
- Zustand
- TanStack Query

Backend:
- NestJS
- Prisma ORM
- REST API
- WebSockets

Infrastructure:
- Neon PostgreSQL
- WorkOS AuthKit
- Cloudflare R2
- Vercel
- Railway

Do not introduce alternative authentication, database,
storage or backend providers without explicit approval.

## Design requirements

Allegedly has a distinctive Y2K gossip magazine,
scrapbook and classified-document aesthetic.

Preserve the established visual identity.

Reference the approved designs located in:

docs/references/

Prioritise mobile-first development.

Avoid generic SaaS interfaces.

Use reusable visual components, physical-looking
decorative assets, editorial typography and intentional
micro-interactions.

Visually inspect frontend changes whenever possible.

## Engineering principles

- Use strict TypeScript.
- Preserve existing functionality.
- Respect existing architectural decisions.
- Keep business logic within NestJS.
- Validate all external inputs.
- Implement resource-level authorisation.
- Use database migrations.
- Maintain reusable components.
- Handle loading, empty and error states.
- Consider mobile performance.
- Avoid unnecessary dependencies.
- Never expose credentials.
- Never silently bypass authentication.
- Never represent mock functionality as completed work.

## Collaboration

This repository is developed using both Codex and
Claude Code.

Other contributors may be working concurrently.

Before making changes:

1. Inspect git status.
2. Review relevant existing implementations.
3. Read the latest progress documentation.
4. Identify files relevant to your task.
5. Preserve unrelated changes.

Do not overwrite another contributor's uncommitted work.

Avoid unnecessary repository-wide refactoring.

When changing shared interfaces, document the change
and update affected consumers within your assigned scope.

Do not independently redefine API contracts, database
relationships or shared story document formats.

## Development workflow

For every task:

1. Understand the requirements.
2. Inspect relevant files.
3. Identify dependencies.
4. Implement the requested functionality.
5. Run relevant tests.
6. Run type checking and linting.
7. Verify the implementation.
8. Update relevant documentation.
9. Summarise completed work and limitations.

Continue through all available implementation work
without stopping unnecessarily for routine decisions.

## Documentation

Maintain docs/PROGRESS.md after substantial changes.

Record:

- Completed functionality
- Modified modules
- Architectural decisions
- Database changes
- Required configuration
- Test results
- Known limitations
- Outstanding tasks

Record significant architectural decisions in
docs/DECISIONS.md.

Keep documentation concise and current.

## Prohibited actions

- Destructive production migrations without approval
- Unauthorised production deployments
- Committing credentials
- Replacing approved technology providers
- Overwriting unrelated contributor changes
- Removing working features without justification
- Implementing unrelated roadmap features
- Silently modifying approved design direction

## Definition of done

A task is complete when its functionality has been
implemented, relevant checks have been performed,
documentation has been updated where necessary,
and remaining limitations have been disclosed.

Read docs/HANDOFF.md at session start and update it after each verified milestone. Next.js lives under src and the Nest API under apps/api. Both agents can continue any module.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
