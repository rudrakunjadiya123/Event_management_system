# Afterlight follow-up prompts

These 54 prompts were AI-generated after reviewing the existing Afterlight repository at `f543d6a`. They are suggestions for development and review. The authentic conversation inventory is maintained separately. [Session inventory](../prompts/manifest.md)

Start with P0 for correctness, security and submission. P1 improves daily use and regression coverage. P2 is for measured performance work, maintainability and deployment readiness. **Selected** marks work started in the follow-up chat. **Verify** marks a review or test that may demonstrate existing behavior without needing a production change.

## P0 · Correctness and submission

- **01 · Requirements · Verify.** Walk the assessment's endpoint list against `backend/src/routes`, `docs/requirements.md` and the corresponding tests. Which requirements have direct evidence, and which depend on a manual check?
- **02 · Database relationships · Selected.** Compare the four Prisma models with the SQL migrations. Can you reconcile each live event's capacity with available seats and confirmed ticket counts using a read-only aggregate?
- **03 · Request errors · Selected.** Send JSON with an unsupported charset or content encoding to the integration app. Can `middlewares/errors.ts` return a clear 415 error, with no user created?
- **04 · Axios and access tokens · Selected.** Check what happens when `GET /auth/me` returns 401 for an expired access token. Let it use the same single refresh and retry as `/events`, while keeping the four public auth routes out of the retry loop.
- **05 · Registration and login · Selected.** If the API rejects a sign-up field that passed browser validation, can `AuthPage` show that field's error, focus it and keep the other inputs? Keep credential errors at the form level.
- **06 · Concurrent booking and event deletion · Selected.** Race an admin delete against a member booking using separate PostgreSQL connections. Can both requests succeed for the same event? Check the final inventory and booking record as well as the statuses.
- **07 · Refresh rotation · Verify.** Trace a valid rotation and reuse of the previous cookie through `services/auth.ts`. What happens to a separate session family for the same user?
- **08 · Authentication middleware · Verify.** Follow a protected request through `requireAuth`. Confirm that a deleted account or an invalid token never reaches the controller, and that a database failure can still surface as a server error.
- **09 · Admin authorization · Verify.** With an existing signed token, demote an admin in the test database. Which write operations still need a direct regression check alongside the admin-list and add-seats checks?
- **10 · Ticket booking · Verify.** Trace validation and the price calculation from `POST /api/events/:id/book` to the booking row. Check that changing the event price afterwards leaves the saved total intact.
- **11 · Concurrent booking · Verify.** Run the last-seat test in `booking.test.ts` on real PostgreSQL. Record why separate clients and the final row counts matter.
- **12 · Booking cancellation · Verify.** Walk through a cancellation at the exact event start and a repeated cancellation. Which assertions prove the original booking is preserved and the seats are restored only once?
- **13 · Database transactions · Verify.** Follow the lock ordering in `event-lock.ts`, booking, cancellation and add-seats. Use the existing rollback tests to show what remains after an inventory or booking write fails.
- **14 · Security review · Verify.** Check local cache and cookie headers for auth, catalog and booking responses. Confirm the public storage exception serves artwork only. Keep the review on the application’s defensive controls.
- **15 · Submission evidence · Verify.** Match the private Git bundle to `main`, read the co-author trailers and check the exports listed in `prompts/manifest.md`. Which original exports still need the owner's native export?

## P1 · Practical improvements and regression coverage

