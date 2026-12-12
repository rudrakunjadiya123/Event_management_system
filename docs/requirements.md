# Assessment requirements

The original Incubyte assessment, *TDD Kata: Event Ticket Booking System*, controls the submission. [AGENTS.md](../AGENTS.md) adds the implementation and verification requirements. See the [test plan](test-plan.md) for scenarios and [progress tracker](progress.md) for execution evidence.

| ID | Source | Required outcome |
| --- | --- | --- |
| API-01 | PDF pp. 1–2 | Expose the prescribed REST endpoints with Node.js, TypeScript and Express. Persist records in PostgreSQL. |
| API-02 | PDF p. 1 | Register and log in via `POST /api/auth/register` and `POST /api/auth/login`. Require a valid token on all event and booking endpoints. |
| API-03 | PDF pp. 1–2 | Admins create, edit and delete events. Store unique IDs and event codes, name, venue, category, start time, price and available seats. Reject duplicate codes on create and update. |
| API-04 | PDF p. 1 | List upcoming events and filter by name, venue, category, date range and price range. |
| API-05 | PDF pp. 1–2 | Accept whole-ticket quantities from one to available inventory. Reject started events and invalid requests without changing inventory. Persist owner, event, count, historical total, creation time and status on success. |
| API-06 | PDF p. 1 | Admins can add seats. Each user can list their own bookings. |
| API-07 | PDF pp. 1–2 | Only the owner can cancel a confirmed booking before the event starts. Keep the booking and restore inventory exactly once. |
| WEB-01 | PDF p. 2 | Responsive HTML5, CSS3, Tailwind and React SPA with registration, login and an upcoming events dashboard. |
| WEB-02 | PDF p. 2 | Search and filter events. Choose a ticket quantity to book. Disable booking when an event is sold out or started. |
| WEB-03 | PDF p. 2 | My Bookings shows the current user's bookings and offers cancellation where eligible. |
| WEB-04 | PDF p. 2 | Admin forms support creating, editing, deleting and adding seats. |
| ENG-01 | PDF pp. 2–3 | Demonstrate genuine Red–Green–Refactor development in frequent, descriptive Git commits. Use meaningful tests and readable, maintainable code. |
| ENG-02 | PDF p. 3 | Credit every AI-assisted commit using the tool's co-author trailer after two empty lines. |
| SUB-01 | PDF pp. 3–4 | Deliver a comprehensive local setup README, real application screenshots, test results and the exact `My AI Usage` heading with usage and reflection. Be able to discuss AI use in the interview. |
| SUB-02 | PDF pp. 3–4 | Preserve every actual assessment-related AI session in root `prompts/` in native format or through public share links. Only the PDF's permitted redactions may be made. |
| SUB-03 | PDF pp. 3–4 | Deliver a public repository link or verified private Git bundle. Start fresh after receipt of the assessment and write original code. |
| SUB-04 | PDF p. 4 | Live deployment is optional. |
| OWN-01 | AGENTS §§ 2–7 | Use Prisma migrations, MVC routing and a stable locked stack. Validate with Zod, map errors consistently, restrict CORS, and implement short-lived JWTs, bcrypt and hashed rotating refresh-token cookies. |
| OWN-02 | AGENTS §§ 5, 10 | Use real PostgreSQL transactions and test contention and rollback. Keep UTC timestamps and decimal prices. Separate integration and deployment data. |
| OWN-03 | AGENTS §§ 8, 10 | Provide responsive keyboard-accessible flows, appropriate feedback and a browser suite against the real API. Run lint, typecheck, build and tests. |
| OWN-04 | AGENTS §§ 10–12 and later instruction | Configure CI and deployment, preserve sanitized evidence and use native PostgreSQL locally. |

## Implementation sequence

1. Initialize the fresh repository and confirm the native PostgreSQL and HTTP test harness.
2. Run and commit authentication tests before implementing each identity and session behavior.
3. Run and commit event-management and discovery tests before implementing the matching routes and services.
4. Test PostgreSQL booking and inventory behavior, then implement booking, add-seats, booking history and cancellation.
5. Develop the React flows against the HTTP contract and exercise them with component tests and Playwright.
6. Verify migrations, tests, builds, browser flows, screenshots, security controls, Git evidence and submission contents.

## Submission check

| Requirements | Result |
| --- | --- |
| API-01 to API-07, OWN-01, OWN-02 | Verified with real PostgreSQL, including role checks, all prescribed routes, historical totals, and concurrent booking, cancellation and seat additions. |
| WEB-01 to WEB-04, OWN-03 | Verified with component tests and live desktop and mobile browser flows. Keyboard, accessibility and viewport checks ran on representative pages. |
| ENG-01, ENG-02 | Red, Green and refactor checkpoints are present in the fresh history with Codex co-author trailers. |
| SUB-01 | Local setup, captures, test evidence and the AI usage section are included. The owner's personal interview reflection remains for their review. |
| SUB-02 | Pending native exports of the planning and implementation conversations. See the [session inventory](../prompts/manifest.md). |
| SUB-03 | Fresh original project with a local private bundle prepared for review. Recreate the bundle after committing the required AI exports before uploading. |
| SUB-04, OWN-04 | Deployment and CI configuration are present. Hosted execution is pending optional deployment. |

Measured results and commands are in the [verification report](../test-reports/verification.md).
