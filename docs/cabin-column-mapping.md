# Original CSV → checked dev preview mapping

The source CSV and SeaTable rows are unchanged. The projector now emits snapshot **version 3** with an exact 23-field public DTO. The reader and guarded dev publisher also accept the existing exact version 2 schema for a safe transition. A read-only refresh replaces v2 with v3 from the actual existing SeaTable records; do not fill missing live values from fixtures. No import, scheduler or production publishing is introduced here.

| Original column | Public DTO | Display |
|---|---|---|
| Cabin Label | label | Supplied label below cabin heading; never a route identifier |
| Ship | ship | Validated ship name in heading |
| Cabin Number | number | Stable cabin heading/route |
| Deck | deck | At-a-glance facts |
| Cabin Type | type | Heading and at-a-glance facts |
| MSC Category Code | categoryCode | MSC category fact |
| MSC Category Name | categoryName | MSC category fact |
| Overall Occupancy | occupancy | Recorded capacity; singular/plural |
| Configuration Notes | configurationNotes | Collapsed cabin-notes disclosure; not guest reviews |
| Balcony Type | balcony | Balcony fact |
| Obstructed View? | obstructed + obstructedDetails | Typed filter plus full supplied wording |
| Connecting Cabin | connecting + connectingDetails | Typed filter plus full wording including partner number |
| Accessible Cabin | accessible + accessibleDetails | Typed filter plus full supplied wording |
| Bathroom Type | bathroom | Bathroom fact |
| Whirlpool? | whirlpool + whirlpoolDetails | Typed filter plus full supplied wording |
| Bed Setup | bedSetup | Sleeping-arrangements disclosure |

Main Bed Position and Cruise Aboard Advice remain separately mapped extras. Unknown and No remain different. Partner cabin numbers are plain text, not unverified destination links. Notes are bounded to 4,000 characters, reject control characters, and are escaped by React; line breaks in configuration notes are preserved. Private Notes, unknown new columns, provider system fields and raw rows are never included in the projection. Configuration Notes is now explicitly public because the user approved mapping the original CSV; this does **not** make Private Notes public.

Identity edits must still match the saved `Record Key` and the authorised ship. A mismatch rejects the complete refresh, retains the last good snapshot and explains that routes are not retargeted. Exact base/workspace, Draft status, cap 50 and all existing dev-publisher branch/origin/dirty-repo/main guards remain in force.

The real 10062 and dynamic templates render the saved bed setup rather than the older hardcoded admin sleeping note. No real guest reviews, photos or ratings are invented. The separate 10064 fictional example is unchanged.

## Explicit N/A visibility

A whole optional-field value of `N/A` (case-insensitive, ignoring surrounding spaces) means not applicable. Preserve the source value in the public snapshot, but omit its fact label, value and icon from both real cabin templates. Omit N/A notes/advice and omit the sleeping disclosure when neither an applicable bed setup nor a known applicable bed position remains. Category code/name are handled independently; keep the applicable part. Finder cards and generated filter choices also omit N/A, without removing the cabin itself.

`Unknown`, empty values and `No` are not N/A and retain their existing treatment. Text merely containing N/A is not hidden. Optional predicate N/A projects to null, never false. Required Ship, Cabin Number, Deck and Overall Occupancy validation remains strict; this rule does not permit N/A identities or numbers. Private fields and the fictional 10064 remain unchanged. No SeaTable edits or automatic refresh activation are part of this change: new edits appear only after the existing refresh/deploy process.

Synthetic projector → SSR tests exercise N/A on both real templates; the actual compiled-browser run uses the unchanged genuine snapshot. Set `CABIN_BROWSER_OUTPUT` for a separate receipt directory rather than overwriting previous evidence.

## Verification and remaining handover

Run `node --test tests/cabin-*.test.cjs tests/cabin-access.test.mjs tests/cabin-reviews.test.mjs`, `node node_modules/typescript/lib/tsc.js --noEmit`, then `node node_modules/next/dist/bin/next build`. `node tests/cabin-column-mapping-browser.mjs` launches an owned loopback production-build server with the **preview** environment, checks real routes 10062/13245/5001 and preserved demo 10064 at 390/1365px, opens disclosures by keyboard, scans main with axe, and stops its server. External writes and requests are blocked in the browser.

Evidence lives outside the repo in `cabin-review-planning/column-mapping-2026-12-04/`. The initial browser run uses the existing genuine v2 snapshot and proves backward compatibility, not new live SeaTable values. SSR tests exercise synthetic v3 edits through the actual projector and both real page templates, including HTML escaping and private-field exclusion. The parent must perform the secure read-only API refresh, verify all nine actual records in v3, rebuild and rerun browser checks before claiming the complete real-source preview is refreshed. No commit or push is authorised by this implementation.
