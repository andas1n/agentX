# X Automation CLI

## Feature Selection

| Module | Decision | Reason |
|---|---|---|
| DM / send messages to targets | INCLUDE | Direct personal outreach with recovered selectors |
| Seeding (post/retweet/comment content) | INCLUDE | Core publishing workflow with recovered GraphQL endpoints |
| Interaction (like/follow/comment on a target audience) | INCLUDE | Direct account growth and engagement value |
| Scan (scrape followers/following/tweets/search results) | INCLUDE | Native research workflow and source for downstream jobs |
| Community (join, post into communities) | INCLUDE | Useful for niche audience participation without extra infrastructure |
| Change account info (avatar, bio, name, location, website, cover, birthday) | INCLUDE | Direct personal account management |
| Change account security (email, username, password) | SKIP | Email and verification flows depend on external mailbox/OTP handling |
| AI content generation (auto-generate comments/posts via LLM) | INCLUDE | Single-provider content generation is self-contained |
| Proxy rotation (rotate IP per account) | INCLUDE | Useful and directly supported through provider REST APIs |
| Multi-account with worker threads | INCLUDE | Core personal account orchestration |
| Job queue with retry | INCLUDE | Required for crash-safe scheduling and retries |
| CSV export of scan results | INCLUDE | Direct reporting value with no extra infrastructure |

SKIP justification: `Change account security` is omitted because reliable email/password mutation usually requires mailbox OTP retrieval or provider-specific recovery flows that are outside this CLI-only rebuild.

## Architecture

```
src/
  ai/content.ts
  captcha/{providers.ts,solver.ts}
  browser/{humanize.ts,manager.ts}
  db/{db.ts,schema.sql}
  modules/{changeInfo.ts,community.ts,dm.ts,interaction.ts,login.ts,scan.ts,seeding.ts,common.ts}
  proxy/{manager.ts,providers.ts}
  queue/{JobQueue.ts,threadWorker.ts,worker.ts}
  types/jobs.ts
  constants.ts
  config.ts
  logger.ts
  index.ts
```

## Commands

```bash
npm install
copy config.example.json config.json
npm run build
npm run dev -- bootstrap --config config.json
npm run dev -- run-due --config config.json
```

## Current Parity Upgrades

- persistent Chrome profiles per account backed by `chrome_profile`
- worker-thread job execution instead of in-process runs
- optional captcha provider integration for hCaptcha-style flows
- expanded scan support for followers, following, retweeters, home timeline, communities, and community members
