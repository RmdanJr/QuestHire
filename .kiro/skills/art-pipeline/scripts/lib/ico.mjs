/**
 * Minimal ICO writer: packs PNG images into one .ico file (supported by every current browser).
 * Layout: 6-byte header, one 16-byte directory entry per image, then the PNG bytes.
 * @param {{ size: number, png: Uint8Array }[]} images square PNGs, 1 to 256 px
 * @returns {Buffer}
 */
export function encodeIco(images) {
  if (images.length === 0) throw new Error("An .ico needs at least one image");
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type 1 = icon
  header.writeUInt16LE(images.length, 4);
  const entries = [];
  let offset = 6 + 16 * images.length;
  for (const { size, png } of images) {
    if (!Number.isInteger(size) || size < 1 || size > 256) throw new Error(`Icon size must be 1-256, got ${size}`);
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size === 256 ? 0 : size, 0); // width (0 means 256)
    entry.writeUInt8(size === 256 ? 0 : size, 1); // height
    entry.writeUInt8(0, 2); // no palette
    entry.writeUInt8(0, 3); // reserved
    entry.writeUInt16LE(1, 4); // color planes
    entry.writeUInt16LE(32, 6); // bits per pixel
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    entries.push(entry);
    offset += png.length;
  }
  return Buffer.concat([header, ...entries, ...images.map((i) => Buffer.from(i.png))]);
}

/** Read the directory back; used by tests to check the file. */
export function readIcoDirectory(buffer) {
  const count = buffer.readUInt16LE(4);
  return Array.from({ length: count }, (_, i) => {
    const at = 6 + 16 * i;
    const w = buffer.readUInt8(at);
    return { size: w === 0 ? 256 : w, bytes: buffer.readUInt32LE(at + 8), offset: buffer.readUInt32LE(at + 12) };
  });
}
