# Smart Farmer AI — project status

Last updated: 2026-12-11 (written by Claude after a full code audit). `PROJECT_PLAN.md` remains the product plan; this file tracks where the code actually is and what comes next.

## Vision (from the team's master continuation prompt)

One connected platform for the whole farming journey: registration → farm profile → soil and farm analysis → crop recommendation → planning → cultivation → weather → disease detection → expert consultation → harvest planning → market → factory connectivity → feedback and next-crop planning. Users: farmers, experts, consultants, buyers, traders, factories, FPOs. Data from one module should improve the others.

No separate "achievement" document was found in the repository, so the master prompt above plus `PROJECT_PLAN.md` are the baseline.

## Where the code is today

| Lifecycle step | Status | Notes |
| --- | --- | --- |
| Registration and 4 roles | Done (local) | MongoDB accounts, scrypt, session cookies, API role checks. |
| Farm profile | Done | Saved farm fields per farmer. |
| Soil and farm analysis | Partial | Farmer can save soil test N, P, K, pH and test date. No soil-type model or lab integration. |
| Crop recommendation | Done (dataset-validated) | Trained random forest (`ml/crop_recommendation/`, `POST /api/recommend/crop`) ranks 22 crops from soil and climate values; 99.1% held-out accuracy on the public dataset, not field-validated. Gemini planning notes now receive the model result. |
| Weather | Done | Open-Meteo for a chosen place or current location. |
| Disease detection | Done (lab-validated) | Trained MobileNetV2 leaf model (ONNX, `onnxruntime-node`) gives a first check for 19 crops / 61 classes (PlantVillage plus rice, wheat, cotton, sugarcane, black gram), 92% on held-out photos; per-crop accuracy in `ml/disease_classifier/README.md`. Other crops (groundnut, chilli, onion...) get an optional, labelled Gemini look (`POST /api/disease/ai-look`). The result is stored with the expert request and shown to the expert. Lower accuracy expected on farmers' own photos. |
| Expert consultation | Done (async) | Expert directory from expert accounts' own profiles (not verified); farmer can address a request to a chosen expert. No booking or calls. |
| Market prices | Done | Dated Agmarknet reports. |
| Harvest offers and factory orders | Done | Farmer offers now or an upcoming harvest (ready-from date); offers carry the farmer's saved village so factories can plan. Factory orders and completes. |
| Payments, transport, earnings | Not started | Screens show an honest unavailable state. |
| Hindi / Marathi | Partial | Language picker on Profile (saved in the browser). Navigation, Home, Profile, My farm, Check your crop and AI chat replies are translated; other screens stay English. Translations drafted by Claude, need native-speaker review. |
| Deployment | Ready, not live | `render.yaml` + `DEPLOY.md` for Render free + MongoDB Atlas free (team choice). Waiting on the team's Render and Atlas accounts. |

Checks on 2026-12-11 (on the team laptop, after Phase 4): `npm install` ok with 0 vulnerabilities, `npm run db:check` ok, 13 of 13 tests pass (MongoDB workflow, crop model, leaf disease model), build passes, lint clean, `npm start` serves `/api/disease/info` and `/api/recommend/crop`. Phase 5 (languages) passed type check, lint and build in a copy, not yet on the laptop.

## P0 fixes (done 2026-12-11)

1. Standalone Node server `server/index.mjs` (`npm start` / `npm run serve`) serving the API and `dist/`, with SPA fallback and basic security headers. All routes are combined in `server/app.mjs`, which Vite also uses.
2. Reproducible MongoDB: `docker-compose.yml` (`npm run db:up` / `db:down`) and `npm run db:check`. Indexes added on `users.id`, `sessions.tokenHash`, `sessions.userId`, record ids, `listings.buyer_id` and `createdAt`.
3. `/api/assistant` requires sign-in, with a 100-requests-per-day cap per account on top of the existing 10-per-minute per-address limit.
4. `/records` no longer carries photos (`hasPhoto` flag instead); photos load from `GET /api/workflow/photo/:id` with role checks. Polling is every 30 seconds and only while the page is visible.
5. Farm save stores only known fields; optional soil test values `soilN`, `soilP`, `soilK` (kg/ha, 0 to 2000) are accepted for the crop-recommendation work.

## Known issues still open

- Rate limits and login lockouts are in memory, so they reset when the server restarts.
- Not deployed publicly: needs HTTPS, a hosted MongoDB, backups and real email before that.

