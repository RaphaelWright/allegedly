# Allegedly. issue 001

The paper canvas uses the ten palette tokens in globals.css, a repeating grain tile and black physical shadows. The masthead uses locally bundled Playfair Display Black Italic SVG text with a fixed view box. Anton sets the cover lines, DM Sans handles reading and controls, Caveat supplies handwritten notes and system monospace labels the exhibits.

Desktop overlays an isolated photograph on the masthead. Below 701px the photo moves ahead of the headline with a torn lower edge. Native controls carry keyboard focus rings. Decorative graphics ignore pointer input. Short entrances, press feedback and the ticker respect reduced motion.

The private Desk uses a fine paper grid, cream masking-tape labels, insert prints, independently moving folder fronts and a fixed bottom navigation. Empty accounts use decorative prints and a profile initial. Compare mobile proportions, tab heights, placement and type against references/desk-mobile.png. Use reduced-motion and keyboard alternatives for all new interactions.

Story templates set their palette, labels, body font and reveal in packages/contracts/spill.ts. Shared slide styling lives in src/features/story/story.css.

Use Icon in src/components/Icon.tsx for arrows and play symbols. Typed characters such as ↗ can turn into emoji on phones. The landing page is converted. App pages still use typed arrows.
