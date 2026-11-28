import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Art } from "@/components/art/Art";
import { SceneBackground } from "@/components/art/SceneBackground";
import { SoundProvider, useSound } from "@/components/sound/SoundProvider";
import { allArt, artInfo, costumeFor, guardianArt } from "@/lib/art";
import { INTERVIEW_TYPES } from "@/lib/game/types";
import { soundFile } from "@/lib/sound";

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

describe("sound files", () => {
  it("knows every file and rejects unknown ids", () => {
    expect(soundFile("ambient")).toBe("/sound/ambient.mp3");
    expect(() => soundFile("nope" as never)).toThrow("Unknown sound");
  });
});

describe("SoundProvider", () => {
  type Fake = { src: string; loop: boolean; volume: number; play: ReturnType<typeof vi.fn>; pause: ReturnType<typeof vi.fn> };
  const created: Fake[] = [];

  function stubAudio(play: () => Promise<void>) {
    created.length = 0;
    class FakeAudio {
      loop = false;
      volume = 1;
      play = vi.fn(play);
      pause = vi.fn();
      constructor(public src: string) {
        created.push(this as unknown as Fake);
      }
    }
    vi.stubGlobal("Audio", FakeAudio);
  }
  afterEach(() => vi.unstubAllGlobals());

  function Player() {
    const { play } = useSound();
    return <button type="button" onClick={() => play("correct")}>ding</button>;
  }

  it("starts the ambient loop right away when the browser allows it and never pauses on tab switch", async () => {
    stubAudio(() => Promise.resolve());
    const user = userEvent.setup();
    const { unmount } = render(<SoundProvider><Player /></SoundProvider>);
    const ambient = created[0];
    expect(ambient).toMatchObject({ src: "/sound/ambient.mp3", loop: true, volume: 0.25 });
    expect(ambient.play).toHaveBeenCalledTimes(1);

    Object.defineProperty(document, "hidden", { configurable: true, value: true });
    document.dispatchEvent(new Event("visibilitychange"));
    expect(ambient.pause).not.toHaveBeenCalled();
    Object.defineProperty(document, "hidden", { configurable: true, value: false });

    await user.click(screen.getByRole("button", { name: "ding" }));
    expect(created[1]).toMatchObject({ src: "/sound/correct.mp3", volume: 0.6 });
    expect(created[1].play).toHaveBeenCalled();

    unmount();
    expect(ambient.pause).toHaveBeenCalled();
  });

  it("waits for the first user gesture when autoplay is blocked, then stops listening", async () => {
    let allowed = false;
    stubAudio(() => (allowed ? Promise.resolve() : Promise.reject(new Error("NotAllowedError"))));
    render(<SoundProvider><Player /></SoundProvider>);
    const ambient = created[0];
    await vi.waitFor(() => expect(ambient.play).toHaveBeenCalledTimes(1));

    allowed = true;
    window.dispatchEvent(new Event("pointerdown"));
    await vi.waitFor(() => expect(ambient.play).toHaveBeenCalledTimes(2));
    window.dispatchEvent(new Event("keydown"));
    await Promise.resolve();
    expect(ambient.play).toHaveBeenCalledTimes(2);
  });

  it("offers a silent default outside the provider and has no toggle", () => {
    function Bare() {
      useSound().play("wrong");
      return <p>quiet</p>;
    }
    render(<Bare />);
    expect(screen.getByText("quiet")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /sound/i })).toBeNull();
  });
});
