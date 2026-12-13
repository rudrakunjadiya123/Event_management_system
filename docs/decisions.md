# Implementation decisions

| Area | Decision |
| --- | --- |
| Product | Afterlight uses a cool canvas, violet actions, Manrope headings, Plus Jakarta Sans UI text and cinematic event imagery. The December redesign superseded the original vintage theme. |
| Runtime | Node.js 22, React/Vite/Tailwind and Express/TypeScript. Each application has its own locked npm dependencies. PostgreSQL is a native service in development and CI. |
| Currency | INR is the demo currency. PostgreSQL decimal arithmetic preserves the booking total at purchase time. The API returns money as strings with two decimal places. |
| Time | Accept ISO timestamps with an explicit timezone and store the instant in PostgreSQL. Format in the browser's local timezone. The exact start instant is ineligible for booking or cancellation. |
| Event codes | Trim and uppercase codes. PostgreSQL enforces global uniqueness, including codes reserved by soft-deleted events. Updating an event may retain its existing code. |
| Discovery | Upcoming means strictly after the current time. Search combines supplied filters with AND, uses case-insensitive text matching and includes both ends of date and price ranges. Order by start time then stable ID. The assessment lists all matching events and omits pagination. |
| Inventory | Create sets initial seats. The add-seats action increases inventory after creation, subject to a total event capacity of 1,000,000. Event detail updates accept descriptive fields, price and an eligible start time. |
| Booking history | Keep original ticket counts and totals through event edits and cancellation. Preserve cancelled records. |
| Event changes | Soft-delete and exclude deleted events from discovery. A confirmed booking prevents deletion and prevents a change to the event's start time. |
| Concurrency | Serialize writes with event-level locks. All inventory mutations participate in the lock ordering. Store booking/cancellation timestamps and check start eligibility while holding the lock. |
| Authentication | Use 15-minute JWT access tokens and hashed opaque refresh tokens. Keep access tokens in memory. Rotate seven-day refresh cookies through the same origin with an explicit origin allowlist. A reused revoked refresh token revokes that session family, including any replacement issued by a competing request. |
| Admin provisioning | Use an environment-driven seed for the first administrator. Public registration provisions a normal user. |
| Test isolation | Use a dedicated loopback PostgreSQL test database with a name ending in `_test`. Keep hosted credentials out of all test configuration and artifacts. |
| Hosting | Prepare native Render and Vercel configuration with Supabase as the optional hosted database. Browser calls stay first-party through a Vercel rewrite. |
| Submission | Prepare for a private bundle. The owner controls publishing or upload and verifies the session exports. |
