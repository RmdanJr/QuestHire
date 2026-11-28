import Link from "next/link";
import { Art } from "@/components/art/Art";
import { SoundToggle } from "@/components/sound/SoundToggle";

export function SiteHeader() {
  return (
    <header className="border-b border-crypt-border/60">
      <nav aria-label="Main" className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-6 py-3">
        <Link href="/" className="flex items-center gap-2 font-display text-sm font-semibold uppercase tracking-widest text-candle">
          <Art id="app-icon" alt="" className="w-7 [&_img]:rounded-full [&_img]:border-0" eager sizes="28px" />
          QuestHire
        </Link>
        <ul className="flex items-center gap-5 text-sm">
          <li><Link href="/campaign" className="text-parchment hover:text-candle">Dungeon map</Link></li>
          <li><Link href="/summon" className="text-parchment hover:text-candle">New quest</Link></li>
          <li><Link href="/gallery" className="text-parchment-dim hover:text-candle">Gallery</Link></li>
          <li><SoundToggle /></li>
        </ul>
      </nav>
    </header>
  );
}
