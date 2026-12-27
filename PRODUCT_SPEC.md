# Allegedly product specification

The application roadmap below supersedes the phase restrictions in the archived Issue 001 marketing brief. Both agents share all modules. Neon PostgreSQL is the approved database provider. NestJS owns all database access through Prisma.

Product name: Allegedly.

Tagline: Some stories deserve a presentation.

Allegedly is a mobile-first private interactive storytelling platform that allows users to transform personal experiences, gossip, dating updates, friendship drama and everyday situations into entertaining interactive digital stories.

Instead of sending dozens of screenshots, disconnected voice notes and lengthy explanations, users can create beautifully designed interactive presentations and share them through a single private link.

Recipients can open these stories directly in their browsers, react, vote, comment and participate without installing an application or necessarily creating an account.

The product combines elements of:

- Instagram Stories
- Canva
- Interactive documentaries
- PowerPoint nights
- Digital scrapbooks
- Private group chats
- Interactive magazines

Our primary audience is Gen Z and young millennials, particularly women who enjoy sharing stories with their friends.

The personality of the product is playful, feminine, fashionable, humorous, expressive and slightly chaotic.

The primary product objective is to allow someone to create and share a genuinely entertaining interactive story in under three minutes.

Read the attached Allegedly PDF for additional product context, business objectives, creative direction and monetisation opportunities.

Treat the supplied design references as the approved visual direction.

# 7. APPLICATION FEATURES

The complete application will include the following modules.

## Authentication

- WorkOS sign-up
- Sign-in
- Sign-out
- Session management
- User synchronisation
- Protected routes
- Account deletion

## Onboarding

Create a short, expressive onboarding experience.

Screen 01:

WELCOME TO THE DEPARTMENT.

Screen 02:

WHAT SHOULD WE CALL YOU?

Collect display name, username and optional avatar.

Screen 03:

WHAT'S YOUR TYPE?

Allow users to select a preferred storytelling aesthetic.

Screen 04:

OFFICIALLY CLEARED FOR GIST.

Display an animated approval stamp.

Redirect to the dashboard.

## The Desk

The primary authenticated homepage.

Reproduce the supplied mobile dashboard reference as accurately as possible.

Header:

- Allegedly. wordmark
- Notification bell
- Profile photograph

Greeting:

HEY, {FIRST_NAME}.

Supporting copy:

Anything we should know?

Decorative elements:

- Lipstick kiss
- Chrome star
- Handwritten arrow

Create four interactive folders.

1. My Gists

Pink physical folder containing published stories.

2. Drafts

Butter yellow physical folder containing unfinished stories.

3. Shared With Me

Lilac physical folder containing received stories.

4. Receipts

Metallic silver envelope containing personal media.

Each folder must be constructed from independent layers.

- Back panel
- Paper inserts
- Photographic previews
- Front panel
- Folder tab
- Label
- Counter
- Stickers
- Shadow

Animate the layers independently.

Folders should physically open when selected.

Include a recent drafts section.

Headline:

PICK UP WHERE YOU LEFT OFF.

Use real database-backed information.

Provide intentional empty states for new accounts.

## Navigation

Mobile fixed bottom navigation:

- Desk
- Gists
- + Spill
- Inbox
- Profile

The Spill button should be the dominant action.

Adapt the desktop experience into an expressive creative workstation.

## Gist management

Users can:

- Create
- Edit
- Duplicate
- Rename
- Preview
- Publish
- Unpublish
- Archive
- Delete
- Share
- Manage permissions

Support stable published versions while maintaining editable drafts.

## Receipts vault

A personal media library.

Support:

- Screenshot uploads
- Image uploads
- Voice notes
- Media organisation
- Search
- Selection
- Deletion
- Asset reuse
- Storage usage

Use Cloudflare R2 for storage.

## Story creation

When users select + Spill, offer:

- Quick Spill
- Start from a template
- Start from scratch

Quick Spill is the primary creation experience.

## Guided creation flow

Step 01 — Title

What are we calling this situation?

Step 02 — Template

How dramatic are we being?

Step 03 — Cast

Who's involved?

Step 04 — Background

Give us some context.

Step 05 — Receipts

Let's see the receipts.

Step 06 — Plot twist

Please tell me there's more.

Step 07 — Verdict

What do you want the girls to say?

Step 08 — Generate story

Use deterministic template rules to generate editable slides.

Step 09 — Preview and share

Allow users to edit, preview, save or publish.

Do not require AI for basic story generation.

## Story templates

Initial templates:

- Classified
- Hot Off The Press
- Dear Diary

Future templates:

- The Documentary
- Your Honour
- Corporate Baddie
- The Lore
- Emergency Broadcast

Each template has its own colours, typography, assets, layouts, transitions and interactive effects.

# 8. STORY ENGINE

Build a shared document-based rendering engine.

Every story should be stored as a validated, versioned JSON document.

Use a fixed 9:16 logical canvas.

Suggested dimensions:

1080 × 1920.

Each story contains:

- ID
- Schema version
- Title
- Template
- Cover
- Settings
- Slides

Each slide contains:

- ID
- Type
- Background
- Elements
- Transition
- Duration
- Advance behaviour

Each element contains:

- ID
- Type
- Position
- Dimensions
- Rotation
- Opacity
- Layer order
- Animation
- Element-specific configuration

Supported elements:

- Text
- Image
- Sticker
- Drawing
- Audio
- Poll
- Reveal
- Character cards
- Shapes
- Decorative frames

The editor and viewer must render the same document consistently.

Implement schema validation and document migrations.

Do not allow arbitrary executable code in story documents.

# 9. STORY EDITOR

Build a mobile-first visual editor.

Top toolbar:

- Close
- Undo
- Redo
- Saving status
- Preview
- Publish

Main area:

- Interactive story canvas

Below canvas:

- Horizontally scrollable slide filmstrip
- Add slide
- Duplicate
- Reorder
- Delete

