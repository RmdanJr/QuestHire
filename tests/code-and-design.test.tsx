import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RoomClient } from "@/app/campaign/room/RoomClient";
import { orderedTopics } from "@/lib/game/campaign";
import { answerQuestion, clickButton, makeCampaign, renderGame, saved, seed } from "./helpers";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
// Web Workers do not exist in jsdom, so run the real worker source in-process.
vi.mock("@/lib/code-runner/worker", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/code-runner/worker")>();
  const { runHarness: run } = await import("./run-harness");
  return { ...actual, runInWorker: async (source: string, fn: string, tests: Parameters<typeof run>[2]) => run(source, fn, tests) };
});

const SOLUTIONS = [
  "function twoSum(n,t){const m=new Map();for(let i=0;i<n.length;i++){if(m.has(t-n[i]))return [m.get(t-n[i]),i];m.set(n[i],i);}}",
  "function isValid(s){const st=[];const p={')':'(',']':'[','}':'{'};for(const c of s){if(p[c]){if(st.pop()!==p[c])return false;}else st.push(c);}return st.length===0;}",
  "function maxProfit(p){let lo=Infinity,best=0;for(const x of p){lo=Math.min(lo,x);best=Math.max(best,x-lo);}return best;}",
];

function clearUpTo(type: "algorithmic" | "system-design", openId: string) {
  const c = makeCampaign(type);
  const order = orderedTopics(c).map((t) => t.id);
  seed({ ...c, topics: c.topics.map((t) => (order.indexOf(t.id) < order.indexOf(openId) ? { ...t, stage: "cleared" as const } : t)) });
}

beforeEach(() => seed(null));

