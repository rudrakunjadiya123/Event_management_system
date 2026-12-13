# Afterlight development and review prompts

This collection is AI-generated for development, review, and interview prep. It is based on the project at `e6167d9`, the Incubyte assessment, and the owner’s written instructions and feedback. Original AI conversations are tracked separately. [Session inventory](../prompts/manifest.md)

## Phase 1. Read the assignment and decide the scope

1. Can you read the Incubyte PDF and turn it into a checklist I can actually test? Group it by what a guest, a signed-in user, and an admin can do.

2. Make a small table for the required API routes with the method, path, who can use it, and what happens on success. Check it against the actual Express route files.

3. Which parts come straight from the PDF, and which come from `AGENTS.md` or later requests? I want to be able to explain where Prisma, QR tickets, and event artwork came from.

4. What should happen at the exact second an event starts? Give me separate examples for booking a ticket and cancelling one.

5. The assignment lists events by date, venue, category, and price. Does the current search meet all of that when someone fills out several filters together?

6. Walk me through the minimum customer and admin journeys I should demo. Include a rejected action for each role so I can show where the rules are enforced.

7. Check my scope for anything that sounds like payments, scanning tickets at the door, or a hosted launch. Which bits does Afterlight actually offer today?

8. Compare the delivery checklist in the PDF with `docs/requirements.md`. Which items can I prove from the repository, and which still need an original export or an owner check?

## Phase 2. Pick the stack and get the project running

9. Why does this repo use Express and TypeScript for the REST API? Give me the trade-off I should be ready to explain if someone asks why I skipped NestJS.

10. Explain why PostgreSQL and Prisma fit this booking app. Use the last-seat case as the example.

11. Show me what React, Vite, and Tailwind each do in Afterlight. Point out where we still use normal CSS.

12. I want a clean Windows setup with native PostgreSQL. Read the README and give me the exact order for installing both apps, setting environment variables, migrating, and starting the servers.

13. Check `.nvmrc`, the two `package.json` files, and the CI config together. Are they asking for compatible Node versions, and where should a new contributor check first?

14. Why do the frontend and backend have separate npm lockfiles? Show me which directory to use for each `npm ci`.

15. Go through both `.env.example` files. Explain which settings belong on the server, which just configure the Vite proxy, and how to keep real credentials out of the repo.

16. Walk me through `db:generate`, `db:deploy`, and `db:seed`. If my local app opens but has no events, which command and flags should I check before touching the schema?

## Phase 3. Plan the work and understand the folder layout

17. Put auth, admin event management, discovery, booking, cancellation, and the UI in a sensible build order for Afterlight. Mark the dependencies that actually matter.

18. Where would you put a new server-side booking rule in this repo? Point me to the route, controller, service, and test directory that would change.

19. Trace a successful event create request from Express through Zod, the controller, the event service, and Prisma. Show where the JSON response gets shaped.

20. What does MVC mean in this app when React handles the view? Explain what the backend's `models` folder actually contains.

21. Check `backend/src/app.ts` and `backend/src/server.ts`. Why is the Express app created separately from the file that listens on a port?

22. Show me where the frontend keeps feature code versus shared stuff. Use `EventForm`, `Shell`, and `components/ui.tsx` as examples.

23. I want to keep the singular `test/` folder in each app. Show how the Vitest and Playwright configs find their tests and where a new shared fixture should go.

24. Read the comments in `event-lock.ts` and `services/auth.ts`. Which ones explain a decision I'd otherwise miss, and which comments could we safely shorten?

## Phase 4. Set up PostgreSQL, Prisma, and the data model

25. Draw the relationships between `User`, `Event`, `Booking`, and `RefreshToken` from `schema.prisma`. Mark the two foreign keys on `Booking`.

26. Why does `RefreshToken` get deleted with its user while `Booking` uses a restrictive foreign key? Explain what that protects in this app.

27. Compare the first migration with today's schema. Which later migrations add the artwork key and event description, and why can older event rows still be read?

