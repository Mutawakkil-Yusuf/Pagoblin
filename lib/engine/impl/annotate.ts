/**
 * Annotation flattening: highlights, underlines, sticky notes, text boxes
 * and freehand strokes drawn onto pages with pdf-lib. Coordinates arrive as
 * fractions of the page (top-left origin) from the UI. Node-safe core.
 */
import { PDFDocument, StandardFonts, rgb, type PDFFont } from "pdf-lib";
import type { AnnotateInput, AnnotateOutput, AnnotationItem } from "../types";
import { assertNotCancelled, readPdfData, resetCancel, u8Part } from "../worker-shared";
import { toWinAnsi } from "./winansi";

export function hexToRgb(hex: string | undefined, fallback: [number, number, number]): [number, number, number] {
  if (!hex || !/^#[0-9a-f]{6}$/i.test(hex)) return fallback;
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

function wrapText(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const words = text.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(trial, size) <= maxWidth || !line) line = trial;
    else {
      lines.push(line);
      line = word;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export async function annotateMain(
  input: AnnotateInput,
  onProgress?: (p: number, label?: string) => void,
): Promise<AnnotateOutput> {
  resetCancel();
  const file = await readPdfData(input.file);
  const doc = await PDFDocument.load(file, { ignoreEncryption: false });
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const total = doc.getPageCount();
  const byPage = new Map<number, AnnotationItem[]>();
  for (const a of input.annotations) {
    const list = byPage.get(a.page) ?? [];
    list.push(a);
    byPage.set(a.page, list);
  }

  const pageNos = [...byPage.keys()].sort((a, b) => a - b);
  for (let pi = 0; pi < pageNos.length; pi++) {
    assertNotCancelled();
    const pageNo = pageNos[pi];
    const page = doc.getPage(Math.min(pageNo - 1, total - 1));
    const W = page.getSize().width;
    const H = page.getSize().height;
    for (const a of byPage.get(pageNo) ?? []) {
      const x = a.x * W;
      const w = Math.max(4, a.w * W);
      const h = Math.max(4, a.h * H);
      const yBottom = H - (a.y * H + h);
      if (a.type === "highlight") {
        const [r, g, b] = hexToRgb(a.color, [1, 0.85, 0.3]);
        page.drawRectangle({ x, y: yBottom, width: w, height: h, color: rgb(r, g, b), opacity: 0.42 });
      } else if (a.type === "underline") {
        const [r, g, b] = hexToRgb(a.color, [0.91, 0.42, 0.12]);
        const y = yBottom;
        page.drawLine({ start: { x, y }, end: { x: x + w, y }, thickness: 1.6, color: rgb(r, g, b), opacity: 0.9 });
      } else if (a.type === "draw" && a.points && a.points.length > 1) {
        const [r, g, b] = hexToRgb(a.color, [0.11, 0.18, 0.65]);
        for (let i = 1; i < a.points.length; i++) {
          page.drawLine({
            start: { x: a.points[i - 1].x * W, y: H - a.points[i - 1].y * H },
            end: { x: a.points[i].x * W, y: H - a.points[i].y * H },
            thickness: 2,
            color: rgb(r, g, b),
            opacity: 0.9,
          });
        }
      } else if (a.type === "text" || a.type === "note") {
        const body = toWinAnsi(a.text ?? "");
        if (a.type === "note") {
          page.drawRectangle({ x, y: yBottom, width: w, height: h, color: rgb(1, 0.93, 0.62), opacity: 0.95, borderColor: rgb(0.72, 0.55, 0.1), borderWidth: 1 });
        }
        const size = a.type === "note" ? 9 : 12;
        const lines = wrapText(body, font, size, Math.max(20, w - 10));
        lines.forEach((line, li) => {
          page.drawText(line, {
            x: x + 5,
            y: yBottom + h - 12 - li * (size + 3),
            size,
            font,
            color: rgb(0.08, 0.08, 0.1),
          });
        });
      }
    }
    onProgress?.((pi + 1) / Math.max(1, pageNos.length), `Page ${pageNo}`);
  }

  const bytes = await doc.save({ useObjectStreams: true });
  onProgress?.(1, "Done");
  return { blob: new Blob([u8Part(bytes)], { type: "application/pdf" }), pages: total, applied: input.annotations.length };
}
