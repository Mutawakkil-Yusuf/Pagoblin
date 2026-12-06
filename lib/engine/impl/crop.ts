/**
 * Crop: trim page margins (fractions of each page) by setting a tight
 * MediaBox/CropBox per selected page. Node-safe core, unit tested.
 */
import { PDFDocument } from "pdf-lib";
import type { CropInput, CropOutput } from "../types";
import { assertNotCancelled, readPdfData, resetCancel, u8Part } from "../worker-shared";

export function clampMargins(m: { top: number; right: number; bottom: number; left: number }) {
  const one = (v: number) => Math.min(0.45, Math.max(0, Number.isFinite(v) ? v : 0));
  const out = { top: one(m.top), right: one(m.right), bottom: one(m.bottom), left: one(m.left) };
  // Keep at least 10% of the page in each dimension.
  if (out.left + out.right > 0.9) {
    const scale = 0.9 / (out.left + out.right);
    out.left *= scale;
    out.right *= scale;
  }
  if (out.top + out.bottom > 0.9) {
    const scale = 0.9 / (out.top + out.bottom);
    out.top *= scale;
    out.bottom *= scale;
  }
  return out;
}

export async function cropMain(
  input: CropInput,
  onProgress?: (p: number, label?: string) => void,
): Promise<CropOutput> {
  resetCancel();
  const file = await readPdfData(input.file);
  const doc = await PDFDocument.load(file, { ignoreEncryption: false });
  const total = doc.getPageCount();
  const margins = clampMargins(input.margins);
  const targets =
    input.pages === "all" ? doc.getPageIndices() : input.pages.map((p) => p - 1).filter((i) => i >= 0 && i < total);

  for (let k = 0; k < targets.length; k++) {
    assertNotCancelled();
    const page = doc.getPage(targets[k]);
    const { width, height } = page.getSize();
    const x = margins.left * width;
    const y = margins.bottom * height;
    const w = width * (1 - margins.left - margins.right);
    const h = height * (1 - margins.top - margins.bottom);
    page.setCropBox(x, y, w, h);
    page.setMediaBox(x, y, w, h);
    onProgress?.((k + 1) / Math.max(1, targets.length), `Page ${targets[k] + 1}`);
  }

  const bytes = await doc.save({ useObjectStreams: true });
  onProgress?.(1, "Done");
  return { blob: new Blob([u8Part(bytes)], { type: "application/pdf" }), pages: total, cropped: targets.length };
}
