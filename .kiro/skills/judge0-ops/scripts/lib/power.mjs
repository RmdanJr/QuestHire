// Pure helpers for judge0-power.mjs: argument parsing and AWS CLI argument lists.
// No I/O here, so everything is unit tested in tests/judge0-power.test.ts.

export const ACTIONS = ["start", "stop", "status"];
export const NAME_TAG = "questhire-judge0";

/** Returns the action from argv, or null if it is missing or unknown. */
export function parseAction(argv) {
  const action = argv[0];
  return ACTIONS.includes(action) ? action : null;
}

/** `aws ec2 describe-instances` args that find the instance id and state by its Name tag. */
export function findInstanceArgs(region) {
  return [
    "ec2", "describe-instances", "--region", region,
    "--filters", `Name=tag:Name,Values=${NAME_TAG}`,
    "Name=instance-state-name,Values=pending,running,stopping,stopped",
    "--query", "Reservations[].Instances[].[InstanceId,State.Name]",
    "--output", "text",
  ];
}

/** Parses `InstanceId<TAB>state` lines; returns the first instance or null. */
export function parseInstance(text) {
  const line = String(text ?? "").split(/\r?\n/).find((l) => l.trim().length > 0);
  if (!line) return null;
  const [id, state] = line.trim().split(/\s+/);
  return id?.startsWith("i-") ? { id, state: state ?? "unknown" } : null;
}

/** AWS CLI args for start/stop/wait on one instance. */
export function powerArgs(action, id, region) {
  const verb = { start: "start-instances", stop: "stop-instances" }[action];
  if (!verb) throw new Error(`No power verb for ${action}`);
  return ["ec2", verb, "--region", region, "--instance-ids", id, "--output", "text"];
}

export function waitArgs(action, id, region) {
  const waiter = action === "start" ? "instance-running" : "instance-stopped";
  return ["ec2", "wait", waiter, "--region", region, "--instance-ids", id];
}

/** The Judge0 health URL, or null when JUDGE0_URL is not set. */
export function healthUrl(baseUrl) {
  if (!baseUrl) return null;
  return `${String(baseUrl).replace(/\/+$/, "")}/system_info`;
}
