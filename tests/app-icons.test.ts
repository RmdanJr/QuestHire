import { readFileSync } from "node:fs";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { encodeIco, readIcoDirectory } from "../.kiro/skills/art-pipeline/scripts/lib/ico.mjs";

const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47];

describe("encodeIco", () => {
  it("packs PNGs behind a valid directory", () => {
    const a = new Uint8Array([...PNG_MAGIC, 1, 2]);
    const b = new Uint8Array([...PNG_MAGIC, 3]);
    const ico = encodeIco([{ size: 16, png: a }, { size: 256, png: b }]);
    expect(ico.readUInt16LE(2)).toBe(1);
    const dir = readIcoDirectory(ico);
    expect(dir).toEqual([
      { size: 16, bytes: 6, offset: 38 },
      { size: 256, bytes: 5, offset: 44 },
    ]);
    expect([...ico.subarray(44, 48)]).toEqual(PNG_MAGIC);
    expect(ico.length).toBe(49);
  });

  it("rejects empty input and bad sizes", () => {
    expect(() => encodeIco([])).toThrow("at least one image");
    expect(() => encodeIco([{ size: 300, png: new Uint8Array() }])).toThrow("1-256");
  });
});

describe("committed app icons", () => {
  it("favicon.ico holds 16, 32 and 48 px PNGs", () => {
    const ico = readFileSync("src/app/favicon.ico");
    const dir = readIcoDirectory(ico);
    expect(dir.map((d) => d.size)).toEqual([16, 32, 48]);
    for (const d of dir) expect([...ico.subarray(d.offset, d.offset + 4)]).toEqual(PNG_MAGIC);
    expect(ico.length).toBeLessThan(20_000);
  });

  it("icon.png has transparent corners and apple-icon.png is opaque", async () => {
    const icon = sharp("src/app/icon.png");
    expect(await icon.metadata()).toMatchObject({ width: 192, height: 192, hasAlpha: true });
    const { data, info } = await icon.raw().toBuffer({ resolveWithObject: true });
    expect(data[info.channels - 1]).toBe(0); // top-left pixel alpha
    const apple = await sharp("src/app/apple-icon.png").metadata();
    expect(apple).toMatchObject({ width: 180, height: 180 });
    const { data: ad, info: ai } = await sharp("src/app/apple-icon.png").ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    expect(ad[ai.channels - 1]).toBe(255);
  });
});