28. Show me what the SQL `CHECK` constraints protect for seats, prices, and cancellation state. Which ones would still catch bad data if a request skipped Zod?

29. Why do we keep both `capacity` and `availableSeats`? Use an example with seats already booked and show what adding more seats should do.

30. Check how money moves from Prisma `Decimal` to the API's decimal string and then to `format.ts`. What could go wrong if we converted everything to JavaScript `Number`?

31. Give me an example of a date sent with an explicit offset and show how `startsAt` is stored and displayed. Does opening the same event in another time zone change the instant?

32. Which of the current indexes help with event order, a member's booking history, and the lookup for confirmed bookings? Use actual queries from the services.

33. Can you show me a read-only way to check whether capacity minus available seats matches confirmed tickets for each event in the `afterlight` schema?

## Phase 5. Build account and session handling

34. Follow sign-up from `AuthPage` to `POST /api/auth/register`. Where is the email normalized and where does the password get hashed?

35. How does `registerSchema` handle a role field in the request? Show me how to verify the newly created account is a normal user.

36. Check the browser and API password rules side by side. What happens if a password has enough characters but exceeds bcrypt's UTF-8 byte limit?

37. Compare what login returns for an unknown email and a wrong password. What's the dummy hash in `services/auth.ts` doing?

38. Show me exactly what goes into the 15-minute access token and what `verifyAccess` checks before reading the user ID.

39. Why is the refresh credential an opaque cookie while the access credential is a JWT? Point to the value that actually gets saved in the `RefreshToken` table.

40. Walk me through one refresh rotation. Include the user-row lock, the old row's revocation, the replacement token, and what the browser gets back.

41. What does revoking a refresh-token family mean here? Explain what happens to another login for the same user that belongs to a different family.

42. Where does the API get the user's current role? Show why a token issued before admin demotion should still be denied on an admin request.

43. How should I tell a `401` from a `403` when I'm debugging the app? Give me a real example from `requireAuth`, `requireAdmin`, or booking ownership.

44. Trace a local sign-in and refresh with the Vite `/api` proxy. Explain how the exact CORS allowlist and the trusted `Origin` check cover different parts of that flow.

45. Check the refresh cookie flags in development and production. Why are `HttpOnly`, `SameSite=Lax`, and the `/api/auth` path appropriate for how this app calls the API?

46. Review the auth rate limits, Helmet setup, and cache headers in `app.ts` and `routes/auth.ts`. Which responses should the browser or a shared proxy be allowed to cache?

## Phase 6. Create events, show the catalog, and build admin tools

47. Show what an admin needs to send to create an event today. When is the event code generated, and when can an API caller supply their own code?

48. Can you check that `hall-001` and ` HALL-001 ` are treated as the same code? Follow the Zod normalization and the unique database constraint.

49. How do I clear an event description? Compare omitting `description`, sending an empty string, and sending `null` when updating an existing event.

50. What parts of an event update are blocked when there are confirmed bookings? Show when changing the title, changing the start time, and deleting the event should succeed.

51. What shows up in the signed-in Explore catalog, the admin listing, and the detail page for a past event? Include what the API should return for a soft-deleted event.

52. Explain why `/search` and `/admin` come before `/:id` in the router. What would I see if the detail route grabbed one of those requests?

53. Walk through a name and venue search with mixed capitalization. How does `matchText` handle a literal `%` or `_`, and how are date and price limits combined?

54. Check the price and date-range rules at both ends of the request. Which checks happen in `filters.ts`, and which ones does Zod enforce on the server?

55. The admin form has a category dropdown, but the backend accepts a string. How should we deal with older events whose category isn't in `categories.ts`?

56. Show me how to edit an event with artwork and then edit the title alone. Check what goes in the multipart request, what stays in PostgreSQL, and which image object remains in storage.

57. When the Add Seats preview says an amount fits but the server hits the capacity limit, what should the admin see? See whether we can improve the message with the data the form already has.

