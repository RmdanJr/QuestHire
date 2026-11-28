import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Art } from "@/components/art/Art";
import { SceneBackground } from "@/components/art/SceneBackground";
import { SoundProvider, useSound } from "@/components/sound/SoundProvider";
import { SoundToggle } from "@/components/sound/SoundToggle";
import { allArt, artInfo, costumeFor, guardianArt } from "@/lib/art";
import { INTERVIEW_TYPES } from "@/lib/game/types";
import { loadSoundPref, saveSoundPref, SOUND_PREF_KEY, soundFile } from "@/lib/sound";

vi.mock("@/lib/art/ready.json", () => ({
  default: {
    assets: [
      { id: "archivist", file: "/art/archivist.webp", width: 768, height: 1024 },
      { id: "bg-map", file: "/art/bg-map.webp", width: 1280, height: 720 },
    ],
  },
}));

describe("art lookup", () => {
  it("returns promoted files and placeholders for the rest", () => {
    expect(artInfo("archivist")).toMatchObject({ src: "/art/archivist.webp", width: 768, kind: "portrait" });
    expect(artInfo("boss-door")).toMatchObject({ src: null, width: 768, height: 1152 });
    expect(artInfo("relic")).toMatchObject({ src: null, width: 256, height: 256 });
    expect(artInfo("nope")).toBeNull();
    expect(allArt().length).toBeGreaterThanOrEqual(26);
  });

  it("has a guardian for every interview type", () => {
    for (const type of INTERVIEW_TYPES) expect(artInfo(guardianArt(type))).not.toBeNull();
  });

  it.each([
    ["Engineering Manager", "costume-manager"],
    ["Staff Software Engineer", "costume-manager"],
    ["Data Scientist", "costume-data"],
    ["ML Engineer", "costume-data"],
    ["Frontend Developer", "costume-frontend"],
    ["UX Designer", "costume-frontend"],
    ["Backend Engineer", "costume-backend"],
    ["Software Engineer", "costume-backend"],
    ["Product Owner", "costume-generic"],
  ])("dresses a %s in %s", (role, costume) => {
    expect(costumeFor(role)).toBe(costume);
  });
});

describe("Art component", () => {
  it("renders a lazy, unoptimized image for promoted art", () => {
    render(<Art id="archivist" />);
    const img = screen.getByRole("img", { name: /Archivist/ });
    expect(img).toHaveAttribute("src", "/art/archivist.webp");
    expect(img).toHaveAttribute("loading", "lazy");
  });

  it("sizes a wrapper with the given class so the image never overrides it", () => {
    render(<Art id="archivist" className="w-16 float-right" />);
    const img = screen.getByRole("img", { name: /Archivist/ });
    expect(img.parentElement).toHaveClass("w-16", "float-right");
    expect(img).not.toHaveClass("w-16");
    expect(img).toHaveClass("w-full");
  });

  it("can load eagerly and take a custom alt", () => {
    render(<Art id="archivist" eager alt="Guide" />);
    expect(screen.getByRole("img", { name: "Guide" })).toHaveAttribute("loading", "eager");
  });

  it("shows a labelled placeholder until art exists, hidden when decorative, nothing for unknown ids", () => {
    const { container } = render(<><Art id="boss-door" /><Art id="relic" alt="" /><Art id="nope" /></>);
    expect(screen.getByText(/carved door/)).toHaveClass("sr-only");
    expect(screen.queryByRole("img")).toBeNull();
    expect(container.querySelectorAll('[aria-hidden="true"]').length).toBeGreaterThanOrEqual(1);
  });

  it("renders scene backgrounds only when the file exists", () => {
    const { container } = render(<><SceneBackground id="bg-map" /><SceneBackground id="bg-boss" /></>);
    expect(container.querySelectorAll("[data-scene]")).toHaveLength(1);
    expect(container.querySelector("img")).toHaveAttribute("alt", "");
  });
});