## Phase 3: crop recommendation model (done 2026-12-11)

- `ml/crop_recommendation/train.py` trains a scikit-learn random forest on the public 2,200-row, 22-crop "Crop Recommendation" dataset (in `ml/crop_recommendation/data/`, limits in that folder's README) and exports the trees to `server/models/crop-recommendation.json`.
- `server/croprec.mjs` runs the exported trees in plain JavaScript, so the server needs no Python at runtime. `server/croprec.test.mjs` checks Node and scikit-learn give the same probabilities.
- Plan next crop screen: "Soil and climate match" card (soil values prefilled from My farm, temperature and humidity from today's weather), top 3 crops with vote share, warnings when inputs are outside the training range.
- Limits: augmented dataset, undocumented N/P/K units and rainfall period, no season or irrigation input, and many major Indian crops (wheat, sugarcane, soybean, onion) are not among the 22 labels.

## Phase 4: leaf disease model (done 2026-12-11)

- `ml/disease_classifier/train.py` trains a frozen ImageNet MobileNetV2 plus softmax head on PlantVillage (CC BY-SA 3.0) plus five CC BY 4.0 Mendeley crop datasets (up to 200 photos per class) and exports `server/models/leaf-disease.onnx`.
- `server/disease.mjs`: `POST /api/disease/classify` (sign-in required) takes 160 x 160 RGB pixels prepared in the browser (`src/lib/leafPixels.ts`) and returns the top 3 classes. The consultation route reruns the model on the server and stores `modelCheck`, which the expert portal shows.
- New dependency: `onnxruntime-node` (about 300 MB in `node_modules`, CPU only).

## Phase 5: Hindi and Marathi (first pass, 2026-12-11)

- `src/i18n/strings.ts` holds English, Hindi and Marathi text with English fallback; `useLanguage()` from `src/i18n/context.ts` gives `t(key)`. The chosen language is stored in `localStorage` and sets `<html lang>`.
- The AI chat asks Gemini to answer in the chosen language.
- Still English: Weather, Market, Plan next crop, workspace and the expert, factory and admin portals.

## Phase 6: experts and harvest links (2026-12-11)

- `GET /api/workflow/experts` and `POST /api/workflow/expert-profile`: experts publish specialization, district, languages, crops and a short bio from the expert portal; the farmer Experts screen lists and searches them (no emails shown).
- Consultations accept an optional `expert_id`; the expert portal shows "Requested expert".
- Harvest offers accept an optional `availableFrom` date (up to a year ahead) and store the farmer's saved village as `location`.
- `server/net.mjs`: with `TRUST_PROXY=1`, rate limits use the forwarded client address (needed on Render).

## Phase 7: deployment (prepared 2026-12-11)

See `DEPLOY.md`. Render Blueprint in `render.yaml` (free plan, Node 22, `npm ci --include=dev && npm run build`, `npm start`). Secrets `MONGODB_URI` and `GEMINI_API_KEY` are entered in Render, never committed.

Later (P1/P2): finish translating the remaining screens, expert verification and booking, payments and transport providers, field-photo data for the disease model.

## Decisions
- 2026-12-11: Leaf model extended to rice, wheat, cotton, sugarcane and black gram with CC BY 4.0 Mendeley datasets; crops without a model get an opt-in Gemini photo look, labelled as a general AI model and never a diagnosis.

- 2026-12-11: Keep MongoDB (already working); Supabase is retired.
- 2026-12-12: UI refresh brings back the look of the August 2026 prototype (greeting, tinted action tiles, farm hero card, console stat cards, tables and charts) but every value comes from real records. The prototype's demo data (src/data/app.ts) stays removed. Consoles live in src/dashboards/Portal.tsx.
- 2026-12-11: Claude edits files directly in this folder on the team laptop; larger code changes are confirmed with the team first.
- 2026-12-11: Hosting on Render free + MongoDB Atlas free (team choice).
- 2026-12-11: Leaf disease model runs in Node through `onnxruntime-node` (team choice over a separate Python service).
- 2026-12-11: Crop recommendation is trained offline in Python and exported as JSON trees run by Node, instead of ONNX, to avoid a native runtime dependency.
- 2026-12-11: No Express; the standalone server uses Node's built-in `http` with the existing middleware. MongoDB can run as the Windows service or in Docker.
