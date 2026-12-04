# Path Dashboard — project plan and handoff

Last updated: December 4, 2026 (America/Los_Angeles).
Owner: Bryant Phanvong · GitHub: bryantphanvong11.

## Start here in a new chat

Read this document, AGENTS.md, and the relevant source files before continuing.
This is the project's living plan, not a guarantee that the deployed site matches main.
Check the current branch, local changes, GitHub checks, and deployment evidence.
Update this document after meaningful work; keep unresolved tasks visible.

Suggested opening message:

> Continue my Path dashboard project at https://github.com/bryantphanvong11/path-dashboard.
> Read PROJECT_PLAN.md and AGENTS.md first. Verify the current repository and deployment
> state, then help me with the next unfinished task. Explain changes so I can learn.

## Terminal access tools — December 4, 2026

- Bryant kept Cloudflare/Supabase and asked for command-based visitor access management.
- Added access:open, access:check (optional --admin), and release npm commands. access:open
  uses the Supabase Management API to verify GitHub + RLS, apply only migration 002 when needed,
  and enable signups. It preserves provider credentials, RLS policies and saved progress.
- Owner token is entered in a hidden terminal prompt or supplied by an existing secret manager;
  never saved/echoed. Public checks need no token; --dry-run makes no requests. No new dependencies.
- release runs tests then the existing build/deploy command. Sharing stays at the existing URL;
  visitors sign in themselves, with no per-person allowlist entry.
- 70 tests pass, including idempotent/no-op admin checks, exact narrow mutations, refusal before
  writes for missing GitHub/RLS, API errors without leaked response content, public checks,
  and hidden-prompt cleanup. Build and diff checks pass. All admin tests used mocked requests.
- No live Supabase administration, production SQL, or deployment was performed. Live OAuth and
  actual token permissions remain unverified. Database-query API is experimental; SQL Editor
  remains a fallback. PR #7 merged as 0d5a43c24ebcbfbb23eeda9b121816c92f9fc3ed; commands are on main. No deployment run.
- Next: review/merge the commands, then run access:open and release on Bryant's Mac with his
  account credentials. Verify access using a real second GitHub account.

## Calendar and Gmail setup — December 4, 2026

