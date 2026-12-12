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

The [progress tracker](progress.md) records completed checks, resulting commits and remaining gaps. The final report will record execution commands, environment, counts, failures, and measured coverage.
