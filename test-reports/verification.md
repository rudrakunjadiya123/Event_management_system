# Afterlight verification report

**Run date** 12 December 2026, Asia/Kolkata

**Environment** Windows x64, Node.js 22.14.0, npm 10.9.2, native PostgreSQL 17.7 and headless Microsoft Edge 158.0.4370.61. Backend integration, browser tests and development used separate loopback databases. Desktop used a 1440 × 1000 CSS-pixel viewport and mobile used Pixel 7 emulation.

## Test results

Commands ran from the directory in the first column. Each reported suite finished successfully.

| Directory | Command | Cases passed | Failed / skipped | Duration |
| --- | --- | ---: | ---: | --- |
| `backend` | `npm.cmd run coverage -- --reporter=dot` | 42 | 0 / 0 | 34.92 s |
| `frontend` | `npm.cmd run test:coverage -- --reporter=dot` | 13 | 0 / 0 | 8.58 s |
| `frontend` | `npm.cmd run test:e2e` | 6 | 0 / 0 | 62.45 s |

The final Playwright run began at 17:46:23 IST with `AFTERLIGHT_E2E_CHANNEL=msedge`. The screenshot run began at 12:54:34 IST, took 48.37 seconds and set `AFTERLIGHT_CAPTURE_SCREENSHOTS=1`. Both runs recorded zero flaky cases. Ten axe scans returned zero violations for the selected WCAG 2.0 and 2.1 A and AA rules on the tested pages and dialogs. Browser assertions also covered focus, Escape dismissal, responsive overflow, and cookie rotation and logout. Ten captures are listed in the [README](../README.md#screenshots).

### Coverage

| Suite | Statements | Branches | Functions | Lines |
| --- | ---: | ---: | ---: | ---: |
| Backend, Vitest 4.1.12 | 93.41% | 81.20% | 95.95% | 96.24% |
| Backend services | 95.68% | 86.53% | 100% | 100% |
| Frontend, Vitest 5.1.2 | 66.73% | 61.65% | 68.38% | 70.16% |

Backend coverage includes runtime modules under `src/` and excludes the process entry point. Frontend coverage includes production UI and API modules under `src/` as configured in Vitest. Browser checks contribute functional evidence separately from instrumented coverage.

## Build, dependency and database checks

| Check | Command | Result |
| --- | --- | --- |
| Lint | `npm.cmd run lint` in each application | Passed |
| TypeScript | `npm.cmd run typecheck` in each application | Passed |
| Production builds | `npm.cmd run build` in each application | Passed |
| Clean installs | `npm.cmd ci --no-audit --no-fund` in each application | Passed, including backend Prisma Client generation |
| Dependency advisories | `npm.cmd audit` in each application | Zero findings after upgrading pinned dependencies. Backend runtime-only audit also returned zero. |
| Native PostgreSQL migration | `npm.cmd run db:deploy` targeting isolated databases | Applied successfully to integration, development and browser test databases |
| Demo seed | `npm.cmd run db:seed` with `SEED_DEMO=true` on the development database | Six events inserted. Integration tests verified idempotence and refusal to promote a normal user. |
| Compiled API | `node dist/server.js` with production settings on a temporary loopback port | `GET /api/health` returned HTTP 200 with `Cache-Control: no-store`. |
| Configuration syntax | Parse the CI and Render YAML, import `frontend/vercel.mjs` and assert both rewrites | Passed locally. |

## Expected and corrected failures

- The separate Red commits document missing routes or controls. Their failures preceded implementation. The Green commits report passing checks.
- Rollback tests intentionally cause PostgreSQL constraint failures during booking and cancellation. The API emits sanitized internal-error logs and the tests assert that inventory and booking state remain consistent.
- The first Playwright run exposed a category label locator issue. The UI now explicitly associates the label with the select and the test targets the named combobox. The complete rerun passed.
- An advisory scan found affected dependencies before the upgrade. The patched backend lockfile was generated with npm 11.8.0 after npm 10's resolver failed to construct a fresh tree, then installed successfully with npm 10.9.2.

The [test plan](../docs/test-plan.md) maps requirement IDs to sources and the [progress tracker](../docs/progress.md) lists the Git checkpoints. The hosted platform workflow and hosted cookies await an optional deployment.

## Optional event artwork follow-up

The 12 December 2026 follow-up ran on the same local PostgreSQL and browser setup. Four new API cases and one component case failed at the Red checkpoint before implementation. The additive Prisma migration passed on both isolated and local development databases. The local catalog still had six demo events after migration.

| Directory | Command | Passed | Line coverage |
| --- | --- | ---: | ---: |
| `backend` | `npm.cmd run coverage -- --reporter=dot` | 47 | 93.97% |
| `frontend` | `npm.cmd run test:coverage -- --reporter=dot` | 14 | 74.76% |
| `frontend` | `npm.cmd run test:e2e` | 6 | — |

Playwright verified admin creation with artwork, replacement, loading the replacement in Explore and the existing booking and access-control flows on desktop and mobile. The backend checked the Supabase Storage HTTP adapter with stubbed network responses. Live Supabase access still requires a bucket and server configuration. The backend dependency audit reported zero findings after adding multipart support.

## QR ticket follow-up

The frontend renders a ticket from the persisted booking response with `qrcode.react`. Playwright rendered the SVG and used an independent decoder to read the exact booking ID before and after reopening the ticket from My Bookings. Both browser projects checked that a cancelled ticket shows its reference and cancellation status. The first desktop run timed out after booking. The resulting confirmed fixture left two fewer seats for the subsequent mobile test, so the inventory check now verifies each scenario's own starting balance. The repeat run used a fresh PostgreSQL test schema.

| Directory | Command | Passed |
| --- | --- | ---: |
| `backend` | `npm.cmd test -- --reporter=dot` | 47 |
| `frontend` | `npm.cmd run test:coverage -- --reporter=dot` | 15 |
| `frontend` | `npm.cmd run test:e2e` | 6 |

Frontend line coverage was 75.50%. Frontend lint, typecheck, build and the dependency audit completed successfully. Desktop and mobile ticket captures are available from the [README](../README.md#screenshots).

## Admin event creation follow-up

On 13 December 2026 the Red checkpoint reproduced missing generated codes and the absent category dropdown. The Green rerun passed 48 backend tests, 16 frontend tests and six Playwright scenarios with native PostgreSQL. Both applications passed lint, type checking and production builds. The browser scenarios created events with optional artwork and verified that editing preserved the server-generated code and selected category.

## Event descriptions and detail pages

On 13 December 2026 the Red checkpoint `72283ca` reproduced two API failures and two frontend failures. The Green commit `bb3d37c` added optional descriptions and a signed-in event detail route.

| Directory | Command | Passed |
| --- | --- | ---: |
| `backend` | `npm.cmd test` | 50 |
| `frontend` | `npm.cmd test` | 17 |
| `frontend` | `npm.cmd run test:e2e` | 6 |

Both applications passed `npm.cmd run lint`, `npm.cmd run typecheck` and `npm.cmd run build`. Tests used isolated native PostgreSQL. The first browser pass timed out in the desktop booking journey while the new detail flow passed on both layouts. A fresh-schema rerun passed every browser case. Desktop and mobile Playwright checks verified description editing, direct reload, artwork and layout. The frontend integration suite exercised booking from the detail page.

The additive Prisma migration ran against Supabase. The description column was readable for all six existing event records. A read-only live check through the restarted local app matched an existing Supabase event and verified that the same endpoint returns `401` when signed out.

## Complete UI/UX redesign

**Date** 13 December 2026. **Environment** Windows, Node.js 22.14.0, npm 10.9.2, native PostgreSQL 17.7 and Microsoft Edge 159.0.4402.55. All mutable checks used isolated loopback test databases.

| Verification | Command | Result |
| --- | --- | --- |
| Backend integration and unit tests | `npm.cmd run coverage -- --reporter=dot` in `backend` | 50 passed, 94.10% line coverage |
| Frontend integration and unit tests | `npm.cmd run test:coverage -- --reporter=dot` in `frontend` | 33 passed, 85.95% line coverage |
| Lint, types and production bundles | `npm.cmd run lint`, `npm.cmd run typecheck`, `npm.cmd run build` in both apps | Passed |
| Browser journeys and reflow | `npm.cmd run test:e2e` in `frontend` | 9 passed |
| Final mobile filter sheet | `npm.cmd run test:e2e -- --project mobile -g "keeps search context"` | 1 targeted rerun passed |

The pre-redesign archive passed all six original browser cases. The Red commit `2fb7fba` reproduced 15 missing behaviors and confirmed the existing open-redirect guard. The first integrated browser run caught a missing favicon and a responsive test that assumed sign-in would always open Explore. The favicon now ships with the frontend. The test now verifies return to the protected bookings route. Rendered review also led to stronger search and select boundaries, inline required markers, corrected price-prefix spacing and a persistent event editor header.

The final browser suite checked eight journeys across desktop and Pixel 7, plus one reflow scenario. It performed 136 reflow checks across 17 views at 320, 375, 390, 768, 1024, 1440 and 1920 CSS px. The eighth layout used 720 × 500 CSS px to represent reflow at 200% zoom on a 1440 × 1000 viewport. Browser-native zoom remains unverified. Automated axe checks on captured views used WCAG 2.0, 2.1 and 2.2 A/AA tags. The browser also exercised keyboard menu and modal behavior, real bookings and cancellations, QR decoding, session restoration, protected navigation and admin CRUD.

A read-only Edge smoke test against the running Supabase-backed app verified the redesign on all six saved event pages with their linked images. Browser-computed contrast measured 6.36:1 for primary action text and 3.54:1 for the search control boundary. [Before and after screenshots](../README.md#screenshots)

### Create Event field alignment

The browser tests at Red commit `3d43f38` reproduced the required-marker placement and overlapping price-control regions on desktop and mobile. After the fix, both admin Playwright cases and all 33 frontend tests passed. The browser checks compare each asterisk to its label row and confirm that the rupee prefix occupies its own space alongside the editable amount. [Desktop capture](../screenshots/desktop-create-event.png), [mobile capture](../screenshots/mobile-create-event.png)

## Code-grounded follow-up review

**Date** 13 December 2026. The audit covered the assessment routes, Prisma schema and migrations, request and session handling, React workflows, tests, deployment configuration and Git evidence. Its 54 prioritized prompts and execution outcomes are recorded in the [follow-up collection](../docs/follow-up-prompts.md).

| Check | Command from the named app directory | Result |
| --- | --- | --- |
| Backend | `npm.cmd run coverage -- --reporter=dot` | 53 passed, 94.13% line coverage |
| Frontend | `npm.cmd run test:coverage -- --reporter=dot` | 37 passed, 88.14% line coverage |
| Desktop and mobile Edge | `npm.cmd run test:e2e` in `frontend` | 9 passed in the final run |

The first Red checkpoint `4575ff8` reproduced four failures. The API returned 500 for unsupported charset and encoding. The account endpoint skipped refresh, and registration showed only a form-level error for a server-rejected email. The production fixes landed in `9697e35`. The new PostgreSQL race case passed on the original booking and deletion implementation and was committed separately in `f53f6fe`.

The first complete Edge run passed eight scenarios and found one desktop filter failure. A rapid category edit dropped the search name before navigation state rendered. The RTL regression at `fb67eff` reproduced the dropped filter. The fix in `eaffce9` merges edits against the URL that BrowserRouter has already committed. The separate late-response test passed against the existing request cancellation path.

The backend and browser suites used isolated native PostgreSQL. The frontend integration tests used a controlled network adapter with the production Axios interceptors. Both applications passed lint, type checking and production builds. A read-only Supabase aggregate found six events with artwork and no inventory discrepancies. The local Vercel configuration check verified that the API rewrite precedes the SPA fallback and rejects a malformed backend origin. Hosted verification is pending deployment.
