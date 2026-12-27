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

## Creator workspace, 2026-12-27

Thirteen API tests passed on disposable PostgreSQL with all three migrations. They cover ownership, stale and simultaneous saves, receipt processing, quota, receipts in use, account deletion and generator limits. Receipt tests use a local S3 stand-in. Type checking, lint (one existing warning) and `next build --webpack` passed. The Workers build was not run.

Headless Chrome ran a production build at 390px from onboarding through Quick Spill, upload, resume, preview, scratch or envelope reveal and a vote. A second account got the not-found page and a stale tab was refused. All three templates were checked with long answers. Preview, Quick Spill and Desk had no page overflow at 320, 360, 768, 1024 and 1440px. Axe reported no WCAG A/AA violations on the slides, Desk and Quick Spill steps scanned.

The browser session was signed with a local test key. Hosted WorkOS sign-in, Neon, real R2 (signatures, CORS, lifecycle) and physical phones remain untested.

### Account pages

Checked in headless Chrome against WorkOS staging and the Neon development branch with throwaway accounts that were deleted afterwards: weak password, sign-up, wrong, resent and correct codes, onboarding, sign-out with revocation, wrong password, duplicate email, reset request, bad and valid reset tokens, and sign-in with the new password. Axe found no WCAG A/AA violations at 390px. Google was checked up to its own sign-in page. The code, reset and password changed emails were captured from a production build and used to finish each flow. A failed send shows a message. Real Resend delivery and rendering in Gmail, Apple Mail and Outlook were not checked.
