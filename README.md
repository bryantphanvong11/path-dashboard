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

For a new database, then run `supabase/002_open_github_signup.sql` to enable self-service
GitHub workspaces. **For an existing dashboard, run only 002; do not rerun 001.**
Migration 002 replaces the eligibility function without changing saved documents or RLS policies.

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

### 6. Let visitors create private GitHub workspaces

Apply `supabase/002_open_github_signup.sql` once in your existing Supabase project's SQL Editor.
Any user with a provider-verified GitHub identity can then create their own workspace; no
invitation or numeric-account allowlist entry is needed. RLS still requires the authenticated
user ID to match the progress row. Linked Google/email identities or editable user metadata
alone cannot pass the GitHub eligibility check.

In Supabase **Authentication → Sign In / Providers**, ensure **Allow new users to sign up**
and the GitHub provider are enabled. In URL Configuration, keep your existing production
Site URL and approved local/production redirect URLs. GitHub's OAuth callback remains the
Supabase callback, not the Worker URL. Do not replace provider credentials or rerun the initial SQL.

Deploy the merged application to the existing `path-dashboard` Worker, then test with a
second GitHub account in a separate browser profile. Confirm it starts with an empty dashboard
and its own public GitHub username; save a task, reload, and confirm the first account cannot
see it. Database migration and new-account OAuth have not been live-verified by this workspace.

If a visitor sees the public-signup migration message, 002 has not been applied. If Supabase
reports signups disabled, enable its signup setting. A denied session can use **Use a different
GitHub account** on the sign-in screen. No progress is deleted by switching accounts.

The old private allowlist remains stored for recovery but no longer gates access after 002.
Deleting an allowlist row will no longer revoke access in this public-signup mode.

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
- `supabase/001_path.sql` + `002_open_github_signup.sql`: initial database and public GitHub eligibility with private RLS
- `wrangler.jsonc`: your independent Workers deployment configuration
- `tests/`: automated checks

No ChatGPT Sites project ID, hosted database, ChatGPT identity header, or
ChatGPT sign-in dependency is needed by the standalone application.


## Glass appearance and campus map

The interface follows system appearance by default. The header's System, Light, and Dark
controls override it on this device. Forms, navigation, summaries, projects, reflections,
authentication, and map overlays share the same glass surfaces. Reduced transparency,
reduced motion, high contrast, and browsers without backdrop blur have readable fallbacks.

The current week's daily study towers run Monday through Sunday from left to right in
View all islands and Study campus views. Tower height comes only from recorded study
seconds; completing a priority does not create study time. The main island contains study,
goal, calendar, and reflection landmarks. GitHub activity has a separate island. Active work,
ideas and shipped projects have dedicated collection islands with expandable repository/README details.
Cars and people are decorative. Animate city turns on bounded traffic/pedestrian motion;
it never spins the camera. Motion pauses offscreen or when the tab is hidden. GPU rendering
caps pixel density at 2x and batches repeated geometry. SVG is a simpler fallback.

## Optional Google Calendar and Gmail connections

These connections are independent of both Supabase GitHub login and ChatGPT connectors.
The core dashboard works without them. To enable them for your own testing:

1. Create or select a Google Cloud project and enable the Google Calendar API and Gmail API.
2. Configure the OAuth consent screen. While testing, add the Google accounts you will use
   as test users. Data Access must include `calendar.events.readonly` and `gmail.readonly`
   with their full `https://www.googleapis.com/auth/` prefixes. Gmail read access is a restricted
   scope; Testing is suitable for owner/test accounts. Broad public use requires Google's
   verification and may be blocked by school/work administrators. See Google's current requirements:
   https://developers.google.com/identity/oauth2/web/guides/get-google-api-clientid
   https://developers.google.com/workspace/gmail/api/auth/scopes
3. Create an OAuth client of type **Web application**. Add
   `https://path-dashboard.bryantphanvong.workers.dev` as an Authorized JavaScript origin.
   For local preview, add both `http://localhost` and `http://localhost:8787` as separate
   origins without trailing slashes. Use the actual port printed by Wrangler if different.
   A preview using `127.0.0.1` needs that separate exact origin. This popup token flow does not
   require a redirect callback URI. Static responses use COOP `same-origin-allow-popups`.
