import Image from "next/image";
import { artInfo } from "@/lib/art";

type ArtProps = {
  id: string;
  /** Sizing and placement (width, float, margins). Applied to a wrapper the image fills. */
  className?: string;
  /** Override the manifest alt text. Pass "" for a decorative use. */
  alt?: string;
  /** Load right away for art that is visible on first paint. */
  eager?: boolean;
  sizes?: string;
};

const FRAME = "block w-full overflow-hidden rounded-md border border-crypt-border bg-crypt-raised";

/**
 * An illustration from the art manifest. Files are pre-sized WebP, so Next's optimizer is skipped.
 * Until an asset is promoted, a framed placeholder keeps the layout.
 */
export function Art({ id, className, alt, eager = false, sizes = "(min-width: 768px) 320px, 60vw" }: Readonly<ArtProps>) {
  const info = artInfo(id);
  if (!info) return null;
  const label = alt ?? info.alt;
  const wrapper = ["block", className].filter(Boolean).join(" ");
  if (!info.src) {
    return (
      <span className={wrapper}>
        <span className={`${FRAME} flex items-center justify-center`} style={{ aspectRatio: `${info.width} / ${info.height}` }}>
          <span aria-hidden="true" className="font-display text-3xl text-crypt-border">✦</span>
          {label ? <span className="sr-only">{label}</span> : null}
        </span>
      </span>
    );
  }
  return (
    <span className={wrapper}>
      <Image
        src={info.src}
        alt={label}
        width={info.width}
        height={info.height}
        sizes={sizes}
        loading={eager ? "eager" : "lazy"}
        unoptimized
        className={`${FRAME} h-auto`}
      />
    </span>
  );
}
