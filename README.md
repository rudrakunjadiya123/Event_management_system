# Afterlight

Afterlight is an event discovery and ticket booking app built for the Incubyte TDD Kata. Members can register, open dedicated event pages, book tickets and cancel eligible bookings. Administrators manage events, add descriptions and optional artwork, and add inventory. PostgreSQL keeps event availability, original booking totals and cancellation history.

- **Frontend** · React, TypeScript, Vite, Tailwind CSS, React Router and Axios
- **Backend** · Express, TypeScript, PostgreSQL, Prisma, Zod, bcrypt and JWT
- **Verification** · Vitest, Supertest, React Testing Library and Playwright

The browser sends requests to `/api` on the app's origin. Express routes validate and authorize each request, controllers handle HTTP and services own business rules and transactions. See [Architecture](docs/architecture.md), [API contract](docs/api-contract.md), and [Design decisions](docs/decisions.md).

## Run locally

Install Node.js 22.14 or newer in the Node.js 22 line, npm, Git and a native PostgreSQL service. Local verification used PostgreSQL 17.7 from the native Windows binaries. On Windows, use the PostgreSQL installer or its binary archive. Treat PowerShell's `npm.cmd` as equivalent to `npm` in the commands below if execution policy blocks `npm.ps1`. [PostgreSQL Windows download](https://www.postgresql.org/download/windows/)

### Prepare PostgreSQL

Start the local PostgreSQL service and connect as its administrator, for example with `psql -U postgres`. In that SQL session create an application role and databases. The `\password` command prompts for the password interactively.

```sql
CREATE ROLE afterlight LOGIN;
\password afterlight
CREATE DATABASE afterlight_dev OWNER afterlight;
CREATE DATABASE afterlight_test OWNER afterlight;
CREATE DATABASE afterlight_e2e_test OWNER afterlight;
```

Create `backend/.env` from [backend/.env.example](backend/.env.example). Set `DATABASE_URL` and `DIRECT_URL` to the connection URI for `afterlight_dev`. Set `TEST_DATABASE_URL` to the URI for `afterlight_test`. Use `127.0.0.1` and the native service port, generally 5432. Percent-encode reserved characters in the URI password component. Generate an independent development JWT secret with Node:

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

### Start the API and frontend

Run these from the repository root:

```sh
npm --prefix backend ci
npm --prefix backend run db:deploy
npm --prefix backend run dev
```

In a second terminal at the repository root:

```sh
npm --prefix frontend ci
npm --prefix frontend run dev
```

Open `http://localhost:5173`. The Vite proxy sends `/api` to `http://127.0.0.1:4000` by default. Access the API health endpoint at `/api/health`. Keep `FRONTEND_ORIGINS` aligned with the exact browser origin.

### Environment variables

