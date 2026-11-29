# Path — your independent SWE dashboard

> **Planning and handoff:** Read [PROJECT_PLAN.md](PROJECT_PLAN.md) for the current
> checkpoint, completed work, verification, deployment status, and next steps.
> Keep it current when continuing this project in a new chat. Coding-agent guidance
> is in [AGENTS.md](AGENTS.md).

A dark personal dashboard for daily priorities, study logs, weekly reflections,
GitHub activity, and project ideas. Deploy it to your own Cloudflare Workers
account at a free `workers.dev` address. Supabase provides GitHub sign-in and
private, synced progress. No paid API or custom domain is required.

## Start here

You already have Cloudflare. First create a free Supabase account at
https://supabase.com/dashboard (GitHub sign-in is convenient), then create one
Free-plan project. Keep the database password in your password manager.
Never paste passwords, OAuth client secrets, service-role keys, or access tokens
into a chat or commit them to Git.

The sections below describe one-time setup for a new instance. For the existing
dashboard, read PROJECT_PLAN.md before repeating setup or deploying an update.

### 1. Install and deploy the website to Cloudflare

Install Node.js 22 or newer on your Mac if necessary. Unzip this package, open
Terminal in the `Path-Standalone` folder, then run each command:

```sh
npm ci
npx wrangler login
npm run deploy
```

Wrangler opens Cloudflare's official sign-in/authorization flow. Use your own
Cloudflare account. Stay on Workers Free; no Workers Paid upgrade is needed.
The initial deployment shows a setup message until step 4 is complete.

Record the exact `https://path-dashboard.<your-subdomain>.workers.dev` URL
returned by Wrangler. If you already use the name `path-dashboard`, choose a
new `name` in `wrangler.jsonc` first. The final address depends on your account.

### 2. Create the database and private access rules

In your Supabase project's SQL Editor, paste the complete contents of
`supabase/001_path.sql` and run it once. This creates the progress table, private
allowlist, and row-level security rules.

Your verified GitHub account is pre-allowed:

- Username: `bryantphanvong11`
- Stable GitHub account ID: `204090390`

Every invited person gets a separate dashboard. Your progress is not shared
with them. This version does not include collaborative shared boards.

### 3. Enable GitHub sign-in

In Supabase, open Authentication → Sign In / Providers → GitHub. Copy its
callback URL. In GitHub Settings → Developer settings → OAuth Apps, register a
new OAuth application with:

- Application name: `Path Dashboard`
- Homepage URL: the actual workers.dev URL from step 1
- Authorization callback URL: the exact callback URL Supabase provides

Copy GitHub's Client ID and Client Secret directly into the GitHub provider
settings in Supabase, then enable the provider. Keep the Client Secret there;
this application does not need it in its code or Cloudflare configuration.

In Supabase Authentication → URL Configuration:

- Site URL: your exact workers.dev origin, e.g. the URL from step 1
- Redirect URLs: add that exact URL with a trailing `/`
- For local testing only, also add `http://localhost:8787/`

Use exact production URLs, not a wildcard that accepts unrelated sites.

### 4. Connect the app to Supabase

From the Supabase project settings, copy the Project URL and **publishable key**.
A legacy `anon` key is also supported. These are intentionally public client
configuration values. Never use a `service_role` key or an `sb_secret_...` key.

Set these two `vars` values in `wrangler.jsonc`:

```json
"vars": {
  "SUPABASE_URL": "https://YOUR_PROJECT.supabase.co",
  "SUPABASE_PUBLISHABLE_KEY": "YOUR_PUBLISHABLE_KEY"
}
```

Then run:

```sh
npm run deploy
```

Open the returned website and select **Continue with GitHub**. Sign in as
`bryantphanvong11`. The header should say **Synced across devices** after loading.

### 5. Move existing progress

Your old dashboard and new workers.dev website have different browser origins
and different account IDs. Progress will not automatically transfer between them.

1. Open your current dashboard at:
   https://bryant-swe-path.mirroredtang64.chatgpt.site/