4. Add `GOOGLE_CLIENT_ID` to the existing Worker's vars (or `.dev.vars` for local development).
   Its value is the public OAuth client ID ending in `.apps.googleusercontent.com`.
   No client secret or Google refresh token is required or accepted by this implementation.
5. For a local preview, you can instead open **Connections → Set up Google Calendar and Gmail**
   and paste the public client ID into **Save setup on this device**. This only saves the app ID,
   never a client secret or access token. A device override takes precedence over the Worker default.
   **Use website default** removes the device override. If no default exists, Google buttons stay disabled.
6. Build and deploy normally to enable a Worker default for every visitor. Open **Connections**
   and select **Connect Google Calendar** or **Connect Gmail** independently. If the Google library
   needs loading, click again after it loads so the popup keeps a direct user gesture.
   Grant the requested read-only access for each service.

Calendar uses `calendar.events.readonly` to read up to 50 upcoming events from the primary
calendar in the next 30 days, expanding recurring events. It refreshes every five minutes
while the page is visible and appears alongside saved priorities on campus and the study page.
Additional calendars, imported Canvas feeds, and automatic assignment classification are not
implemented. Add an assignment as a priority or put it on your primary Google Calendar.

Gmail uses `gmail.readonly` to list up to five unread inbox messages and fetch metadata,
including sender, subject, and short snippet. It refreshes every two minutes while visible.
A new message adds a Mail update button to the weekly HUD. Open it or a message in Connections
to read its snippet. The camera remains controlled by page scrolling. Full email content opens in Gmail.
Mail is never sent, deleted, archived, or marked read by Path. These are periodic refreshes,
not background push notifications; a closed or hidden tab does not poll.

Tokens, calendar events, and mail previews remain in memory in the current tab. They are not
written to Supabase, localStorage, backups, or repository files. Reloading or signing out clears
them; reconnect when needed. Expired tokens require another user-initiated authorization.
Disconnect clears this tab's connection; revoke account-wide access in Google's account settings.

Google setup has not been performed by the assistant. Real OAuth/API access still requires
validation with an authorized test account. UI tests use clearly labeled synthetic data.

