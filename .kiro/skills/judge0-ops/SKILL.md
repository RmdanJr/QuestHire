---
name: judge0-ops
description: Start, stop or check the Judge0 CE EC2 instance behind CloudFront (Task 10). Use before testing server-side code runs, or when the app reports Judge0 unreachable.
license: MIT
compatibility: Node 22+, AWS CLI v2 signed in as IAM user hassan (never root), run from the repo root
---

# Judge0 ops

The Judge0 instance stops itself after 30 minutes without submissions, so start it before you need it.

## Commands
| Command | What it does |
|---|---|
| `npm run judge0:status` | Prints the instance id and state |
| `npm run judge0:start` | Starts the instance, waits until running, then waits for `JUDGE0_URL/system_info` to answer when `JUDGE0_URL` and `JUDGE0_TOKEN` are set in `.env` |
| `npm run judge0:stop` | Stops the instance (never terminates) |

The script finds the instance by tag `Name=questhire-judge0` (override with `JUDGE0_INSTANCE_ID`). It never prints the token.

## Token
The Judge0 `X-Auth-Token` is in SSM Parameter Store as the SecureString `/questhire/judge0/auth-token` (us-east-1). Put it in `.env` as `JUDGE0_TOKEN` (see `docs/judge0-ec2-plan.md`). Never commit it.

## How it works
- `scripts/lib/power.mjs` is pure (argument building and parsing) and tested in `tests/judge0-power.test.ts`.
- `scripts/judge0-power.mjs` runs the AWS CLI with `spawnSync` (no shell).
- On the instance, `judge0-idle-stop.timer` runs every 5 minutes; the threshold in minutes is in `/etc/judge0-idle-minutes`.

Resources, costs and rollback: `docs/judge0-ec2-plan.md`.