2. Wait for its synced status, then click **Export my data**.
3. Sign in to your new workers.dev dashboard with GitHub.
4. Click **Import backup**, choose the exported JSON file, and confirm replacement.
5. Wait for **Synced across devices**.
6. Open the same workers.dev URL on your iPhone or another computer, sign in with
   the same GitHub account, and verify the imported records appear.

Keep the exported file until you have verified the transfer. Your old website
is not changed or deleted by this package.

### 6. Add a few friends

Find a friend's stable numeric GitHub account ID through GitHub's public API
(`https://api.github.com/users/USERNAME`, field `id`). In your Supabase SQL Editor:

```sql
insert into path_private.allowed_github_accounts (github_id, label)
values ('THEIR_NUMERIC_GITHUB_ID', 'their-github-username');
```

They can then sign in at your website. They start with an empty dashboard and
can set their own GitHub username. Only the project owner/admin can edit the
allowlist. GitHub usernames can change; the stored numeric ID stays stable.
An uninvited account may complete OAuth but cannot read or write dashboard data.

To revoke access, remove that account's allowlist row in the Supabase SQL Editor.
Revocation blocks later progress API calls; it does not remotely erase browser
backups that the person already had on their device.

## Own the source code

Create a **private** repository named `path-dashboard` under your GitHub account.
Upload this folder's source files, including `package-lock.json`; exclude
`node_modules`, `dist`, `.wrangler`, `.dev.vars`, and `.env` files. `.gitignore`
already covers these exclusions. A repository is useful for version history but
is not required for deploying from your Mac.

You can later connect Cloudflare Workers Builds to that repository. For now,
`npm run deploy` is the complete manual deployment command.

## Free-plan expectations

For you and a few friends, this design should fit the current free allowances.
This is an estimate, not a guarantee about future pricing or usage.

- Workers Free currently allows 100,000 dynamic requests per day. Static assets
  do not consume that dynamic-request allowance.
- Supabase Free currently includes 500 MB database storage and 50,000 monthly
  active users. It may pause a project after a week of inactivity; resume it
  from your Supabase dashboard when needed.
- No custom domain, paid email delivery, SMS, or paid AI API is used.
- Progress polls every 30 seconds while the tab is visible, refreshes on focus,
  and sends updates when you edit. Close unused tabs to reduce background use.
- GitHub public activity has GitHub's own public API limits and is not your
  complete contribution graph or private commit history.

Official references (checked November 25, 2026):
https://developers.cloudflare.com/workers/platform/pricing/
https://supabase.com/pricing
https://supabase.com/docs/guides/auth/social-sign-in/auth-github
https://supabase.com/docs/guides/database/postgres/row-level-security

## Development and verification

```sh
npm ci
npm test
npm run build
npx wrangler deploy --dry-run
```

For local development, copy `.dev.vars.example` to `.dev.vars`, put your public
Supabase configuration there, add `http://localhost:8787/` to Supabase's allowed
redirect URLs, then run `npm run dev`.

The package includes automated tests for sync, offline retry, initialization,
concurrent saves, authentication, request origin validation, private-key
rejection, account isolation, and actual PostgreSQL row-level security.
Production OAuth and syncing must still be verified after configuring your
real Supabase and Cloudflare accounts.

Progress updates merge at the record-field level with optimistic database
revision checks. If two devices edit the same field, the last confirmed write
wins. Local unsynced edits remain cached on their originating device.

## Files

- `public/`: dashboard HTML, CSS, and client-side progress logic
- `src/auth.js`: GitHub OAuth/session integration, bundled locally during build
- `worker/index.mjs`: authenticated progress API and Supabase adapter
- `worker/progress.mjs`: shared validation and record merge rules
- `supabase/001_path.sql`: database, allowlist, and access rules
- `wrangler.jsonc`: your independent Workers deployment configuration
- `tests/`: automated checks

No ChatGPT Sites project ID, hosted database, ChatGPT identity header, or
ChatGPT sign-in dependency is needed by the standalone application.
