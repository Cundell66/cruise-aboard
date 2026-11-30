# Quote development preview

## Scope and release isolation

`feat/quote-form` starts from production main `82aee749229942953b59af5149ef65c69296541b`. It contains the quote rebuild, its tests and navigation/accessibility changes only. Integrate this feature into shared `dev` for review. Do not merge shared dev into main: dev also contains unfinished cabin resources. No production publication or enquiry delivery is authorised by this preview.

`/quote/` and its POST validator are blocked when VERCEL_ENV=production. Development renders an explicit preview warning. A successful check means validation only: no customer email, mailbox poll, marketing enrolment, Excel write, persistent storage or payload logging. This is not a live enquiry channel.

## Implemented

Three steps: cruise details; cabins and drinks; contact and quote-contact consent. Includes flexible dates, multi-cabin guest DOBs, the recovered ship-specific preference map, draft/save/edit/remove Voyagers details and quote-wide drinks. No deck/location preferences or former onboard/dining step. Voyagers membership and discount eligibility are not verified or guaranteed.

World Atlantic is listed but disabled with direct-advice text because the original form has no cabin/grade mapping for it. Do not fabricate grades or silently copy another ship's mapping.

## Sailing source and unresolved inventory gate

GET `/api/quote/cruises?ship=...` uses the original form's public, read-only ports and departure-date catalogue. It does NOT claim authenticated fresh Widgety inventory. Individual ports are queried because the original synthetic `port=All` can return empty despite records at actual ports. Coverage is bounded, timeouts and partial results are explicit, identities are not date-only, and upstream error details are suppressed.

Actual catalogue GETs were exercised for Virtuosa and Preziosa; see local `../evidence/backend/live-catalogue-proof.json`. Catalogue coverage does not prove MSC's complete schedule or inventory freshness. All actual feed category/grade states remain unknown and selectable. Synthetic browser/unit fixtures prove explicit sold_out controls only; no live sold-out functionality is claimed.

Direct Widgety credentials, MSC Full Pricing entitlement, exact sailing/grade mapping, authoritative stock semantics and freshness still require secure verification. Do not treat missing/null/zero prices, omitted grades, Waitlist/Closed, or one sold-out grade as proof every cabin type is sold out. Never put TOKEN/APPID in browser bundles or logs.

## UK dates, Voyagers emphasis and Widgety connection check

All displayed sailing/range dates use DD/MM/YYYY; valid range values remain canonical ISO internally. Flexible text fields preserve partial edits and validate real calendar dates. Changing date mode clears stock-dependent cabin/grade choices while preserving the entered range, guest and membership details. Voyagers Add/Edit buttons use the existing gold accent with dark text, with the requested pricing-check explanation above.

Preview-only GET `/api/quote/provider-status/` checks existing server TOKEN/APPID with one bounded MSC v2 request. It returns only normalized connection/configuration results; it never returns keys, supplier records or a claim of verified inventory. `connected` is not proof of Full Pricing entitlement or grade mapping. Local actual check reports `not_configured`; hosted result remains unverified behind the existing Vercel sign-in. Production returns 404. This diagnostic is not an automatic refresh job.

06:00 and 18:00 Europe/London persisted snapshots are proposed, not active. Storage/account permissions, current Widgety entitlement, retention agreement and any cost must be established before activation. Use hosted timezone-aware scheduling and last-good atomic publication, not the laptop or Git history as the supplier-data store.

## Executed checks

Use the installed project Node executable without native TypeScript stripping:

```
node --no-experimental-strip-types --test src/lib/quote/form-model.test.cjs src/components/quote/quote-ui.test.cjs tests/quote-cruises-api.test.cjs tests/quote-preview.test.cjs tests/quote-release.test.cjs
node node_modules/typescript/lib/tsc.js --noEmit --incremental false
node node_modules/next/dist/bin/next build
```

Local full builds use an isolated source snapshot to avoid clobbering a running development server's .next output. Installed Genkit export files were incomplete after migration; missing files were restored from the existing lockfile's exact, SHA-512-verified npm archives, without changing dependencies or versions. A clean build cache was required afterward. Typecheck now passes; builds retain an unrelated Handlebars require.extensions warning.

Playwright desktop/mobile journeys intercept synthetic GET/POST fixtures and block all other writes/external traffic. Their preview success is NOT backend delivery proof. Initial full axe scans found inherited header/footer contrast and a cookie-region issue. Quote main landmark, distinct navigation names and mobile Sheet title were fixed. Keep full-page axe findings and incomplete results visible; do not claim accessibility conformance or an all-green axe result. Evidence stays local under `../evidence/` and is not shipped to the public site.

Before any production activation: verify secure live catalogue/inventory as appropriate, connect and test approved structured enquiry delivery, preserve durable failure/duplicate handling, review the exact production diff for cabin exclusions, obtain Charlie's explicit production approval, then verify the matching Production deployment and real canonical journey. Automatic Excel capture and automatic Messenger/WhatsApp links are separate gates.
