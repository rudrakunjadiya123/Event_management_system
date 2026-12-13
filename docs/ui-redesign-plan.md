# Afterlight redesign plan

The redesign applies the product brief to the existing React application. The assessment PDF still controls the API, booking rules, required flows and evidence. The existing repository, endpoints, authorization, data and Storage remain the foundation.

## Baseline and route audit

The Windows baseline passed 50 backend tests and 17 frontend tests. Both production builds passed. The original UI uses a beige theme, serif typography and a wide header. The main gaps are filter recovery and navigation context, a desktop admin list that requires scanning vertically, limited status filtering and insufficiently grouped dialogs.

| Surface | Existing behavior to retain | Redesign and verification |
| --- | --- | --- |
| Shell and route guards | BrowserRouter, role-aware links, logout and session restoration | Compact header, keyboard-operated mobile navigation, skip link, route focus, minimal footer and useful access denied or missing pages |
| Login and registration | Credentials, validation, password visibility, authenticated redirect | Cinematic image panel, compact form, form-only mobile view, associated field errors and safe return to event deep links |
| Explore | Upcoming list, all six search inputs, booking and event links | Cinematic hero, desktop filters, mobile sheet, URL context, active chips, responsive cards, loading/error/empty states and real availability |
| Event details | Authenticated fetch, event copy and artwork, booking | Back to filtered results, responsive media/summary, historical and unavailable states, retry and image fallback |
| Booking and confirmation | Whole-ticket quantities, real inventory, persisted booking | Labeled quantity controls, itemized actual price and total, conflict recovery, confirmation and ticket access |
| My Bookings | Own records and eligible cancellation | All/Confirmed/Cancelled filters, compact cards, historical price, useful empty/error states and explicit cancellation confirmation |
| Ticket dialog | Confirmed booking QR encodes reference, cancelled history | Digital pass, accessible copy action, cancelled validity message and focus management |
| Manage events | Admin-only CRUD, seats and image storage | Semantic desktop table, compact mobile rows, grouped add/edit dialog, media preview, inventory feedback and safe delete confirmation |

## Implementation and review

1. Establish self-hosted fonts, shared tokens, controls, dialogs, focus handling and responsive shell.
2. Apply the product brief to each feature without replacing the existing request and state logic. Add behavioral tests before new interactions.
3. Run frontend and backend suites, lint, typechecks and builds. Use isolated native PostgreSQL for all tests.
4. Review browser flows across the requested viewport widths, keyboard interactions, accessibility scans and zoom. Compare actual before and after screens. Record results and any verification limitations.

## Results

The original rendered app was captured from a checked-out baseline against native PostgreSQL. The redesign now covers all routes and dialogs above. The reflow sweep used seven specified CSS widths and a 720 × 500 layout to represent 200% zoom on a 1440 × 1000 viewport. Separate desktop and Pixel 7 browser journeys checked live customer and admin flows. The running local app also displayed the existing six Supabase events and their artwork. [Verification details](../test-reports/verification.md#complete-uiux-redesign)