describe("sound preference", () => {
  it("is off by default and remembers the choice", () => {
    const data = new Map<string, string>();
    const store = { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
    expect(loadSoundPref(store)).toBe(false);
    saveSoundPref(store, true);
    expect(data.get(SOUND_PREF_KEY)).toBe("on");
    expect(loadSoundPref(store)).toBe(true);
  });

  it("survives blocked storage and knows every file", () => {
    const blocked = { getItem: () => { throw new Error("x"); }, setItem: () => { throw new Error("x"); } };
    expect(loadSoundPref(blocked)).toBe(false);
    expect(() => saveSoundPref(blocked, true)).not.toThrow();
    expect(soundFile("ambient")).toBe("/sound/ambient.mp3");
    expect(() => soundFile("nope" as never)).toThrow("Unknown sound");
  });
});

describe("SoundProvider and toggle", () => {
  const created: { src: string; loop: boolean; volume: number; play: ReturnType<typeof vi.fn>; pause: ReturnType<typeof vi.fn> }[] = [];

  beforeEach(() => {
    created.length = 0;
    window.localStorage.clear();
    class FakeAudio {
      loop = false;
      volume = 1;
      play = vi.fn(() => Promise.reject(new Error("autoplay blocked")));
      pause = vi.fn();
      constructor(public src: string) {
        created.push(this);
      }
    }
    vi.stubGlobal("Audio", FakeAudio);
  });
  afterEach(() => vi.unstubAllGlobals());

  function Player() {
    const { play } = useSound();
    return <button type="button" onClick={() => play("correct")}>ding</button>;
  }

  it("plays nothing while off, starts the ambient loop when turned on and stops it when off", async () => {
    const user = userEvent.setup();
    render(<SoundProvider><SoundToggle /><Player /></SoundProvider>);
    const toggle = screen.getByRole("button", { name: /sound off/i });
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    await user.click(screen.getByRole("button", { name: "ding" }));
    expect(created).toHaveLength(0);

    await user.click(toggle);
    expect(screen.getByRole("button", { name: /sound on/i })).toHaveAttribute("aria-pressed", "true");
    expect(window.localStorage.getItem(SOUND_PREF_KEY)).toBe("on");
    const ambient = created[0];
    expect(ambient).toMatchObject({ src: "/sound/ambient.mp3", loop: true, volume: 0.25 });
    expect(ambient.play).toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "ding" }));
    expect(created[1].src).toBe("/sound/correct.mp3");

    Object.defineProperty(document, "hidden", { configurable: true, value: true });
    document.dispatchEvent(new Event("visibilitychange"));
    expect(ambient.pause).toHaveBeenCalled();
    Object.defineProperty(document, "hidden", { configurable: true, value: false });
    document.dispatchEvent(new Event("visibilitychange"));
    expect(ambient.play).toHaveBeenCalledTimes(2);

    await user.click(screen.getByRole("button", { name: /sound on/i }));
    expect(ambient.pause).toHaveBeenCalledTimes(2);
  });

  it("restores a saved choice and copes with play() throwing", async () => {
    window.localStorage.setItem(SOUND_PREF_KEY, "on");
    class ThrowingAudio {
      loop = false;
      volume = 1;
      pause = vi.fn();
      play() { throw new Error("not implemented"); }
    }
    vi.stubGlobal("Audio", ThrowingAudio);
    render(<SoundProvider><SoundToggle /></SoundProvider>);
    expect(await screen.findByRole("button", { name: /sound on/i })).toBeInTheDocument();
  });

  it("works without a provider as a silent default", () => {
    function Bare() {
      const { enabled, play, setEnabled } = useSound();
      play("wrong");
      setEnabled(true);
      return <p>{enabled ? "on" : "off"}</p>;
    }
    render(<Bare />);
    expect(screen.getByText("off")).toBeInTheDocument();
  });
});