- **16 · Architecture.** Pick booking and trace route → middleware → controller → service → Prisma. Are HTTP response details and transaction rules kept in the right layers?
- **17 · Folder structure.** Compare the live React feature folders and both singular `test` folders with `AGENTS.md`. Fix any documentation that describes folders the project does not use.
- **18 · Database indexes.** Explain which queries use the booking owner/time index, the booking event/status index and the two event indexes. Check their actual order in the migration before proposing another index.
- **19 · Registration validation.** Compare the browser and API password rules for multibyte characters. Add a case where the password meets the character minimum but exceeds bcrypt's 72-byte limit.
- **20 · Login recovery.** Simulate a failed sign-in followed by a successful one. Does `AuthPage` keep the email, prevent a second pending submit and resume a previously requested event link?
- **21 · Concurrent refresh.** Open two app contexts with the same refresh cookie in a local browser test. Document how the strict replay rule affects a simultaneous refresh and what the user sees afterward.
- **22 · Logout and in-flight requests.** Hold a refresh response in the Axios test adapter, then sign out. Does logout wait for the replacement cookie and leave the view signed out?
- **23 · Event codes.** Check that create generates a code, edit keeps it, and API callers still get the promised conflict for a duplicate explicit code. Verify the JSON and multipart admin paths.
- **24 · Event artwork.** Try replacing artwork and then saving a details-only edit. Check object references, cleanup on rejected writes and the browser fallback in `EventImage.tsx`.
- **25 · Event lifecycle.** Can an admin edit a sold-out event, open it from the admin listing and handle a delete blocked by a confirmed booking? Check the words shown in the delete dialog against the actual behavior.
- **26 · Search text.** Search for a literal underscore, percent sign and backslash with `events.test.ts`. Confirm `matchText` treats those as event text and still matches case-insensitively.
- **27 · Date and price filters.** Add events at the start and end of a selected local day. Check the UTC timestamps from `requestFilters` and confirm the same results after reload and Back to events.
- **28 · Mobile filters.** Try Reset, Apply and Escape in `EventFilterControls`. Can changes leak into the results before Apply? Verify the active chips and URL after each action.
- **29 · Booking conflict recovery.** Run a two-user booking flow where availability changes after the first user opens the dialog. Can that user adjust the quantity and submit again without losing context?
- **30 · Booking status and history.** Check My Bookings with past confirmed, upcoming confirmed and cancelled records. Make sure the status filters do not accidentally change which records are eligible for cancellation.
- **31 · Admin capacity preview.** `AddSeatsForm` can see available seats, while the API checks total capacity. Can we explain a capacity-limit rejection in the form without guessing how many seats are already reserved?
- **32 · Shared components.** Read the consumers of `Field`, `Modal` and `ConfirmDialog`. Where would using the existing component improve consistent labels, error messages or safe focus?
- **33 · Axios boundaries.** Check that the client rejects unexpected API base paths, never refreshes on a 403 and never retries a booking for another account. Note what the test adapter already proves.
- **34 · BrowserRouter links.** Start on `/events/:id` with filter query parameters while signed out. Verify login returns to an allowed internal path and the detail's Back link restores discovery context.
- **35 · UI/UX.** Compare Explore and Manage events with `UI_UX_REDESIGN.md`. Pick one real point of friction in the screenshots and validate it in the app before changing the layout.
- **36 · Responsive design and accessibility.** Check the price prefix, long venue names and grouped admin dialogs at 320 px and 200% browser zoom. The existing test uses the 720 × 500 zoom-equivalent viewport.
- **37 · Micro-interactions.** Try the menu, dialog transitions and booking updates with reduced motion enabled. Does the app still signal pending, confirmed and error states clearly?
- **38 · Accessibility.** Open the booking and cancellation dialogs with the keyboard. Check safe initial focus, Escape, focus restoration and whether the sticky footer leaves the focused input visible.
- **39 · Frontend testing · Selected.** Change the search name and category in quick succession. Do both reach the URL and the API? Hold an older Axios response to check that it cannot overwrite newer results.

## P2 · Measure, simplify and prepare

