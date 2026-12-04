---
name: Path maintenance
alwaysApply: true
---

# Project
Path is a personal SWE dashboard hosted on Cloudflare Workers.
Supabase handles GitHub sign-in and private progress storage.

# Explain and verify
- Explain changes in beginner-friendly language.
- Read relevant files before describing their behavior.
- Distinguish verified facts from assumptions.
- Make small, focused changes.
- Report which checks actually ran and their results.
- When asked only to explain, do not edit or run commands.

# Source files
- public/ contains the dashboard interface.
- src/auth.js handles browser authentication.
- worker/index.mjs handles authenticated progress API requests.
- worker/progress.mjs contains shared validation and merge logic.
- scripts/build.mjs produces dist/.
- Edit source files rather than generated files in dist/.

# Preserve the working application
- Preserve the Cloudflare Worker name path-dashboard.
- Preserve existing Supabase connection and login settings.
- Preserve user progress, authentication, RLS account isolation. Public GitHub signup is authorized via 002_open_github_signup.sql.
- Never rerun supabase/001_path.sql for an ordinary update.
- Propose database changes as separate migrations.
- Never expose credentials in responses or commits.

# Checks and publishing
- Read package.json for the current commands.
- npm run build builds; it does not deploy.
- npm run deploy builds and publishes; it does not run tests.
- Run relevant checks before proposing publication.
- Do not deploy, push, or change production data unless I ask.

# Planning and continuity
- Read PROJECT_PLAN.md before project work and verify its current checkpoint against the files.
- After meaningful changes, update PROJECT_PLAN.md with what changed, why, checks actually run,
  outstanding work, and whether the result is local, committed, merged, deployed, or live-verified.
- Do not mark deployment complete from a successful build or merge alone.
- Keep this handoff concise, current, and free of credentials or private progress data.