Bottom toolbar:

- Text
- Receipts
- Stickers
- Voice
- Draw
- Reveal
- Poll
- Background
- More

Support:

- Drag
- Resize
- Rotate
- Pinch gestures
- Alignment guides
- Snapping
- Layer ordering
- Text formatting
- Cropping
- Image annotations
- Permanent redaction
- Voice recording
- Element duplication
- Undo and redo

Use Zustand for editor state.

Use IndexedDB for local draft recovery.

Implement debounced backend synchronisation.

Handle offline editing and conflicting draft versions.

# 10. INTERACTIVE EFFECTS

Build reusable interactive effects.

- Scratch to reveal
- Tap to uncover
- Peel a sticky note
- Open an envelope
- Classified reveal
- Stamp effect
- Polaroid drop
- Typewriter animation
- Confetti
- Dramatic blackout
- Paper tear
- Flash photography

Prioritise scratch-to-reveal and envelope opening for the MVP.

Support accessibility alternatives.

Distinguish permanent privacy redactions from visual reveal effects.

# 11. PRIVATE SHARING

Users publish stories and generate private invitation links.

Example:

/g/{invitationToken}

Support:

- Guest viewing
- Creator approval
- Optional PIN
- Expiration
- Invitation revocation
- Participant removal
- Reaction permissions
- Comment permissions
- Shareable invitation cards
- Native browser sharing
- Copy link fallback

Recipients should not need an account to view an authorised story.

Use scoped guest sessions.

Private media must remain protected.

Use generic social link previews unless the creator explicitly permits more information.

# 12. STORY VIEWER

Build a lightweight immersive story viewer.

Initial experience:

A sealed pink envelope.

FOR YOUR EYES ONLY.

Button:

Break the seal.

Once access is authorised, animate the envelope opening.

Viewer functionality:

- Tap right to advance
- Tap left to go back
- Hold to pause
- Progress indicators
- Sound controls
- Voice note playback
- Interactive reveals
- Polls
- Predictions
- Reactions
- Comments
- Resume progress
- Replay

Preload upcoming authorised assets progressively.

Optimise for mobile data usage.

Final CTA:

NOW IT'S YOUR TURN.

Spill the tea ↗

# 13. SOCIAL FEATURES

Implement:

- Slide-specific reactions
- Branded reaction stickers
- Comments
- Replies
- Predictions
- Polls
- Final verdicts
- Spoiler protection
- Real-time updates
- In-app notifications

Branded reaction stickers include:

- GIRL???
- THE AUDACITY
- STAND UP!
- I KNEW IT
- FREE MY GIRL
- HERH!
- EI???
- CONTINUE PLEASE
- WE NEED A MEETING

Use NestJS WebSocket gateways for live interactions.

Provide REST-based fallback behaviour.

# 14. DATABASE REQUIREMENTS

Design a relational PostgreSQL schema with Prisma.

Required entities:

- User
- UserSettings
- Gist
- StoryVersion
- Asset
- AssetReference
- Template
- Invitation
- Participant
- GuestSession
- Reaction
- Comment
- Poll
- PollOption
- PollVote
- ViewProgress
- Notification
- Report
- Block

Use JSONB for validated story documents.

Implement:

- Appropriate indexes
- Foreign keys
- Unique constraints
- Version tracking
- Migration history
- Resource ownership
- Access control
- Deletion workflows

Add models progressively as their respective features are implemented.

Avoid overengineering future functionality.

# 15. BACKEND MODULES

Organise NestJS into modules.

- Auth
- Users
- Profiles
- Settings
- Gists
- StoryVersions
- Templates
- Assets
- Storage
- Invitations
- Participants
- GuestSessions
- Reactions
- Comments
- Polls
- Notifications
- Moderation
- Realtime
- Health
- Database
- Config

Use:

- Controllers
- Services
- DTOs
- Validation
- Guards
- Consistent exceptions
- OpenAPI documentation
- Automated tests

Keep business logic in services.

Implement a versioned API using /v1.

# 16. SECURITY AND PRIVACY

Allegedly will handle sensitive personal information.

Implement:

- Private stories by default
- Explicit sharing permissions
- Resource-level authorisation
- Protected guest sessions
- Secure storage credentials
- Signed asset access
- Input validation
- Rate limiting
- Upload validation
- Permanent redaction
- Metadata removal
- Reporting
- Blocking
- Revocation
- Account deletion

Do not expose private information through search engines, analytics, previews or public storage.

Do not promise screenshot prevention.

Users should be encouraged to anonymise personal information and share responsibly.

Do not create a public directory of individuals or private accusations.

# 17. FUTURE MONETISATION

Prepare the architecture for:

- Free accounts
- Allegedly Plus subscriptions
- One-time template purchases
- Premium sticker packs
- Hosted presentation nights
- Template marketplace commissions
- Sponsored creative collections

Potential pricing experiments:

- GHS 20 monthly subscription
- GHS 5–15 template packs
- GHS 30 hosted sessions

These are experimental assumptions.

Do not implement payments during the initial development milestone.

Keep essential privacy features free.

# 18. FUTURE FEATURES

Document but defer:

- Episodes and seasons
- Watch Together
- AI-assisted storytelling
- Collaborative editing
- Video editing
- Story exports
- Custom sticker generation
- Presentation night mode
- Annual story recaps
- Web push notifications
- Premium subscriptions


## Pilot and revenue assumptions from the product PDF

Test with existing friend groups on iOS, Android and in-app browsers. Measure first-share time, guest completion, votes and repeat creation using anonymous counts. Pilot one-off GHS 10 story packs before subscriptions. The illustrative scenario combines 150 packs, 80 Plus members at GHS 20 and 20 event passes at GHS 30 for GHS 3,700 monthly gross. GHS 1,600 is recurring. Track payment fees, refunds, hosting, media, moderation and renewals separately. Keep viewing, voting and essential privacy free.

---

