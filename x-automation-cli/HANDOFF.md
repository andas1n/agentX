# X Automation CLI Handoff

## What This Is

This folder contains a TypeScript/Node.js rebuild of the recovered MKT X automation app behavior, using the updated `CODEX_BRIEF.md` as the main reverse-engineering source.

## Current State

- Builds successfully with `npm run build`
- Can bootstrap jobs into SQLite with `node dist/index.js bootstrap --config config.example.json`
- Includes these main modules:
  - DM
  - seeding/posting
  - interaction
  - scan
  - community
  - change-info
  - change-security
- Includes:
  - SQLite persistence
  - worker-thread job execution
  - persistent Chrome profiles per account
  - proxy rotation manager
  - captcha provider integration
  - CSV export for scan results

## Important Files

- `src/index.ts` - CLI entrypoint
- `src/queue/JobQueue.ts` - scheduler and worker dispatch
- `src/queue/threadWorker.ts` - worker-thread runner
- `src/queue/worker.ts` - per-job execution
- `src/browser/manager.ts` - persistent Playwright Chrome session setup
- `src/modules/` - all module implementations
- `src/captcha/` - captcha provider and solve logic
- `src/proxy/` - proxy provider logic
- `src/db/schema.sql` - SQLite schema
- `config.example.json` - starter config

## What Has Been Implemented

- recovered X endpoints/selectors/constants scaffold
- login flow with cookie/token restore and password fallback
- hCaptcha/TikTok/reCAPTCHA/Cloudflare-style captcha detection paths
- scan support for:
  - followers
  - following
  - retweeters
  - keyword search
  - hashtag search
  - home timeline
  - community timeline
  - community members
- cursor-aware multi-page scan traversal
- interaction sourcing from search, home, followers, following, communities
- change-security support for username/email/password/session logout flows
- provider-aware proxy rotation request shapes

## What Still Needs Real Testing / Hardening

- live GitHub push from your own machine
- real X account end-to-end runs
- provider-specific captcha response quirks
- provider-specific proxy API quirks
- endpoint-specific pagination edge cases
- settings/security selectors on live X pages
- challenge/login edge cases like extra prompts and account locks

## Recommended Next Steps On Mac

1. Clone the repo and open `x-automation-cli`
2. Run:

```bash
npm install
cp config.example.json config.json
npm run build
```

3. Edit `config.json` with:
   - your Chrome path on macOS
   - test account credentials/cookies
   - optional proxy credentials
   - optional captcha provider key
4. Start with safe commands:

```bash
node dist/index.js bootstrap --config config.json
node dist/index.js jobs --config config.json
```

5. Then run one small real job at a time, starting with `scan`

## Suggested OpenCode Prompt For Mac

Use this prompt in OpenCode on your Mac:

```text
Open `x-automation-cli/HANDOFF.md` first, then inspect the current codebase and continue from the documented state.

Context:
- This project is a TypeScript/Node.js rebuild of a recovered MKT X automation app.
- Treat `CODEX_BRIEF.md` in my workspace as the source of truth if present.
- The current implementation already includes worker-thread jobs, persistent Chrome profiles, scan/interaction/community flows, change-info/change-security modules, proxy rotation, captcha integration, and SQLite persistence.
- The main goal now is live hardening and parity improvements, not greenfield architecture.

What I want you to do:
1. Read `x-automation-cli/HANDOFF.md`
2. Audit the current repo state
3. Run install/build/test commands as needed
4. Fix real issues found during local execution
5. Prefer small, verifiable patches
6. Keep the repo runnable on macOS

Priority order:
1. make local build/run reliable on macOS
2. run a safe smoke test path
3. fix failures from real scan/login/captcha/proxy flows
4. improve parity with the recovered brief

When done, summarize:
- what you changed
- what you verified
- what still blocks full parity
```

## Git Status At Handoff

- The project was added under `x-automation-cli/` in repo `agentX`
- Local commit created on Windows: `abafc65` - `Add X automation CLI scaffold`
- Push to GitHub was blocked in this environment because remote auth could not complete interactively
