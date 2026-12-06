/**
 * Finish: headers, footers, diagonal watermark and Bates numbers drawn onto
 * every selected page with pdf-lib. Node-safe core, unit tested.
 */
import { PDFDocument, StandardFonts, degrees, rgb } from "pdf-lib";
import type { FinishInput, FinishOutput } from "../types";
import { assertNotCancelled, readPdfData, resetCancel, u8Part } from "../worker-shared";
import { toWinAnsi } from "./winansi";

export type FinishAlign = "left" | "center" | "right";

export function applyFinishTokens(
  template: string,
  vars: { page: number; pages: number; date: string; file: string },
): string {
  return template
    .replaceAll("{page}", String(vars.page))
    .replaceAll("{pages}", String(vars.pages))
    .replaceAll("{date}", vars.date)
    .replaceAll("{file}", vars.file);
}

export function batesText(prefix: string, start: number, index0: number): string {
  const n = start + index0;
  const digits = String(Math.max(0, n)).padStart(6, "0");
  return `${prefix}${digits}`;
}

function alignedX(align: FinishAlign, pageW: number, textW: number, margin: number): number {
  if (align === "left") return margin;
  if (align === "right") return pageW - margin - textW;
  return (pageW - textW) / 2;
}

export async function finishMain(
  input: FinishInput,
  onProgress?: (p: number, label?: string) => void,
): Promise<FinishOutput> {
  resetCancel();
  const file = await readPdfData(input.file);
  const doc = await PDFDocument.load(file, { ignoreEncryption: false });
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const total = doc.getPageCount();
  const date = new Date().toISOString().slice(0, 10);
  const fileStem = (input.fileName || "document").replace(/\.pdf$/i, "");
  const gray = rgb(0.42, 0.42, 0.42);
  const margin = 36;

  for (let i = 0; i < total; i++) {
    assertNotCancelled();
    const page = doc.getPage(i);
    const { width, height } = page.getSize();
    const vars = { page: i + 1, pages: total, date, file: fileStem };

    const drawEdge = (text: string, y: number, align: FinishAlign) => {
      const clean = toWinAnsi(text);
      if (!clean) return;
      const size = 9;
      const tw = font.widthOfTextAtSize(clean, size);
      page.drawText(clean, { x: alignedX(align, width, tw, margin), y, size, font, color: gray });
    };

    if (input.header?.text?.trim()) {
      drawEdge(applyFinishTokens(input.header.text, vars), height - 40, input.header.align);
    }
    if (input.footer?.text?.trim()) {
      drawEdge(applyFinishTokens(input.footer.text, vars), 30, input.footer.align);
    }
    if (input.bates?.enabled) {
      const text = batesText(input.bates.prefix, input.bates.start, i);
      const size = 9;
      const tw = font.widthOfTextAtSize(text, size);
      const align: FinishAlign =
        input.bates.position === "bottom-left" ? "left" : input.bates.position === "bottom-right" ? "right" : "center";
      drawEdge(text, 30, align);
      void tw;
    }
    if (input.watermark?.text?.trim()) {
      const clean = toWinAnsi(input.watermark.text);
      const size = input.watermark.size || 44;
      const tw = bold.widthOfTextAtSize(clean, size);
      page.drawText(clean, {
        x: (width - tw) / 2,
        y: height / 2 - size * 0.35,
        size,
        font: bold,
        color: rgb(0.62, 0.62, 0.62),
        opacity: Math.min(1, Math.max(0.05, input.watermark.opacity)),
        rotate: degrees(-35),
      });
    }
    onProgress?.((i + 1) / total, `Page ${i + 1}`);
  }

  const bytes = await doc.save({ useObjectStreams: true });
  onProgress?.(1, "Done");
  return { blob: new Blob([u8Part(bytes)], { type: "application/pdf" }), pages: total };
}