## Archived Issue 001 marketing requirements

# ALLEGEDLY — MASTER DEVELOPMENT PROMPT

You are a senior creative frontend engineer, product designer, interaction designer and software architect. You are building Allegedly, a mobile-first interactive storytelling platform with an unapologetically playful, feminine and expressive visual identity.

Approach this project with the creative ambition of an award-winning digital design studio and the engineering discipline of a production software company.

Read this entire document before writing any code.

# 1. PRODUCT OVERVIEW

Allegedly is a private, interactive storytelling platform that allows people to turn their personal stories, gossip, dating experiences, friendship drama and everyday situations into entertaining, shareable digital presentations.

Instead of sending friends dozens of screenshots, lengthy voice notes and disconnected messages, users can create beautifully designed interactive stories and share them through a single link on WhatsApp, Snapchat, Instagram, iMessage and other messaging platforms.

Recipients can experience these stories directly in their browser without installing an application.

The experience combines:

- Instagram Stories
- Canva
- Interactive magazines
- Digital scrapbooks
- PowerPoint night presentations
- Private group chats
- Interactive documentaries

The platform should make storytelling feel ridiculously entertaining.

The primary audience is Gen Z and young millennials, particularly women who enjoy sharing personal stories with their close friends.

The product should feel culturally relevant, expressive, humorous, fashionable and slightly unserious.

## Brand name

Allegedly.

The full stop is an intentional part of the visual identity.

## Primary tagline

Some stories deserve a presentation.

## Primary call to action

Spill the tea ↗

## Supporting brand phrases

- Girl, I have tea.
- The group chat deserves better.
- Sources close to the situation...
- Between us, obviously.
- She's got receipts.
- The plot thickens.
- Unfortunately, there's more.
- For legal reasons, it's all alleged.
- Your story. Your receipts. Your version.
- Make it dramatic.
- Some information requires a presentation.
- The girls need to know.

# 2. CURRENT DEVELOPMENT PHASE

We are starting with the public-facing marketing website ONLY.

Do not build the authenticated application yet.

The purpose of this phase is to establish the visual identity, design system, creative direction, reusable components, animations and public marketing experience for Allegedly.

The marketing website must be a complete, production-quality experience in its own right.

For this phase, do not implement:

- Authentication
- User registration
- User dashboards
- Story creation editors
- Real database connections
- Backend services
- Actual file uploads
- Payment processing
- Real-time infrastructure
- Production invitation systems
- User-generated content
- AI integrations

You may create fully functional frontend demonstrations using fictional, locally stored content to explain the product.

Do not create unnecessary backend scaffolding or install backend dependencies during this phase.

Focus entirely on delivering an exceptional marketing website.

# 3. LONG-TERM TECHNOLOGY STACK

The complete product will eventually use the following architecture.

## Frontend

- Next.js with App Router
- TypeScript
- React
- Tailwind CSS
- Motion for React
- GSAP where advanced animation is necessary
- Zustand for future application state management

## Backend

- NestJS
- TypeScript
- REST API
- Modular architecture
- OpenAPI documentation

## Database

- Neon PostgreSQL
- Neon will be used primarily as the database provider.
- Database access will be managed through the NestJS backend.
- Do not use Neon Auth.

## Authentication

- WorkOS AuthKit
- WorkOS will manage authentication and identity.
- Application-specific profile information will be stored in PostgreSQL.

## Storage

- Cloudflare R2
- Private storage for user-generated content
- Cloudflare CDN for public marketing assets
- Signed URLs for protected content

## Future infrastructure

- Vercel for the frontend
- Railway for the NestJS backend
- Sentry for error monitoring
- PostHog for product analytics

Keep these future architectural decisions in mind when organising the frontend.

Do not implement them during the marketing website phase.

# 4. VISUAL DESIGN DIRECTION

The website should feel like:

A Y2K teenage gossip magazine meets a classified intelligence agency, designed by a fashion magazine art director who has access to the group chat.

The aesthetic combines:

- Early 2000s celebrity magazines
- Contemporary Gen Z editorial design
- Y2K fashion
- Physical scrapbooks
- Photocopied magazine clippings
- Classified documents
- Feminine detective aesthetics
- Playful neo-brutalism
- Handmade collages
- Pop culture
- Digital nostalgia

The visual experience should feel tactile, physical and expressive.

Imagine that someone physically assembled the website using printed photographs, magazine cutouts, glue, handwritten notes, lipstick, stickers, scissors and transparent tape.

The website should feel intentionally chaotic in its artistic direction while remaining extremely simple to navigate.

The level of execution should be comparable to an Awwwards-quality creative website.

Every section should have a distinct art direction while belonging to the same brand universe.

# 5. DESIGN REFERENCES

I will provide reference images of the approved desktop and mobile landing page designs.

Treat the supplied reference images as the primary visual source of truth.

Study them carefully before implementing.

Pay particular attention to:

- Typography
- Relative scale
- Spacing
- Image positioning
- Overlapping elements
- Colour relationships
- Visual hierarchy
- Paper textures
- Shadows
- Decorative elements
- Button styling
- Desktop composition
- Mobile composition
- The relationship between the logo and hero photography

Reproduce the visual language and composition as faithfully as possible.

Do not reinterpret the references into a generic modern startup website.

Do not use the entire reference image as a page background.

Do not place interactive elements over a flattened screenshot.

Reconstruct the design using real HTML, CSS, SVGs, typography, reusable components and individual transparent image assets.

All text, buttons, navigation and interactive elements must be functional and independently rendered.

# 6. BRAND DESIGN SYSTEM

## Colour palette

Create CSS custom properties and semantic design tokens for the following colours.

--color-pink: #FF3E9F;
--color-bubblegum: #FF8DC7;
--color-cherry: #E3224F;
--color-butter: #FFF19C;
--color-yellow: #FFF44F;
--color-lilac: #C9B5FF;
--color-paper: #FAF6ED;
--color-ink: #191719;
--color-acid: #D5FA69;
--color-white: #FFFFFF;

