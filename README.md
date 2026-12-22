# English Quest

A writing coach and four English practice games. Play immediately as a guest, or sign in with an email address and password for cloud saves. It includes the ten lessons, XP, badges, saved rounds, daily goals and optional writing history.

## Create a separate administrator

Deploy the code with SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and SUPABASE_SECRET_KEY set on Vercel. Run supabase/schema.sql, supabase/usage.sql and supabase/analytics.sql in order if the tables are missing. Run the last file for the new analytics field.

Use Node 24. Run **npm run admin:create** with the project URL and secret key in .env.local, or run **scripts/create-admin.ps1** in PowerShell for hidden secret entry. Each run creates one new account and prints a generated username and password once. The example.com address is a login identifier with no mailbox. Store the login in your password manager. Avoid running again unless you need another account.

Open [admin sign-in](https://writebetter-nu.vercel.app/#admin) in a signed-out tab. Enter the temporary login, then choose a new password of at least 12 characters. The server grants dashboard access using protected Supabase app metadata after password change. Existing ADMIN_USER_ID access continues. To revoke an additional administrator, delete that dedicated account in Supabase Authentication after confirming its ID.

## Count visits with GA4

In Admin analytics paste your web stream measurement ID (G-…) and save. Clear it and save to disable tracking for new visits. The database setting takes precedence over the optional GA4_MEASUREMENT_ID environment variable. Allow one minute for caching. Check Google Analytics Realtime on a normal visit after opting in. The dashboard counts registered accounts separately from visitors. Only opted-in visitors are counted. Disable enhanced measurement in the Google stream to avoid automatic form and link events. The site emits page views and section_open events with section_name. Register section_name as an event-scoped custom dimension to break down activity. Admin links, query strings and authentication callbacks skip GA loading.

## Signed in but cloud sync is paused

Run [supabase/schema.sql](supabase/schema.sql) in the SQL Editor of the project matching SUPABASE_URL. It creates the progress table if missing, restores per-user permissions and reloads the API schema. Check that the Data API exposes the public schema and that the Vercel publishable key belongs to this project. Retry sync. A failed read keeps the verified account active with a separate browser save. An empty account receives that save on reconnection. Existing cloud progress always wins and the browser copy can be downloaded for manual import. Export before clearing site data.

## Update an existing deployment

1. Run [supabase/usage.sql](supabase/usage.sql) in the Supabase SQL Editor after the original schema. It adds private daily counters and server-only RPCs. Existing players stay intact.
2. In Vercel → Settings → Environment Variables, keep the existing project URL and publishable key. Add the following server-only values. Never put them in public assets, client variables, screenshots or commits.

   | Name | Value |
   | --- | --- |
   | SUPABASE_SECRET_KEY | A new Supabase secret key beginning with sb_secret_ from the same project. Used for metering, analytics and as a fallback encryption secret. |
   | KEY_ENCRYPTION_SECRET | Recommended. Generate once with `openssl rand -hex 32` and keep private and stable. Without it the server derives keys from SUPABASE_SECRET_KEY (32+ characters). Changing the effective secret requires users to save their personal keys again. |
   | NVIDIA_API_KEY | A fresh NVIDIA Build key for shared checks. Revoke any key previously shared in chat. |
   | ADMIN_USER_ID | Sign in to the account you control. Open ★ → My account → Account ID and copy your own UUID. Never grant access based on the displayed email. Confirm email is off, so a confirmation timestamp alone proves no ownership. |
   | GUEST_DAILY_TOKENS | Optional. Defaults to 6000 per guest network. |
   | USER_DAILY_TOKENS | Optional. Defaults to 12000 per signed-in account. |
   | SITE_DAILY_TOKENS | Optional. Defaults to 100000 total shared tokens across all users. |

3. Push and redeploy. Sign in to the specified account. Open **Admin analytics** above the game to search by email, check verification and first saves, and see registrations, last logins, XP and shared usage. Guest counts reflect distinct networks that used shared AI today. Ordinary guest play does not create a server record. No writing is returned by the dashboard.
4. Use Vercel Firewall rate limits on /api/nvidia and /api/session before sharing publicly. Check your NVIDIA account terms and capacity. These are app allowances, not a guarantee of NVIDIA availability or credits.

Guest progress lives in this browser only. A new account may copy guest progress with confirmation. Existing accounts can use Export progress and Import progress manually. Signing out returns to the local guest profile.

Shared checks use the site key when NVIDIA is selected with an empty key field. Personal keys bypass shared accounting. The site enforces both daily caps at midnight Asia/Kolkata. A network is a keyed hash of Vercel’s client IP. Devices behind one router can share the guest allowance. Local development uses one guest bucket. Changing the server secret rotates the guest identifiers. Usage older than 30 days is pruned on new reservations.

A transaction reserves an input estimate based on UTF-8 bytes, template overhead and the maximum response. When a request is too large for the remaining allowance it is rejected before inference. The server reconciles the reservation with NVIDIA’s reported total tokens. Missing usage or an uncertain timeout retains the reservation for safety. The app does not renew NVIDIA credits. Quotas renew automatically and games remain available. A missing service key or database failure disables shared inference.

## 1. Set up Supabase

1. Create a project in [Supabase](https://supabase.com/dashboard). Open SQL Editor, paste [supabase/schema.sql](supabase/schema.sql) and run it. This creates the player table and its ownership policy. Leave row-level security enabled. Run the usage.sql migration above as well.
2. In Supabase → Authentication → Sign In / Providers, enable Email and allow new signups. Turn off **Confirm email** to let new users enter immediately with their email and password. With confirmation disabled, Supabase accepts unverified addresses, so only assign ADMIN_USER_ID to your own existing, trusted UUID. Keep confirmation on if you need proof of email ownership. In that case use the default confirmation link template instead of any previous numeric code template.
3. Set **Site URL** in Authentication → URL Configuration to your deployed HTTPS origin. This build hides password recovery while SMTP is unavailable. Existing code-only users and previously unconfirmed accounts need separate recovery after email delivery is configured. Disabling confirmation does not establish ownership of any email address. Register your own account before sharing publicly.

4. Copy the project URL and publishable key from the project’s Connect dialog or API settings. Never use a privileged secret as the publishable key.

## 2. Test locally

Use Node.js 24. There are no external runtime packages. In PowerShell, from this repository, run

```powershell
Copy-Item .env.example .env.local
notepad .env.local
```

Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY. Add the server settings above to test shared AI and analytics, then run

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
3. Add the two base variables and the server settings above for Production. For previews, use a separate test project if possible.

   | Variable | Value |
   | --- | --- |
   | SUPABASE_URL | Your Supabase project URL, without /rest/v1 |
   | SUPABASE_PUBLISHABLE_KEY | Your Supabase publishable key |

4. Deploy. In Supabase Authentication → URL Configuration, set Site URL to the final HTTPS site URL. Redeploy on Vercel whenever environment variables change.
5. Choose Sign in to sync, then create an account or sign in with your password. Play one round and wait for **Progress synced**. Sign out via the player button, then sign in from another browser. Check the XP and saved round. Use a second email to confirm it starts with a new profile.

## Move your existing PC progress

In the older app, open Progress → Export progress. Sign in to the deployed app and choose your player name → Import progress. Select the exported JSON. Import replaces the current account’s game and lessons. You can decline to upload the old writing. Export a backup first if the online account already has progress. Never commit the export.

## Privacy and troubleshooting

- Each account has one row keyed by the authenticated user ID. The API uses that user's access token, and the database checks ownership. Revision checks protect against stale saves. If a second tab reports a conflict, export any changes you want to keep before reloading.
- Signed-in game progress syncs automatically. Writing history is off by default. When enabled, up to 100 checks and coach notes sync. If a save exceeds 2.5 MB, export your history and disable it in AI settings. Reset progress clears the game and writing records, leaving the login account intact.
- Players may optionally use a personal NVIDIA or OpenAI key. Tab keys use sessionStorage scoped by account and survive reloads. Signed-in players can opt into one encrypted account key in Supabase Auth user metadata, separate from progress exports. The server uses AES-256-GCM with a per-user derived key and provider binding. Saved requests and NVIDIA requests go via the server. Tab-only OpenAI requests go directly to OpenAI. Use Clear my key to remove a saved credential. Revoke compromised keys at the provider.
- If a recovery link opens the wrong site, check the Supabase Site URL. If sign-in works but saving fails, check the schema, Data API access to public.quest_players, and that both variables belong to the same Supabase project.
- The API tests mock upstream responses. Production mail delivery, database connectivity and AI access require your configured services.

[Developed by Kumawat Motilal](https://www.linkedin.com/in/kumawat-motilal-98109b220/)

## Search indexing after deployment

1. Check that https://writebetter-nu.vercel.app/sitemap.xml lists the homepage and all three exercises. Each public URL should return HTTP 200 without a login. Keep Vercel clean URLs enabled.
2. Add https://writebetter-nu.vercel.app/ as a URL-prefix property in [Google Search Console](https://search.google.com/search-console/). If verification is needed, choose the HTML file method and deploy the supplied verification file unchanged under public/. Leave it there.
3. Submit sitemap.xml in Sitemaps. Inspect the homepage and practice URLs with URL Inspection. Use the Performance report to see impressions, clicks and queries as Google collects data.
4. If you move to a custom domain, update canonical links, Open Graph URLs, JSON-LD, sitemap.xml, robots.txt and tests/seo.test.js together. Redirect the old public URLs to their new equivalents.
