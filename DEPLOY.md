# Deploying Smart Farmer AI (free)

The app is one Node server (`npm start`) that serves the API and the built React app, plus a MongoDB database. The free setup is a Render web service and a MongoDB Atlas free cluster.

Free-plan limits: the Render service sleeps after 15 minutes without visitors and takes about a minute to wake; Atlas free clusters hold 0.5 GB (crop photos are stored in the database, so roughly a few hundred photo requests). Neither needs a card.

## 1. Database (MongoDB Atlas)

1. Sign up at https://www.mongodb.com/cloud/atlas/register and create a **Free** cluster (pick a region in India, e.g. Mumbai, if offered).
2. Database Access: add a database user with a strong password.
3. Network Access: add `0.0.0.0/0` (Render free services have no fixed IP address).
4. Connect → Drivers: copy the `mongodb+srv://...` connection string and put the user's password in it. Keep it secret.

## 2. Web service (Render)

1. Sign up at https://render.com with GitHub and allow access to the `Smart-Farmer-AI` repository.
2. New → Blueprint, pick the repository and the deploy branch. Render reads `render.yaml`.
3. When asked, fill in `MONGODB_URI` (from step 1) and `GEMINI_API_KEY` (the same key as in `.env.server.local`). Never commit these.
4. Deploy. The public link is shown at the top of the service page, like `https://smart-farmer-ai-xxxx.onrender.com`.

The server creates the database indexes on start.

## 3. Accounts on the live site

Farmers can sign up on the site. Expert, factory and admin accounts are created with the existing script, pointed at Atlas from your laptop:

```powershell
$env:MONGODB_URI = "mongodb+srv://..."   # only in this PowerShell window
npm run accounts:seed
```

The generated passwords are saved in `%USERPROFILE%\.smart-farmer-ai\demo-credentials.json` on your laptop only.

## Updating

Push to the deploy branch; Render rebuilds automatically.
