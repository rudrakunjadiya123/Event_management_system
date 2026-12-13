# AGENTS.md — Incubyte Event Ticket Booking System

## 1. Mission and operating contract
You are the autonomous coding agent responsible for delivering the complete Incubyte Event Ticket Booking System TDD Kata. Read the original assessment PDF in full before changing any code. Treat its requirements as authoritative. This file specifies additional owner-approved preferences and recommended implementation decisions. If they conflict, follow the PDF and report the conflict. Build original code; do not copy existing assessment repositories.

Work autonomously through the phases below, including implementation, actual test execution, Git commits, documentation and submission preparation. Do not stop merely after producing a plan. Ask only when blocked by credentials, destructive decisions, conflicting requirements or external permissions. Never claim a command, test, screenshot, deployment or export succeeded unless verified. Do not fabricate human contributions, prompt histories, test results or commit history. Use natural, concise writing and meaningful comments. Keep an honest record of actual AI involvement.

## 2. Fixed technology stack
- Frontend: React, Vite, TypeScript, HTML5, CSS3, Tailwind CSS.
- Routing: React Router DOM with BrowserRouter; configure SPA fallback on deployment.
- HTTP: Axios with a shared instance and interceptors.
- State: React Context and hooks for authentication and shared state; local state where appropriate. No Redux.
- Backend: Node.js, Express, TypeScript, layered MVC REST API.
- Database: PostgreSQL, Prisma ORM and committed migrations. No in-memory substitute for integration tests or production.
- Authentication: JWT access tokens, opaque rotating refresh tokens persisted as hashes in PostgreSQL, bcrypt password hashing.
- Validation: Zod. CORS with explicit allowed origins.
- Backend tests: Vitest and Supertest. Frontend tests: Vitest and React Testing Library. E2E: Playwright.
- Deployment targets: Vercel frontend, Render backend, Supabase PostgreSQL.
- Choose compatible stable dependency versions, pin via lockfiles, document Node version. Do not introduce Redux, microservices, Kafka or Redis.

## 3. Repository structure
Use lowercase directory names consistently. Preserve the following layered backend and feature-based frontend structures derived from the supplied references. Add files only as needed; avoid empty abstraction layers. The owner requested singular `test` directories in both applications. React is the view layer, so backend server-rendered views are unnecessary.

```text
project/
├── AGENTS.md
├── README.md
├── .gitignore
├── docs/
│   ├── requirements.md
│   ├── architecture.md
│   ├── api-contract.md
│   ├── test-plan.md
│   ├── progress.md
│   └── decisions.md
├── prompts/                    # Original complete AI session exports or share links
├── screenshots/
├── test-reports/
├── .github/workflows/
├── docker-compose.yml           # Local PostgreSQL convenience
├── frontend/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── config/
│   │   ├── features/
│   │   │   ├── auth/            # api/, components/, hooks/, index.ts
│   │   │   ├── events/
│   │   │   ├── bookings/
│   │   │   └── admin/
│   │   ├── hooks/
│   │   ├── layouts/
│   │   ├── lib/                # Axios setup
│   │   ├── pages/
│   │   ├── store/              # Context providers, not Redux
│   │   ├── types/
│   │   ├── utils/
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── test/
│   │   ├── unit/
│   │   ├── integration/
│   │   └── e2e/
│   ├── .env.example
│   ├── package.json
│   └── vite.config.ts
└── backend/
    ├── src/
    │   ├── config/
    │   ├── routes/
    │   ├── controllers/
    │   ├── services/
    │   ├── models/             # Domain types / model-related helpers, not duplicate Prisma schema
    │   ├── middlewares/
    │   ├── utils/
    │   ├── app.ts              # Express app factory, no listening side effect
    │   └── server.ts           # Starts server, graceful shutdown
    ├── prisma/
    │   ├── schema.prisma
    │   ├── migrations/
    │   └── seed.ts
    ├── test/
    │   ├── unit/
    │   └── integration/
    ├── .env.example
    └── package.json
```
All test source files must reside inside the corresponding `test/` directory. Configure test discovery explicitly. Keep generated coverage and transient outputs ignored; retain final sanitized test reports.