## Phase 7. Book tickets, cancel bookings, and protect inventory

58. Take me through booking two seats when only two are left. Show the request body, the booking row, the saved total, and the final seat count.

59. Try an empty ticket count, zero, and `1.5` in the booking dialog. Which values are stopped by the frontend and which checks still matter at the API?

60. Why does the API calculate the total from the event price in PostgreSQL? Use a later admin price edit to show why the ticket keeps its original total.

61. Show what `lockEvent` and `withActiveEvent` each do. Where do we check that the event hasn't started or been deleted after taking the lock?

62. Explain the rollback test where the booking insert fails after the inventory update. What should the next customer see if the transaction is working?

63. Two people try to book the last seat at once. Walk through the test using `secondConnection()` and explain why checking the final row matters as much as checking the response codes.

64. What happens if an admin deletes an event at the same time someone books it? Can you show the two valid outcomes using the PostgreSQL test we already have?

65. Take me through `POST /api/bookings/:id/cancel`. Why does the service look up the event first and check the booking state again after the lock?

66. Try cancelling from the wrong account and then try sending two cancellations from the owner. Which requests should be rejected, and how many seats should come back?

67. Look at a booking and Add Seats request that hit the same event together. Do they take locks in the same order, and how do we check the capacity invariant at the end?

68. After cancellation, is the record still in My Bookings with its original price? Check the status filter, ticket details, and QR visibility.

69. Decode the QR on a confirmed ticket using the Playwright test. What does it contain, and what evidence would we need before calling it a checked-in pass?

## Phase 8. Connect React, BrowserRouter, and Axios

70. Give me a quick tour of `App.tsx`. Which routes work before login, which run inside `Shell`, and where is `/admin` checked?

71. Open an event URL while signed out with search filters already in the address. Where does the login screen get `returnTo`, and how can we check it keeps the valid destination?

72. Can you map which state lives in Auth Context, which is in the Axios module, and which stays in page components? Explain why that works without Redux here.

73. What keeps two requests that receive a `401` together from starting two refresh calls? Follow `pendingRefresh` and show when a request is allowed to retry.

74. Why did `/auth/me` previously attach a token but skip the refresh retry? Walk through `9697e35` and compare it with the rules for login and refresh itself.

75. If the signed-in account changes while an Axios request is waiting, what prevents its old result from showing up under the new account? Point me to the request and response checks.

76. What's the difference between the events API module and the booking dialog? Can you trace a `409` back to the dialog and explain when it asks the page to reload inventory?

77. Why does `useResource` use `AbortController`? Hold an old search response in a test and show what should remain on screen after a newer result comes back.

78. I can type a search and choose a category before React Router renders. Why does reading the committed URL in `EventsPage` help, and what keeps the debounced API request from losing either value?

79. Check the Back to events link on the detail page. Does it bring me back to the same filters and section without making every filter edit a separate browser history entry?

## Phase 9. Review the original design and the redesign

80. Open the old screenshots under `screenshots/before/`. What did the original warm, editorial design do well, and what made browsing or managing events harder?

81. Read `UI_UX_REDESIGN.md` and make a page-by-page comparison with the current screenshots. Call out changes to navigation, layout, and controls beyond the colors.

82. Show me where `styles.css` sets the cool canvas, violet, amber, and status colors. Check how shared components and Tailwind tokens pick them up.

83. Where are Manrope and Plus Jakarta Sans loaded, and which one do we use for headings? Check a fallback render and a long title before suggesting any font changes.

84. Compare spacing, corner radii, and button sizes in Explore and Manage events. Can we spot one real inconsistency and fix it with the existing design tokens?

85. Compare the booking screenshot with the running dialog. Is the ticket quantity close enough to the price and availability? Is it obvious which button confirms the booking?

86. Review the pending button, loading skeleton, toast, and dialog transitions. Which feedback still needs to be visible with `prefers-reduced-motion` enabled?

87. On mobile, can I understand which filters are active, open the bottom sheet, change two of them, and use Reset, Apply, or Escape without guessing what will happen?

