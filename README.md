# Afterlight

Afterlight is an event discovery and ticket booking app built for the **Incubyte Event Ticket Booking System TDD Kata**. Members can find events, book tickets, and manage reservations. Administrators manage the event catalog and ticket inventory.

[Run locally](#run-locally) · [Tests](#tests) · [API](#api) · [Screenshots](#screenshots) · [Assessment submission](#assessment-submission)

![Afterlight Explore page showing upcoming events and search filters](screenshots/desktop-events.png)

## Features

- **Explore events.** Search by name and filter by venue, category, date, or price. Open an event for its description, artwork, and current seat availability. The URL keeps your filters when you return from a detail page.
- **Book and manage tickets.** Select a quantity, see the INR total, and get a QR ticket after confirmation. Reopen it from **My Bookings**. Eligible cancellations return the seats and keep the booking in history.
- **Manage events.** Admins can create and edit listings, upload optional artwork, add seats, and remove eligible events. The app generates event codes on creation.
- **Protect inventory.** PostgreSQL transactions serialize competing writes to an event. Booking and seat deduction succeed together, and the total is saved at the booking price.

## Run locally

You’ll need **Node.js 22.14 or newer in the 22.x line**, npm, Git, and a running native PostgreSQL service. The examples use port `5432` for PostgreSQL. On Windows, use `npm.cmd` in place of `npm` if PowerShell blocks `npm.ps1`.

### 1. Create the local databases

Connect to PostgreSQL as an administrator in `psql`. The `\password` command prompts for the new role’s password.

```sql
CREATE ROLE afterlight LOGIN;
\password afterlight
CREATE DATABASE afterlight_dev OWNER afterlight;
CREATE DATABASE afterlight_test OWNER afterlight;
CREATE DATABASE afterlight_e2e_test OWNER afterlight;
```

Use `afterlight_dev` for the app, `afterlight_test` for backend integration tests, and `afterlight_e2e_test` for browser tests.

### 2. Configure the API

Copy [backend/.env.example](backend/.env.example) to `backend/.env`. Replace the placeholders below with your own values and percent-encode reserved characters in the database password.

```dotenv
DATABASE_URL=postgresql://afterlight:<encoded-password>@127.0.0.1:5432/afterlight_dev
DIRECT_URL=postgresql://afterlight:<encoded-password>@127.0.0.1:5432/afterlight_dev
TEST_DATABASE_URL=postgresql://afterlight:<encoded-password>@127.0.0.1:5432/afterlight_test
FRONTEND_ORIGINS=http://localhost:5173
JWT_SECRET=<generated-secret>
```

Generate the JWT secret locally and keep it in the ignored `backend/.env`.

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

### 3. Install, migrate, and start

Run these commands from the repository root.

```sh
npm --prefix backend ci
npm --prefix frontend ci
npm --prefix backend run db:deploy
```

To try the admin screen, set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `backend/.env` before seeding. Use an email that does not belong to an existing member and a password of at least 12 characters and at most 72 UTF-8 bytes. Set `SEED_DEMO=true` to add sample events.

```sh
npm --prefix backend run db:seed
```

Start the two apps in separate terminals at the repository root.

```sh
npm --prefix backend run dev
```

```sh
npm --prefix frontend run dev
```

Open [Afterlight](http://localhost:5173). Register for a member account, or sign in with your seeded admin credentials to open **Manage events**. The Vite proxy forwards `/api` to Express on port `4000`. If you change the frontend origin, update `FRONTEND_ORIGINS` to match. [API health check](http://localhost:5173/api/health)

## Tests

### Backend and frontend

Migrate the separate backend test database before the first run. Use a fresh terminal so the app’s development settings stay separate from the test migration.

**PowerShell**

```powershell
$testDb = 'postgresql://afterlight:<encoded-password>@127.0.0.1:5432/afterlight_test'
$env:DATABASE_URL = $testDb
$env:DIRECT_URL = $testDb
npm.cmd --prefix backend run db:deploy
Remove-Item Env:DATABASE_URL, Env:DIRECT_URL
```

**Bash or Zsh**

```sh
test_db='postgresql://afterlight:<encoded-password>@127.0.0.1:5432/afterlight_test'
DATABASE_URL="$test_db" DIRECT_URL="$test_db" npm --prefix backend run db:deploy
```

Run the suites and static checks from the repository root.

```sh
npm --prefix backend run coverage
npm --prefix frontend run test:coverage

npm --prefix backend run lint
npm --prefix backend run typecheck
npm --prefix backend run build

npm --prefix frontend run lint
npm --prefix frontend run typecheck
npm --prefix frontend run build
```

### Playwright

Set `TEST_DATABASE_URL` in your terminal to the local `afterlight_e2e_test` connection URI, with no query parameters. Use the database owner so Playwright can create its own schema. Playwright starts the frontend and API, applies migrations, and seeds isolated test data.

```sh
cd frontend
npx playwright install chromium
npm run test:e2e
```

On Windows, set the environment variable with `$env:TEST_DATABASE_URL = 'your-test-uri'`. Bash and Zsh use `export TEST_DATABASE_URL='your-test-uri'`. To use an installed version of Microsoft Edge, set `AFTERLIGHT_E2E_CHANNEL=msedge`.

| Latest recorded run (13 December 2026) | Passed | Line coverage |
| --- | ---: | ---: |
| Backend · Vitest and Supertest | 53 | 94.13% |
| Frontend · Vitest and React Testing Library | 37 | 88.14% |
| Browser · Playwright on desktop and mobile | 9 | — |

The verification report records the test environment, production build checks, and regressions reproduced during development. [Verification report](test-reports/verification.md) · [Test plan](docs/test-plan.md)

## Architecture

| Area | Implementation |
| --- | --- |
| `frontend/` | React, TypeScript, Vite, Tailwind CSS, React Router, Axios, and React Context |
| `backend/` | Express, TypeScript, Zod, bcrypt, and a route → controller → service structure |
| `backend/prisma/` | PostgreSQL schema, migrations, and seed commands |
| `backend/test/` and `frontend/test/` | Integration, component, and browser tests |

The frontend calls `/api` on its own origin. Express checks authentication and roles before running protected actions. Short-lived JWT access tokens stay in browser memory. The server rotates an HttpOnly refresh cookie and stores the refresh-token hash in PostgreSQL. [Architecture notes](docs/architecture.md) · [Design decisions](docs/decisions.md)

## API

Paths below are relative to `/api`.

| Access | Endpoints |
| --- | --- |
| Public | `POST /auth/register`, `POST /auth/login`, `GET /health`, `GET /event-images/:key` |
| Session | `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me` |
| Signed-in member | `GET /events`, `GET /events/search`, `GET /events/:id`, `POST /events/:id/book`, `GET /bookings/me`, `POST /bookings/:id/cancel` |
| Admin | `GET /events/admin`, `POST /events`, `PUT /events/:id`, `DELETE /events/:id`, `POST /events/:id/add-seats` |

Cancellation is limited to the booking owner and must happen before the event starts. The API contract documents inputs, responses, and error codes. [API contract](docs/api-contract.md)

## Screenshots

These captures come from Playwright runs against local PostgreSQL test fixtures.

| Screen | Desktop | Mobile |
| --- | --- | --- |
| Sign in | [Desktop](screenshots/desktop-sign-in.png) | [Mobile](screenshots/mobile-sign-in.png) |
| Explore | [Desktop](screenshots/desktop-events.png) | [Mobile](screenshots/mobile-events.png) |
| Event detail | [Desktop](screenshots/desktop-event-detail.png) | [Mobile](screenshots/mobile-event-detail.png) |
| QR ticket | [Desktop](screenshots/desktop-ticket.png) | [Mobile](screenshots/mobile-ticket.png) |
| My Bookings | [Desktop](screenshots/desktop-my-bookings.png) | [Mobile](screenshots/mobile-my-bookings.png) |
| Manage events | [Desktop](screenshots/desktop-admin.png) | [Mobile](screenshots/mobile-admin.png) |
| Create event | [Desktop](screenshots/desktop-create-event.png) | [Mobile](screenshots/mobile-create-event.png) |

[All captures](screenshots/) · [Before the redesign](screenshots/before/) · [Redesign plan](docs/ui-redesign-plan.md)

## Deployment

The repo includes configuration for **Vercel** (frontend), **Render** (API), and **Supabase** (PostgreSQL and Storage). For hosted artwork, use `EVENT_IMAGE_STORAGE=supabase` and the backend-only Storage settings. The event row stores the object key, and the bucket stores the JPEG, PNG, or WebP file. Locally, artwork defaults to the backend’s `.event-images` directory. Hosted browser verification remains pending. [Deployment guide](docs/deployment.md)

The booking flow ends at ticket confirmation. Prices are in INR, and the QR code contains the booking reference. Payment processing and QR scanning at entry are outside the project scope.

## Assessment submission

1. Check the implementation and evidence against the assessment. [Requirement checklist](docs/requirements.md)
2. Save the original AI conversation exports in `prompts/` and review them for credential redactions permitted by the PDF. The generated prompt collections are development aids. [Conversation folder](prompts/) · [Generated prompts](docs/GENERATED_PROMPTS.md)
3. Commit the intended submission files. To prepare a private bundle, run the commands below from the root with a fresh bare clone path. Verify the bundle before uploading through the assessment link.

```sh
git clone --bare --single-branch --branch main --no-tags . .local-tools/submission.git
git --git-dir=.local-tools/submission.git bundle create 'Your Full Name.bundle' --all
git bundle verify 'Your Full Name.bundle'
```

## My AI Usage

ChatGPT helped turn the assessment and owner preferences into the master instructions in `AGENTS.md`. Codex used those instructions to plan and develop Afterlight autonomously. Codex and its sub-agents implemented the application, ran tests, and recorded the Git checkpoints. ImageGen produced the illustrative event artwork, and Playwright captured the running app.

Later owner-directed chats requested QR tickets, Supabase artwork, a complete redesign, and admin form layout fixes. The follow-up review used smaller, code-based prompts to inspect specific behavior and run focused Red–Green checks. For example, a desktop browser run revealed that changing a category quickly could clear the search name. A failing component test reproduced the problem before the fix was committed. The owner’s personal reflection and the original conversation exports are part of submission preparation. [Follow-up review](docs/follow-up-prompts.md) · [Verification report](test-reports/verification.md)