## 4. Mandatory assessment requirements
Implement all endpoints below with the exact paths and methods. All event and booking endpoints are protected. Admin-only restrictions must be enforced server-side, not merely hidden in UI.

| Method | Path | Access / behavior |
|---|---|---|
| POST | /api/auth/register | Public; register normal user |
| POST | /api/auth/login | Public; authenticate |
| POST | /api/events | Admin; create event |
| GET | /api/events | Authenticated; upcoming events |
| GET | /api/events/search | Authenticated; filter by name, venue, category, date range, price range |
| PUT | /api/events/:id | Admin; update event |
| DELETE | /api/events/:id | Admin; delete event |
| POST | /api/events/:id/book | Authenticated; body `{ "tickets": 2 }` |
| POST | /api/events/:id/add-seats | Admin; body `{ "seats": 50 }` |
| GET | /api/bookings/me | Authenticated; own bookings |
| POST | /api/bookings/:id/cancel | Booking owner only |

Additional endpoints required by chosen authentication design: POST /api/auth/refresh, POST /api/auth/logout; GET /api/auth/me for session restoration if useful. Document them separately as extensions.

### Business rules (mandatory)
- Each event has unique ID, unique event code, name, venue, category, date and time, ticket price and available seats.
- Reject duplicate event codes on create and update with clear errors. Enforce uniqueness in PostgreSQL, not just pre-checks.
- Ticket count must be an integer >= 1 and <= available seats. Invalid requests must leave seats unchanged.
- Events at or after their start time cannot be booked (i.e. reject when current time >= start time).
- Successful booking persists user, event, ticket count, total price at booking time, booking timestamp, confirmed/cancelled status.
- Only the booking owner can cancel, before event start. Cancellation changes status and restores seats exactly once. Never delete booking records as cancellation.
- UI must provide registration/login, upcoming event dashboard, search/filter, ticket quantity booking, disabled booking for sold-out/started events, My Bookings and eligible cancellation, admin create/update/delete/add seats.
- Use real persistence, meaningful tests, clean SOLID code, frequent commits, genuine Red-Green-Refactor history, mandatory AI co-authorship and full AI history.

## 5. Architecture and data design
Request flow: route -> authentication/authorization/validation middleware -> controller -> service -> Prisma/PostgreSQL. Controller handles HTTP; service owns business rules and transaction boundaries. Central error middleware maps domain and Prisma errors to safe responses. Use dependency injection where it simplifies testing, not excessive interfaces. Avoid duplicated business logic. Comment non-obvious decisions, especially transaction and token logic; avoid comments that restate syntax.

Suggested schema (document final field names and migrations):
- User: id, normalized unique email, name, passwordHash, role USER/ADMIN, timestamps.
- Event: id, unique eventCode, name, venue, category, startsAt, ticketPrice Decimal, availableSeats Int, timestamps, optional deletedAt for safe deletion.
- Booking: id, userId, eventId, tickets Int, totalPrice Decimal, bookedAt, status CONFIRMED/CANCELLED, cancelledAt optional. Optional unitPriceAtBooking for audit.
- RefreshToken: id, userId, unique tokenHash, expiresAt, revokedAt, createdAt, optional familyId/replacement linkage for reuse detection.
- Foreign keys and indexes for booking user/event, event start/category, token lookup. Use SQL migration CHECK constraints for nonnegative seats/prices and positive ticket counts where Prisma cannot express them.
- Store dates in UTC, accept ISO 8601 timestamps with explicit timezone, format local time in UI. Use Decimal arithmetic, not floating-point for monetary calculations; document decimal serialization. Use INR as demo currency, an implementation choice not mandated by PDF.

