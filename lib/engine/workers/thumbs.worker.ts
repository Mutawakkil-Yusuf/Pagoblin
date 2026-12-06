/** Thumbs worker: page counts, encryption detection, thumbnails, outlines and text search. */
import type {
  FindTextInput,
  FindTextOutput,
  OutlineEntry,
  OutlineInput,
  OutlineOutput,
  PdfData,
  PdfInfoOutput,
  ThumbsInput,
  ThumbsOutput,
} from "../types";
import {
  assertNotCancelled,
  exposeJobs,
  openPdfChecked,
  renderPageToOffscreen,
  resetCancel,
} from "../worker-shared";

async function info(file: PdfData): Promise<PdfInfoOutput> {
  try {
    const doc = await openPdfChecked(file);
    return { pageCount: doc.numPages, encrypted: false };
  } catch (e) {
    const ex = e as Error;
    if (ex.name === "PasswordError") return { pageCount: 0, encrypted: true };
    throw e;
  }
}

async function thumbs(input: ThumbsInput, onProgress: (p: number, label?: string) => void): Promise<ThumbsOutput> {
  resetCancel();
  const doc = await openPdfChecked(input.file);
  const out: { page: number; blob: Blob }[] = [];
  for (let i = 0; i < input.pages.length; i++) {
    assertNotCancelled();
    const pageNo = input.pages[i];
    const { canvas } = await renderPageToOffscreen(doc, pageNo - 1, Math.max(0.2, input.width / 612));
    const blob = await canvas.convertToBlob({ type: "image/jpeg", quality: 0.72 });
    out.push({ page: pageNo, blob });
    onProgress((i + 1) / input.pages.length, `Page ${pageNo}`);
  }
  return out;
}

type RawDest = unknown;

async function resolvePage(doc: Awaited<ReturnType<typeof openPdfChecked>>, dest: RawDest): Promise<number> {
  try {
    let d: unknown = dest;
    if (typeof d === "string") d = await doc.getDestination(d);
    if (!Array.isArray(d) || !d.length) return 0;
    const first = d[0] as { num?: number } | number;
    if (typeof first === "number") return first + 1;
    if (first && typeof first === "object" && typeof first.num === "number") {
      const idx = await doc.getPageIndex(first as never);
      return idx + 1;
    }
    return 0;
  } catch {
    return 0;
  }
}

async function outline(input: OutlineInput): Promise<OutlineOutput> {
  resetCancel();
  const doc = await openPdfChecked(input.file);
  const outline = (await doc.getOutline()) ?? [];
  const entries: OutlineEntry[] = [];
  const walk = async (items: unknown[], depth: number): Promise<void> => {
    for (const raw of items) {
      assertNotCancelled();
      const item = raw as { title?: string; dest?: unknown; items?: unknown[] };
      const page = await resolvePage(doc, item.dest);
      entries.push({ title: String(item.title ?? "").trim() || "Untitled", page, depth });
      if (Array.isArray(item.items) && item.items.length && depth < 6) await walk(item.items, depth + 1);
    }
  };
  await walk(outline as unknown[], 0);
  return { entries, pageCount: doc.numPages };
}

async function findText(input: FindTextInput, onProgress: (p: number, label?: string) => void): Promise<FindTextOutput> {
  resetCancel();
  const term = input.term.trim().toLowerCase();
  if (!term) return { matches: [] };
  const doc = await openPdfChecked(input.file);
  const pages = input.pages === "all" ? Array.from({ length: doc.numPages }, (_, i) => i + 1) : input.pages;
  const matches: FindTextOutput["matches"] = [];
  for (let i = 0; i < pages.length; i++) {
    assertNotCancelled();
    const pageNo = pages[i];
    if (pageNo < 1 || pageNo > doc.numPages) continue;
    const page = await doc.getPage(pageNo);
    const viewport = page.getViewport({ scale: 1 });
    const content = await page.getTextContent();
    for (const raw of content.items) {
      const item = raw as unknown as { str?: string; transform?: number[]; width?: number; height?: number };
      const str = item.str ?? "";
      const lower = str.toLowerCase();
      let from = 0;
      let at = lower.indexOf(term, from);
      while (at >= 0) {
        const t = item.transform ?? [1, 0, 0, 1, 0, 0];
        const fracStart = str.length ? at / str.length : 0;
        const fracLen = str.length ? term.length / str.length : 0;
        const itemW = item.width ?? 0;
        matches.push({
          page: pageNo,
          x: ((t[4] ?? 0) + itemW * fracStart) / viewport.width,
          y: (t[5] ?? 0) / viewport.height,
          w: Math.max(0.004, (itemW * fracLen) / viewport.width),
          h: Math.max(0.008, (item.height ?? 10) / viewport.height),
        });
        from = at + Math.max(1, term.length);
        at = lower.indexOf(term, from);
      }
    }
    page.cleanup();
    onProgress?.((i + 1) / pages.length, `Page ${pageNo}`);
  }
  return { matches };
}

exposeJobs({
  info: (input, _p) => info((input as { file: PdfData }).file),
  thumbs: (input, p) => thumbs(input as ThumbsInput, p),
  outline: (input) => outline(input as OutlineInput),
  find: (input, p) => findText(input as FindTextInput, p),
});
