# Task 10 plan: Judge0 CE on EC2

Status: **approved and built on Nov 28, 2026** (t3.medium, us-east-1). Sections 1 to 6 are the plan as approved. Section 7 records what was actually created, the test results and the rollback commands. The instance is left **stopped**.

## 1. Recommendation

| Decision | Choice |
|---|---|
| Judge0 | CE **v1.13.1** (2024-04-18), the latest release. Official images are x86-64 only. |
| OS | **Ubuntu 22.04 LTS (amd64)** with the kernel set to cgroup v1 |
| Instance | **t3.medium** (2 vCPU, 4 GiB), standard credit mode. Move to t3.large (8 GiB) only if the 4 GiB run shows memory pressure. |
| Disk | 30 GiB gp3, encrypted, delete on termination |
| Network | Default VPC, public subnet, one Elastic IP, **no SSH, no key pair** |
| HTTPS | **CloudFront** (free `*.cloudfront.net` certificate) in front, origin = EC2 on HTTP port 80, port 80 open only to the CloudFront origin-facing prefix list |
| Auth | Judge0 `AUTHN_TOKEN` (header `X-Auth-Token`, which `src/lib/code-runner/judge0.ts` already sends). Token kept server-side only. |
| Admin access | SSM Session Manager through an instance profile |
| Idle | Instance stops itself after 30 minutes without submissions. Start it with an `aws ec2 start-instances` script. |

Estimated cost: **about $8 per month at 40 hours of use, about $36 per month running 24/7** (details in section 3). The current $10/month budget covers the 40-hour pattern but not 24/7.

## 2. Verified facts

### (a) Judge0 release and cgroups
- v1.13.1 is the newest release. It fixes CVE-2024-28185, CVE-2024-28189 and CVE-2024-29021, so do not use anything older. Its notes recommend Ubuntu 22.04 and adding `systemd.unified_cgroup_hierarchy=0` to `GRUB_CMDLINE_LINUX`, then `update-grub` and a reboot. Source: https://github.com/judge0/judge0/releases/tag/v1.13.1
- Judge0's sandbox (isolate) fails on cgroup v2 hosts, which are the default on Ubuntu 22.04+, Fedora 36+ and Amazon Linux 2023. Native v2 support is not released; the open issue links untested pull requests. Source: https://github.com/judge0/judge0/issues/543
- So Amazon Linux 2023 is ruled out. Amazon Linux 2 is end of life, so it is also ruled out. Ubuntu 24.04 is not the documented target. Ubuntu 22.04 plus the GRUB change is the only documented path.
- Ubuntu cloud images also carry `/etc/default/grub.d/*.cfg` overrides. Put the setting in a new file `/etc/default/grub.d/99-judge0-cgroupv1.cfg` as `GRUB_CMDLINE_LINUX="$GRUB_CMDLINE_LINUX systemd.unified_cgroup_hierarchy=0"`, run `update-grub`, reboot, then confirm with `stat -fc %T /sys/fs/cgroup`. It must print `tmpfs` (v1), not `cgroup2fs`. I could not test this on a real instance, so step 6 includes the check.
- Arm (t4g): not used. Only community arm64 forks exist, for example https://github.com/AnisBoubaker/judge0-arm64. Not worth the risk.
- Existing resource: the SSM parameter `/aws/service/canonical/ubuntu/server/22.04/stable/current/amd64/hvm/ebs-gp2/ami-id` resolves in us-east-1 (current value `ami-0a05aade45bada4cf`). Resolve it again at creation time.
- Judge0 conf has `AUTHN_HEADER` and `AUTHN_TOKEN` (default header `X-Auth-Token`). Source: https://raw.githubusercontent.com/judge0/judge0/v1.13.1/judge0.conf