- **40 · Backend unit testing.** Add small deterministic cases for the access-token verifier's issuer, audience and expiry checks only where useful beyond the current HTTP tests.
- **41 · Backend integration testing.** Check that `support.ts` rejects a non-loopback target, unsafe test database names and identical development/test database names. Keep reset operations isolated.
- **42 · Playwright coverage.** Review the browser fixtures for the missing event, blocked admin and booking conflict states. Add one end-to-end state only if it catches something the component tests cannot.
- **43 · Playwright evidence.** Run the mobile and desktop captures from a fresh fixture schema. Are all README links current, and do the captures avoid real account or credential data?
- **44 · Search performance.** Run `EXPLAIN ANALYZE` on representative local rows for date-only discovery and event-name substring search. Would an additional index help enough to justify a migration?
- **45 · Frontend performance.** Inspect the production bundle and the requests made on initial Explore load. Can we delay the QR and admin code while retaining fast navigation and stable screenshots?
- **46 · Image performance.** Compare real artwork sizes and timings on Explore and Event Detail. Measure whether an image size limit or thumbnail variant would save bandwidth without changing the storage contract.
- **47 · Data performance.** Measure the size of a booking-history response with many events and long descriptions. Is selecting a narrower event shape worthwhile while keeping the ticket fields available?
- **48 · Refactoring.** Read how EventCard, Event Detail and BookingDialog express sold-out, started and low-stock states. Consolidate only the checks that truly behave the same.
- **49 · Refactoring validation.** Compare error translation in `apiError`, `EventForm` and `AuthPage`. Can one small helper interpret server field errors while each feature keeps its own field names and messages?
- **50 · Deployment.** Test the local `vercel.mjs` configuration with a dummy HTTPS backend origin. Check that API rewrites precede the SPA fallback and that an event URL can be opened directly.
- **51 · Hosted authentication.** For an authorized Render/Vercel deployment, verify the forwarded Origin, first-party refresh cookie, reload and sign-out. Record platform results separately from the local smoke test.
- **52 · CI and verification.** Compare `.github/workflows/checks.yml` with the README commands. Verify the migration target and confirm that local and CI browsers use isolated fixture schemas.
- **53 · README and realistic setup.** Follow the Windows setup from a clean checkout. Verify database startup, seed commands, the real health endpoint and the required `My AI Usage` heading.
- **54 · Submission handoff.** Verify every README screenshot, the latest test report, assessment traceability and the original AI exports. Regenerate the private bundle only from the intended branch when the submission contents are ready.

## What to execute first

| Prompts | Why these matter | Scope |
| --- | --- | --- |
| 02 | Confirms live database state without writes | Read-only reconciliation |
| 03 and 04 | Correct wrong HTTP behavior and inconsistent protected-request retry | Focused backend and Axios changes |
| 05 | Makes server-side sign-up validation actionable | Focused auth form change |
| 06 | Protects a business-critical race at the database boundary | Characterization test, with production changes only if needed |
| 21, 29, 31, 36 and 39 | Address realistic multi-user, recovery and mobile friction | Good candidates for separate follow-up work |
| 15, 50, 51 and 54 | Strengthen submission and hosting evidence | Native exports and hosted verification depend on access or authorization |

Keep review-only findings, proposed ideas and executed changes distinguishable. The verification report records commands and measured outcomes. [Verification report](../test-reports/verification.md)

## Executed follow-ups

| Prompt | Result |
| --- | --- |
| 01 | Traced the assessment routes to the Express routers, auth guards and their existing test suites. The matrix remains the source for submission status. |
| 02 | Read-only Supabase reconciliation found six saved events, six linked artwork keys and zero differences between seats held and confirmed ticket totals. |
| 03 | Two HTTP tests reproduced 500 responses for unsupported body formats. Both now return 415 before writing a user. |
| 04 | `/auth/me` now uses the existing one-refresh, one-retry rule. The refresh request itself carries no bearer token. |
| 05 | API validation messages appear on the relevant sign-up field and the form focuses it. The browser journey corrects a rejected email and completes sign-up with the preserved values. |
| 06 | A new test uses separate PostgreSQL connections to check that an event is either booked or deleted in the race. It verifies inventory, booking status and soft deletion. |
| 15 | The baseline bundle matched `main` and all 46 existing commits had the required trailer separation. The original session exports are tracked in the manifest. |
| 39 | Playwright and an RTL test reproduced the lost search filter. Consecutive edits now build on the current URL. The late-response check confirmed the existing cancellation behavior. |
| 50 | A local config check confirmed API rewrite order, SPA fallback and rejection of malformed backend origins. Hosted behavior requires a deployed environment. |
