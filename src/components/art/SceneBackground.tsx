import { artInfo } from "@/lib/art";

/**
 * Full-page decorative scene behind the content. A dark overlay keeps text at the
 * contrast ratios tested in tokens.test.ts no matter what the image shows.
 */
export function SceneBackground({ id }: Readonly<{ id: string }>) {
  const info = artInfo(id);
  if (!info?.src) return null;
  return (
    <div aria-hidden="true" data-scene={id} className="pointer-events-none fixed inset-0 -z-10">
      {/* eslint-disable-next-line @next/next/no-img-element -- decorative CSS-sized background, pre-optimized WebP */}
      <img src={info.src} alt="" className="h-full w-full object-cover opacity-90" decoding="async" />
      <div className="absolute inset-0 bg-gradient-to-b from-void/80 via-void/60 to-void/90" />
    </div>
  );
}
