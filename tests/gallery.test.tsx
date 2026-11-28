import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import GalleryPage from "@/app/gallery/page";
import { SoundProvider } from "@/components/sound/SoundProvider";
import { allArt } from "@/lib/art";
import soundManifest from "@/lib/sound/manifest.json";

function renderGallery() {
  return render(
    <SoundProvider>
      <GalleryPage />
    </SoundProvider>,
  );
}

describe("/gallery art and sound", () => {
  it("groups every image by category, with its id and credit line", () => {
    renderGallery();
    const art = allArt();
    for (const [kind, title] of [["portrait", "Portraits"], ["scene", "Scenes"], ["icon", "Icons"]] as const) {
      const group = screen.getByRole("region", { name: title });
      const expected = art.filter((a) => a.kind === kind);
      expect(expected.length).toBeGreaterThan(0);
      const items = within(group).getAllByRole("listitem");
      expect(items).toHaveLength(expected.length);
      for (const a of expected) {
        const item = items.find((li) => within(li).queryByText(a.id));
        expect(item, a.id).toBeDefined();
        expect(within(item as HTMLElement).getByText(/AI-generated with xAI Grok Imagine/)).toBeInTheDocument();
      }
    }
  });

  it("lists each sound effect with a play control and a credit line", () => {
    renderGallery();
    const sound = screen.getByRole("region", { name: "Sound" });
    const effects = soundManifest.sounds.filter((s) => s.id !== "ambient");
    const items = within(sound).getAllByRole("listitem");
    expect(items).toHaveLength(effects.length);
    for (const s of effects) {
      const item = items.find((li) => li.textContent?.includes(s.use));
      expect(item, s.id).toBeDefined();
      expect(item).toHaveTextContent(`${s.source} by ${s.author}, ${s.license}`);
      expect(within(item as HTMLElement).getByRole("button", { name: new RegExp(`Play.*${s.use}`) })).toBeEnabled();
    }
  });

  it("has no mute or sound toggle", () => {
    renderGallery();
    expect(screen.queryByRole("button", { name: /\b(mute|unmute|sound (on|off))\b/i })).toBeNull();
    expect(screen.queryByRole("switch")).toBeNull();
    expect(document.querySelector("[aria-pressed]")).toBeNull();
  });
});
