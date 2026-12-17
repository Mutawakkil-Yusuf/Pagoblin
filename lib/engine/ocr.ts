"use client";

/**
 * Local OCR pipeline.
 *
 * Pages are rendered by the existing PDF.js worker, read by tesseract.js (which
 * runs in its own worker), then rebuilt as a searchable PDF: the page image is
 * drawn first and every recognised word is placed over it as invisible,
 * selectable text. Engine files and language packs are served from this origin
 * only; the PDF itself never leaves the device.
 */
import { CancelledError, runPdfToImage } from "./client";
import type { PdfData } from "./types";
import { toWinAnsi } from "./impl/winansi";

export type OcrLang = "eng" | "spa" | "fra" | "deu";
export type OcrOutputMode = "pdf" | "text";

export const OCR_LANGS: { key: OcrLang; label: string; hint: string }[] = [
  { key: "eng", label: "English", hint: "eng" },
  { key: "spa", label: "Español", hint: "spa" },
  { key: "fra", label: "Français", hint: "fra" },
  { key: "deu", label: "Deutsch", hint: "deu" },
];

const RENDER_SCALE = 3;
const JPEG_QUALITY = 0.9;
const CHUNK_PAGES = 4;

type Word = {
  text: string;
  confidence: number;
  bbox: { x0: number; y0: number; x1: number; y1: number };
};

type OcrResult = {
  blob: Blob;
  pages: number;
  words: number;
  chars: number;
  text: string;
  mode: OcrOutputMode;
  /** Mean Tesseract confidence (0-100) over words kept. Low means the scan
   * was hard to read; the UI warns instead of presenting junk as fact. */
  avgConfidence: number;
};

/**
 * Prepare a rendered page for Tesseract: upscale small pages, convert to
 * grayscale and binarize with an Otsu threshold. Real phone scans have
 * shadows, grey backgrounds and low contrast, which the LSTM reads badly
 * raw; a clean black-on-white image reads markedly better. Clean digital
 * renders pass through the threshold nearly unchanged. Returns the
 * preprocessed blob plus the width factor vs the rendered image so word
 * boxes can be mapped back. Falls back to the original blob on any error.
 */
async function preprocessForOcr(blob: Blob): Promise<{ blob: Blob; factor: number }> {
  try {
    const bmp = await createImageBitmap(blob);
    const up = bmp.width < 1600 ? Math.min(3, Math.ceil(1600 / bmp.width)) : 1;
    const w = bmp.width * up;
    const h = bmp.height * up;
    const canvas = new OffscreenCanvas(w, h);
    const ctx = canvas.getContext("2d");
    if (!ctx) { bmp.close(); return { blob, factor: 1 }; }
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bmp, 0, 0, w, h);
    bmp.close();
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    const hist = new Uint32Array(256);
    for (let i = 0; i < d.length; i += 4) {
      const g = (d[i] * 77 + d[i + 1] * 150 + d[i + 2] * 29) >> 8;
      d[i] = d[i + 1] = d[i + 2] = g;
      hist[g]++;
    }
    // Otsu threshold over the grayscale histogram.
    const total = w * h;
    let sum = 0;
    for (let t = 0; t < 256; t++) sum += t * hist[t];
    let sumB = 0, wB = 0, maxVar = 0, thresh = 160;
    for (let t = 0; t < 256; t++) {
      wB += hist[t];
      if (!wB) continue;
      const wF = total - wB;
      if (!wF) break;
      sumB += t * hist[t];
      const mB = sumB / wB;
      const mF = (sum - sumB) / wF;
      const between = wB * wF * (mB - mF) * (mB - mF);
      if (between > maxVar) { maxVar = between; thresh = t; }
    }
    for (let i = 0; i < d.length; i += 4) {
      const v = d[i] < thresh ? 0 : 255;
      d[i] = d[i + 1] = d[i + 2] = v;
    }
    ctx.putImageData(img, 0, 0);
    const out = await canvas.convertToBlob({ type: "image/png" });
    return { blob: out, factor: up };
  } catch {
    return { blob, factor: 1 };
  }
}

