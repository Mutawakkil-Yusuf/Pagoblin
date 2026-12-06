/**
 * Print imposition: 2-up handouts, 4-up sheets and saddle-stitch booklets.
 * Pages are embedded once and drawn scaled into sheet cells. Node-safe core.
 */
import { PDFDocument } from "pdf-lib";
import type { ImposeInput, ImposeOutput } from "../types";
import { assertNotCancelled, readPdfData, resetCancel, u8Part } from "../worker-shared";

const PAPER = {
  a4: { w: 595.28, h: 841.89 },
  letter: { w: 612, h: 792 },
} as const;

export type Cell = number | null; // 1-based page or blank padding

/** Sheet layouts: for each output sheet, the page slots in reading order. */
export function imposeSlots(totalPages: number, mode: "2up" | "4up" | "booklet"): Cell[][][] {
  const sheets: Cell[][][] = [];
  if (mode === "2up" || mode === "4up") {
    const per = mode === "2up" ? 2 : 4;
    for (let i = 0; i < totalPages; i += per) {
      const sheet: Cell[] = [];
      for (let k = 0; k < per; k++) sheet.push(i + k + 1 <= totalPages ? i + k + 1 : null);
      sheets.push([sheet]);
    }
    return sheets;
  }
  // Booklet: pad to a multiple of 4, then front/back pairs from the ends.
  const padded = Math.max(4, Math.ceil(totalPages / 4) * 4);
  const at = (n: number): Cell => (n >= 1 && n <= totalPages ? n : null);
  for (let s = 0; s < padded / 4; s++) {
    sheets.push([
      [at(padded - 2 * s), at(2 * s + 1)],
      [at(2 * s + 2), at(padded - 2 * s - 1)],
    ]);
  }
  return sheets;
}

export async function imposeMain(
  input: ImposeInput,
  onProgress?: (p: number, label?: string) => void,
): Promise<ImposeOutput> {
  resetCancel();
  const file = await readPdfData(input.file);
  const src = await PDFDocument.load(file, { ignoreEncryption: false });
  const total = src.getPageCount();
  const base = PAPER[input.paper] ?? PAPER.a4;
  const landscape = input.mode === "booklet";
  const sheetW = landscape ? base.h : base.w;
  const sheetH = landscape ? base.w : base.h;
  const margin = 28;
  const gap = 14;

  const out = await PDFDocument.create();
  const embedded = new Map<number, Awaited<ReturnType<typeof out.embedPage>>>();
  for (let i = 0; i < total; i++) {
    assertNotCancelled();
    embedded.set(i + 1, await out.embedPage(src.getPage(i)));
  }

  const sheets = imposeSlots(total, input.mode);
  let sheetCount = 0;
  for (const sides of sheets) {
    for (const cells of sides) {
      assertNotCancelled();
      const page = out.addPage([sheetW, sheetH]);
      sheetCount++;
      const cols = input.mode === "booklet" ? 2 : input.mode === "4up" ? 2 : 1;
      const rows = input.mode === "booklet" ? 1 : input.mode === "4up" ? 2 : 2;
      const cellW = (sheetW - margin * 2 - gap * (cols - 1)) / cols;
      const cellH = (sheetH - margin * 2 - gap * (rows - 1)) / rows;
      cells.forEach((pageNo, idx) => {
        if (pageNo == null) return;
        const emb = embedded.get(pageNo);
        if (!emb) return;
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const scale = Math.min(cellW / emb.width, cellH / emb.height);
        const w = emb.width * scale;
        const h = emb.height * scale;
        const x = margin + col * (cellW + gap) + (cellW - w) / 2;
        const y = sheetH - margin - (row + 1) * cellH - row * gap + (cellH - h) / 2;
        page.drawPage(emb, { x, y, width: w, height: h });
      });
      onProgress?.(sheetCount / Math.max(1, sheets.length * (input.mode === "booklet" ? 2 : 1)), `Sheet ${sheetCount}`);
    }
  }

  const bytes = await out.save({ useObjectStreams: true });
  onProgress?.(1, "Done");
  return { blob: new Blob([u8Part(bytes)], { type: "application/pdf" }), pages: total, sheets: sheetCount };
}
