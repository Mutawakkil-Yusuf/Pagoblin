import { describe, expect, it } from "vitest";
import { PDFDocument, StandardFonts } from "pdf-lib";
import { unzipSync } from "fflate";
import { finishMain, applyFinishTokens, batesText } from "@/lib/engine/impl/finish";
import { cropMain } from "@/lib/engine/impl/crop";
import { imposeMain, imposeSlots } from "@/lib/engine/impl/impose";
import { annotateMain } from "@/lib/engine/impl/annotate";
import { sectionsFromOutline, rangesForSections } from "@/lib/engine/impl/outline-ranges";
import { linesToCsv, type LineRuns } from "@/lib/engine/impl/text-extract";
import { buildDocx } from "@/lib/engine/impl/docx";
import { repairArgs } from "@/lib/engine/impl/qpdf";
import type { OutlineEntry } from "@/lib/engine/types";

async function samplePdf(pages = 3): Promise<ArrayBuffer> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < pages; i++) {
    const page = doc.addPage([595, 842]);
    page.drawText(`Sample page ${i + 1} with some readable text for testing.`, { x: 48, y: 760, size: 14, font });
  }
  const bytes = await doc.save();
  return bytes.buffer.slice(0) as ArrayBuffer;
}

async function load(bytes: ArrayBuffer | Uint8Array) {
  return PDFDocument.load(bytes);
}

describe("finish", () => {
  it("stamps tokens, watermark and Bates numbers without changing page count", async () => {
    const src = await samplePdf(3);
    const out = await finishMain({
      file: src,
      fileName: "report.pdf",
      header: { text: "{file} — page {page} of {pages}", align: "center" },
      footer: { text: "Confidential · {date}", align: "left" },
      watermark: { text: "DRAFT", opacity: 0.18, size: 44 },
      bates: { enabled: true, prefix: "PG-", start: 42, position: "bottom-right" },
    });
    const doc = await load(await out.blob.arrayBuffer());
    expect(doc.getPageCount()).toBe(3);
    expect(out.blob.size).toBeGreaterThan(0);
  });

  it("token and Bates helpers are exact", () => {
    expect(applyFinishTokens("{file} {page}/{pages} {date}", { page: 2, pages: 9, date: "2026-12-06", file: "a" })).toBe(
      "a 2/9 2026-12-06",
    );
    expect(batesText("PG-", 42, 0)).toBe("PG-000042");
    expect(batesText("", 7, 3)).toBe("000010");
  });
});

describe("crop", () => {
  it("shrinks the page box by the margins", async () => {
    const src = await samplePdf(2);
    const out = await cropMain({ file: src, margins: { top: 0.1, right: 0.1, bottom: 0.1, left: 0.1 }, pages: "all" });
    const doc = await load(await out.blob.arrayBuffer());
    const { width, height } = doc.getPage(0).getSize();
    expect(Math.round(width)).toBe(Math.round(595 * 0.8));
    expect(Math.round(height)).toBe(Math.round(842 * 0.8));
    expect(out.cropped).toBe(2);
  });
});

describe("impose", () => {
  it("slots 2-up, 4-up and booklet orders", () => {
    expect(imposeSlots(5, "2up")).toEqual([[[1, 2]], [[3, 4]], [[5, null]]]);
    expect(imposeSlots(5, "4up")).toEqual([[[1, 2, 3, 4]], [[5, null, null, null]]]);
    const booklet = imposeSlots(5, "booklet");
    expect(booklet).toHaveLength(2);
    expect(booklet[0]).toEqual([[null, 1], [2, null]]);
    expect(booklet[1]).toEqual([[null, 3], [4, 5]]);
  });

  it("builds sheets of the expected sizes", async () => {
    const src = await samplePdf(5);
    const two = await imposeMain({ file: src, mode: "2up", paper: "a4" });
    expect(two.sheets).toBe(3);
    expect((await load(await two.blob.arrayBuffer())).getPageCount()).toBe(3);
    const booklet = await imposeMain({ file: src, mode: "booklet", paper: "a4" });
    expect(booklet.sheets).toBe(4);
    const bdoc = await load(await booklet.blob.arrayBuffer());
    // Booklet sheets are landscape.
    expect(bdoc.getPage(0).getSize().width).toBeGreaterThan(bdoc.getPage(0).getSize().height);
  });
});