88. Compare the admin table at desktop width with its mobile cards. Can I still find Add Seats and Delete, and does the row keep a useful accessible name?

89. The Create Event form used to put the required mark in the wrong place and overlap the ₹ with the amount. Check the current label row, the separate prefix space, and the label the screen reader gets.

90. Go through the admin editor on a short viewport. Can I reach the close button and Save, and does the warning keep my unsaved values when I choose to keep editing?

91. Can you do a keyboard pass through the menu and cancellation dialog? Check Escape, the safe default button, focus on close, and whether I can see the focused element at 320 px.

## Phase 10. Test, debug, and clean up the code

92. Follow `e5136bc`, `9418dac`, and `8f99f8b` for Red, Green, and Refactor. What did the failing test prove, and what got simpler when event locking moved into a shared helper?

93. Show how `backend/test/integration/support.ts` limits resets to a loopback `_test` database. Check that my development or Supabase URL cannot be used by that helper.

94. When should I write a Vitest unit test like `image-storage.test.ts`, and when do I need a Supertest check with real PostgreSQL? Use the upload and booking flows as examples.

95. Compare what the malformed JSON, oversized body, and unsupported-format tests assert. Does the client get a clear error without a stack trace or a partial write?

96. Read the registration feedback test in `app.test.tsx`. Can you explain why checking focus, the accessible description, and the preserved form values matters?

97. Where is React Testing Library swapping out the network, and which Axios behaviors still run for real? Show one example where mocking the entire client would give weaker evidence.

98. Check the Playwright setup with one schema per run. Explain how the desktop and Pixel 7 projects get a seeded API and why the production database should stay out of those tests.

99. The layout run uses a smaller viewport to represent reflow at 200%. How would you verify actual browser zoom separately and record the two results clearly?

100. When a browser test flakes, use its trace and the relevant API response to work out whether it's timing, routing, or fixtures. Start from the rapid-filter failure recorded in the report.

101. Review the duplicated field-error mapping in `EventForm` and `AuthPage`. Is there a small refactor we can make while keeping the different field names and focus behavior?

## Phase 11. Review Git and prepare deployment

102. Find the first commit and one real Red → Green sequence in Git. Can you show me the exact evidence for the sequence without rewriting any commits?

103. Check an AI-assisted commit message with `git log --format=%B`. Are there two blank lines before the Codex co-author trailer?

104. Walk me through `render.yaml` from build through migrations and the `/api/health` check. What would you move to pre-deploy if the hosting plan supports it?

105. In `vercel.mjs`, why does the `/api/:path*` rewrite come before the SPA fallback? Show how I'd check a direct `/events/:id` request in an authorized preview.

106. Help me check which Supabase connection is for runtime and which is for migrations. Include the `afterlight` schema, the `event-images` bucket, and where the server-only storage key belongs.

107. What would you smoke-test after an authorized Vercel and Render deployment? Cover an auth cookie across reload, the API health check, and an event image without assuming the app is already hosted.

## Phase 12. Check the README and get the submission ready

108. Follow the README like you just cloned the repo. Call out any step that assumes I already know how to create the database, migrate it, or seed an admin.

109. Check that the README uses the exact heading `My AI Usage`. Does it give a fair account of the initial master instructions, autonomous implementation, and later review work?

110. Go through the screenshots and verification report. Which screenshots are from before the redesign, and which test counts come from the most recent recorded run?

111. Compare the final README and API contract. Can I find a setup command, an endpoint example, and matching verification evidence for booking, cancellation, and admin actions?

112. Look through `prompts/manifest.md`. Which native conversations still need exporting before I submit, and what should I review for credentials or personal details?

113. Walk me through creating and verifying a private Git bundle from the intended branch. How do I check that it contains the right head, complete history, and the required files?

114. Give me a final pass against the Incubyte PDF. Split what the repo proves, what I still need to verify myself, and what the PDF treats as optional.