Implementation references:
- [Google's browser token model](https://developers.google.com/identity/oauth2/web/guides/use-token-model)
- [Calendar events list](https://developers.google.com/workspace/calendar/api/v3/reference/events/list)
- [Gmail message metadata](https://developers.google.com/workspace/gmail/api/reference/rest/v1/users.messages/get)


### Native page-scroll journey

The overview is a sticky 3D scene with normal page-scrolling chapter cards. Its order is:
weekly study, Monday–Sunday study breakdown, GitHub commits, active projects, ideas, shipped
projects, upcoming assignments, and goals. Completed means Shipped; archived or undeclared
repositories are not counted as completed.

The camera position is calculated directly from the page's current scroll position. There is
no wheel capture, gesture threshold/cooldown, scroll snapping, free-orbit mode, or queued camera
flight. Reverse page scrolling and the camera retraces the same curve immediately. Desktop rail
links jump to chapter anchors. Cards remain normal, accessible document content even if 3D fails.
Project collections expand to show the existing public README/status/suggestion information.

On GPUs, locally generated terrain/stone/asphalt grain and bump maps give surfaces detail;
roughness distinguishes glazing from stone. A directional light casts PCF soft shadows with a
bounded 1024px mobile / 2048px desktop map. Repeated geometry is instanced, pixel density is capped
at 2x, and offscreen/hidden scenes pause. Reduced-motion mode snaps to the nearest chapter pose
instead of interpolating between camera positions. Scenery animation is optional.

The SVG fallback keeps the chapter journey and detailed geometry but cannot reproduce GPU bump
textures or shadow maps. Actual Safari/GPU appearance still needs a real-device check.

Navy/slate text, strong reading surfaces and teal/blue accents remain. Automated token checks
cover primary, secondary and accent text on main glass surfaces (at least 4.5:1 in both appearances).
This is a focused color check, not a complete accessibility audit.

## Private Apple Calendar import

The Connections page accepts a private `.ics` snapshot; no Apple sign-in, app password,
public calendar sharing, server proxy, or file upload is involved.

1. On your Mac, open Calendar and select the calendar in the sidebar.
2. Choose **File → Export → Export** to save an `.ics` file. Do not use Calendar Archive (`.icbu`).
3. In Path's Connections page, choose **Import .ics file** and select the export.
4. Imported events join Google events and saved priorities in Upcoming work and the city calendar.
5. Use **Replace .ics file** for updates or **Remove import** to clear it. Reload/sign-out also clear it.

Apple's export instructions: https://support.apple.com/guide/calendar/import-or-export-calendars-icl1023/mac

Limits: 1 MB, 2,000 VEVENT records, 20,000 recurrence iterations, 200 upcoming occurrences,
next 30 days. A separate browser worker terminates after six seconds. Daily/weekly/monthly/yearly
recurrences, exclusions, moved/cancelled occurrences, and embedded VTIMEZONE definitions are parsed.
Unsupported or missing timezone definitions/high-frequency rules are skipped with a visible warning;
complex series or expansion limits can omit occurrences. Floating dates use the device timezone.
This is a temporary snapshot, not automatic iCloud syncing or a cross-device calendar backup.
An existing import is retained if a replacement file fails to parse.

The parser uses unmodified `ical.js` 2.2.1 (MPL-2.0), locally bundled with no CDN dependency.
The build distributes its license at `/ical-LICENSE.txt` and original sources at `/ical-source/`.
Source library: https://github.com/kewisch/ical.js

Connection data and Google tokens remain tab-local; only the public Google client ID may be
saved in `path-google-client-id` on a device. `/privacy.html` documents these features without
requiring dashboard sign-in. No database migration is needed.

Validation uses synthetic calendars and mocked Google consent/API responses. It does not prove
real Google consent works for a not-yet-created client ID. After setup, verify Calendar and Gmail
with your Google test account on localhost and production, then check disconnect/reload behavior.

## Manage visitor access from your Mac terminal

There is no per-person invitation step in public GitHub mode. Once enabled, share
https://path-dashboard.bryantphanvong.workers.dev/ — visitors sign in with their own GitHub
accounts and get separate private workspaces.

From the project folder, enable access once (safe to rerun):

```sh
npm run access:open
```

The command shows the target project, asks for a **Supabase personal access token** in a hidden
terminal prompt, verifies the GitHub provider and existing RLS, applies only migration 002 if
needed, enables new signups, and checks the resulting configuration. It never runs 001,
rewrites progress, disables RLS, or replaces GitHub OAuth credentials. It does not publish code.
If GitHub OAuth is unconfigured, it stops and points to the required Supabase setup.

Create a short-lived, project-authorized token through your Supabase account's access-token
settings: https://supabase.com/dashboard/account/tokens. It needs Auth configuration read/write
and database query access for this project. This is an **owner administration token**, not the
publishable/anon key, GitHub token, or database password. Paste it only into your local hidden
prompt; don't put it in chat, scripts, Git, or a shell command. The script never saves or echoes it.
An existing secret-manager-provided `SUPABASE_ACCESS_TOKEN` is also supported. Visitors do not
need this token. Official API reference: https://supabase.com/docs/reference/api/introduction

Preview the actions without any requests or credentials:

```sh
npm run access:open -- --dry-run
```

Check the public website without admin credentials, or inspect signup configuration as owner:

```sh
npm run access:check
npm run access:check -- --admin
```

The public check verifies reachability, the configured Supabase project, and a 401 for unsigned
progress requests. It cannot prove migration status or successful OAuth; the admin check also
checks GitHub enablement, signups, migration body and RLS. A real second-account browser login
remains necessary to verify redirects, user consent and private workspace creation end to end.

Publish future updates from an inspected, updated main checkout:

```sh
git status
git switch main
git pull --ff-only origin main
npm ci
npm run release
```

`release` runs tests, then the existing build/deploy command to the same Cloudflare Worker.
If needed, run `npx wrangler login` once on your Mac and retry. It does not change database
settings. For first rollout of this release, run `access:open` as well as `release`.
No local model, Supabase CLI installation, or manually copied SQL is needed for this workflow.
If an API/network step fails after earlier changes succeeded, those earlier changes may remain;
rerun the idempotent access setup. The Management database-query API is currently experimental;
the checked-in migration/SQL Editor method remains the fallback if it changes.
