# Smart Farmer AI

A local college MVP connecting farmers, agricultural experts, factories, and admins. The farmer app is mobile first; the three partner portals share the same MongoDB records.

## Run

MongoDB Community Server must be running. On this computer its Windows service is installed and uses the default local connection. Then run:

```powershell
npm install
npm run dev
```

Open the Local URL printed by Vite. The current local server is [http://localhost:3000/](http://localhost:3000/). This link works only while the local server is running.

### Standalone server (no Vite)

`npm run serve` builds the app and starts `server/index.mjs`, a plain Node server that serves the same API and the built app at [http://localhost:3000/](http://localhost:3000/). Use `npm start` if the app is already built. Set `PORT` to change the port, and `HOST=0.0.0.0` to open it to phones on the same Wi-Fi.

### MongoDB

Use either the MongoDB Windows service or Docker, not both (they share port 27017):

- Windows service: install MongoDB Community Server once; it starts with Windows.
- Docker: `npm run db:up` starts MongoDB from `docker-compose.yml` with its data in a Docker volume; `npm run db:down` stops it.

`npm run db:check` confirms MongoDB is reachable and creates the indexes the app needs.

The backend defaults to `mongodb://127.0.0.1:27017`, database `smart_farmer_ai`. For another MongoDB server, set `MONGODB_URI` and `MONGODB_DATABASE` in ignored `.env.server.local`. Do not put database credentials in any `VITE_` variable. The Gemini key, if available, is `GEMINI_API_KEY` in that same server-only file.

## Accounts

Farmers create their own account at `/workspace`. Each account sees only its own farm, consultations, and offers. Experts answer consultations. Factories place and complete their own orders. Admins see shared activity. The Node API enforces these roles.

For local role testing, `npm run accounts:seed` creates four separate test accounts. Their generated passwords are stored outside the served project folder in `%USERPROFILE%\.smart-farmer-ai\demo-credentials.json`. `npm run accounts:reset -- email@example.com` writes a replacement password to `%USERPROFILE%\.smart-farmer-ai\password-reset.json`. The local setup does not send confirmation or reset email. Old Supabase accounts and passwords do not transfer.

## Real data shown

| Screen | Source |
| --- | --- |
| Home, My Farm, Profile | Signed-in account and user-entered farm details in MongoDB. No crop, sowing date, health score, or harvest date is invented. |
| Requests and harvest offers | MongoDB records created by signed-in users. A submitted photo goes to an expert; the farmer may opt in to Gemini image observations. |
| Order status | Actual saved offer status: available, ordered, or completed. No invented delivery timeline. |
| Weather | Open-Meteo forecast only after the user selects a place or permits current location. |
| Mandi prices | Dated Agmarknet wholesale reports after the user chooses a state and crop. These are reports, not verified purchase offers. |
| AI assistant | Gemini through the local server, when the key and provider are available. Answers are general information and require independent checking. |
| Next-crop planning | On request, Gemini considers the signed-in farmer's saved details and live weather for a selected location. Suggestions are preliminary, not agronomically validated. |

Expert and buyer directories, transport booking, and payments do not have verified services connected. Their screens show an honest unavailable state, without fabricated people, prices, dates, or transactions. AI photo observations are optional and never a confirmed diagnosis.

## Routes

| Route | Purpose |
| --- | --- |
| `/` | Farmer home |
| `/farm`, `/profile` | Saved farm details and account |
| `/workspace`, `/scan` | Consultations, crop photos, offers, and account sign-in |
| `/orders/:id` | Saved offer status |
| `/weather`, `/market`, `/assistant`, `/recommend` | Live integrations and preliminary crop planning |
| `/expert`, `/factory`, `/admin` | Role-specific shared workspaces |

## Checks

```powershell
npm test
npm run build
npm run lint
```

The MongoDB test uses a disposable database and checks farmer, expert, factory, and admin access, photo storage, and workflow transitions. The Gemini image request was also checked against the live API with a non-farm test image. See [PROJECT_PLAN.md](PROJECT_PLAN.md) for the product goal and remaining work. Public deployment, real payment and transport providers, validated crop recommendations or diagnoses, and production authentication are still pending.
