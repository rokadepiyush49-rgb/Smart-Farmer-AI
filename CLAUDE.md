# Smart Farmer AI — guide for AI assistants

Read this first, then `PROJECT_STATUS.md` (current state and next steps) and `PROJECT_PLAN.md` (product goal and acceptance checks).

## What this is

A college MVP: a mobile-first farmer app plus expert, factory and admin web portals that share the same MongoDB records. Tagline: "Empowering Farmers from Seed to Market through Artificial Intelligence". Focus is Indian farmers.

## Stack (verified from the code, 2026-12-11)

- Frontend: React 19, TypeScript, Vite 8, Tailwind 4, react-router 7, motion, lucide-react. Source in `src/`.
- Backend: plain Node ES modules in `server/*.mjs` (no Express). `server/app.mjs` combines every API route into one middleware (`apiMiddleware`). It is mounted in Vite for `npm run dev` and served by the standalone server `server/index.mjs` (`npm start`), which also serves `dist/`. Add new API modules to the `chain` in `server/app.mjs`.
  - `server/workflow.mjs` — `/api/workflow/*`: me, register, login, logout, password, records, photo/:id, consultations, reply, listings, order, listing/:id, farm. Role checks for farmer, expert, factory, admin. scrypt password hashes, HttpOnly session cookies.
  - `server/assistant.mjs` — `/api/assistant`: Gemini chat, opt-in photo observations, next-crop ideas. Sign-in required (checked in `server/app.mjs`).
  - `server/mandi.mjs` — `/api/mandi/states`, `/api/mandi/prices`: Agmarknet mandi reports.
  - `server/accounts.mjs` — CLI to seed, rotate or reset local demo accounts.
- Database: MongoDB (Windows service, or Docker via `docker-compose.yml`), `mongodb://127.0.0.1:27017`, database `smart_farmer_ai`. Supabase is no longer used; `supabase/schema.sql` is a leftover.
- External services: Open-Meteo weather (no key), Agmarknet, Gemini (server-only key).
- AI/ML: no trained model, dataset or Python code exists yet. All "AI" is Gemini prompts.

## Commands (Windows PowerShell)

```powershell
npm install
npm run accounts:seed   # demo accounts; credentials go to %USERPROFILE%\.smart-farmer-ai\
npm run dev             # app + API with hot reload (Vite)
npm run serve           # build, then standalone server on http://localhost:3000
npm run db:up           # optional: MongoDB in Docker (don't also run the Windows service)
npm run db:check        # MongoDB reachable + indexes created
npm test                # node --test server/*.test.mjs (workflow test needs MongoDB running)
npm run build
npm run lint
```

## Rules for changes

- Do not start from scratch. Preserve working features and the honest "unavailable" states; never add fabricated crops, prices, people, orders or metrics.
- Check `git status` before editing and never discard uncommitted work.
- Secrets live only in ignored `.env.server.local` (`MONGODB_URI`, `MONGODB_DATABASE`, `GEMINI_API_KEY`). Never put secrets in `VITE_` variables, docs, logs or commits.
- Keep MongoDB; do not introduce another database without a recorded decision.
- Run `npm test`, `npm run build` and `npm run lint` after code changes, and say which ones passed.
- Record significant decisions in `PROJECT_STATUS.md` under "Decisions".