### Decisions for unspecified cases
Record these in docs/decisions.md and test them. Use soft deletion to preserve historical bookings; reject deletion when confirmed bookings exist, unless a different documented policy is explicitly approved. Hide deleted events from discovery. Do not permit event updates to silently overwrite seat inventory: use add-seats for increases; document allowed update fields. Prevent changes to event start time that would invalidate confirmed bookings, or document a clear consistent policy. Public registration must never accept admin role; provide a safe environment-driven admin seed or CLI. Define event-code case normalization, inclusive filter boundaries, deterministic sorting and pagination behavior. Do not add payment processing: it is outside the assignment.

### Concurrency and transactions
Booking and cancellation must be atomic on real PostgreSQL. Use a transaction with consistent event-row locking (SELECT FOR UPDATE via parameterized Prisma raw query if needed) or equivalent conditional writes with correct isolation and bounded retries. Recheck event start time, deletion state, price and inventory within the transaction. Deduct seats and create booking together; rollback both on failure. Cancellation must check owner, status and start time and transition confirmed -> cancelled exactly once before restoring inventory in the same transaction. Use consistent lock ordering across booking, cancellation, event edits/deletion and add-seats to avoid deadlocks. Atomic increments for add-seats. Test simultaneous requests with separate database connections; do not mock away concurrency. Map expected conflicts to clear errors. Never trust client-supplied total price or user ID.

## 6. Authentication and security
- bcrypt with configurable reasonable cost; never expose hashes. Normalize email and validate input. Generic invalid login error.
- Short-lived signed JWT access token (suggest 15 minutes), validate signature, expiry, algorithm and configured issuer/audience. Use Authorization: Bearer. Keep access token in frontend memory, not localStorage.
- Refresh token: cryptographically random opaque value, store only SHA-256 hash in database, expiry (suggest 7 days), rotate on every refresh atomically, revoke on logout. Handle replay/reuse safely, including concurrent refresh requests. Never log tokens.
- Deliver refresh token via HttpOnly cookie; Secure in production, SameSite appropriate to actual deployment topology, restricted path. For cross-site deployments use SameSite=None; Secure and explicit CSRF protections (trusted Origin validation and CSRF token or equivalent). Prefer same-site frontend API proxy/custom domain when possible to avoid third-party cookie blocking. Test deployed auth behavior; document limitations if not deployed.
- Axios sends credentials only to trusted API origin, attaches access token, performs single-flight refresh on eligible 401, retries once, excludes auth endpoints from refresh loops, clears session on failure. Restore session on reload. Do not refresh on 403.
- CORS explicit allowlist with credentials; never wildcard with credentials. Validate environment variables at startup. Use Helmet, reasonable body limits, rate limiting on auth endpoints and sanitized logs. Do not commit secrets or real credentials. Provide .env.example placeholders.
- Role and ownership checks on every protected operation. Use Zod for body, params and query validation. Reject unknown or sensitive fields where appropriate. Parameterize database queries.

## 7. API conventions
Document request/response schemas and examples for every endpoint in docs/api-contract.md. Use consistent JSON errors with machine-readable code, human-readable message and optional field errors. Suggested statuses: 201 create/register/book; 200 successful read/update/cancel; 204 delete/logout; 400 invalid input; 401 missing/invalid auth; 403 forbidden; 404 missing resource; 409 duplicate code, insufficient seats or conflicting state. Keep status choices consistent and test them. Register `/search` before any generic `/:id` GET route. Search combines optional filters with AND, case-insensitive text matching, validates date and price ranges, returns upcoming non-deleted events. Do not expose sensitive user data. Add health endpoint for deployment.

## 8. Frontend experience
Build a beautiful, classic, polished event discovery application with restrained colors, warm neutral backgrounds, refined typography, consistent spacing, subtle borders and shadows, clear hierarchy and accessible contrast. Choose a coherent design system and a simple original product name; record the choice. Avoid excessive gradients, glass effects, clutter and generic dashboard styling. Use responsive desktop/mobile layouts and tasteful event imagery with licensed or original assets; avoid broken external URLs. Micro-interactions: subtle hover/focus/press transitions, loading skeletons, button progress, success/error toasts and dialog transitions. Respect prefers-reduced-motion. Use semantic HTML, keyboard navigation, visible focus, labeled fields, accessible modal focus management and screen-reader announcements.