| Application | Variable | Purpose |
| --- | --- | --- |
| Backend | `DATABASE_URL` | Runtime PostgreSQL URI |
| Backend | `DIRECT_URL` | Migration-friendly PostgreSQL URI. Use the same local database URI. |
| Backend | `TEST_DATABASE_URL` | Dedicated local test database URI ending in `_test` |
| Backend | `JWT_SECRET` | Random, private signing secret, at least 32 characters |
| Backend | `FRONTEND_ORIGINS` | Comma-separated trusted browser origins with scheme and port as applicable |
| Backend | `PORT` | HTTP port, defaults to 4000 locally |
| Backend | `BCRYPT_ROUNDS` | Optional hashing cost |
| Backend | `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | Optional administrator seed credentials and display name |
| Backend | `SEED_DEMO` | Set to `true` to seed demo events |
| Backend | `EVENT_IMAGE_STORAGE` | `filesystem` for local files or `supabase` for the hosted Storage bucket |
| Backend | `EVENT_IMAGE_DIRECTORY` | Directory for local artwork, defaults to `backend/.event-images` when running through the backend npm scripts |
| Backend | `SUPABASE_URL`, `SUPABASE_STORAGE_KEY`, `SUPABASE_IMAGE_BUCKET` | Hosted Storage project URL, server-only secret and public bucket name. The default bucket is `event-images`. |
| Frontend | `VITE_PROXY_TARGET` | Optional local Vite proxy target |
| Vercel | `RENDER_BACKEND_ORIGIN` | HTTPS origin of the deployed Render backend, used at deployment time |

### Seed an administrator and sample events

Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in the ignored backend environment file or process environment. Set `ADMIN_NAME` if desired. Set `SEED_DEMO=true` for sample events. Then run:

```sh
npm --prefix backend run db:seed
```

The seed can create demo events independently of admin provisioning. Re-running the admin seed with a new password changes the seeded admin's password. If a regular member already owns the requested email, choose a different admin address. Remove the seed password from the environment when done. Sign in as the administrator to use the event console.

When creating an event, choose its category from the dropdown. Afterlight assigns the event code when the event is saved. The code appears in the admin listing and is read-only in the edit form.

### Where event data goes

The local app writes to the PostgreSQL database named in `backend/.env`. With the documented local setup, open `afterlight_dev` and look for the `User`, `Event`, `Booking` and `RefreshToken` tables. The admin form accepts optional JPEG, PNG and WebP artwork up to 5 MB. The event record stores the object key. The image bytes go to the local image directory or to Supabase Storage, depending on `EVENT_IMAGE_STORAGE`. To create the tables in a Supabase project, configure the hosted database and run the migrations. Existing local rows remain in the local database. [Supabase setup](docs/deployment.md#supabase)

## Verify

Apply the migrations to the integration test database before the first backend test run. Read the exact `TEST_DATABASE_URL` from the local backend environment file. Run the following from a separate PowerShell terminal at the root, replacing the example URI with the test URI:

```powershell
$env:DATABASE_URL = $env:DIRECT_URL = 'postgresql://afterlight:<encoded-password>@127.0.0.1:5432/afterlight_test'
npm.cmd --prefix backend run db:deploy
Remove-Item Env:DATABASE_URL, Env:DIRECT_URL
```

On a POSIX shell, set your test URI first, then use temporary assignments for the migration command:

```sh
TEST_DATABASE_URL='postgresql://afterlight:<encoded-password>@127.0.0.1:5432/afterlight_test'
DATABASE_URL="$TEST_DATABASE_URL" DIRECT_URL="$TEST_DATABASE_URL" npm --prefix backend run db:deploy
```

Backend integration, frontend component tests and static checks:

```sh
npm --prefix backend run lint
npm --prefix backend run typecheck
npm --prefix backend run build
npm --prefix backend test
npm --prefix backend run coverage

