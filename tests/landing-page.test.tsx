import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import Home from "@/app/page";

// Requirements 5.2 and 5.3: the landing page loads at most one image eagerly and no audio at first render.
describe("landing page weight", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("loads at most one image eagerly and shows an illustration", () => {
    const { container } = render(<Home />);
    const images = Array.from(container.querySelectorAll("img"));
    expect(images.length).toBeGreaterThan(0);
    const eager = images.filter((img) => img.getAttribute("loading") !== "lazy");
    expect(eager.length).toBeLessThanOrEqual(1);
  });

  it("does not create or reference audio during the first render", () => {
    const audio = vi.fn();
    vi.stubGlobal("Audio", audio);
    const { container } = render(<Home />);
    expect(audio).not.toHaveBeenCalled();
    expect(container.querySelector("audio, source")).toBeNull();
    expect(container.innerHTML).not.toContain("/sound/");
  });
});