The approved reference images should take precedence when fine-tuning these colours.

The primary background should be warm, textured, slightly imperfect paper cream.

Use bright pink as the dominant brand accent.

Use black for strong typography, outlines and physical-looking shadows.

Use yellow, lilac, cherry red and chrome as expressive secondary accents.

Avoid unnecessary gradients.

## Typography

Typography is one of the most important parts of this website.

Use a carefully selected combination of display, editorial, handwritten and functional typefaces.

### Wordmark

The Allegedly. wordmark should be:

- Extremely bold
- High-contrast serif
- Dramatically italicised
- Tightly kerned
- Hot pink
- Accompanied by a hard black offset shadow
- Expressive and oversized
- Reminiscent of a vintage fashion magazine masthead

Explore typefaces such as:

- Bodoni Moda Black Italic
- Playfair Display Black Italic
- Libre Bodoni Bold Italic
- A custom SVG wordmark

Prioritise visual similarity to the approved references.

Consider creating a custom SVG wordmark if a standard font cannot achieve the correct appearance.

### Headlines

Use an extremely bold, condensed, editorial typeface.

Explore:

- Anton
- Anton SC
- Barlow Condensed Black
- Oswald Bold

Apply controlled italic transformations where necessary.

Headlines should feel like sensational magazine headlines.

### Body text

Use a modern, highly legible sans-serif such as:

- DM Sans
- Plus Jakarta Sans
- Manrope

### Handwritten annotations

Explore:

- Caveat
- Kalam
- Permanent Marker

Handwriting should feel authentic and personal.

### Technical and classified labels

Use a monospaced typeface such as:

- IBM Plex Mono
- Space Mono

Use next/font or properly licensed local font files.

Avoid layout shifts during font loading.

# 7. VISUAL ASSET DIRECTION

Create an organised collection of individual visual assets.

The following assets will be required throughout the website:

- Transparent photographic cutout of two young adult Black women whispering
- Chrome inflated stars
- Chrome hearts
- Pink metallic hearts
- Lipstick kiss marks
- Silver paper clips
- Torn paper strips
- Transparent adhesive tape
- Handwritten arrows
- Hand-drawn stars
- Scribbles and underlines
- Butter yellow explosion stickers
- Pink manila folders
- Lilac folders
- Classified stamps
- Polaroid frames
- Paper textures
- Photocopy grain
- Redacted text strips
- Retro flip phones
- Silver envelopes
- Pink envelopes
- Wax seals
- Film strips
- Magazine cutouts
- Notebook paper
- Receipt paper

Use a combination of transparent WebP assets, SVG illustrations, CSS and high-quality photography.

Decorative assets should feel like physical objects photographed or scanned onto the page.

Avoid emoji as a substitute for designed visual assets.

Avoid generic icon libraries for expressive decorative elements.

Standard functional icons may use Lucide React or custom SVGs.

If image generation is available, use it to create original, cohesive assets.

If an essential asset is unavailable, create a dedicated asset specification document containing the exact filename, dimensions, transparency requirements, placement and detailed image generation prompt.

Continue implementing the rest of the website using clearly replaceable assets.

Do not silently substitute unrelated stock photography.

# 8. MARKETING WEBSITE STRUCTURE

Build the following sections in order.

Each section must have a unique composition.

Avoid repeating the same component layout throughout the website.

## SECTION 01 — Navigation

Create a slim, magazine-inspired navigation bar.

### Desktop

Left:

- Red lipstick kiss
- ISSUE 001 in monospaced typography

Centre:

- How it works
- Templates

Right:

- Log in
- Get started ↗

The Get started button should be a black pill with white typography.

Include a thin black horizontal divider underneath the navigation.

Use generous horizontal alignment with the main page composition.

### Mobile

Left:

- Lipstick kiss
- ISSUE 001

Right:

- Get started ↗
- Two-line hamburger menu

The mobile menu should open as an animated full-screen magazine contents page.

Include oversized editorial navigation links, handwritten numbering and decorative stickers.

Provide accessible keyboard navigation, focus management and escape-to-close behaviour.

The navigation should remain compact and should never overpower the hero.

## SECTION 02 — Magazine Cover Hero

This is the most important section of the entire marketing website.

Reproduce the supplied desktop and mobile references as closely as possible.

The hero should immediately communicate the personality and purpose of Allegedly.

### Wordmark

Display an enormous Allegedly. masthead that stretches across almost the entire available width.

It should feel like the masthead of a physical gossip magazine.

Use tight spacing, dramatic italic typography, hot pink and a hard black offset shadow.

The wordmark should scale fluidly with the viewport.

Avoid clipping the full stop.

### Hero photography

Use a high-quality editorial photograph of two stylish young adult Black women.

One woman is whispering into the other woman's ear.

The first woman has long braids, glossy lips, manicured nails and stylish accessories.

The second woman is wearing pink-tinted glasses, looking directly at the viewer with a dramatically surprised expression.

Their clothing should incorporate pink and lilac.

The photograph should have:

- Direct editorial flash photography
- Authentic skin texture
- Expressive facial reactions
- Contemporary fashion styling
- Transparent background
- A subtle white cutout border
- Magazine collage treatment

The photograph should feel energetic, relatable and culturally relevant.

### Hero headline

GIRL, I HAVE
TEA.

Render this in extremely bold, condensed black typography.

Place an imperfect, hand-drawn red double underline beneath TEA.

### Supporting copy

Turn your gist into a private story your friends can tap through.

### Primary CTA

Spill the tea ↗

The primary CTA should have:

- Bright pink background
- Thick black border
- Hard black offset shadow
- Bold black typography
- Slightly rounded corners
- Physical press interaction

### Secondary CTA

Watch a demo

Include a circular outlined play icon.

### Decorative elements

