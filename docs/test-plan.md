# Test plan

Backend integration tests exercise the Express app with Supertest and a dedicated PostgreSQL database. Confirm failure at each Red checkpoint before production code, then run the relevant suite at Green. Frontend component tests use Vitest and React Testing Library. Playwright verifies the same app with HTTP, real migrations and isolated data.

| Requirements | Evidence to collect |
| --- | --- |
| API-01, OWN-01 | Apply committed migrations to an empty PostgreSQL database. Verify health, validation responses and persistence through the normal REST entry points. |
| API-02, OWN-01 | Register and login with normalized email. Cover duplicates, malformed fields, persisted hash, wrong password, missing/invalid/expired token and role escalation attempts. Rotate refresh cookies with expiry, replay, logout and simultaneous refresh checks. |
| API-03 | Verify admin CRUD and denial for anonymous and normal accounts. Check required fields, code collisions on insert and update, unchanged code on self-update, missing IDs, confirmed-booking conflict and soft deletion. |
| API-04 | List upcoming records only. Check case-insensitive name, venue and category, inclusive price and date limits, combined filters, invalid ranges and deleted-event exclusion. |
| API-05, OWN-02 | Assert stored owner, event, count, total, time and status and exact seat deduction. Cover zero, negative, fractional, missing and string counts, insufficient and exact inventory, sold out, missing/deleted event, past/start boundary, historical price after edits, transaction rollback and two separate connections competing for the last seat. |
| API-06, OWN-02 | Reject non-admin and invalid seat additions. Check increments under competing additions/booking. List only own confirmed and cancelled records, including an empty account. |
| API-07, OWN-02 | Check owner and non-owner, exact start boundary, past event, repeated and simultaneous cancellation, rollback on failure, and cancellation overlapping another booking. |
| WEB-01, OWN-03 | Exercise form validation and route guards. Verify session restoration, refresh failure, responsive layout, focus and keyboard interaction. |
| WEB-02, OWN-03 | Verify filter input and results, loading/error/empty states, sold-out and started button state, quantity bounds and price previews. Sign up, sign in, search and book via Playwright. |
| WEB-03, OWN-03 | Verify booking status and cancellation eligibility. Use Playwright to check booking history and cancellation against PostgreSQL. |
| WEB-04, OWN-03 | Use Playwright to create, edit, add seats and delete as admin. Verify a regular user cannot open admin or perform admin operations. |
| ENG-01, ENG-02, SUB-03 | Inspect chronological Git history, Red and Green evidence, commit trailers, initial timestamp, repository freshness and verified bundle. |
| SUB-01, SUB-02, OWN-04 | Match README commands with executed commands. Review desktop and mobile screenshots, sanitized test and coverage reports, CI/deployment config and complete original AI exports. |
| SUB-04 | Verify a live URL only if deployment is authorized and actually performed. |

The [progress tracker](progress.md) records completed checks, resulting commits and remaining gaps. The [verification report](../test-reports/verification.md) records execution commands, counts, failures and measured coverage.

## Test sources

| Requirements | Source |
| --- | --- |
| API-01, OWN-01 | [PostgreSQL readiness and CORS](../backend/test/integration/health.test.ts) |
| OWN-01 | [Authenticated response cache controls](../backend/test/integration/security.test.ts), [administrator provisioning](../backend/test/integration/seed.test.ts) |
| API-02, OWN-01 | [Authentication and refresh sessions](../backend/test/integration/auth.test.ts) |
| API-03, API-04 | [Event administration and discovery](../backend/test/integration/events.test.ts) |
| API-05, OWN-02 | [Booking and transactional inventory](../backend/test/integration/booking.test.ts) |
| API-06, API-07, OWN-02 | [Booking history, inventory additions and cancellation](../backend/test/integration/booking-management.test.ts) |
| WEB-01 to WEB-04, OWN-03 | [Frontend integration](../frontend/test/integration/app.test.tsx), [exact ticket price previews](../frontend/test/unit/format.test.ts), [real browser flows](../frontend/test/e2e/booking.spec.ts) |
| Optional event artwork | [PostgreSQL and image persistence](../backend/test/integration/event-images.test.ts), [Supabase request contract](../backend/test/unit/image-storage.test.ts), [admin form](../frontend/test/integration/event-image-form.test.tsx), [desktop and mobile create and replace flow](../frontend/test/e2e/booking.spec.ts) |
| QR ticket confirmation and history | [Booking component tests](../frontend/test/integration/app.test.tsx) and [desktop and mobile QR decoding](../frontend/test/e2e/booking.spec.ts) |
| Event descriptions and detail pages | [Description validation, persistence and detail authorization](../backend/test/integration/events.test.ts), [navigation and booking from the detail page](../frontend/test/integration/app.test.tsx), [desktop and mobile create, edit and reload](../frontend/test/e2e/booking.spec.ts) |
| Redesigned interfaces and flows | [Discovery filters and quantity validation](../frontend/test/integration/redesign-events.test.tsx), [booking history, copy and menu](../frontend/test/integration/redesign-bookings.test.tsx), [admin and authentication](../frontend/test/integration/redesign-admin.test.tsx), [browser journeys](../frontend/test/e2e/booking.spec.ts) and [viewport matrix](../frontend/test/e2e/responsive.spec.ts) |
| Follow-up correctness cases | [Request formats](../backend/test/integration/security.test.ts), [booking against a concurrent event deletion](../backend/test/integration/booking.test.ts), [protected account refresh and sign-up feedback](../frontend/test/integration/app.test.tsx) and [rapid filters and late responses](../frontend/test/integration/redesign-events.test.tsx) |