### (b) Prices, us-east-1, Linux on-demand
Hourly rates come from third-party aggregators that match each other (https://www.economize.cloud/resources/aws/pricing/ec2/t3.medium/, https://hub.turnkeylinux.org/amazon/sizes/help/, https://calculator.holori.com/aws/ec2/t3.large). I did not load AWS's own pricing page (https://aws.amazon.com/ec2/pricing/on-demand/). Re-check before approval. The gp3 rate of $0.08 per GB-month is the published list price from memory and is not re-verified.

| Item | Rate | 24/7 (730 h) | 40 h/month |
|---|---|---|---|
| t3.medium | $0.0416/h | $30.37 | $1.66 |
| t3.large | $0.0832/h | $60.74 | $3.33 |
| gp3 30 GiB | $0.08 per GB-month | $2.40 | $2.40 (billed while stopped) |
| Public IPv4 / Elastic IP | $0.005/h, attached or not | $3.65 | $3.65 (Elastic IP is billed while the instance is stopped) |
| CloudFront Free plan | $0 under 1M requests per month; free tier is also 1 TB and 10M requests | $0 | $0 |
| SSM, IAM, security group, prefix list | $0 | $0 | $0 |

IPv4 charge source: https://aws.amazon.com/blogs/aws/new-aws-public-ipv4-address-charge-public-ip-insights/. CloudFront: https://aws.amazon.com/cloudfront/pricing/ and https://aws.amazon.com/blogs/security/introducing-aws-waf-simplified-pricing/.

Monthly totals (instance + disk + IP):

| Setup | 24/7 | 40 h/month, stopped when idle |
|---|---|---|
| t3.medium (recommended) | **about $36.4** | **about $7.7** |
| t3.large | about $66.8 | about $9.4 |

Notes:
- Without an Elastic IP, the IP is only billed while running (about $0.20 at 40 h), but the public DNS name changes on every start and the CloudFront origin would need updating. I chose the Elastic IP ($3.65) for a stable origin name.
- Data transfer out to the internet from EC2 goes only to CloudFront and is tiny for code-run payloads. Expect cents.
- Plan for roughly 40 hours for development and testing, then 24/7 only for the judging window (about one month, about $36).
- Not verified: Judge0's minimum RAM. t3.medium (4 GiB) is a judgment call for Judge0 server, worker, Postgres and Redis at low concurrency. I will check `free -m` under a test load before sizing up.

### (c) HTTPS and auth with no custom domain
Options compared:

| Option | Cost | Verdict |
|---|---|---|
| **CloudFront in front of EC2** (default `*.cloudfront.net` certificate) | $0 | **Chosen.** Real certificate, no domain, no extra IP, hides the origin. |
| ALB + ACM | about $16+/month plus ACM needs a domain | Rejected: cost, and no domain for the certificate. |
| Caddy + free hostname (sslip.io / nip.io) | $0 | Rejected: needs ports 80 and 443 open to the world, depends on a third-party DNS service and on Let's Encrypt rate limits, and the hostname changes with the IP. |

How it works:
- The distribution uses the Elastic IP's public DNS name (`ec2-<ip>.compute-1.amazonaws.com`) as a custom origin over HTTP on port 80. Viewer protocol: redirect HTTP to HTTPS.
- Cache policy `CachingDisabled`, origin request policy `AllViewerExceptHostHeader` (forwards `X-Auth-Token`), all HTTP methods allowed.
- Known limit: the CloudFront-to-EC2 hop is plain HTTP over AWS's network. Mitigations: the security group only accepts CloudFront's origin-facing prefix list, and Judge0 requires the token. A custom origin certificate would need a domain, so it is out of scope.
- CloudFront's default origin response timeout is 30 s. The app already uses `wait=true` with a 2 s CPU limit, so this is fine. If a longer run is ever needed, switch to polling.
- Token: 32 random bytes (hex), set as `AUTHN_TOKEN` in `judge0.conf` on the instance and as an Amplify environment variable (server-side only, never `NEXT_PUBLIC_`). The browser calls our route handler, never Judge0 directly. Env var names (`JUDGE0_URL`, `JUDGE0_TOKEN`) to confirm against `.env.example` when the code step starts.
- `ALLOW_IP` is not used (CloudFront IPs vary). Set `MAX_QUEUE_SIZE`, and keep the per-submission CPU, wall and memory caps low for rate limiting. Per-user rate limits are applied in our route handler.
- The pre-existing prefix list in this account is `pl-3b927c52` (`com.amazonaws.global.cloudfront.origin-facing`). The CLI did not show its entry count. It is documented to consume many security-group rule slots; check the group's rule quota at creation time (not verified here).

### (d) Security, IAM, idle
Security group `questhire-judge0-sg` in the default VPC:
- Inbound: TCP 80 from prefix list `pl-3b927c52` only. No SSH (22), no 2358, no 443, nothing from `0.0.0.0/0`.
- Outbound: allow all (needed for `docker pull`, apt, and SSM).
- Judge0's API port 2358 is mapped to host port 80 in compose (`80:2358`). Postgres and Redis stay on the internal compose network with no published ports.

Instance:
- IMDSv2 required (`HttpTokens=required`), hop limit 1 so containers cannot read the role credentials.
- Instance profile `questhire-judge0-ec2-role` with only the AWS managed policy `AmazonSSMManagedInstanceCore`. Nothing else.
- `instance-initiated-shutdown-behavior=stop`, termination protection off (easy rollback), standard credit specification so a CPU burst can never cause surplus-credit charges.
- Tags: `Project=QuestHire`, `Task=10`.

Stop when idle:
- A systemd timer on the instance runs every 5 minutes. If the newest row in Judge0's `submissions` table is older than 30 minutes and uptime is over 30 minutes, it runs `shutdown -h now`, which stops the instance (not terminates).
- Start: an `npm run judge0:start` helper (added in the build step) calling `aws ec2 start-instances` and waiting for `/system_info` to answer. Stop: `npm run judge0:stop`.
- Compose services must restart on boot. I will confirm `restart: always` in the v1.13.1 compose file.
- If Judge0 is unreachable, the app keeps using the browser Web Worker runner that exists today. No outage for players.
- Existing: budget `questhire-monthly` at $10 already exists. I will add a forecast alert at 80% if you agree.

Account state (read-only checks): signed in as IAM user `hassan` with `AdministratorAccess`, so every step below is permitted. Default VPC exists with six public subnets (one per AZ). No key pairs, no instances, no Elastic IPs, no CloudFront distributions, and only the default security group. No custom IAM roles (only service-linked ones).

## 3. Exact resources to create (all in us-east-1)

| # | Resource | Name / settings |
|---|---|---|
| 1 | IAM role + instance profile | `questhire-judge0-ec2-role`, trust: ec2.amazonaws.com, policy `AmazonSSMManagedInstanceCore` |
| 2 | Security group | `questhire-judge0-sg`, default VPC, inbound 80 from `pl-3b927c52` |
| 3 | EC2 instance | t3.medium, Ubuntu 22.04 amd64, 30 GiB gp3 encrypted, one default-VPC public subnet, no key pair, IMDSv2 required, standard credits, user data installs Docker and the cgroup v1 setting |
| 4 | Elastic IP | associated with the instance |
| 5 | CloudFront distribution | origin = Elastic IP public DNS, HTTP 80, CachingDisabled, AllViewerExceptHostHeader, redirect to HTTPS, Free plan |
| 6 | SSM-delivered files on the instance | Judge0 v1.13.1 compose and `judge0.conf` (token, random Redis and Postgres passwords), idle-stop timer |
| 7 | Budget alert (optional) | 80% forecast on `questhire-monthly` |

Not created: NAT gateway, load balancer, key pair, extra VPC, Route 53, ACM, S3.

## 4. Step list

1. Owner approves (section 6). Re-check the three hourly prices on AWS's pricing pages.
2. Create the role and instance profile (resource 1).
3. Create the security group (resource 2) and confirm the prefix list fits its rule quota.
4. Launch the instance (resource 3) with user data that installs Docker and Docker Compose, writes the grub.d file, runs `update-grub` and reboots.
5. Allocate and associate the Elastic IP (resource 4).
6. Open an SSM session. Check `stat -fc %T /sys/fs/cgroup` prints `tmpfs`. If it prints `cgroup2fs`, fix the grub file and reboot before going on.
7. Download `judge0-v1.13.1.zip`, generate the three secrets, edit `judge0.conf` (`AUTHN_TOKEN`, `REDIS_PASSWORD`, `POSTGRES_PASSWORD`, `MAX_QUEUE_SIZE`), map port `80:2358`, start `db redis` then the rest, per the release notes.
8. Test locally on the instance with `curl -H "X-Auth-Token: ..." localhost/system_info`, then run a Node 18 hello-world submission (language id 93) and a timeout case.
9. Install the idle-stop timer. Test it by lowering the threshold to 2 minutes once, then restore 30.
10. Create the CloudFront distribution (resource 5). Wait for deploy (several minutes). Test through HTTPS: with token returns 200, without token returns 401, direct hit to the Elastic IP from outside returns no response (security group blocks it).
11. Store the CloudFront URL and token as Amplify env vars. Do not commit them. Update `.env.example` with names only.
12. Build step (separate, later): `npm run judge0:start|stop` scripts, contract tests for run, compile error, timeout and memory limit, health check route, `/api/code/run` route using `CodeRunner`, with fallback to the Web Worker.
13. Stop the instance. Record the final cost estimate and resource IDs in `.kiro/steering/aws-and-deployment.md` (no account ID).

## 5. Rollback

Each step is reversible and nothing else depends on these resources:
1. Disable, wait, then delete the CloudFront distribution.
2. Terminate the instance (the root volume is deleted with it).
3. Release the Elastic IP (it bills until released).
4. Delete the security group, then the instance profile and role.
5. Remove the Amplify env vars. The app falls back to the browser runner with no code change.
6. Verify with read-only calls: `describe-instances`, `describe-addresses`, `describe-volumes`, `cloudfront list-distributions` all empty, and Cost Explorer shows no EC2 or IPv4 charge the next day.

Partial failure: if step 6 (cgroup check) cannot be made to work, terminate and do steps 3 to 5 above. Cost to that point is under $0.50.

## 6. Approval question for the owner

**May I create the resources listed in section 3 in us-east-1 (one t3.medium Ubuntu 22.04 instance with a 30 GiB gp3 disk and an Elastic IP, an SSM-only IAM role, a security group open only to CloudFront, and one free CloudFront distribution), at an estimated $8 per month while stopped when idle (about 40 hours of use) and about $36 per month if left running 24/7, and run it 24/7 only during the judging window?**

Answers I need: yes or no, t3.medium or t3.large, and whether to add the 80% budget alert.

## 7. As built (Nov 28, 2026)

### Prices re-checked before creating (AWS Price List API, us-east-1)
| Item | Rate | Matches plan |
|---|---|---|
| t3.medium Linux on-demand | $0.0416/h | yes |
| gp3 storage | $0.08 per GB-month | yes (checked right after creation) |
| Public IPv4, in use or idle | $0.005/h | yes (checked right after creation) |

The gp3 and IPv4 rates were confirmed just after the resources were created; the plan had them from AWS's IPv4 blog post and the list price. Both match.

### Resources (all tagged `Project=questhire`)
| # | Resource | Id / name | Notes |
|---|---|---|---|
| 1 | IAM role + instance profile | `questhire-judge0-ec2-role` | Trust `ec2.amazonaws.com`; only `AmazonSSMManagedInstanceCore` attached |
| 2 | Security group | `sg-0e0ee10e8c746bbce` (`questhire-judge0-sg`), rule `sgr-0b292e1b95870b4b3` | Inbound TCP 80 from `pl-3b927c52` only (52 entries). No SSH, nothing from `0.0.0.0/0`. Outbound all |
| 3 | EC2 instance | `i-0c1090e9bfd0a5cc3` (Name `questhire-judge0`) | t3.medium, AMI `ami-0a05aade45bada4cf` (Ubuntu 22.04 amd64), subnet `subnet-0ed1a0a24836bfa6f` (us-east-1a), 30 GiB gp3 encrypted, delete on termination, no key pair, IMDSv2 required with hop limit 1, standard credits, shutdown behaviour stop |
| 4 | Elastic IP | `eipalloc-033088432cfecf17a` (34.236.240.62), association `eipassoc-0b85ab84d57a066b1` | Origin name `ec2-34-236-240-62.compute-1.amazonaws.com` |
| 5 | CloudFront distribution | `E31HVM280TQK3E`, **https://d33mv1o1noue9g.cloudfront.net** | Origin HTTP 80, 30 s read timeout, `CachingDisabled`, `AllViewerExceptHostHeader`, redirect HTTP to HTTPS, PriceClass_100, all methods |
| 6 | Files on the instance | `/opt/judge0/judge0-v1.13.1/` | Official v1.13.1 compose and `judge0.conf` (`AUTHN_TOKEN`, random `REDIS_PASSWORD` and `POSTGRES_PASSWORD`, `MAX_QUEUE_SIZE=50`), port mapping `80:2358`, idle-stop timer |
| 7 | Budget alert | `questhire-monthly` | New notification: FORECASTED > 80%, email subscriber reused from the existing alerts |
| - | SSM parameter | `/questhire/judge0/auth-token` (SecureString, default `aws/ssm` key) | The Judge0 token. Not in section 3 of the plan; added because the owner asked for the token to be kept in Parameter Store. Standard tier, free |

Nothing else was created (no key pair, NAT, load balancer, Route 53, ACM or S3).

### Setup notes (things that differed from the plan)
- `judge0.conf` must be readable by uid 1000 (the `judge0` user inside the image). With `chmod 600` and root ownership, the server and workers silently fell back to `localhost` for Postgres and Redis. Fixed with `chown 1000:root judge0.conf` (mode stays 600).
- The `judge0/judge0:1.13.1` image is 14.2 GB and took about 15 minutes to pull. The disk is 57% used afterwards (17 of 29 GB).
- **Language ids:** CE 1.13.1 has JavaScript as **63 (Node.js 12.14.0)**, Python 3 as 71 (3.8.1), TypeScript as 74 (3.7.4). Id 93 (Node 18), used by `JUDGE0_JS_LANGUAGE_ID` in `src/lib/code-runner/judge0.ts`, **does not exist** on this server (422 "language with id 93 doesn't exist"). The harness must also avoid syntax newer than Node 12 (for example `??` and `?.`). Not changed yet; it needs a code change.
- With `base64_encoded=false`, Judge0 cannot return output containing non-UTF-8 bytes (GCC's curly quotes in compile errors). Use `base64_encoded=true` and decode.
- Default batch size limit is 20 submissions.

### Verification
- cgroup v1: `stat -fc %T /sys/fs/cgroup` prints `tmpfs`; `/proc/cmdline` contains `systemd.unified_cgroup_hierarchy=0`. Still `tmpfs` after a stop and start.
- Through CloudFront (`https://d33mv1o1noue9g.cloudfront.net`):

| Check | Result |
|---|---|
| `GET /system_info` with token | 200 |
| `GET /system_info` without token | 401 |
| `POST /submissions` without token | 401 |
| Plain `http://` | 301 to `https://` |
| Direct `http://34.236.240.62/` from outside | no answer (connection timed out; the security group drops it) |
| Python 3 (71) `print(sum([1,2,3]))` | Accepted, stdout `6`, 0.018 s |
| JavaScript (63) `console.log(...)` | Accepted, stdout `6`, 0.037 s |
| C++ (54) syntax error | Compilation Error, compile output returned |
| JS `while(true){}`, CPU limit 2 s | Time Limit Exceeded, 2.097 s |
| Python allocating 512 MB with `memory_limit` 64000 KB | Runtime Error (NZEC), process killed by the sandbox memory cgroup (kernel log "Memory cgroup out of memory ... cpuset=box-14") |

- Memory under load (t3.medium, 3.8 GB): idle about 920 MB used. During 60 concurrent CPU-bound Python submissions, used stayed at 920 to 945 MB, with 2.5 GB available and no host OOM. Container memory: workers 414 MB, server 210 MB, Postgres 45 MB, Redis 4 MB. **4 GiB is enough; no resize needed.**
- Throughput: 20 submissions sent as one batch (`wait=false`, then polling) all finished (Accepted) in 17 s. **20 or 40 parallel `wait=true` requests did not work:** each holds a server thread until its result is ready, the queue backs up, CloudFront returns 504 after its 30 s origin timeout, and many of those runs ended as Time Limit Exceeded because of CPU contention. 5 parallel `wait=true` requests were fine (all Accepted in 4 s). For more than a handful of concurrent players, the route handler should submit with `wait=false` and poll, and keep a per-user rate limit.
- Idle stop: with the threshold set to 2 minutes, the timer logged `idle 182s >= 120s ... shutting down` and EC2 reported `Client.InstanceInitiatedShutdown` (stopped, not terminated). Threshold restored to 30 minutes in `/etc/judge0-idle-minutes`.
- `npm run judge0:start` started the stopped instance and waited until `/system_info` answered (about 2 minutes, containers restart on their own via `restart: always`). `npm run judge0:stop` stopped it.

### Cost estimate (from the verified rates)
| Item | 40 h/month, stopped when idle | 24/7 |
|---|---|---|
| t3.medium | $1.66 | $30.37 |
| gp3 30 GiB (billed while stopped) | $2.40 | $2.40 |
| Elastic IP (billed while stopped) | $3.65 | $3.65 |
| CloudFront, SSM parameter, IAM, SG | $0 | $0 |
| **Total** | **about $7.71** | **about $36.42** |

Today's setup and testing ran the instance for about 1.5 hours (about $0.06 of compute).

### Using it
- Token: `aws ssm get-parameter --region us-east-1 --name /questhire/judge0/auth-token --with-decryption --query Parameter.Value --output text`. Never print it in shared logs.
- Local `.env` (gitignored): `JUDGE0_URL=https://d33mv1o1noue9g.cloudfront.net` and `JUDGE0_TOKEN=<value from the command above>`.
- Amplify (owner, console): set `JUDGE0_URL` and `JUDGE0_TOKEN` as **branch-level variables on `main`** (Hosting > Environment variables > Manage variables > override for branch `main`), never app-level, because app-level variables reach PR preview builds. `amplify.yml` now copies both names into `.env.production` for the SSR runtime.
- Start before use: `npm run judge0:start`. Check: `npm run judge0:status`. Stop: `npm run judge0:stop` (or let it stop itself after 30 idle minutes).

### Rollback (in this order)
```powershell
# 1. CloudFront: disable, wait, delete
$etag = aws cloudfront get-distribution-config --id E31HVM280TQK3E --query ETag --output text
aws cloudfront get-distribution-config --id E31HVM280TQK3E --query DistributionConfig > cf.json   # edit "Enabled": false
aws cloudfront update-distribution --id E31HVM280TQK3E --if-match $etag --distribution-config file://cf.json
aws cloudfront wait distribution-deployed --id E31HVM280TQK3E
$etag = aws cloudfront get-distribution --id E31HVM280TQK3E --query ETag --output text
aws cloudfront delete-distribution --id E31HVM280TQK3E --if-match $etag
# 2. Instance (root volume is deleted with it)
aws ec2 terminate-instances --region us-east-1 --instance-ids i-0c1090e9bfd0a5cc3
aws ec2 wait instance-terminated --region us-east-1 --instance-ids i-0c1090e9bfd0a5cc3
# 3. Elastic IP (bills until released)
aws ec2 release-address --region us-east-1 --allocation-id eipalloc-033088432cfecf17a
# 4. Security group, instance profile, role
aws ec2 delete-security-group --region us-east-1 --group-id sg-0e0ee10e8c746bbce
aws iam remove-role-from-instance-profile --instance-profile-name questhire-judge0-ec2-role --role-name questhire-judge0-ec2-role
aws iam delete-instance-profile --instance-profile-name questhire-judge0-ec2-role
aws iam detach-role-policy --role-name questhire-judge0-ec2-role --policy-arn arn:aws:iam::aws:policy/AmazonSSMManagedInstanceCore
aws iam delete-role --role-name questhire-judge0-ec2-role
# 5. Token parameter
aws ssm delete-parameter --region us-east-1 --name /questhire/judge0/auth-token
# 6. Budget alert (optional; get the account id from sts get-caller-identity)
aws budgets delete-notification --account-id <id> --budget-name questhire-monthly --notification NotificationType=FORECASTED,ComparisonOperator=GREATER_THAN,Threshold=80,ThresholdType=PERCENTAGE
# 7. Verify: all empty
aws ec2 describe-instances --region us-east-1 --filters Name=tag:Project,Values=questhire Name=instance-state-name,Values=pending,running,stopping,stopped
aws ec2 describe-addresses --region us-east-1
aws ec2 describe-volumes --region us-east-1 --filters Name=tag:Project,Values=questhire
aws cloudfront list-distributions --query DistributionList.Items[].Id
```
Then remove `JUDGE0_URL` and `JUDGE0_TOKEN` from Amplify and `.env`. The app falls back to the browser Web Worker runner.

### Token rotation (Nov 28, 2026)
- The token that appeared in two setup commands' Run Command history was replaced. The new value was generated on the instance (`openssl rand -hex 32`), written to `judge0.conf` and to the SSM parameter (now version 2) from the instance with `aws ssm put-parameter --overwrite`. The rotation command text contains no secret, so the SSM command history exposure is closed: the old token is dead.
- To let the instance write the parameter, an inline policy allowing only `ssm:PutParameter` on that one parameter was added to `questhire-judge0-ec2-role`, then removed. The role is back to `AmazonSSMManagedInstanceCore` only. The AWS CLI v2 was installed on the instance for this (it was not there before).
- Verified through CloudFront: the old token returns 401, the new token returns 200 on `/system_info`, and a Python 3 submission was accepted (201). Containers (`server`, `workers`) restarted cleanly.
- Local `.env` (gitignored) now has `JUDGE0_URL` and `JUDGE0_TOKEN`. Amplify branch `main` has `JUDGE0_URL` and `JUDGE0_TOKEN` as branch-level variables (app-level has neither). No deploy was triggered, so the next build on `main` picks them up.
- The instance was stopped afterwards.

### Open items for the owner
- A global rate limit (the current one is per server instance, see "In-app use" below) and Python in the UI.

### Client fixed to match the server (Nov 28, 2026)
`src/lib/code-runner/judge0.ts` now:
- uses JavaScript id 63 (Node 12.14) and Python id 71 (`buildPythonHarness`, selected with the `language` option); the JS harness avoids `??`, `?.`, spread calls and other post-Node-12 syntax (a test parses it with acorn at ES2019);
- sends source as base64 and decodes stdout, stderr, compile output and message (`base64_encoded=true`);
- submits with `wait=false`, then polls `GET /submissions/{token}` with doubling delays (250 ms up to 2 s), a 10 s limit per request and a 25 s overall limit, then throws "timed out waiting for the result" (callers fall back to the Web Worker runner);
- maps status ids: 3 Accepted (parse the result line), 5 time limit, 6 compile error (compile output), memory errors (`MemoryError`, "out of memory") to "Memory limit exceeded.", other ids to stderr, message or the status description.
The `CodeRunner` result types are unchanged. Live check through CloudFront with the real client: JS Two Sum passed 4/4 (3.3 s), a wrong JS answer failed with hidden details hidden, Python Valid Parentheses passed 6/6 (2.8 s), a JS syntax error returned the compile output, and `while(true){}` returned "Time limit exceeded." (5 s). The instance was stopped afterwards.

### In-app use (Dec 2026)
- `POST /api/code/run` (`src/app/api/code/run/route.ts`) takes `{ problemId, language, source }` (source up to 64 KB; the tests come from the problem bank on the server) and runs it with `runOnJudge0` using `JUDGE0_URL` and `JUDGE0_TOKEN` from the server env. The token is never returned or logged. Success: 200 with the usual run summary plus `runner: "judge0"`. Judge0 unset, unreachable, stopped, timed out, 401 or 5xx: 503 `{ unavailable: true, reason: "judge0" }`. Over the limit: 429 `{ unavailable: true, reason: "rate-limit" }`. Bad body or unknown problem: 400, oversize body: 413.
- Server limits are short (3 s per request, 6 s overall) so a stopped instance fails fast; the client gives up after 9 s. Error text from Judge0 is stripped of harness lines, because a harness line holds every test, hidden ones included.
- Rate limit: sliding window, 10 runs per minute per client IP (first `x-forwarded-for` entry), in memory (`src/lib/code-runner/rate-limit.ts`). It is per server instance, not global, and resets on restart. The header can be spoofed by a client that reaches the origin directly; the limit protects cost and the instance, not identity.
- `CodeDuel` calls `runCode` (`src/lib/code-runner/run.ts`): route first, then the browser Web Worker (2 s limit) on `unavailable`, any non-OK answer, network error or timeout. A small "Ran on" line shows which runner produced the result.
- The instance is normally stopped (cold start about 2 min, `npm run judge0:start`), so the Web Worker fallback is the common path in production. The app never starts the instance and its role has no EC2 permission.
- Live check: with the instance started, the dev server on `.env` ran Two Sum through the route and returned `runner: "judge0"`, 4 of 4 passed; the instance was stopped afterwards.