- Yellow explosion sticker reading SHE HAS RECEIPTS!
- Chrome inflated star
- Hand-drawn black sparkles
- Torn paper note reading "between us, obviously"
- Transparent tape
- Handwritten curved arrow
- Red marker underline
- Subtle photocopy texture

### Desktop composition

- Navigation at the top.
- Oversized wordmark below navigation.
- Editorial headline and CTA content on the left.
- Large photographic composition on the right.
- Photography should overlap the lower portion of the wordmark.
- Decorative assets should break the underlying grid intentionally.
- Horizontal yellow ticker at the bottom of the composition.

Aim to make the desktop hero feel like one complete magazine cover.

### Mobile composition

The mobile version must be independently art-directed.

Do not simply shrink the desktop composition.

Order:

1. Compact navigation
2. Full-width Allegedly. wordmark
3. Large photographic composition
4. Decorative stickers and handwritten notes
5. Torn paper transition
6. Oversized headline
7. Supporting paragraph
8. Full-width Spill the tea button
9. Watch a demo
10. Yellow scrolling ticker

Preserve the composition of the supplied mobile reference.

Do not force everything into a fixed 100vh container if this compromises readability.

## SECTION 03 — Scrolling News Ticker

Create a bright yellow horizontal ticker with bold black condensed typography.

Content:

★ PLOT TWISTS
★ VOICE NOTES
★ RECEIPTS
★ LIVE REACTIONS
★ PRIVATE LINKS
★ SECRET REVEALS
★ POLLS
★ BREAKING NEWS
★ THE GIRLS HAVE SPOKEN

The ticker should loop seamlessly.

It should feel like a combination of breaking news graphics and a fashion magazine promotional strip.

Use CSS transforms for performance.

Provide reduced-motion support.

## SECTION 04 — The Problem

Art direction:

A chaotic collection of fictional group chat screenshots, voice notes, missed messages, overlapping photographs and handwritten annotations.

The composition should communicate how difficult it is to follow a long story across multiple disconnected messages.

Headline:

THE GROUP CHAT
IS CONFUSED.

Supporting copy:

Thirty screenshots. Seven voice notes. Three different timelines. And someone still asking, “Wait, who’s that?”

Create a visual collage containing fictional messages such as:

- Wait, start again.
- Who's Michael?
- Send the screenshot.
- Girl, I just woke up.
- Which one is his cousin?
- I'm lost.
- Someone summarise.
- 47 unread messages.

Use fictional names and original messaging-inspired components.

Do not reproduce the exact interface of an existing messaging application.

Include a handwritten annotation:

There has to be a better way.

As the user scrolls, the scattered messages should progressively organise themselves into a cohesive story presentation.

This transition should introduce Allegedly's solution.

## SECTION 05 — How It Works

Headline:

SO BASICALLY...

Supporting copy:

Here's how to turn a situation into a production.

Create a playful three-step experience using physical stationery and storytelling assets.

### Step 01 — Spill

Tell us what happened.

Add your screenshots, photos, voice notes and all the necessary context.

Visual direction:

An open pink folder with receipts, Polaroids and paper inserts spilling out.

### Step 02 — Make it dramatic

Pick a theme. Add captions, polls, reactions and a perfectly timed plot twist.

Visual direction:

An interactive scrapbook-style story canvas with draggable-looking stickers and handwritten annotations.

### Step 03 — Summon the girls

Share one private link and let the reactions begin.

Visual direction:

A sealed pink envelope opening to reveal an invitation card.

Include a playful CTA:

Okay, I'm listening ↗

On desktop, explore a connected horizontal composition or scroll-driven editorial sequence.

On mobile, create a natural vertical storytelling experience with subtle transitions.

Avoid three identical feature cards.

## SECTION 06 — Interactive Product Demo

This is the most important conversion section after the hero.

Create a genuinely interactive demonstration of an Allegedly story.

The demo must work entirely on the frontend using fictional local content.

Visitors should be able to experience what receiving a gist feels like.

Headline:

YOU HAD TO
BE THERE.

Supporting copy:

Actually, you didn't. Here's the whole story.

The demo should support:

- Tap to advance
- Tap to go back
- Progress indicators
- Animated entrances
- Fictional screenshots
- Interactive poll
- Scratch-to-reveal interaction
- Reaction stickers
- Final verdict
- Restart
- Close

On desktop, display the demonstration within a portrait story frame surrounded by editorial decorations.

On mobile, open the demonstration in an immersive full-screen viewer.

The Watch a demo button in the hero should launch this experience.

### Demo storyline

Slide 01:

HE SAID SHE
WAS HIS COUSIN.

A short documentary based on unfortunate events.

Slide 02:

Remember that guy I told you about?

Yeah. That one.

Slide 03:

Present a fictional message screenshot.

"Babe, that's literally my cousin."

Attach an Exhibit A label.

Slide 04:

Audience poll.

At this point, would you believe him?

Options:

- Absolutely.
- Something isn't adding up.
- I've seen this movie before.

Allow the visitor to select an answer.

Slide 05:

Black screen with dramatic typography.

Unfortunately for him...
I was bored on a Tuesday.

Slide 06:

Scratch-to-reveal interaction.

The visitor scratches away a silver coating to reveal:

HAPPY 2-YEAR ANNIVERSARY, BABY.

Provide a tap-to-reveal alternative.

Slide 07:

THE PLOT THICKENS.

Allow visitors to select animated reaction stickers.

- GIRL???
- THE AUDACITY
- I KNEW IT
- STAND UP!
- HERH!

Slide 08:

THE VERDICT.

What are we doing?

- Block him.
- Ask for an explanation.
- Walk away.
- Emergency meeting.

Slide 09:

ANYWAY...

Your turn.

CTA:

Spill the tea ↗

All demo interactions should be functional.

Do not require a backend or authentication.

Do not invent real-time viewer counts, live participants or genuine user testimonials.

Keep the demo architecture reusable for the future story viewer.

## SECTION 07 — Story Templates

