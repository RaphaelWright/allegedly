# Story_Engine

The preview uses a validated, versioned JSON document on a 1080 × 1920 canvas. The guest viewer uses the same document, StoryCanvas and StoryPlayer, and so does the editor. Publishing copies the draft document into an immutable StoryVersion. Validate element-specific payloads and migrate older versions before rendering. The local marketing demo has a separate fictional script.

To change the schema, raise storyVersion and add an upgrade for the previous version in packages/contracts/story.ts. Positions and font sizes are canvas units. StoryCanvas converts them to container units, so a slide looks the same at any width. fitText chooses font sizes from estimated glyph widths, so check long text visually when changing fonts.

Reveals are visual effects. Their hidden text is present in the document sent to the viewer and is not a privacy redaction.

The editor draws the slide with StoryCanvas, makes it inert and places labelled buttons over each element for selecting and dragging. Changes go through packages/contracts/edit.ts, which keeps elements within schema limits. Slides contain buttons, so never place StoryCanvas inside one.

Audio elements hold an asset, a title and an optional transcript. Lettering is sized from the card, so it scales with it. Leaving a slide stops its sound.

Drawing elements hold strokes: a colour, a width and points measured from the drawing's own corner. packages/contracts/draw.ts simplifies them, makes circles and arrows, and caps the ink in a story so it stays under the API's 1 MB request limit. Drawing.tsx renders them as SVG and never takes taps, so a circled poll still works. In the editor, a press between the lines goes to the item below.

The editor draws slides still. Play switches the canvas to the story's motion for a second without remounting it, so images do not reload.
