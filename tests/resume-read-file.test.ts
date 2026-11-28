// @vitest-environment node
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { cleanText, detectKind, MAX_FILE_BYTES, readResumeFile, type Parsers } from "@/lib/resume/read-file";

const fixture = (name: string) => readFileSync(path.join(import.meta.dirname, "fixtures/resume", name));

function fileOf(name: string, data: Uint8Array | string, size?: number) {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : new Uint8Array(data);
  return {
    name,
    size: size ?? bytes.byteLength,
    arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer,
  };
}

describe("readResumeFile with real parsers", () => {
  it("extracts text from a PDF", async () => {
    const r = await readResumeFile(fileOf("cv.pdf", fixture("sample.pdf")));
    expect(r).toMatchObject({ ok: true, kind: "pdf" });
    if (r.ok) expect(r.text).toContain("TypeScript, Python, AWS, Redis");
  });

  it("extracts text from a DOCX, with one line per paragraph", async () => {
    const r = await readResumeFile(fileOf("CV.DOCX", fixture("sample.docx")));
    expect(r).toMatchObject({ ok: true, kind: "docx" });
    if (r.ok) {
      expect(r.text).toContain("Jane Placeholder - Backend Engineer\n\nSkills: TypeScript");
      expect(r.text).toContain("mentored juniors");
    }
  });

  it("explains that a PDF without text may be a scan", async () => {
    const r = await readResumeFile(fileOf("scan.pdf", fixture("blank.pdf")));
    expect(r).toEqual({ ok: false, error: expect.stringContaining("scanned image") });
  });

  it("reads plain text and markdown", async () => {
    const r = await readResumeFile(fileOf("cv.md", "# Me\n\nGo   and\tRust"));
    expect(r).toEqual({ ok: true, kind: "text", text: "# Me\n\nGo and Rust" });
  });
});

describe("readResumeFile guards", () => {
  const parsers: Parsers = { pdf: vi.fn(async () => "x"), docx: vi.fn(async () => "y") };

  it("rejects big, empty, legacy, disguised and unknown files before parsing", async () => {
    const pdf = fixture("sample.pdf");
    expect(await readResumeFile(fileOf("a.pdf", pdf, MAX_FILE_BYTES + 1), parsers)).toMatchObject({ ok: false, error: expect.stringContaining("5 MB") });
    expect(await readResumeFile(fileOf("a.pdf", ""), parsers)).toMatchObject({ ok: false, error: "That file is empty." });
    expect(await readResumeFile(fileOf("a.doc", "anything"), parsers)).toMatchObject({ ok: false, error: expect.stringContaining(".doc files") });
    expect(await readResumeFile(fileOf("a.pdf", "not a pdf"), parsers)).toMatchObject({ ok: false, error: expect.stringContaining("real PDF") });
    expect(await readResumeFile(fileOf("a.docx", "not a zip"), parsers)).toMatchObject({ ok: false, error: expect.stringContaining("real .docx") });
    expect(await readResumeFile(fileOf("a.png", "png"), parsers)).toMatchObject({ ok: false, error: expect.stringContaining("PDF, DOCX") });
    expect(parsers.pdf).not.toHaveBeenCalled();
    expect(parsers.docx).not.toHaveBeenCalled();
  });

  it("reports damaged files and empty documents without throwing", async () => {
    const broken: Parsers = { pdf: async () => { throw new Error("bad xref"); }, docx: async () => "   \n  " };
    expect(await readResumeFile(fileOf("a.pdf", fixture("sample.pdf")), broken)).toMatchObject({ ok: false, error: expect.stringContaining("password-protected") });
    expect(await readResumeFile(fileOf("a.docx", fixture("sample.docx")), broken)).toEqual({ ok: false, error: "No text found in this file. Paste the text instead." });
  });

  it("truncates very long text", async () => {
    const long: Parsers = { pdf: async () => "a".repeat(200_000), docx: async () => "" };
    const r = await readResumeFile(fileOf("a.pdf", fixture("sample.pdf")), long);
    expect(r.ok && r.text.length).toBe(100_000);
  });
});

describe("detectKind and cleanText", () => {
  it("spots a legacy .doc by its signature even when renamed", () => {
    expect(detectKind("cv.docx", new Uint8Array([0xd0, 0xcf, 0x11, 0xe0]))).toMatchObject({ error: expect.stringContaining(".doc") });
    expect(detectKind("noext", new Uint8Array())).toMatchObject({ error: expect.any(String) });
  });

  it("collapses spaces and blank lines", () => {
    expect(cleanText("  a \t b \r\n\n\n\n c  ")).toBe("a b\n\nc");
  });
});
