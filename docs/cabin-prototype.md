# Private cabin 10062 prototype

Local working branch only: `prototype/meraviglia-cabin-10062`.

## Scope and provenance

- Exact route: `/meraviglia/cabins/10062/`.
- One manually represented, user-supplied CSV row; no CSV import, deck map, database, account, submission backend, deployment or navigation launch link.
- All cabin values are explicitly labelled **supplied by Charlie, not independently verified**. Unknown bed/sofa position, above/below and proximity remain unknown. The source's age claim is not promoted as policy.
- Admin/configuration notes are not guest reviews. Only approved, non-demonstration guest entries count; independent entries remain intact. There are no actual guest reviews, ratings, exact-cabin photographs or videos.
- The optional review-layout demonstration has no fabricated guests, dates, scores or first-person experiences. It never changes genuine totals.

## Run locally

Use the existing locked project dependencies. Do not upgrade the stack to run this prototype.

```bash
CABIN_PROTOTYPE=1 NEXT_TELEMETRY_DISABLED=1 node node_modules/next/dist/bin/next dev -H 127.0.0.1 -p 9016
```

Open `http://127.0.0.1:9016/meraviglia/cabins/10062/` locally. Hosted `VERCEL_ENV=preview` or explicit local `CABIN_PROTOTYPE=1` permits this route. `VERCEL_ENV=production` always returns not found, even with the local flag. All other environments without the flag return not found. It is dynamic and has `noindex, nofollow`. **This switch and robots metadata are not authentication.** Any future hosted preview must be separately access-protected and approved; nothing here authorises deployment.

The global header/footer are reused unchanged. No form submits anything on this route. Native keyboard-accessible disclosures keep design examples, supplied notes, unknowns and source limitations optional. No JavaScript is needed for these controls.

## Repeat checks

```bash
node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --test tests/cabin-reviews.test.mjs tests/cabin-page.test.cjs tests/newsletter.test.cjs
node node_modules/typescript/lib/tsc.js --noEmit --pretty false
NEXT_TELEMETRY_DISABLED=1 node node_modules/next/dist/bin/next build
CABIN_TEST_DEMO=1 node tests/cabin-browser.mjs
```

The browser adapter is loopback-only, uses the existing isolated Playwright/axe runtime and installed Chrome, blocks every non-GET/HEAD/OPTIONS request and prevents third-party network traffic. Local evidence-cached brand fonts fulfil font requests; analytics receives an empty local response. It declines the cookie prompt for unobstructed screenshots. It does not test real submissions or production integration.

Default browser evidence path: `../../cabin-review-planning/prototype-evidence/browser/`. This contains original/demo screenshots at 390 and 1365 pixels, full axe results, receipt JSON and traces. RED/GREEN receipts, source-row snapshot, dependency-repair receipts and separate baseline/scoped/full typecheck output are in the parent evidence directory. Refer to its `HANDOVER.md` for final outcomes and limitations.

## Compact refinement

- Preserves the original navbar/footer, brand tokens, supplied CSV values and explicit unknowns.
- Photo support is `CabinPhotoHero` + typed `selectCabinHeroPhoto`. It accepts only approved, permission-confirmed guest photos of the exact ship and cabin with complete alt/caption/credit. No eligible photo means no element or placeholder. The route currently passes an empty photo array; moderation/storage/submission backend is not implemented.
- No real reviews/photos/ratings were added. The hero test uses a labelled synthetic SVG exclusively in test output, never in default records, public assets or a query-string bypass.
- Fresh evidence: `../../cabin-review-planning/refinement-evidence/HANDOVER.md`.
- Repeat the browser test against production Next on a loopback port; first generate the isolated SSR fixture:

```bash
CABIN_FIXTURE_HTML="../../cabin-review-planning/refinement-evidence/photo-fixture.html" node --disable-warning=MODULE_TYPELESS_PACKAGE_JSON --test tests/cabin-page.test.cjs tests/cabin-reviews.test.mjs tests/cabin-access.test.mjs
CABIN_TEST_URL=http://127.0.0.1:9017 CABIN_TEST_DEMO=1 CABIN_EVIDENCE=../../cabin-review-planning/refinement-evidence/browser node tests/cabin-browser.mjs
```
