# Path dashboard agent instructions

Read PROJECT_PLAN.md at the start of work, then verify the relevant files and current repository state.
Treat that document as the project handoff, and reconcile stale statements with observed evidence.

The owner wants a living planning document across chats. After meaningful implementation,
testing, merging, deployment, or a change of direction, update PROJECT_PLAN.md:
- Explain what changed and why.
- Record actual validation and important limits.
- Distinguish local, committed, PR, merged, deployed, and live-verified states.
- Keep unresolved work and the next action visible.

Preserve the existing Cloudflare Worker name, Supabase auth configuration, RLS account isolation, and user progress.
The owner authorized self-service access for any provider-verified GitHub identity.
Apply supabase/002_open_github_signup.sql after 001 for existing deployments; do not restore
the invitation gate or disable RLS. Edit sources rather than generated dist output. Ordinary interface
changes do not require rerunning SQL. Keep secrets and private progress data out of documents.

Read package.json for the current commands, and report checks truthfully.
Public GitHub repositories only are authorized for project insights at this checkpoint.
For local Continue-specific guidance, also read .continue/rules/path-maintenance.md.