Headline:

HOW DRAMATIC
ARE WE BEING?

Supporting copy:

Every situation deserves the right presentation.

Design an interactive collection of physical-looking story covers.

Each template should have a completely different visual identity.

### 01. Classified

- Manila folders
- Confidential stamps
- Black redactions
- Paper clips
- Evidence labels
- Typewriter lettering

### 02. Hot Off The Press

- Celebrity gossip magazine
- Explosive headlines
- Bold pink and yellow
- Flash photography
- Tabloid cutouts

### 03. Dear Diary

- Pink journals
- Handwritten notes
- Heart stickers
- Lined notebook paper
- Soft nostalgic textures

### 04. The Documentary

- Cinematic black background
- Film grain
- White subtitles
- Film strips
- Dramatic editorial imagery

### 05. Your Honour

- Courtroom documents
- Evidence numbers
- Official-looking stamps
- Verdict cards
- Serious typography

### 06. Corporate Baddie

- Ridiculously formal business presentations
- Charts
- Executive summaries
- Corporate typography
- Unserious subject matter

### 07. The Lore

- Scrapbook photography
- Polaroids
- Tape
- Doodles
- Personal annotations

### 08. Emergency Broadcast

- Breaking news
- Scrolling headlines
- Red alerts
- Broadcast graphics
- Developing story labels

Display the templates as a slightly overlapping deck of physical magazine covers or collectible cards.

Support horizontal dragging, touch swiping and keyboard navigation.

On interaction, the selected card should rise, straighten and reveal more information.

Provide a functional template preview with fictional sample content.

Avoid a generic grid of white cards.

## SECTION 08 — Creative Features

Headline:

BRING THE
RECEIPTS.

Create an expressive interactive collage demonstrating the creative tools available in Allegedly.

Include:

- Screenshot annotations
- Voice note narration
- Scratch-to-reveal
- Secret envelopes
- Interactive polls
- Reaction stickers
- Plot twists
- Story updates

Each feature should have its own small visual demonstration.

Examples:

- A ringing retro flip phone for voice notes.
- A silver scratch card for reveals.
- A classified stamp for verdicts.
- A handwritten sticky note for captions.
- A paper envelope for private invitations.
- A Polaroid with a red marker circle for receipts.

Allow users to interact with selected decorative objects.

These interactions should work on touch devices.

The section should feel like exploring the contents of someone's extremely interesting desk.

## SECTION 09 — Privacy

Headline:

BETWEEN US.
OBVIOUSLY.

Create a calmer, more intimate composition featuring a sealed pink envelope, lipstick mark, folded paper and silver fastening details.

Supporting copy:

Choose who gets the link, who gets to watch and when the story disappears.

Highlight the planned privacy capabilities:

- Private invitations
- Guest access controls
- Expiring links
- Optional PIN protection
- Personal information redaction
- Revocable access

Present these as intended product capabilities while the application is under development.

Do not promise absolute confidentiality, screenshot prevention, end-to-end encryption or other security capabilities that have not been implemented and verified.

Include a subtle reminder encouraging people to share responsibly and respect other people's privacy.

## SECTION 10 — Frequently Asked Questions

Art direction:

A magazine advice column mixed with handwritten questions and folded paper notes.

Headline:

YOU HAVE
QUESTIONS.

Handwritten annotation:

We have answers. Allegedly.

Create an accessible animated accordion.

Questions:

- What exactly is Allegedly?
- Do my friends need to download anything?
- Do my friends need an account?
- Can I share a gist through WhatsApp or Snapchat?
- Can I control who sees my story?
- Can I update a story after sharing it?
- Can I make more than one episode?
- Is Allegedly free?
- Can people screenshot my stories?
- When can I start using it?

Write concise, natural and honest answers.

Do not invent pricing, launch dates or completed capabilities.

## SECTION 11 — Final CTA

Create a dramatic closing composition.

Use a bright pink background or a full-bleed editorial collage.

Headline:

SO...
WHAT HAPPENED?

Supporting copy:

The girls are waiting.

Primary CTA:

Spill the tea ↗

Add scattered Polaroids, lipstick kisses, handwritten arrows, silver stars and small editorial annotations.

This section should feel like the back cover of a magazine.

## SECTION 12 — Footer

Include:

- Oversized Allegedly. wordmark
- How it works
- Templates
- Watch a demo
- Privacy
- Terms
- Contact
- Social links when supplied

Include a final playful line:

For legal reasons, it's all alleged.

Use compact magazine-style typography, thin dividers and issue numbering.

Do not fabricate company addresses, social handles, contact information or legal policies.

# 9. PRE-LAUNCH CTA BEHAVIOUR

Because the main application has not been developed yet, all application entry points must have intentional behaviour.

The following buttons:

- Spill the tea
- Get started
- Log in

Should open a beautifully designed pre-launch modal.

The modal should resemble a physical invitation card or classified announcement.

Suggested copy:

THE TEA IS
STILL BREWING.

We're getting everything ready for the girls.

In the meantime, here's a little preview.

Actions:

- Watch a demo
- Explore templates
- Close

Do not implement fake authentication.

Do not simulate successful registrations.

Do not collect email addresses without a real storage integration.

Centralise CTA behaviour so that it can easily be replaced with actual authentication and application routes later.

# 10. ANIMATIONS AND MICRO-INTERACTIONS

Animation is a core part of the Allegedly identity.

The website should feel alive, tactile and responsive.

## Initial page entrance

Create a carefully choreographed opening sequence:

1. Navigation fades into position.
2. The Allegedly. wordmark settles into place.
3. The photographic cutout moves slightly upwards.
4. The headline appears with a confident editorial motion.
5. The red underline draws itself.
6. Stickers land with spring-based movement.
7. The handwritten note settles at a slight angle.
8. The ticker begins scrolling.

Keep the sequence fast.

Do not delay the visibility of critical content.

Do not introduce a mandatory loading screen.

## Hover interactions

