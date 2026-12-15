# English Quest

A writing coach and four English practice games. The Vercel version uses Supabase email codes and PostgreSQL. It includes the ten lessons, XP, badges, saved rounds, daily goals and optional writing history.

## 1. Set up Supabase

1. Create a project in [Supabase](https://supabase.com/dashboard). Open SQL Editor, paste [supabase/schema.sql](supabase/schema.sql) and run it. This creates the player table and its ownership policy. Leave row-level security enabled.
2. In Authentication, enable Email and allow new signups. Under Email Templates, edit **Magic Link**. Include this code in the email body. If your project has a separate **Confirm signup** template for first-time users, include the same code there.

   ```html
   <h2>English Quest</h2>
   <p>Your sign-in code is <strong>{{ .Token }}</strong></p>
   <p>If you did not request this, ignore the email.</p>
   ```

3. For private testing, use a project team member’s email. **Before opening registration to other users, configure [custom SMTP](https://supabase.com/docs/guides/auth/auth-smtp)** and verify your sender. The built-in sender only delivers to project team members. Check Auth rate limits and set a Vercel Firewall rate limit on POST /api/session before a public launch.
4. Copy the project URL and publishable key from the project’s Connect dialog or API settings. Do not use a secret key, service-role key or database password.

## 2. Test locally

Use Node.js 24. There are no external runtime packages. In PowerShell, from this repository, run

```powershell
Copy-Item .env.example .env.local
notepad .env.local
```

Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY, then run

```powershell
node --test
node --env-file=.env.local dev.js
```

Open [the local site](http://127.0.0.1:3000). Opening index.html directly skips the server. The existing Windows launcher is a separate local-only application.

## 3. Push your local Git repository

Create an empty GitHub repository without a README. Replace YOUR-USERNAME and run these commands from the english-quest folder.

```powershell
git remote add origin https://github.com/YOUR-USERNAME/english-quest.git
git push -u origin main
```

The portrait and LinkedIn credit are public assets. Keep real credentials, exported data and .env.local out of Git.

## 4. Deploy on Vercel

1. Open [Vercel New Project](https://vercel.com/new) and import your GitHub repository.
2. Use **Other** as the framework preset. Keep the repository root as the project root. Leave the build command empty. The included vercel.json serves public/ and the API handlers in api/. Do not use public/ as the project root.
3. Add both environment variables for Production. For previews, use a separate test project if possible.

   | Variable | Value |
   | --- | --- |
   | SUPABASE_URL | Your Supabase project URL, without /rest/v1 |
   | SUPABASE_PUBLISHABLE_KEY | Your Supabase publishable key |

4. Deploy. In Supabase Authentication → URL Configuration, set Site URL to the final HTTPS site URL. Redeploy on Vercel whenever environment variables change.
5. Sign in with a code. Play one round and wait for **Progress synced**. Sign out via the player button, then sign in from another browser. Check the XP and saved round. Use a second email to confirm it starts with a new profile.

## Move your existing PC progress

In the older app, open Progress → Export progress. Sign in to the deployed app and choose your player name → Import progress. Select the exported JSON. Import replaces the current account’s game and lessons. You can decline to upload the old writing. Export a backup first if the online account already has progress. Never commit the export.

## Privacy and troubleshooting

- Each account has one row keyed by the authenticated user ID. The API uses that user's access token, and the database checks ownership. Revision checks protect against stale saves. If a second tab reports a conflict, export any changes you want to keep before reloading.
- Game progress syncs automatically. Writing history is off by default. When enabled, up to 100 checks and coach notes sync. If a save exceeds 2.5 MB, export your history and disable it in AI settings. Reset progress clears the game and writing records, leaving the login account intact.
- Players provide their own NVIDIA or OpenAI key for AI checks. Keys stay in tab memory and clear on reload. NVIDIA requests go through the authenticated Vercel function. OpenAI requests go directly to OpenAI. Avoid entering sensitive text. Basic games need no AI key.
- If emails contain links instead of codes, check the email template. If sign-in works but saving fails, check the schema, Data API access to public.quest_players, and that both variables belong to the same Supabase project.
- The API tests mock upstream responses. Production mail delivery, database connectivity and AI access require your configured services.

[Developed by Kumawat Motilal](https://www.linkedin.com/in/kumawat-motilal-98109b220/)
# Write-Better
# Write-Better
# Write-Better
