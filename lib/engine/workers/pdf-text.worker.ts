/** PDF text worker: extract positioned text as text, Markdown, CSV tables or DOCX. */
import type { PdfTextInput, PdfTextOutput } from "../types";
import { assertNotCancelled, exposeJobs, openPdfChecked, resetCancel } from "../worker-shared";
import {
  itemsToLines,
  itemsToLineRuns,
  joinPages,
  linesToCsv,
  linesToMarkdown,
  linesToPlainText,
  type PdfTextItem,
  type TextLine,
} from "../impl/text-extract";
import { buildDocx } from "../impl/docx";

async function extract(input: PdfTextInput, onProgress: (p: number, label?: string) => void): Promise<PdfTextOutput> {
  resetCancel();
  const doc = await openPdfChecked(input.file);
  const total = doc.numPages;
  const pages = input.pages === "all" ? Array.from({ length: total }, (_, i) => i + 1) : input.pages;
  const parts: string[] = [];
  const linesPages: TextLine[][] = [];
  const runsPages: Parameters<typeof linesToCsv>[0] = [];

  for (let i = 0; i < pages.length; i++) {
    assertNotCancelled();
    const pageNo = pages[i];
    if (pageNo < 1 || pageNo > total) continue;
    const page = await doc.getPage(pageNo);
    const content = await page.getTextContent();
    const items: PdfTextItem[] = content.items
      .filter((item) => typeof (item as { str?: unknown }).str === "string")
      .map((item) => {
        const t = item as unknown as { str: string; transform: number[]; width?: number; height?: number };
        return { str: t.str, transform: t.transform, width: t.width, height: t.height };
      });
    const lines = itemsToLines(items);
    linesPages.push(lines);
    if (input.format === "csv") runsPages.push(itemsToLineRuns(items));
    parts.push(input.format === "markdown" ? linesToMarkdown(lines) : linesToPlainText(lines));
    page.cleanup();
    onProgress?.((i + 1) / pages.length, `Page ${pageNo}`);
  }

  onProgress?.(0.98, "Done");

  if (input.format === "docx") {
    const plain = joinPages(parts, "text");
    if (!plain) return { blob: new Blob([], { type: "application/pdf" }), pages: parts.length, chars: 0 };
    const bytes = buildDocx(linesPages);
    const copy = new Uint8Array(bytes.byteLength);
    copy.set(bytes);
    return {
      blob: new Blob([copy.buffer], {
        type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      }),
      pages: parts.length,
      chars: plain.length,
    };
  }

  if (input.format === "csv") {
    const csv = linesToCsv(runsPages);
    if (!csv) {
      return { blob: new Blob([], { type: "text/csv;charset=utf-8" }), pages: parts.length, chars: 0, note: "no-tables" };
    }
    return { blob: new Blob([csv], { type: "text/csv;charset=utf-8" }), pages: parts.length, chars: csv.length };
  }

  const text = joinPages(parts, input.format);
  const type = input.format === "markdown" ? "text/markdown;charset=utf-8" : "text/plain;charset=utf-8";
  return { blob: new Blob([text], { type }), pages: parts.length, chars: text.length };
}

exposeJobs({
  extract: (input, p) => extract(input as PdfTextInput, p),
});