export async function ocrPdf(input: {
  file: PdfData;
  pages: number[];
  lang: OcrLang;
  mode: OcrOutputMode;
  signal?: AbortSignal;
  onProgress?: (p: number, label?: string) => void;
}): Promise<OcrResult> {
  const { file, pages, lang, mode, signal, onProgress } = input;
  if (!pages.length) throw new Error("Choose at least one page.");
  if (signal?.aborted) throw new CancelledError();

  const Tesseract = await import("tesseract.js");
  const { PDFDocument, StandardFonts } = await import("pdf-lib");

  const worker = await Tesseract.createWorker(lang, Tesseract.OEM.LSTM_ONLY, {
    workerPath: "/ocr/worker.min.js",
    corePath: "/ocr/core",
    langPath: "/ocr/lang",
    workerBlobURL: false,
    logger: () => {
      /* page-level progress is reported by the pipeline below */
    },
    errorHandler: (error: unknown) => {
      console.error("[pagoblin ocr worker]", error);
    },
  });

  let aborted = false;
  const onAbort = () => {
    aborted = true;
    void worker.terminate().catch(() => {});
  };
  signal?.addEventListener("abort", onAbort, { once: true });

  try {
    const wantPdf = mode === "pdf";
    const doc = wantPdf ? await PDFDocument.create() : null;
    const font = doc ? await doc.embedFont(StandardFonts.Helvetica) : null;
    const pageTexts: string[] = [];
    let words = 0;
    let chars = 0;
    let confSum = 0;

    for (let start = 0; start < pages.length; start += CHUNK_PAGES) {
      if (aborted || signal?.aborted) throw new CancelledError();
      const chunk = pages.slice(start, start + CHUNK_PAGES);
      onProgress?.(start / pages.length, `Rendering page ${chunk[0]}`);
      const images = await runPdfToImage(
        {
          file,
          format: "jpg",
          quality: JPEG_QUALITY,
          scale: RENDER_SCALE,
          pages: chunk,
        },
        { signal },
      );

      for (let i = 0; i < images.blobs.length; i++) {
        if (aborted || signal?.aborted) throw new CancelledError();
        const image = images.blobs[i];
        const pageNo = chunk[i] ?? start + i + 1;
        onProgress?.((start + i) / pages.length, `Reading page ${pageNo}`);
        const prepped = await preprocessForOcr(image.blob);
        const divisor = RENDER_SCALE * prepped.factor;
        const result = await worker.recognize(prepped.blob, {}, { blocks: true });
        const data = result.data;
        const recognised: Word[] =
          data.blocks?.flatMap((block) =>
            block.paragraphs.flatMap((paragraph) =>
              paragraph.lines.flatMap((line) => line.words.map((word) => ({
                text: word.text,
                confidence: word.confidence,
                bbox: word.bbox,
              }))),
            ),
          ) ?? [];
        const usableWords = recognised.filter((word) => word.text && word.confidence >= 30);
        for (const w of usableWords) confSum += w.confidence;
        // Text output is rebuilt from the same confident words, line by
        // line. Raw data.text also carries the sub-30 guesses, which on a
        // poor scan are exactly the gibberish syllables users reported.
        const confidentLines: string[] = [];
        for (const block of data.blocks ?? []) {
          for (const paragraph of block.paragraphs) {
            for (const line of paragraph.lines) {
              const text = line.words
                .filter((word) => word.text && word.confidence >= 30)
                .map((word) => word.text)
                .join(" ")
                .trim();
              if (text) confidentLines.push(text);
            }
          }
        }
        if (!doc) words += usableWords.length;

        if (doc && font) {
          const bitmap = await createImageBitmap(image.blob);
          const imgW = bitmap.width;
          const imgH = bitmap.height;
          bitmap.close();

          const pageW = imgW / RENDER_SCALE;
          const pageH = imgH / RENDER_SCALE;
          const page = doc.addPage([pageW, pageH]);
          const jpg = await doc.embedJpg(await image.blob.arrayBuffer());
          page.drawImage(jpg, { x: 0, y: 0, width: pageW, height: pageH });

          for (const rawWord of usableWords) {
            const text = toWinAnsi(rawWord.text);
            if (!text) continue;
            const box = rawWord.bbox;
            const boxH = Math.max(1, box.y1 - box.y0) / divisor;
            const boxW = Math.max(1, box.x1 - box.x0) / divisor;
            let size = boxH * 0.85;
            try {
              const widthAtOne = font.widthOfTextAtSize(text, 1);
              if (widthAtOne > 0) size = Math.min(size, boxW / widthAtOne);
            } catch {
              /* keep the height-based size */
            }
            if (size < 0.8) continue;
            const x = Math.max(0, Math.min(pageW, box.x0 / divisor));
            const y = Math.max(0, Math.min(pageH, (imgH - box.y1 / prepped.factor) / RENDER_SCALE + boxH * 0.18));
            try {
              page.drawText(text, { x, y, size, font, opacity: 0 });
            } catch {
              /* a word the standard font cannot encode stays in the image */
            }
            words += 1;
            chars += text.length;
          }
        }

        pageTexts.push(confidentLines.length ? confidentLines.join("\n") : data.text.trim());
        onProgress?.(((start + i + 1) / pages.length) * 0.95, `Page ${pageNo} read`);
      }
    }

    if (aborted || signal?.aborted) throw new CancelledError();
    const text = pageTexts.filter(Boolean).join("\n\n");
    const avgConfidence = words > 0 ? confSum / words : 0;
    if (mode === "text") {
      onProgress?.(1, "Done");
      return {
        blob: new Blob([text], { type: "text/plain;charset=utf-8" }),
        pages: pages.length,
        words,
        chars: text.length,
        text,
        mode,
        avgConfidence,
      };
    }

    if (!doc) throw new Error("The searchable PDF could not be created.");
    onProgress?.(0.98, "Building the PDF");
    const bytes = await doc.save({ useObjectStreams: true });
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    onProgress?.(1, "Done");
    return {
      blob: new Blob([copy.buffer], { type: "application/pdf" }),
      pages: pages.length,
      words,
      chars: text.length,
      text,
      mode,
      avgConfidence,
    };
  } finally {
    signal?.removeEventListener("abort", onAbort);
    if (!aborted) {
      await worker.terminate().catch(() => {});
    }
  }
}
