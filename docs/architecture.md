# Architecture

Afterlight is a React single-page application backed by an Express JSON API and PostgreSQL. The browser uses a same-origin `/api` URL. In local development, Vite forwards those requests to Express. In the hosted configuration, Vercel rewrites them to Render.

```mermaid
flowchart LR
    Browser["React · Router · Auth Context"]
    API["Express routes and middleware"]
    Controller["Controllers"]
    Service["Domain services"]
    DB[("Prisma · PostgreSQL")]
    Browser -->|"Axios over /api"| API
    API --> Controller --> Service --> DB
```

## Backend

- Routes apply authentication and role checks. Controllers validate input using shared Zod schemas, call services and serialize responses. Central error middleware returns a consistent JSON envelope.
- Services implement domain rules and own transaction boundaries. Prisma maps typed data to PostgreSQL. Migration SQL provides database constraints Prisma cannot model directly.
- A protected event mutation locks the event row before it reads or changes inventory or checks confirmed bookings. Booking creation and inventory deduction share one transaction. Cancellation locks the same event, checks the owner and status again and restores inventory in the same transaction as the status change.
- Express is created by an app factory. The server owns startup and graceful shutdown. Supertest calls the factory against migrated PostgreSQL.

## Data

| Record | Purpose |
| --- | --- |
| User | Normalized unique email, bcrypt password hash, display name and role. |
| Event | Stable ID and unique event code, descriptive fields, UTC start time, fixed-precision price, capacity, current inventory and deletion time. |
| Booking | User and event foreign keys, quantity, original total, booking timestamp, status and optional cancellation time. |
| Refresh token | User and session family association, expiry, revocation and a SHA-256 hash of the opaque cookie value. |

Booking and token records reference their owner. A booking also references the event. Soft deletion preserves that relationship. PostgreSQL stores exact money values and date-time values with timezone semantics. The API sends explicit ISO timestamps and decimal strings.

## Frontend

- React Router manages browser history and protected routes. Auth Context publishes the current user and session state. Feature components manage view-specific state.
- Axios holds the access token in memory. A shared refresh request deduplicates simultaneous eligible failures, and a retried request can refresh only once. Refresh failure clears the frontend session.
- The refresh cookie is HttpOnly. Browser calls use the app's own origin, including in the Vercel deployment configuration. Authentication routes validate the calling origin for cookie-backed requests.
- Discovery, booking history and admin operations use the same REST API exercised by backend and browser tests.

See the [API contract](api-contract.md), [decisions](decisions.md) and [test plan](test-plan.md).
