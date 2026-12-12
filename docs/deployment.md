# Deployment

The repository contains configuration for Vercel and Render backed by Supabase PostgreSQL. The local test and browser workflows use a separate native PostgreSQL database.

## Supabase

1. Create or select the deployment database and use a unique PostgreSQL password. If a password was shared during development, rotate it before configuring hosting.
2. Set Render's `DATABASE_URL` to the application's PostgreSQL connection URI. The Supabase shared transaction pooler on port 6543 supports Prisma with `pgbouncer=true`. A persistent Node service can also use the shared session pooler with suitable pool sizing.
3. Set `DIRECT_URL` to the Supabase session-mode URI on port 5432 or an accessible direct connection, so Prisma migrations can use a session-persistent connection.
4. Percent-encode the password component in both URIs. To obtain the URI values use the Supabase project Connect panel. [Supabase Prisma guide](https://supabase.com/docs/guides/database/prisma)

## Render API

Create a Render Blueprint from [render.yaml](../render.yaml). It uses the native Node runtime and the `backend` project root. Fill the dashboard values for `DATABASE_URL`, `DIRECT_URL` and `FRONTEND_ORIGINS`. Set the last one to the exact HTTPS origin from which the browser will make requests. The Blueprint generates `JWT_SECRET`, uses Render's assigned port and checks `/api/health`.

The free plan runs `npm run db:deploy` before the server starts. A paid service can move that command to Render's dedicated pre-deploy phase and run `npm start` for startup. [Render Blueprint reference](https://render.com/docs/blueprint-spec)

Run the administrator seed once from an authorized environment with the deployment database configuration and the seed credentials. Remove the seed credentials after use. Keep demo seeding separate from any existing deployment data.

## Vercel frontend

Set the project root to `frontend`, framework to Vite and Node.js runtime to 22.x. In the build environment set `RENDER_BACKEND_ORIGIN` to the exact Render HTTPS origin. [vercel.mjs](../frontend/vercel.mjs) forwards `/api/*` to that service and maps client-side routes to the SPA entry point. Frontend code uses the stable same-origin `/api` path. [Vercel programmatic configuration](https://vercel.com/docs/project-configuration/vercel-ts)

For previews, use an explicit trusted preview origin and an appropriate preview backend/database. Keeping both the API path and its browser cookie on the frontend origin avoids third-party cookie restrictions. The backend rejects untrusted origins for authentication requests.

## Hosted verification

After an authorized deployment, call the frontend's proxied `/api/health`, open a protected URL directly and exercise registration, login, reload, logout and admin navigation. Check the browser's network and cookie views for the HttpOnly and Secure attributes, auth path scope and correct request Origin. Confirm that logout prevents session restoration and that authenticated flows use the frontend origin. Hosted verification requires a Render and Vercel deployment with working database credentials.