- Bryant chose private Apple .ics import and has not created a Google OAuth client yet.
- On the existing `city-overview-scroll` review branch (PR #5), added a public client-ID form
  with device override/default reset, exact origin/scopes/test-user setup help, disabled Google
  actions before setup, and clearer API/permission errors. No secrets are accepted by this form.
- Google retains separate read-only Calendar/Gmail consent, primary calendar (50 events / 30 days)
  and five unread inbox previews. Token lifetime/reload limits remain explicit; no server refresh tokens.
- Added Apple Calendar file import and removal/replacement. It is a private, tab-only snapshot,
  not automatic iCloud sync. Files parse locally in a six-second disposable worker, not a server.
- `ical.js` 2.2.1 added and pinned for recurrence/VTIMEZONE support. Build copies the MPL license
  and original library source for distribution. Bounds: 1 MB, 2,000 records, 20,000 recurrence
  iterations, 200 upcoming occurrences / 30 days. Unsupported records/limits are disclosed.
- Apple + Google events share the study agenda and city calendar. Imports do not enter progress,
  local storage or exported backups. Late imports cannot restore private events after sign-out.
- Added public `/privacy.html`, optional ID in `.dev.vars.example`, and popup-compatible COOP.
- Browser QA uses an isolated scratch preview, visibly marked SAMPLE DATA, with synthetic auth,
  Google consent/API fixtures and an Apple .ics file. Checked setup button enablement, calendar
  import/removal, mock Google connections, selected mail preview, and disconnect clearing mail.
  A 390px iframe, including expanded setup, has no horizontal overflow after a file-input fix.
  No real calendar, email or Google account was accessed. Production sources retain real auth.
- Real Google OAuth is blocked on owner setup, not implemented credentials. Create a Google Cloud
  Web client, enable both APIs, configure scopes/test users/exact origins, then enter the public ID.
- Validation: all 63 tests pass, including recurrence/DST, moved exceptions, client setup, merged
  agendas, private-data clearing, worker timeout and import/sign-out races. Build, CSS formatting
  and diff checks pass. Source is saved to review branch / PR #5, not merged/deployed/live-verified.
- Next for Google (deferred by Bryant): create the public ID and test real Google consent.
  No SQL/auth/progress changes.

## Latest update — December 4, 2026

- New work on `city-overview-scroll`: city opens zoomed out with centered full-city framing.
- Drag to pan, right-drag to orbit, or select a tower; two-finger exploration is supported.
  Wheel zoom is disabled and one-finger touch scroll stays native.
- The first actual page scroll starts at the chapter nearest the explored camera target.
  The document is aligned to that chapter so its stats match the camera; subsequent scrolling
  follows the existing reversible chapter curve from there.
- View whole city returns to the wide view without disposing/recreating the scene.
  Chapter links still permit direct navigation, including after asynchronous data refreshes.
- 54 tests passed, including nearest-project selection and the actual page binding's idle,
  first-scroll, reverse-scroll, reset, direct-jump and cleanup behavior. Production build,
  CSS formatting and diff checks passed. No browser/GPU or real-device QA this turn.
- Source changes are saved on the feature branch for review; not merged/deployed/live-verified.
  Earlier deployment evidence below remains historical; current production was not checked this turn.
- Next: review this branch on Mac/iPhone, then merge/deploy when approved.
- No database, authentication, dependencies or user progress changes.

## Current checkpoint

- Repository: https://github.com/bryantphanvong11/path-dashboard (private).
- Existing Worker: path-dashboard; https://path-dashboard.bryantphanvong.workers.dev/
- Bryant authorized publishing and public GitHub workspaces on December 4, 2026.
- PR #5 merged as 69801a4696dfe84b57b7cbe0f92cf10347434a5c. Its CI passed at
  5333eb3fbfc1d15209ece1fef18a6666184051a2 (63 tests, CSS, build).
- Google Calendar/Gmail are deferred until the owner creates the OAuth Web client.
  Apple import was confirmed working by Bryant. This does not verify all real-world exports.
- Publishing attempt (npm run deploy) built successfully but Wrangler refused publication because
  this workspace has no Cloudflare API token/login. No production deployment occurred. No existing-account
  Cloudflare or Supabase administration connector is available. Never use a temporary Worker.
- Public GitHub signup fix is merged from `github-public-signup`: new migration 002 replaces
  the invitation-only function with a provider-verified GitHub identity check. Existing RLS,
  progress documents, Supabase provider configuration and Worker identity remain intact.
- Login copy no longer requests invitations; denied sessions can switch accounts without being stuck.
- GitHub Actions run 47374542985 succeeded for signup commit e53b9111fa05fac99cf789ec445466926b8e667c.
- 65 tests pass, including actual Postgres migration/idempotence, existing data retention,
  uninvited GitHub onboarding, non-GitHub/anonymous denial, cross-account read/write isolation,
  and new visitor initialization without owner's sample or legacy data. Build/CSS/diff pass.
- PR #6 is merged as 6e4366c2da7a071e1e9046c423171471dab4cca1; all source changes are on main.
- Next: run ONLY supabase/002_open_github_signup.sql in the existing
  project's SQL Editor, confirm Supabase allows new signups/GitHub login, and deploy merged main
  from Bryant's Cloudflare-authenticated Mac. Do not rerun 001 on the existing database.
- Migration has NOT been applied to production. This workspace has NOT deployed or live-verified
  the new release. New-account OAuth and real Mac/iPhone GPU rendering remain unverified.
- Older sections below are historical implementation checkpoints, not current deployment evidence.

## Goal and working preferences

Build a motivating personal dashboard for daily/weekly SWE study, projects, and GitHub activity.
It should work across devices, use a minimal Apple-inspired glass appearance, and remain as free as practical.
A workers.dev address is acceptable; a custom domain is unnecessary.
Bryant wants to understand the components and use local agents to maintain the code.
Keep explanations clear and make focused changes.

## Architecture and why

| Component | Purpose |
| --- | --- |
| Browser HTML/CSS/JavaScript | Dashboard, study timer, weekly summary, and city interactions |
| Three.js 0.187.0 | Locally bundled 3D renderer and camera controls, with MIT license included |
| Cloudflare Worker | Serves built assets and authenticated progress API at the existing URL |
| Supabase | GitHub OAuth, private Postgres progress storage, RLS, and invitation checks |
| GitHub | Source history, pull requests, public repository/activity/README data, and CI |
| Ollama + Continue | Optional local coding assistance on Bryant's 24 GB MacBook |

The website does not require an always-running local model, paid AI API, or external 3D assets.
Supabase handles private progress; GitHub project insights currently use public endpoints only.
Friends get separate private workspaces rather than a shared project board.

## What we accomplished

### Foundation, ownership, and deployment setup

- Built the study, priorities, project lab, GitHub activity, and weekly reflection dashboard.
- Added the dark theme and cross-device progress sync.
- Set up Bryant's own Cloudflare and Supabase accounts, database SQL, RLS/allowlist,
  GitHub OAuth provider, redirect URLs, and public client configuration.
- Helped fix terminal navigation: a folder path needs cd before npm commands run inside it.
- Initialized Git, saved the working baseline, and pushed the path-dashboard repository.
- Established local build/preview followed by manual Cloudflare deployment.

### Local agent maintenance workflow

- Set up an Ollama coding model with the Continue VS Code extension.
- Added .continue/rules/path-maintenance.md as an always-applied maintenance rule.
- Practiced a small CSS change: project-card padding went from 21px to 26px, then 28px.
- Formatted CSS with Prettier to make targeted local-agent edits easier.
- Learned to inspect actual tool calls and Git diffs rather than trusting an agent's claim.
- Used a feature branch, checks, a pull request, merge, and live verification.

### Study timer and automated checks

- Replaced new manual study-time entry with a Start/Stop timer displaying HH:MM:SS.
- Timer controls appear **only on My study plan**.
- Navigating within the dashboard or switching browser tabs keeps a running timer active.
- Manual Stop, page exit, and sign-out end the timer; reopening never resumes it.
- Local checkpoints are saved each second; cloud sync occurs periodically and when stopping.
- Preserved legacy minute-based logs and added second-precision validation.
- Sessions crossing local midnight split into the correct days.
- Added GitHub Actions for tests, CSS formatting, and build on PRs and pushes to main.
- CI does not deploy and does not need Cloudflare/Supabase secrets.

### Weekly overview and 3D project archipelago

- Reworked Overview into a weekly progress summary with motivation, a selectable calendar,
  study topics, project next steps, GitHub commits/activity, and a reflection link.
- Added a full 3D city with camera orbit/zoom, building picking, reset, and optional animation.
- Daily blocks grow with study time and completed priorities; the learning tower reflects
  weekly study effort; GitHub exchange and reflection garden represent those areas.
- Added a Summary view toggle so the data remains easy to scan without the 3D scene.
- Expanded the map across the full content area and moved details into a collapsible overlay.
- Increased rendering to native device pixel density, capped at 3x.
- Added separate project islands with colored edges, labeled beacons, and status geometry.
- Added a project selector and paging: six project islands are rendered per page.
- Project islands combine up to 100 loaded public GitHub repositories with unmatched project-lab ideas.
- Normalized project names match repository records without automatically overwriting user data.
- READMEs load on selection, cache for one hour, deduplicate concurrent reads, and can refresh.
- Insights include repository metadata, documented capabilities, and suggested next steps
  from unchecked README tasks or documentation gaps.
- Distinguish manually set status, README-declared status, and inferred recent activity.
- Suggestions use deterministic local parsing, not a paid AI service.
- Bryant explicitly chose **public repositories only**. Do not broaden access without asking.

## Current verification and limitations

- 38 automated tests passed locally and in the latest feature PR's GitHub Actions run.
- Production build and Prettier CSS check passed.
- Browser QA used clearly labeled sample data to test the software renderer, orbit,
  building selection, overlay placement/hide/restore, project jumps, README details, and paging.
- The parser was additionally checked against Bryant's public web-content-audit-crawler README.
- The cloud browser disables WebGL. **GPU/high-DPI rendering still needs a real-device check.**
- README features are documented claims, not verified implementation or a code audit.
- Inferred recent activity does not prove project completion or a successful deployment.
- GitHub public data can be delayed, incomplete, or rate-limited and excludes private work.
- Weekly study buildings reset from each new week's logs; saved history is retained.
  Project islands show current status, not preserved historical weekly snapshots.
- Abrupt browser termination can prevent a final event/request. The last local checkpoint
  remains queued on that device until a future visit; it never counts closed time.
- Timers on separate devices are independent. Web Locks prevents duplicate tabs where supported.
- Unsynced device data is not automatically present on another device.
- The checked production assets match main; authenticated behavior and real-device rendering remain unverified.

### November 28 continuation verification

- Read AGENTS.md, this plan, and .continue/rules/path-maintenance.md from GitHub.
- Remote main was 2e122cf; the latest feature CI run (46217003382) succeeded.
  Later documentation commits used [skip ci]; no newer main test run was observed.
- No Git checkout existed in the selected workspace. Direct clone required unavailable GitHub
  credentials, so the 35 tracked files were retrieved through the GitHub connector at that SHA.
- Fresh npm ci, 38 tests (including Postgres/RLS), CSS formatting check, and build passed.
- Production / returned HTTP 200. Eleven assets matched exactly: index.html, app.js,
  style.css, study-timer.mjs, github-projects.mjs, city-model.mjs, overview.mjs,
  project-inspector.mjs, weekly-overview.mjs, and built auth.js/city.js.
- /api/config returned 200 with public configuration present; unauthenticated /api/progress
  returned 401 as expected. This does not verify OAuth, invitation acceptance, or private sync.
- Only this handoff changed; application code, database, and production data were untouched.
  This documentation update is committed to main through GitHub; no application deployment was run.

## Next steps

- [x] Confirm production serves the merged city/timer assets (byte comparison against main/build).
- [ ] Record Cloudflare deployment version/time when available; publishing output was not available.
- [ ] Verify live GitHub sign-in and the Synced across devices indicator.
- [ ] Verify the live timer on My study plan, manual stopping, close/reopen, and cross-device totals.
- [ ] Check the city on the Mac's GPU/Retina display and on iPhone.
- [ ] Verify actual public repositories, README loading/source links, suggestions, and paging.
- [x] Record live asset verification results here; deployment date/version remain unknown.
- [x] Choose the next improvement: Liquid Glass styling, chronological study campus, realistic scenery.
- [x] Review and merge the `liquid-glass-world` update (PR #3).
- [ ] Deploy merged main from Bryant's Cloudflare-authenticated Mac and verify live assets.
- [ ] Configure a Google OAuth Web client and test Calendar/Gmail with an authorized test user.

The glass/campus update below is implemented for review; real Google connection setup remains outstanding.

## Glass/campus update — November 28, 2026

Scope agreed with Bryant:
- Minimal Liquid Glass-inspired design on every page, with system/light/dark appearance.
- Existing weekly towers ordered Monday–Sunday left to right; no new date-range controls.
- Main island for study time, goals, planned assignments/priorities, and upcoming calendar work.
- Separate GitHub activity island and individual project islands.
- More land and recognizable architecture, bridges, roads, cars, trees, benches, and pedestrians.
- Optional Gmail messenger that zooms toward a person and opens a mail preview when selected.

Implementation:
- Replaced legacy CSS palettes with shared glass/neutral tokens, system typography, subtle
  borders, blur, and responsive layouts. Appearance is device-local and independent of progress.
- Added reduced motion, reduced transparency, increased contrast, and no-blur fallbacks.
- Daily towers use study seconds only; completed priorities remain displayed without inflating time.
- Added goal pavilion, upcoming-work hall, reflection garden, pedestrian promenade, bridge
  railings, façades/windows/entrances, rooftop equipment, planting, benches and decorative traffic.
- Motion is opt-in, never auto-orbits the camera, pauses offscreen/hidden, and honors reduced motion.
- Repeated geometry is instanced on GPUs. Density is capped at 2x to keep detailed scenes bounded.
- Added responsive camera framing, label collision handling, Study campus and View all islands controls.
- Kept six-project paging and existing public README/source/status behavior.
- Added Connections page and optional browser Google OAuth. Worker public configuration accepts
  only a validated GOOGLE_CLIENT_ID; existing Supabase settings and Worker identity are preserved.
- Calendar: primary calendar, next 30 days, up to 50 expanded events; visible-page refresh every five minutes.
- Gmail: up to five unread inbox previews; visible-page refresh every two minutes; messenger opens
  a snippet after user selection. Full content opens in Gmail. No sending or message modification.
- Tokens and private service data stay in tab memory. Expiry/disconnect/sign-out clear the connection;
  reload requires reconnecting. Nothing is added to progress state, SQL, local storage, or backups.

Validation:
- 46 tests pass, including new chronological/study-only tower checks, optional config, Google
  request limits, denied scopes, expiry, disconnect races, deduplicated notices, and HTML escaping.
- Existing timer, offline sync, account isolation, and actual Postgres/RLS tests pass.
- CSS formatting, production build, and diff whitespace check pass.
- Browser QA used a separate scratch-only fixture with synthetic progress, mock Google consent/API
  responses, and a sample-data label. No real email/calendar content was retrieved or committed.
- Checked light/dark layouts, study timer start/navigation/stop, project cards, reflection page,
  calendar display, messenger camera flight and mail dialog. Tested 390px iframe layout; no page-wide
  horizontal overflow. Repaired narrow-view framing and the SVG water painter-order issue.
- Cloud browser has WebGL disabled, so browser scene QA exercised SVG only. The GPU batching,
  physical materials, and actual Mac Retina/iPhone rendering still need real-device validation.
- Live Google OAuth is unverified. GOOGLE_CLIENT_ID, enabled APIs, consent screen, and test users
  must be configured by the owner. The dashboard works normally without these integrations.
- This update has no database migration, dependency changes, or production-data changes.

State: committed and pushed to `liquid-glass-world`; draft PR #3 is open:
https://github.com/bryantphanvong11/path-dashboard/pull/3
Application commit: d621d1139f3f3dd1ea586d5955ecd086cf3c3672.
Local checks and GitHub Actions run 46222088719 passed (46 tests, CSS check, build).
Subsequent commits update documentation only and use [skip ci].
Not merged, not deployed, and not live-verified. Production remains at the earlier asset checkpoint.

Next: review the draft, test the GPU scene on Mac/iPhone, configure/test optional Google access,
and merge/deploy the approved update using the existing Worker.

## Contrast, selection stability, and guided tour — November 28, 2026

Bryant reported poor contrast and a map glitch on every building click while reviewing locally.
The source confirmed selection called render(), which disposed the renderer/context and rebuilt
all geometry. Recreating it for selection and README text updates was unnecessary.

Changes on `liquid-glass-world` / draft PR #3:
- Navy/slate and teal palette with stronger text, borders, reading surfaces, roads and façades.
- Keep the live canvas/renderer when only selection, inspector visibility, motion mode, unchanged
  cloud data, or README/stat text changes. Update the halo, panel, and camera through scene methods.
- Do not move page focus to the inspector during a camera flight. Keep camera framing stable when
  toggling details, and do not resize the drawing buffer unless canvas dimensions actually change.
- Guided tour is the default: study tower, Monday–Sunday, goals, calendar, reflection, GitHub,
  then every project (project pages switch only when required). Each stop flies to its landmark
  and displays its stats. Previous/Next, arrow/Page keys, and vertical touch swipes also work.
- A wheel accumulator gates trackpad momentum. Outward scrolling at tour boundaries passes to
  the page. The inspector scrolls independently. Free explore restores orbit/pan/scroll zoom.
- Scene rebuilds remain appropriate for real geometry/project-page/theme/route changes.
- Added city-tour.mjs for stop ordering, wheel gating, and the geometry-only scene key.

Validation:
- 51 tests pass, including scene reuse on repeated selection and unchanged cloud refresh,
  chronological/bounded tour steps, trackpad inertia, and text contrast token checks.
- Token tests verify primary/secondary/link colors against main glass surfaces in both palettes
  at >=4.5:1. This is not a full-page accessibility audit.
- Production build, CSS formatting and diff whitespace checks pass.
- Browser QA used the separate synthetic-data preview. Repeated Next clicks, actual scene-building
  picking, wheel scrolling, keyboard stepping, inspector hide/show, reset, and project selection
  retained the same scene instance. No TypeError was observed in that path.
- Verified light/dark appearances and 390px mobile layout; no horizontal page overflow. Mobile
  framing lifts the selected building above its stats panel. Inspector toggles keep framing stable.
- Browser GPU support is still disabled; this verified the SVG path. Actual Safari/GPU behavior
  on Bryant's Mac/iPhone still needs confirmation, as does Google OAuth configuration.

State: fixes committed and pushed to the existing review branch in b7607a7555d7a9b4d2a12733f9b1282702a3b52b;
not merged or deployed. GitHub Actions run 46235874619 passed (51 tests, CSS formatting, production build). No SQL, auth, dependencies, or private
progress/service data changed.

## Native page-scroll journey — November 28, 2026

Bryant requested replacing the interactive map, retaining detailed 3D towers and using normal
page scrolling. He confirmed the sequence and that previous/completed projects means Shipped.
This section supersedes the earlier free-explore/gesture-gated map behavior.

Implemented:
- One sticky 3D scene and normal-flow chapter cards: weekly study; seven daily towers;
  GitHub commits; active projects; ideas; completed/Shipped; upcoming assignments; goals.
- Removed OrbitControls, building picking, internal wheel capture, cooldowns, queued flights,
  map pagination controls and free-explore/tour mode switches from the overview.
- Passive page scroll observations map the current document position directly to camera poses.
  Reversing scroll retraces the exact curve, without waiting for a previous transition.
- Three bounded project collection islands replace per-repository scenery. All matching projects
  remain available as expandable rows with the existing public README/status/suggestion details.
  Archived and undeclared repositories are not counted as completed; all repos remain on GitHub view.
- Page/chapter rendering remains readable without 3D. Summary view and other pages are retained.
- Added procedural terrain, stone/façade and asphalt textures/bump maps, glazing roughness,
  and GPU directional soft shadows (1024 mobile / 2048 desktop). No external image assets or API cost.
- Static shadow maps are cached during camera-only scrolling; optional scenery motion refreshes them.
- Instancing, 2x density cap, offscreen pause and optional scenery motion remain. Reduced motion
  selects the nearest chapter pose. Material/texture/shadow resources are disposed on unmount.
- Mail previews remain on Connections and an optional HUD button; page scrolling owns the camera.

Validation:
- 52 tests pass, including chapter order, Shipped-only completion, immediate reverse mapping,
  exact camera-curve retracing, stable scene refresh, HTML escaping, existing timer/offline sync,
  actual Postgres/RLS and color token contrast checks. CSS formatting/build/diff checks pass.
- Browser QA used clearly labeled synthetic data. Forward scroll moved from weekly to Monday;
  immediate reverse scroll returned to weekly, with the same scene instance. Sticky stage stayed
  pinned; chapter links selected GitHub and Shipped correctly. No TypeError on route cleanup.
- Light/dark layouts and a 390px iframe were checked. Mobile scrolling reversed immediately;
  no horizontal document overflow was observed.
- Browser WebGL is disabled: GPU texture/shadow settings are implemented but not visually verified.
  Actual Safari/Mac/iPhone GPU rendering and Google OAuth remain outstanding checks.

State: implemented, committed and pushed to `liquid-glass-world` / draft PR #3.
Application commits: fe9f08c7bd1b6a9a48c4e9f0169fc2c5954aac3a (journey) and
43d9ec0aeaacfdcc817cafd3b6c8c5cd4a64115e (static shadow caching / higher camera frame budget).
The main journey checks passed in run 46237423660.
Latest run 46237523753 is success; 52 local tests, CSS and build checks passed.
Merged after Bryant authorized rollout; deployment blocked by missing Cloudflare authentication here.
See Current checkpoint for merge evidence and the next action. No SQL, auth, dependency, or private progress/service-data changes.

## Safe update and deployment workflow

From the Path-Standalone project folder on Bryant's Mac, first inspect local changes:

```sh
git status
```

If there are unexpected or uncommitted changes, preserve and inspect them before switching.
Do not use a hard reset or discard work to make these commands succeed.

Production was last verified against the older design; main now includes the undeployed redesign. Once the worktree is safe:

```sh
git switch main
git pull --ff-only
npm ci
npm test
npm run build
npm run deploy
```

If Cloudflare authentication is needed, use npx wrangler login on Bryant's Mac,
then retry deployment. Do not paste credentials into chat or store tokens in this document.
The same Cloudflare account and Worker name preserve the existing URL.

For future features: branch from updated main, make focused edits, preview with npm run dev,
run relevant checks, review the diff, commit/push, and use a pull request. Merge and deploy
when authorized. Update this plan with the actual result, not just the intended result.
Ordinary UI changes do not require rerunning database setup SQL.

## Source map

| File | Responsibility |
| --- | --- |
| public/index.html | Application shell and navigation |
| public/style.css | Theme, responsive layouts, city map, and overlay styling |
| public/app.js | Routing, timer UI, sync queue, public GitHub loading, city lifecycle |
| public/appearance.mjs | System/light/dark appearance and device-local preference |
| public/connections.mjs | Optional browser Google OAuth, calendar/mail reads, and connection UI |
| public/study-timer.mjs | Timer lifecycle, elapsed time, midnight splitting |
| public/weekly-overview.mjs | Week boundaries, totals, and motivational prompts |
| public/overview.mjs | Weekly Summary view and city view entry |
| public/city-tour.mjs | Page-scroll position, reversible camera interpolation, and stable scene keys |
| public/city-journey.mjs | Chapter/collection model and native page-scroll presentation |
| public/city-model.mjs | Data-to-building/island mapping and map UI markup |
| public/github-projects.mjs | Public repository matching, README fetch/cache/parser, suggestions |
| public/project-inspector.mjs | Project island information, sources, and status labels |
| src/city.js | WebGL/SVG scene, camera, picking, beacons, labels, resource cleanup |
| src/auth.js | Supabase sign-in, session handling, and sign-out |
| worker/index.mjs | Authenticated progress API and Supabase adapter |
| worker/progress.mjs | Shared state validation and field-level operation merging |
| scripts/build.mjs | Copies public assets and bundles auth.js and city.js into dist |
| supabase/001_path.sql | Original database schema, RLS, and invitation allowlist |
| tests/ | Timer, model, README, sync, Worker, and actual Postgres/RLS tests |
| .github/workflows/ci.yml | Automatic checks; no deployment |
| wrangler.jsonc | Existing Worker identity and Supabase public configuration |
| AGENTS.md | Instructions for future coding agents to maintain this handoff |
| .continue/rules/path-maintenance.md | Continue's always-applied project rules |

Edit source files, not generated dist files. Keep package-lock.json with dependency changes.
Never commit credentials, private tokens, database passwords, or private progress backups.

## Keep this document current

For each meaningful change, revise the checkpoint and unfinished tasks, and record:
1. What changed and why.
2. Which files/components changed.
3. What was actually checked and any limitations.
4. Whether the work is local, committed, in a PR, merged, deployed, or live-verified.
5. The next useful action and any blocker.

Keep this an actionable handoff rather than an unbounded chat transcript.
