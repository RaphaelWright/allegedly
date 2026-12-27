# Testing results

Production build, strict TypeScript check and ESLint all passed.

Headless Google Chrome checked page overflow at 320, 360, 375, 390, 414, 430, 768, 1024, 1280, 1440 and 1920 CSS pixels. No overflow or page errors occurred in the final pass. Screenshots are saved at [390 px](cover-390.png) and [1440 px](cover-1440.png).

Browser checks covered mobile contents navigation and focus transfer, opening and closing the pre-launch modal, all nine story slides, poll selection, pointer scratching, tap reveal, reaction selection, verdict selection and restart. Checks also covered template selection and preview, an FAQ disclosure and the desk envelope. Axe reported zero WCAG A/AA violations in the tested landing-page state.

## Mobile Lighthouse

Local production preview, simulated mobile throttling, Lighthouse 13.9.1, headless Chrome. Results vary with device and machine load.

| Metric | Result |
| --- | --- |
| Performance | 97/100 |
| Accessibility | 100/100 |
| Largest contentful paint | 2.3 s |
| Cumulative layout shift | 0.004 |
| Total blocking time | 130 ms |
| First contentful paint | 1.1 s |

The earlier run measured performance 60 and accessibility 100 with 8.23 s of blocking time. The second run followed cover refinements and ran separately from browser interaction tests. These are local lab measurements. Real-device iOS and in-app browser testing, production field metrics and visual comparison against the outstanding approved reference images remain open.