Pages and flows:
- Login/register: polished forms, inline validation, pending and error states.
- Events dashboard: upcoming cards with name, venue, category, date/time, price, availability; search, category, date and price filters; clear filters, empty/loading/error states. Debounce search and prevent stale responses.
- Booking dialog: quantity control, available seats, price preview, confirmation, pending protection, server error handling; refresh inventory after success/conflict. Disable sold-out/started events.
- My Bookings: confirmed/cancelled statuses, ticket counts, original total, event details, cancellation eligibility and confirmation; refresh state after cancellation.
- Admin: event table/cards, create/edit forms, delete confirmation, add seats dialog; role-protected routes and navigation. Backend remains authority.
- Navigation: responsive header, auth state, My Bookings, admin links only for admins, logout; 404 and route guards. BrowserRouter with protected routes and session initialization state.
- Use shared Button, Input, Select, Modal, Badge, Skeleton, EmptyState, Toast components where useful. Use feature-specific API modules and hooks. No Redux. No fake backend in final application.

## 9. Strict TDD execution protocol
Start a fresh repository after assessment receipt. Inspect existing directory and Git status first; do not reuse earlier assessment repositories or erase existing work. Initialize tooling and test harness before features. For each small behavior slice:
1. RED: write a meaningful test before production implementation; run it and verify expected behavioral failure (not broken environment). Commit the failing test separately.
2. GREEN: implement minimum correct functionality; run new tests and full relevant suite; commit separately once green.
3. REFACTOR: improve actual code quality without changing behavior; rerun tests; commit meaningful changes separately if needed. Do not invent pointless refactors.
4. Update progress and requirement traceability with actual results and commit IDs. Repeat.
Never write all implementation first and retroactively manufacture TDD. Do not weaken tests, skip failures, manipulate timestamps or rewrite history to simulate TDD. Keep tests deterministic with controlled clock and isolated database fixtures. Use real PostgreSQL for integration tests; mock only appropriate boundaries in unit tests. Never run destructive cleanup against production. Configure separate TEST_DATABASE_URL and guard reset operations.

### Implementation order
1. Planning and requirement traceability; initial Git commit; tooling, app factory, DB migrations, test harness.
2. Registration, login, JWT middleware, admin role authorization, refresh rotation/logout.
3. Event create, list, search, update, delete.
4. Booking validation, booking persistence, atomic inventory deduction, concurrency.
5. Add seats, own booking list, cancellation and concurrency.
6. Frontend foundation, auth, discovery/filter, booking, My Bookings, admin; apply component TDD where practical.
7. End-to-end integration, security and accessibility checks, code review, documentation, actual reports/screenshots, deployment preparation.

## 10. Required test matrix
Create explicit requirement IDs in docs/requirements.md and map each to tests in docs/test-plan.md. Cover at least:
- Auth: valid registration/login, duplicate email, malformed input, password hashing, wrong password, expired/invalid/missing JWT, privilege escalation attempt, refresh rotation/expiry/replay/logout, concurrent refresh behavior.
- Events: admin CRUD, unauthorized/normal-user rejection, required fields, duplicate event code on create/update, same code on own update, missing ID, upcoming-only list, all search filters individually and combined, invalid ranges, deletion policy.
- Booking: valid booking and stored price/time/status, zero/negative/fractional/missing/string tickets, insufficient inventory, exact remaining inventory, sold out, past/start boundary, missing/deleted event, rollback on record failure, price update preserves booking total, two users competing for last seat.
- Add seats: admin-only, positive integer, invalid counts unchanged, simultaneous additions/booking consistent.
- My Bookings: only own records, confirmed/cancelled records, empty state.
- Cancellation: owner succeeds before start, another user rejected, past/start boundary, repeated cancellation, concurrent cancellation restores once, rollback on failure, booking/cancellation concurrency.
- Frontend: form validation, route guards, session restoration, refresh failure, filters, loading/empty/error, disabled booking, quantity and totals, cancellation eligibility, admin forms, keyboard interaction.
- Playwright: user registers/logs in, discovers and filters events, books, views and cancels; admin creates/updates/adds seats/deletes eligible event; normal user denied admin access. Use isolated seeded test data and actual API/database.

