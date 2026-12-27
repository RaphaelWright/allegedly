# Story_Engine

The preview uses a validated, versioned JSON document on a 1080 × 1920 canvas. The planned editor and guest viewer must use the same document and StoryCanvas. Keep drafts separate from the immutable published snapshots planned for Phase 08. Validate element-specific payloads and migrate older versions before rendering. The local marketing demo has a separate fictional script.

To change the schema, raise storyVersion and add an upgrade for the previous version in packages/contracts/story.ts. Positions and font sizes are canvas units. StoryCanvas converts them to container units, so a slide looks the same at any width. fitText chooses font sizes from estimated glyph widths, so check long text visually when changing fonts.

Reveals are visual effects. Their hidden text is present in the document sent to the viewer and is not a privacy redaction.
