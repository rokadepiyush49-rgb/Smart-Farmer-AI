# Smart Farmer AI — product plan and status

## Main goal

Build a usable college MVP connecting farmers, human agricultural experts, and factories. A farmer can save farm details, see current weather and dated mandi reports, ask a general AI question, send a crop photo to an expert, and offer a harvest. Experts reply, factories place and complete orders, and admins see shared activity. Show only user-entered records or live source data; show an empty state when neither exists.

## Final product

| Role | Working journey |
| --- | --- |
| Farmer | Create account, sign in, save farm details, submit consultation and photo, read reply, publish harvest offer, track order status. |
| Expert | Sign in, read consultations, reply to open requests. |
| Factory | Sign in, read offers, place an order, complete only its own order. |
| Admin | Sign in and view shared requests, offers, and statuses. |

All four roles have separate MongoDB accounts. The Node API enforces role access; the browser does not connect to MongoDB directly. Passwords are salted and hashed with scrypt. Sessions use random tokens in HttpOnly, SameSite cookies. The app refreshes shared records every 30 seconds while the page is visible, and at once when it regains focus. Crop photos load separately from the records list.

## Architecture and setup

- React 19, TypeScript, Vite, Tailwind; one codebase for four portals.
- MongoDB Community Server runs locally by default at `mongodb://127.0.0.1:27017`, database `smart_farmer_ai`. Set `MONGODB_URI` and `MONGODB_DATABASE` in ignored `.env.server.local` to override. Do not use `VITE_` for secrets.
- `server/workflow.mjs` supplies authenticated API routes and role checks. `server/accounts.mjs` creates four demo accounts with random passwords, or resets a local account password. Generated credentials stay outside the served repository in `%USERPROFILE%\.smart-farmer-ai`.
- `server/assistant.mjs` calls Gemini server side using `GEMINI_API_KEY` in `.env.server.local`. It gives general information, not a validated diagnosis.
- Open-Meteo supplies current weather and forecasts only after a user selects a place or allows geolocation.
- Agmarknet supplies dated wholesale mandi reports. These are not guaranteed sale prices or verified buyer offers.
- Existing Supabase users, passwords, and records remain in the old service; they are not automatically migrated. Supabase is no longer used by the application.

Run `npm install`, `npm run accounts:seed`, then `npm run dev`. The credentials are saved in `%USERPROFILE%\.smart-farmer-ai\demo-credentials.json`. Open the URL Vite prints, usually [http://localhost:3000/](http://localhost:3000/) on this computer. If a user forgets a MongoDB password, run `npm run accounts:reset -- email@example.com` and read `%USERPROFILE%\.smart-farmer-ai\password-reset.json` locally. This setup does not send authentication email.

## What is connected

| Area | Status |
| --- | --- |
| Four role accounts and shared consultations/offers/orders | MongoDB-backed local workflow; API role checks and persistence tested. |
| Crop photo | Saved for human expert review. With explicit farmer consent, Gemini adds visual observations to the same request; no confirmed diagnosis. |
| My Farm, Home and Profile | Signed-in account and saved farm fields only; no preset crop, stage, or sowing date. |
| Weather | Open-Meteo live for selected place; field decisions need local verification. |
| Market | Dated Agmarknet mandi reports; coverage varies by state and crop. |
| AI chat | Gemini server endpoint; responses can be inaccurate and need expert checking. |
| Next-crop planning | Uses the farmer's saved record and selected-location weather to request preliminary Gemini options. No validated suitability model or soil-nutrient data. |
| Payments and transport | No provider connected; screens say unavailable. |
| Partner dashboards | No fabricated business metrics are shown. |
| Public URL | Not deployed; localhost works only while the local Node/Vite server runs. |

## Acceptance checks and next upgrades

- [x] Preserve existing uncommitted UI and other integrations.
- [x] Replace browser Supabase access with MongoDB-backed Node routes.
- [x] Remove fabricated farmer crop, health, date, order, buyer, carrier, payment, recommendation and partner dashboard records from visible screens.
- [x] Test anonymous rejection, role isolation, farmer consultation, expert reply, factory order/completion, admin read, and farm save against a disposable MongoDB database (`npm test`).
- [x] Build and lint after the migration.
- [x] Add opt-in AI photo observations to saved consultations and preliminary next-crop options from the farmer's own saved data and selected-location weather.
- [ ] Test the complete journey by hand in four browser sessions, including photo upload and mobile layout.
- [ ] Add an authenticated, audited admin role-management flow if accounts beyond the four local demo identities are needed.
- [ ] Before public deployment: add verified email delivery and recovery, stronger persistent rate limiting, HTTPS, backups, monitoring, deployment secrets, and a production Node host. The current local signup is intentionally email-free.
- [ ] Connect payment and transport providers when accounts are available, and validate crop recommendations with agricultural experts and field data before use for decisions.
- [ ] Verify experts' credentials and add directory, appointment, and communication services if those are required beyond asynchronous replies.

No production readiness, verified crop diagnosis, actual payment, carrier booking, or public deployment is claimed.