npm --prefix frontend run lint
npm --prefix frontend run typecheck
npm --prefix frontend run build
npm --prefix frontend test
npm --prefix frontend run test:coverage
```

Playwright starts a Vite frontend and Express API, migrates an isolated schema and seeds test data. Set the shell's `TEST_DATABASE_URL` to the loopback connection for `afterlight_e2e_test` without query parameters. Use the database's owner role so the runner can create a fresh schema. Then run:

```sh
cd frontend
npx playwright install chromium
npm run test:e2e
```

Use `AFTERLIGHT_E2E_CHANNEL=msedge` to use an installed Microsoft Edge locally. Set `AFTERLIGHT_CAPTURE_SCREENSHOTS=1` to capture desktop and mobile proof of the browser flows.

See the [test report](test-reports/verification.md) for commands and measured results, the [test plan](docs/test-plan.md) for traceability and the [progress tracker](docs/progress.md) for development checkpoints.

## API at a glance

| Feature | Routes under `/api` |
| --- | --- |
| Authentication | `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me` |
| Discovery | `GET /events`, `GET /events/search`, `GET /events/:id` |
| Admin | `GET /events/admin`, `POST /events`, `PUT /events/:id`, `DELETE /events/:id`, `POST /events/:id/add-seats` |
| Bookings | `POST /events/:id/book`, `GET /bookings/me`, `POST /bookings/:id/cancel` |
| Health | `GET /health` |

## Booking tickets

A confirmed booking opens a ticket with the event name, local date and time, venue, quantity, original total and reference. The QR code encodes the booking ID. Open **My Bookings → View ticket** to reopen it and copy the reference. Cancelled passes remain in history and display a clear invalid-for-admission message.

## Interface design

Afterlight uses Manrope headings, Plus Jakarta Sans controls and text, restrained violet accents, and existing event photography. Explore keeps selected filters in the URL, including when you open an event and return. On mobile, venue, date and price filters open in a dedicated sheet. The admin workspace uses a desktop table, mobile cards and grouped event editing with a live image preview. [Redesign plan](docs/ui-redesign-plan.md)

## Screenshots

Playwright captured the redesigned app against isolated native PostgreSQL fixtures. The [baseline captures](screenshots/before) show the prior interface.

![Afterlight event discovery with the upcoming events list and booking actions](screenshots/desktop-events.png)

| App view | Desktop | Mobile |
| --- | --- | --- |
| Sign in | [Desktop](screenshots/desktop-sign-in.png) | [Mobile](screenshots/mobile-sign-in.png) |
| Registration | [Desktop](screenshots/desktop-register.png) | [Mobile](screenshots/mobile-register.png) |
| Event discovery | [Desktop](screenshots/desktop-events.png) | [Mobile](screenshots/mobile-events.png) |
| Mobile menu and filters | — | [Menu](screenshots/mobile-menu.png), [Filters](screenshots/mobile-filters.png) |
| Ticket booking | [Desktop](screenshots/desktop-booking.png) | [Mobile](screenshots/mobile-booking.png) |
| Confirmed QR ticket | [Desktop](screenshots/desktop-ticket.png) | [Mobile](screenshots/mobile-ticket.png) |
| My Bookings | [Desktop](screenshots/desktop-my-bookings.png) | [Mobile](screenshots/mobile-my-bookings.png) |
| Cancellation | [Desktop](screenshots/desktop-cancel-booking.png) | [Mobile](screenshots/mobile-cancel-booking.png) |
| Cancelled ticket | [Desktop](screenshots/desktop-cancelled-ticket.png) | [Mobile](screenshots/mobile-cancelled-ticket.png) |
| Manage events | [Desktop](screenshots/desktop-admin.png) | [Mobile](screenshots/mobile-admin.png) |
| Create an event | [Desktop](screenshots/desktop-create-event.png) | [Mobile](screenshots/mobile-create-event.png) |
| Edit an event | [Desktop](screenshots/desktop-edit-event.png) | [Mobile](screenshots/mobile-edit-event.png) |
| Add seats | [Desktop](screenshots/desktop-add-seats.png) | [Mobile](screenshots/mobile-add-seats.png) |
| Delete an event | [Desktop](screenshots/desktop-delete-event.png) | [Mobile](screenshots/mobile-delete-event.png) |
| Event details | [Desktop](screenshots/desktop-event-detail.png) | [Mobile](screenshots/mobile-event-detail.png) |
| Event unavailable | [Desktop](screenshots/desktop-event-unavailable.png) | [Mobile](screenshots/mobile-event-unavailable.png) |
| Access denied | [Desktop](screenshots/desktop-access-denied.png) | [Mobile](screenshots/mobile-access-denied.png) |
| Page not found | [Desktop](screenshots/desktop-not-found.png) | [Mobile](screenshots/mobile-not-found.png) |

## Deployment and submission

See [Deployment](docs/deployment.md) for Vercel, Render and Supabase setup and browser session checks. After committing the required AI exports, clone the assessment branch into a bare repository and create the submission bundle from that copy. This keeps desktop tooling references out of the submission.

```sh
git clone --bare --single-branch --branch main --no-tags . .local-tools/submission.git
git --git-dir=.local-tools/submission.git bundle create 'Your Full Name.bundle' --all
git bundle verify 'Your Full Name.bundle'
```

Use a fresh bare clone each time you rebuild the bundle. Upload it through the link in the original assessment. [Session inventory](prompts/manifest.md)

### Scope and limitations

Prices are in INR and the demo stops at ticket confirmation. Discovery returns all matching upcoming events. Live hosting and its cookie behavior require a deployed environment and separate verification.

## My AI Usage

ChatGPT supported the planning conversation that produced `AGENTS.md`. The initial application was built from the assessment PDF and a small number of detailed master instructions through autonomous Codex execution. Codex planned the work, implemented the API and PostgreSQL behavior, ran the tests, and recorded the Git checkpoints. Codex sub-agents worked on the frontend, delivery documentation and Playwright verification. ImageGen supplied original illustrative event photography. Playwright captured the running application.

Later owner-directed chats asked for specific changes, including Supabase artwork, QR tickets, event detail pages, the UI redesign, and corrections to the admin form. The follow-up review inspected the working app and generated a prioritized set of prompts from the code. Selected prompts were then executed in this assessment chat as smaller review and development checkpoints. They cover request-format errors, account-token retry, registration feedback, quick filter edits and the race between event deletion and booking. The collection identifies future work alongside the tasks that were carried out. [Follow-up prompt collection](docs/follow-up-prompts.md)

Autonomous work helped coordinate the browser, API and documentation around a shared contract. The smaller follow-ups made it easier to check individual assumptions. Browser runs exposed layout and interaction issues, and PostgreSQL tests verified the state left after competing or failed requests. Failing and passing checkpoints and the actual test runs are recorded in Git and the verification report. [Verification report](test-reports/verification.md)

The owner's personal reflection and the full native conversation exports remain open before submission. [Session inventory](prompts/manifest.md)
