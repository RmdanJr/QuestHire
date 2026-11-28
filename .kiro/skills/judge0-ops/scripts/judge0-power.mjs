// Start, stop or show the Judge0 EC2 instance (Task 10).
// Usage: npm run judge0:start | judge0:stop | judge0:status
// Needs the AWS CLI signed in as an IAM user (not root). Finds the instance by its Name tag,
// or uses JUDGE0_INSTANCE_ID. After a start it waits for JUDGE0_URL/system_info (with
// JUDGE0_TOKEN) to answer, when those are set in .env. The token is never printed.
import { spawnSync } from "node:child_process";
import {
  findInstanceArgs,
  healthUrl,
  parseAction,
  parseInstance,
  powerArgs,
  waitArgs,
} from "./lib/power.mjs";

const region = process.env.JUDGE0_AWS_REGION || "us-east-1";

function aws(args) {
  const r = spawnSync("aws", args, { encoding: "utf8" });
  if (r.status !== 0) {
    throw new Error(`aws ${args.slice(0, 2).join(" ")} failed: ${(r.stderr || r.error?.message || "").trim()}`);
  }
  return r.stdout;
}

async function waitForHealth(url, token, timeoutMs = 600_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(url, { headers: token ? { "X-Auth-Token": token } : {} });
      if (res.ok) return true;
      console.log(`Judge0 answered ${res.status}, waiting...`);
    } catch {
      console.log("Judge0 not reachable yet, waiting...");
    }
    await new Promise((r) => setTimeout(r, 10_000));
  }
  return false;
}

async function main() {
  const action = parseAction(process.argv.slice(2));
  if (!action) {
    console.error("Usage: judge0-power.mjs start|stop|status");
    return 2;
  }
  const found = process.env.JUDGE0_INSTANCE_ID
    ? { id: process.env.JUDGE0_INSTANCE_ID, state: "unknown" }
    : parseInstance(aws(findInstanceArgs(region)));
  if (!found) {
    console.error("No Judge0 instance found (tag Name=questhire-judge0).");
    return 1;
  }
  console.log(`Instance ${found.id}: ${found.state}`);
  if (action === "status") return 0;

  aws(powerArgs(action, found.id, region));
  console.log(`Waiting for ${action === "start" ? "running" : "stopped"}...`);
  aws(waitArgs(action, found.id, region));
  console.log(`Instance ${found.id} is ${action === "start" ? "running" : "stopped"}.`);

  const url = action === "start" ? healthUrl(process.env.JUDGE0_URL) : null;
  if (url) {
    console.log("Waiting for Judge0 /system_info (containers take 1-2 minutes)...");
    if (!(await waitForHealth(url, process.env.JUDGE0_TOKEN))) {
      console.error("Judge0 did not answer within 10 minutes.");
      return 1;
    }
    console.log("Judge0 is up. It stops itself after 30 idle minutes.");
  }
  return 0;
}

main().then(
  (code) => process.exit(code),
  (err) => {
    console.error(err.message);
    process.exit(1);
  },
);