describe("annotate", () => {
  it("flattens highlight, text and note annotations", async () => {
    const src = await samplePdf(2);
    const out = await annotateMain({
      file: src,
      annotations: [
        { page: 1, type: "highlight", x: 0.1, y: 0.1, w: 0.5, h: 0.04, color: "#FFD94D" },
        { page: 1, type: "text", x: 0.1, y: 0.3, w: 0.5, h: 0.08, text: "Important point" },
        { page: 2, type: "note", x: 0.6, y: 0.2, w: 0.3, h: 0.12, text: "Check this figure" },
        { page: 2, type: "underline", x: 0.1, y: 0.5, w: 0.4, h: 0.01 },
      ],
    });
    expect(out.applied).toBe(4);
    expect((await load(await out.blob.arrayBuffer())).getPageCount()).toBe(2);
  });
});

describe("outline ranges", () => {
  const entries: OutlineEntry[] = [
    { title: "Intro", page: 1, depth: 0 },
    { title: "Basics", page: 2, depth: 1 },
    { title: "Methods", page: 4, depth: 0 },
    { title: "Results", page: 7, depth: 0 },
  ];
  it("sections run to the next top-level bookmark", () => {
    expect(sectionsFromOutline(entries, 9)).toEqual([
      { title: "Intro", start: 1, end: 3 },
      { title: "Methods", start: 4, end: 6 },
      { title: "Results", start: 7, end: 9 },
    ]);
    expect(rangesForSections(sectionsFromOutline(entries, 9), new Set([0, 2]))).toEqual([
      { start: 1, end: 3 },
      { start: 7, end: 9 },
    ]);
  });
});

describe("tables CSV", () => {
  it("clusters columns from run gaps", () => {
    const run = (text: string, x: number, y: number) => ({ text, x, width: text.length * 6, height: 10 });
    // pdf.js spacer runs (pure space, height 0) bridge the column gaps.
    const spacer = (x: number, y: number) => ({ text: " ", x, width: 170, height: 0 });
    const pages: LineRuns[][] = [
      [
        { y: 700, height: 10, runs: [run("Name", 40, 700), spacer(64, 700), run("Score", 220, 700)] },
        { y: 685, height: 10, runs: [run("Ada", 42, 685), spacer(60, 685), run("98", 222, 685)] },
        { y: 670, height: 10, runs: [run("Alan", 41, 670), spacer(65, 670), run("91", 221, 670)] },
      ],
    ];
    const csv = linesToCsv(pages);
    expect(csv).toContain("Name,Score");
    expect(csv).toContain("Ada,98");
    expect(csv).toContain("Alan,91");
  });

  it("returns empty when no table-like block exists", () => {
    const pages: LineRuns[][] = [[{ y: 10, height: 10, runs: [{ text: "hello world", x: 0, width: 60, height: 10 }] }]];
    expect(linesToCsv(pages)).toBe("");
  });
});

describe("docx export", () => {
  it("builds a valid package with headings and body text", async () => {
    const bytes = buildDocx([
      [
        { text: "Big Heading", x: 0, y: 100, height: 22 },
        { text: "Body paragraph here.", x: 0, y: 80, height: 11 },
        { text: "Another body line.", x: 0, y: 65, height: 11 },
        { text: "One more body line.", x: 0, y: 50, height: 11 },
      ],
    ]);
    const entries = unzipSync(bytes);
    expect(Object.keys(entries)).toContain("word/document.xml");
    const xml = new TextDecoder().decode(entries["word/document.xml"]);
    expect(xml).toContain("Heading1");
    expect(xml).toContain("Body paragraph here.");
  });
});

describe("repair args", () => {
  it("is a plain rewrite, with optional password", () => {
    expect(repairArgs()).toEqual(["/in.pdf", "/out.pdf"]);
    expect(repairArgs("secret")).toEqual(["--password=secret", "/in.pdf", "/out.pdf"]);
  });
});
