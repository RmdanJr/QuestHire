/**
 * Turns an uploaded resume into plain text, entirely in the browser.
 * PDF goes through unpdf (pdf.js), DOCX through mammoth. Both load only when a file is picked,
 * so they do not weigh down the first page load.
 */

export const MAX_FILE_BYTES = 5 * 1024 * 1024;
export const MAX_TEXT_CHARS = 100_000;
export const ACCEPT = ".pdf,.docx,.txt,.md,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain,text/markdown";

export type ResumeKind = "pdf" | "docx" | "text";

export type Parsers = {
  pdf: (bytes: Uint8Array) => Promise<string>;
  docx: (bytes: ArrayBuffer) => Promise<string>;
};

export type ReadResult = { ok: true; text: string; kind: ResumeKind } | { ok: false; error: string };

function extension(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot === -1 ? "" : name.slice(dot + 1).toLowerCase();
}

const startsWith = (bytes: Uint8Array, signature: readonly number[]) =>
  signature.every((b, i) => bytes[i] === b);

const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46]; // %PDF
const ZIP_MAGIC = [0x50, 0x4b, 0x03, 0x04]; // PK.. (DOCX is a zip)
const OLE_MAGIC = [0xd0, 0xcf, 0x11, 0xe0]; // legacy .doc

/** Decide the format from the extension and confirm it with the file's first bytes. */
export function detectKind(name: string, head: Uint8Array): ResumeKind | { error: string } {
  const ext = extension(name);
  if (ext === "doc" || startsWith(head, OLE_MAGIC)) {
    return { error: "Old Word .doc files are not supported. Save it as .docx or PDF and try again." };
  }
  if (ext === "pdf") return startsWith(head, PDF_MAGIC) ? "pdf" : { error: "This file does not look like a real PDF." };
  if (ext === "docx") return startsWith(head, ZIP_MAGIC) ? "docx" : { error: "This file does not look like a real .docx document." };
  if (ext === "txt" || ext === "md") return "text";
  return { error: "Upload a PDF, DOCX, TXT or MD file." };
}

/** Collapse the whitespace that PDF and DOCX extraction leave behind, keeping line breaks. */
export function cleanText(text: string): string {
  return text
    .replaceAll("\r", "")
    .split("\n")
    .map((line) => line.replaceAll(/[\t ]+/g, " ").trim())
    .join("\n")
    .replaceAll(/\n{3,}/g, "\n\n")
    .trim();
}

export const defaultParsers: Parsers = {
  async pdf(bytes) {
    const { extractText, getDocumentProxy } = await import("unpdf");
    const doc = await getDocumentProxy(bytes);
    const { text } = await extractText(doc, { mergePages: true });
    return text;
  },
  async docx(buffer) {
    const mammoth = await import("mammoth");
    // The browser build reads `arrayBuffer`, the Node build (used by tests) reads `buffer`.
    // Both pass the value to the same zip reader, which accepts an ArrayBuffer.
    const input = { arrayBuffer: buffer, buffer } as unknown as { arrayBuffer: ArrayBuffer };
    const result = await mammoth.extractRawText(input);
    return result.value;
  },
};

type FileLike = Pick<File, "name" | "size" | "arrayBuffer">;

export async function readResumeFile(file: FileLike, parsers: Parsers = defaultParsers): Promise<ReadResult> {
  if (file.size > MAX_FILE_BYTES) return { ok: false, error: "That file is larger than 5 MB. Upload a smaller copy or paste the text." };
  if (file.size === 0) return { ok: false, error: "That file is empty." };
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const kind = detectKind(file.name, bytes.subarray(0, 8));
  if (typeof kind !== "string") return { ok: false, error: kind.error };

  let raw: string;
  try {
    if (kind === "pdf") raw = await parsers.pdf(bytes);
    else if (kind === "docx") raw = await parsers.docx(buffer);
    else raw = new TextDecoder().decode(bytes);
  } catch {
    return { ok: false, error: "The Archivist could not read this file. It may be damaged or password-protected. Paste the text instead." };
  }

  const text = cleanText(raw).slice(0, MAX_TEXT_CHARS);
  if (text.length === 0) {
    const hint = kind === "pdf" ? " It may be a scanned image. Paste the text instead." : " Paste the text instead.";
    return { ok: false, error: `No text found in this file.${hint}` };
  }
  return { ok: true, text, kind };
}