- Buttons depress physically.
- Hard shadows reduce when pressed.
- Paper corners lift slightly.
- Polaroids straighten.
- Stickers rotate subtly.
- Chrome stars reflect light.
- Handwritten underlines draw themselves.
- Template cards rise from the deck.

## Scroll interactions

- Magazine cutouts move at slightly different speeds.
- Paper elements reveal themselves.
- Folders open.
- Notes slide into view.
- Stamps land on documents.
- Scattered messages organise themselves.
- Selected illustrations move subtly with scroll.

## Touch interactions

Adapt every important hover effect for touch devices.

Avoid interactions that depend exclusively on mouse movement.

## Performance

Prefer transform and opacity animations.

Use Motion for standard component animations.

Use GSAP and ScrollTrigger only for sequences that justify their complexity.

Do not use excessive scroll hijacking.

Do not introduce heavy WebGL scenes unless genuinely necessary.

Respect prefers-reduced-motion.

# 11. RESPONSIVE DESIGN

This is a mobile-first product.

The mobile experience is the primary experience.

Design and test at the following viewport widths:

- 320px
- 360px
- 375px
- 390px
- 414px
- 430px
- 768px
- 1024px
- 1280px
- 1440px
- 1920px

Use fluid typography with CSS clamp() where appropriate.

Desktop and mobile layouts should share a coherent visual identity while using independently considered compositions.

Requirements:

- No unintended horizontal scrolling.
- No cropped essential content.
- No overlapping functional controls.
- No unreadable text.
- No hidden CTAs.
- Minimum comfortable touch targets of approximately 44px.
- Support modern iOS Safari.
- Support Android Chrome.
- Consider in-app browsers such as WhatsApp, Instagram and Snapchat.
- Support safe-area insets.
- Use modern viewport units where appropriate.
- Support both short and tall mobile screens.

The website should feel like it was specifically designed for each screen size.

# 12. ENGINEERING STANDARDS

Use a clean, scalable and maintainable project structure.

Suggested structure:

src/
  app/
    (marketing)/
      layout.tsx
      page.tsx
    globals.css
    layout.tsx

  components/
    brand/
      Wordmark.tsx
      LipstickKiss.tsx
      ChromeStar.tsx
      HandwrittenArrow.tsx
      TornPaper.tsx
      Tape.tsx

    marketing/
      Navigation.tsx
      MobileMenu.tsx
      Hero.tsx
      NewsTicker.tsx
      GroupChatProblem.tsx
      HowItWorks.tsx
      ProductDemo.tsx
      TemplateShowcase.tsx
      CreativeFeatures.tsx
      PrivacySection.tsx
      FAQ.tsx
      FinalCTA.tsx
      Footer.tsx

    ui/
      Button.tsx
      Sticker.tsx
      Modal.tsx
      Accordion.tsx
      PaperCard.tsx
      SectionHeading.tsx

  features/
    demo/
      components/
      data/
      hooks/
      types/
      DemoViewer.tsx
      DemoSlide.tsx
      DemoPoll.tsx
      ScratchReveal.tsx
      ReactionSticker.tsx

    prelaunch/
      PrelaunchModal.tsx

  config/
    site.ts
    navigation.ts
    brand.ts

  hooks/
  lib/
  types/

public/
  assets/
    brand/
    photography/
    stickers/
    textures/
    templates/
    illustrations/
    demo/
    fonts/

docs/
  design-system.md
  asset-manifest.md
  architecture.md
  future-roadmap.md

Adapt this structure to the existing repository when necessary.

## Code requirements

- Strict TypeScript.
- Functional React components.
- Reusable components.
- Semantic HTML.
- Server Components by default.
- Client Components only where interactivity is required.
- Avoid unnecessary dependencies.
- Avoid giant monolithic components.
- Avoid unnecessary global state.
- Separate content from visual implementation.
- Centralise design tokens.
- Use consistent naming conventions.
- Avoid unnecessary abstractions.
- Do not use any as a shortcut for TypeScript errors.
- Do not introduce hydration mismatches.
- Clean up event listeners and animation timelines.
- Prevent mobile scroll locking issues.
- Ensure all buttons have intentional behaviour.
- Ensure decorative elements do not intercept pointer events.

# 13. PERFORMANCE

The visual richness of the website must not compromise usability.

Optimise for mobile users and varying network conditions.

Requirements:

- Use appropriately sized WebP or AVIF images.
- Preserve transparency where required.
- Use responsive image sizing.
- Preload only essential above-the-fold assets.
- Lazy-load below-the-fold media.
- Dynamically load heavy demo interactions.
- Optimise SVG files.
- Use lightweight repeating paper textures.
- Minimise layout shifts.
- Avoid unnecessary JavaScript.
- Prevent unnecessary re-renders.
- Use hardware-accelerated transforms appropriately.
- Avoid loading large videos on initial page load.
- Avoid autoplaying audio.
- Pause expensive animations when offscreen.

Target:

- Lighthouse Performance score above 90 under representative testing conditions.
- Accessibility score above 95.
- LCP below 2.5 seconds where achievable.
- CLS below 0.1.

Measure these targets and report the actual results when testing is available.

# 14. ACCESSIBILITY

The expressive design must remain accessible.

Implement:

- Semantic heading hierarchy.
- Descriptive alternative text.
- Keyboard navigation.
- Visible focus indicators.
- Accessible modal behaviour.
- Screen reader-friendly controls.
- Appropriate colour contrast.
- Reduced-motion support.
- Accessible alternatives for gestures.
- Keyboard-accessible template navigation.
- Accessible accordion components.
- Appropriate ARIA labels.

Decorative assets should be ignored by screen readers.

# 15. SEO AND SOCIAL SHARING

Implement:

- Next.js Metadata API
- Page title
- Meta description
- Open Graph metadata
- Social sharing image
- Favicon
- Apple touch icon
- Sitemap
- Robots configuration

Suggested title:

