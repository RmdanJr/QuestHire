import { describe, expect, it } from "vitest";
import {
  findInstanceArgs,
  healthUrl,
  parseAction,
  parseInstance,
  powerArgs,
  waitArgs,
} from "../.kiro/skills/judge0-ops/scripts/lib/power.mjs";

describe("judge0 power helpers", () => {
  it("accepts only start, stop and status", () => {
    expect(parseAction(["start"])).toBe("start");
    expect(parseAction(["stop"])).toBe("stop");
    expect(parseAction(["status"])).toBe("status");
    expect(parseAction(["terminate"])).toBeNull();
    expect(parseAction([])).toBeNull();
  });

  it("finds the instance by its Name tag and skips terminated ones", () => {
    const args = findInstanceArgs("us-east-1");
    expect(args).toContain("Name=tag:Name,Values=questhire-judge0");
    expect(args.join(" ")).not.toContain("terminated");
  });

  it("parses the first instance line", () => {
    expect(parseInstance("i-0abc\tstopped\r\n")).toEqual({ id: "i-0abc", state: "stopped" });
    expect(parseInstance("\n")).toBeNull();
    expect(parseInstance("None")).toBeNull();
    expect(parseInstance(undefined)).toBeNull();
  });

  it("builds start, stop and wait commands and never terminate", () => {
    expect(powerArgs("start", "i-1", "us-east-1").slice(0, 2)).toEqual(["ec2", "start-instances"]);
    expect(powerArgs("stop", "i-1", "us-east-1").slice(0, 2)).toEqual(["ec2", "stop-instances"]);
    expect(() => powerArgs("status", "i-1", "us-east-1")).toThrow();
    expect(waitArgs("start", "i-1", "us-east-1")).toContain("instance-running");
    expect(waitArgs("stop", "i-1", "us-east-1")).toContain("instance-stopped");
  });

  it("builds the health URL without a double slash", () => {
    expect(healthUrl("https://x.cloudfront.net/")).toBe("https://x.cloudfront.net/system_info");
    expect(healthUrl("https://x.cloudfront.net")).toBe("https://x.cloudfront.net/system_info");
    expect(healthUrl("")).toBeNull();
    expect(healthUrl(undefined)).toBeNull();
  });
});