describe("code duel room", () => {
  it("reports compile errors and failing tests, offers hints, then clears after solving and defending", async () => {
    const user = userEvent.setup();
    const c = makeCampaign("algorithmic");
    const target = "algo-duel";
    const order = orderedTopics(c).map((t) => t.id);
    clearUpTo("algorithmic", target);
    // The duel may not be last in the plan; clear every other room first.
    seed({ ...c, topics: c.topics.map((t) => (t.id === target ? t : { ...t, stage: "cleared" as const })) });
    expect(order).toContain(target);

    renderGame(<RoomClient />);
    await screen.findByText(/Code duel: Two Sum/);
    await user.click(screen.getByRole("button", { name: /read the archivist's scrolls/i }));
    expect(screen.getByText("Edge cases")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /hide the archivist's scrolls/i }));

    // starter fails
    await user.click(screen.getByRole("button", { name: "Run tests" }));
    expect(await screen.findByText(/0 of 4 tests passed/)).toBeInTheDocument();
    expect(screen.getAllByText(/Hidden test/)).toHaveLength(2);
    await user.click(screen.getByRole("button", { name: /ask the archivist for a hint/i }));
    expect(screen.getByText(/Keep a map/)).toBeInTheDocument();

    const editor = screen.getByLabelText(/your javascript/i);
    fireEvent.change(editor, { target: { value: "function twoSum( {" } });
    await user.click(screen.getByRole("button", { name: "Run tests" }));
    expect(await screen.findByText(/Error:/)).toBeInTheDocument();

    for (let i = 0; i < 3; i++) {
      fireEvent.change(screen.getByLabelText(/your javascript/i), { target: { value: SOLUTIONS[i] } });
      await user.click(screen.getByRole("button", { name: "Run tests" }));
      expect(await screen.findByText(/4 of 4 tests passed|6 of 6 tests passed/)).toBeInTheDocument();
      if (i < 2) {
        expect(screen.getByText(/The skeleton crumbles/)).toBeInTheDocument();
        await user.click(screen.getByRole("button", { name: new RegExp(["Valid Parentheses", "Best Time to Trade"][i]) }));
      }
    }
    expect(screen.getByText(/Every problem solved/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Continue" }));

    // Defend: fail once (restarts), then win.
    await screen.findByText("Defend your solution");
    for (let i = 0; i < 2; i++) {
      await answerQuestion(user, false);
      await clickButton(user, i === 1 ? /see the outcome/i : /next question/i);
    }
    await clickButton(user, /retreat and retry/i);
    for (let i = 0; i < 4; i++) {
      await answerQuestion(user, true);
      await clickButton(user, i === 3 ? /see the outcome/i : /next question/i);
    }
    await clickButton(user, /claim the room/i);
    expect(await screen.findByText("Room cleared")).toBeInTheDocument();
    expect(saved().topics.find((t) => t.id === target)).toMatchObject({ stage: "cleared", mastery: 100 });
  });
});

describe("design studio room", () => {
  const strong = {
    requirements: "We create and read pastes, with expiry (ttl). It is read-heavy, and we want low latency and high availability.",
    estimates: "About 10 million reads, roughly 100 per second. Storage is a few TB per year. Ratio of reads to writes is 10:1.",
    components: "A load balancer in front of API servers. Generate a short id with base62 hash. Store text in S3 blob storage and metadata in a SQL database.",
    scale: "Use a cache like Redis for hot pastes, replica and shard the metadata, run a background cleanup job for expiry. Trade-off: consistency vs cost.",
  };

  function setup() {
    const c = makeCampaign("system-design");
    seed({ ...c, topics: c.topics.map((t) => (t.id === "sd-studio" ? t : { ...t, stage: "cleared" as const })) });
  }

  it("grades each stage on the rubric, blocks weak answers and clears the room", async () => {
    const user = userEvent.setup();
    setup();
    renderGame(<RoomClient />);
    await screen.findByText(/Design Studio: A paste-sharing service/);
    expect(screen.getByRole("button", { name: "Submit stage" })).toBeDisabled();
    expect(screen.getByRole("link", { name: /System Design Primer/ })).toHaveAttribute("href", expect.stringContaining("donnemartin"));
    expect(screen.getByText(/CC BY 4.0/, { selector: "p" })).toBeInTheDocument();

    const answer = screen.getByLabelText(/your answer for requirements/i);
    await user.type(answer, "I would just build it and see what happens okay.");
    await user.click(screen.getByRole("button", { name: "Submit stage" }));
    expect(await screen.findByText(/Not enough yet/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /next stage/i })).not.toBeInTheDocument();

    for (const [i, text] of Object.values(strong).entries()) {
      const box = screen.getByLabelText(/your answer for/i);
      fireEvent.change(box, { target: { value: text } });
      await user.click(screen.getByRole("button", { name: "Submit stage" }));
      expect(await screen.findByText(/Stage cleared/)).toBeInTheDocument();
      await user.click(screen.getByRole("button", { name: i === 3 ? /finish the design/i : /next stage/i }));
    }
    expect(screen.getByText("Design complete")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByText("Room cleared")).toBeInTheDocument();
    expect(saved().topics.find((t) => t.id === "sd-studio")!.stage).toBe("cleared");
  });

  it("switches scenarios, shows an AI critique when available and degrades when not", async () => {
    const user = userEvent.setup();
    setup();
    const critique = { score: 8, strengths: ["Clear"], gaps: ["No cache"], followUp: "What if reads spike?" };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, json: async () => ({ critique }) })
      .mockResolvedValueOnce({ ok: false, status: 503, json: async () => ({ fallback: true }) })
      .mockRejectedValueOnce(new Error("offline"));
    vi.stubGlobal("fetch", fetchMock);
    renderGame(<RoomClient />);
    await screen.findByRole("heading", { name: /^Design Studio:/ });
    await user.selectOptions(screen.getByLabelText(/choose a scenario/i), "crawler");
    expect(screen.getByText(/Design a crawler that discovers/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/your answer for/i), { target: { value: "Respect robots.txt, dedup URLs, recrawl for freshness." } });

    await user.click(screen.getByRole("button", { name: /ask the archivist/i }));
    expect(await screen.findByText("Archivist score: 8 of 10")).toBeInTheDocument();
    expect(screen.getByText(/What if reads spike/)).toBeInTheDocument();
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({ problem: "A web crawler", stage: "Requirements" });

    await user.click(screen.getByRole("button", { name: /ask the archivist/i }));
    expect(await screen.findByText(/not available right now/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /ask the archivist/i }));
    await waitFor(() => expect(screen.getByText(/could not be reached/)).toBeInTheDocument());
    vi.unstubAllGlobals();
  });
});