Allegedly. — Some Stories Deserve a Presentation.

Suggested description:

Turn your gist, screenshots and voice notes into interactive stories your friends can tap through. Add plot twists, polls, reactions and a little drama.

Create a branded social preview image using the same magazine-cover visual direction.

Do not assume a production domain has been purchased.

Keep domain-specific configuration centralised.

# 16. BRAND VOICE

The copy should feel like a witty friend who knows exactly what's going on.

The brand personality is:

- Playful
- Feminine
- Confident
- Dramatic
- Self-aware
- Culturally relevant
- Slightly sarcastic
- Effortlessly entertaining

Avoid forced slang.

Avoid excessive emojis.

Avoid corporate technology language.

Avoid overly polished startup marketing copy.

Examples of appropriate microcopy:

Loading:
Gathering the facts...

Opening the demo:
You might want to sit down.

Empty state:
Life's been peaceful lately?

Error:
Something isn't adding up.

New update:
Unfortunately, there's more.

Invitation:
You've been summoned.

Privacy:
Between us, obviously.

CTA:
Spill the tea.

# 17. DESIGNS TO AVOID

Do not produce:

- Generic SaaS landing pages
- Generic AI-generated website aesthetics
- Purple and blue gradient backgrounds
- Excessive glassmorphism
- Excessive backdrop blur
- Predictable three-column feature grids
- Repetitive rounded white cards
- Generic dashboard mockups
- Excessive floating pills
- Unnecessary background blobs
- Generic corporate illustrations
- Stock photography of people pointing at laptops
- A minimalist luxury skincare aesthetic
- Cookie-cutter Bento grids
- Excessive empty space
- Random animations without purpose
- Generic Bootstrap-style navigation
- Overly symmetrical layouts
- A website that looks like an unmodified template

Allegedly must have an unmistakable visual identity.

Every major section should look interesting enough to screenshot and share.

# 18. FUTURE APPLICATION CONTEXT

The marketing website is the first phase of a larger ecosystem.

Future application features will include:

- Authentication through WorkOS
- Personal dashboard called The Desk
- My Gists
- Drafts
- Shared With Me
- Receipts library
- Guided story creation
- Freeform story editing
- Interactive slide rendering
- Image uploads
- Voice notes
- Video uploads
- Polls
- Reactions
- Comments
- Scratch-to-reveal
- Interactive envelopes
- Private invitation links
- Accountless guest viewing
- Episodes and seasons
- Watch Together
- AI-assisted storytelling
- Premium templates
- Subscriptions

The future dashboard will resemble a personal gossip workstation with colourful manila folders, Polaroids, paper clips, handwritten labels and physical stationery.

The future creation experience will combine guided storytelling with optional freeform editing.

The future viewer will resemble an interactive digital documentary.

These details are provided to guide architectural and design decisions.

Do not build these application features during the current phase.

# 19. DEVELOPMENT WORKFLOW

Follow this sequence.

## Step 1 — Inspect

Inspect the existing repository, installed dependencies, project structure and supplied design references.

Preserve unrelated existing work.

If the repository is empty, initialise a clean Next.js project using TypeScript, Tailwind CSS and App Router.

## Step 2 — Plan

Create a concise implementation plan covering:

- Component architecture
- Design tokens
- Typography
- Asset requirements
- Responsive composition
- Animation strategy
- Demo implementation
- Testing approach

Document the plan without delaying implementation.

## Step 3 — Establish the design system

Implement:

- Global typography
- Colours
- Paper textures
- Button styles
- Wordmark
- Decorative assets
- Reusable UI components
- Responsive layout primitives

## Step 4 — Build the hero first

Prioritise the navigation and hero.

The desktop and mobile hero must be visually convincing before expanding the rest of the website.

Use the supplied references as the visual benchmark.

Pay particular attention to the logo scale, photography, typography, sticker placement, shadows and mobile layout.

## Step 5 — Build the remaining marketing sections

Implement all remaining sections with individually considered art direction.

Maintain a consistent visual identity throughout.

## Step 6 — Build the interactive demo

Implement the local story demo, including working navigation, polls, reveals, reactions and restart behaviour.

## Step 7 — Add motion and polish

Add purposeful animations, tactile feedback and responsive interactions.

## Step 8 — Test and refine

Run:

- Type checking
- Linting
- Production build
- Responsive browser testing
- Interaction testing
- Accessibility testing

If browser automation is available, capture screenshots at mobile and desktop sizes.

Compare the implementation against the supplied references.

Specifically inspect:

- Wordmark proportions
- Typography accuracy
- Hero photograph placement
- Decorative element positions
- Visual density
- Button styling
- Image quality
- Mobile spacing
- Overflow
- Animation performance
- Touch interactions

Iterate on the implementation until the result is visually polished.

Do not consider a successful compilation sufficient evidence that the design is complete.

# 20. FINAL DELIVERABLES

At the end of this phase, provide:

1. A complete responsive marketing website.
2. A reusable brand design system.
3. An organised visual asset library.
4. A functional interactive story demonstration.
5. A functional template preview experience.
6. A pre-launch modal for application entry points.
7. Working responsive navigation.
8. SEO and social metadata.
9. A documented frontend architecture.
10. An asset manifest identifying any outstanding creative assets.
11. Instructions for running the project locally.
12. A summary of implemented features.
13. Actual testing and build results.
14. A list of remaining limitations, if any.

# 21. FINAL CREATIVE DIRECTIVE

Be intentional.

Be expressive.

Be experimental.

Treat typography as artwork, photography as part of the layout and animation as part of the storytelling.

The website itself should demonstrate the creative possibilities of Allegedly before the visitor even creates a story.

Someone landing on this website should immediately think:

"Wait, I need to send this to the girls."

That is the emotional reaction we are designing for.

Begin implementation now.

Focus exclusively on the public marketing website. Do not begin development of the authenticated web application or NestJS backend until explicitly instructed.