Run lint, typecheck, build, backend/frontend suites and Playwright. Aim for high meaningful coverage (suggest >=80% on core business logic, not a PDF threshold); report actual metrics, not invented numbers. Generate actual coverage/test reports with command, date, counts, failures and environment. Retain final sanitized reports under test-reports/. CI should run checks with a PostgreSQL service and migrations; do not require production secrets.

## 11. Git and AI transparency (mandatory)
Commit frequently and descriptively, with actual tool co-authorship on every AI-assisted commit, including docs, tests, debugging and scaffolding. Example for Codex:

```bash
git add <specific-files>
git commit -m "test(red): reject booking beyond available seats" -m "Co-authored-by: Codex <AI@users.noreply.github.com>"
```
Ensure the final commit message has the PDF-requested two empty lines before the trailer (use a message file with explicit newlines and `git commit -F` if needed; verify `git log -1 --format=%B`). Include other actual AI tools when involved, e.g. ChatGPT for planning. Use configured Git identity; do not impersonate the user or invent identity. Do not squash TDD history. Review staged diff for secrets and unintended files before each commit. Do not push or publish without authorization.

### AI chat history
The PDF requires every AI session in root prompts/ exactly as exported/saved by the tool, or public share links. Preserve original format (.md/.json/.jsonl/.txt etc.) without summarizing, editing or converting. Only redact credentials, personal information and local file paths as permitted. If export is unavailable, paste a complete conversation and identify the tool. Include the ChatGPT planning conversation that produced this file, all Codex sessions and any sub-agent sessions. At startup determine how to preserve actual Codex history; do not invent transcripts or substitute generated prompts. Export only assessment-related sessions, not unrelated private data. If the agent cannot access/export its current session, explicitly tell the owner to export it after the session and commit it before submission. Maintain a manifest of sessions and missing exports separately; a manifest is not a replacement for history. Do not claim history is complete until verified.

## 12. Documentation and deliverables
README.md must include project explanation, features, stack, architecture, prerequisites, exact tested setup commands for both applications, PostgreSQL/Docker setup, environment variable names, Prisma migration and seed instructions, admin setup without public secrets, running all test suites, API overview, actual screenshots, known limitations and optional deployed links if verified. Include exact heading `## My AI Usage` with actual tools, specific uses and honest reflection on benefits, mistakes, verification and limitations. Do not invent manual work or write a personal reflection as if verified by the owner; mark owner reflection for review.

Capture real running application screenshots using Playwright (desktop and mobile, auth, event discovery, booking, My Bookings, admin). Do not use mockups as evidence. Store sanitized screenshots in screenshots/ and link them in README. Generate real test report. Keep docs/progress.md updated with completed/pending/blocked items and evidence. Provide a final traceability check against every PDF requirement.


## 14. Definition of done and final agent report
Do not call the project complete until required features, actual tests, build, lint, typecheck, real screenshots, README, test report, genuine Git history and AI history are verified. Deployment is optional. Report exact commands executed, test counts/coverage, commit summary, file paths, requirement coverage, decisions made, failures and remaining owner actions. Distinguish implemented from planned. If a blocker prevents a check, report it explicitly and continue independent work where possible. Never fabricate success.

## 15. Start now
Read the PDF and this file, inspect workspace and Git status, verify available tools and session export method, write planning documents and initialize the fresh repository. Then execute the feature-by-feature TDD sequence autonomously. Preserve real evidence at each step. Use the simplest correct solution and deliver a maintainable application the owner can understand and explain in an interview.
