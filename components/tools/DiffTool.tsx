"use client";

/**
 * Visual compare: renders both PDFs page by page, paints changed regions
 * red, and reports per-page change percentages. Pages are rendered locally
 * by the thumbs worker; pixel diffing happens on small canvases here.
 */
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { DropZone } from "@/components/ui/DropZone";
import { Button } from "@/components/ui/core";
import { BusyCard, FileHead, StickyAction, ToolCard, ToolNote } from "@/components/tools/ToolParts";
import { useToolFiles } from "@/lib/store/docs";
import { CancelledError, readPageCount, runThumbs } from "@/lib/engine/client";
import { downloadBlob } from "@/lib/deliver";
import { fileErrors, type FileItem } from "@/lib/files";
import { calmError } from "@/lib/errors";
import { formatBytes, safeStem } from "@/lib/format";
import { toast } from "@/lib/store/toasts";
import { sound } from "@/lib/sound";
import { haptic } from "@/lib/haptics";

type DiffResult = {
  page: number;
  status: "same" | "changed" | "only-a" | "only-b";
  pct: number;
  url: string;
  blob: Blob;
};

const MAX_PAGES = 100;

async function decodeToCanvas(blob: Blob): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(blob);
  const canvas = document.createElement("canvas");
  canvas.width = bmp.width;
  canvas.height = bmp.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no 2d context");
  ctx.drawImage(bmp, 0, 0);
  bmp.close();
  return canvas;
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("render failed"))), "image/jpeg", 0.72);
  });
}

export function DiffTool() {
  const router = useRouter();
  void router;
  const files = useToolFiles((s) => s.files.diff);
  const add = useToolFiles((s) => s.add);
  const remove = useToolFiles((s) => s.remove);
  const setPageCount = useToolFiles((s) => s.setPageCount);

  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [label, setLabel] = useState("");
  const [results, setResults] = useState<DiffResult[] | null>(null);
  const [capped, setCapped] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);

  const a = files[0];
  const b = files[1];
  const ready = Boolean(a && b) && !busy;

  const addFiles = async (incoming: FileItem[]) => {
    const room = Math.max(0, 2 - files.length);
    if (!room) {
      toast.info("Two PDFs are enough to compare. Remove one first.");
      return;
    }
    for (const first of incoming.slice(0, room)) {
      try {
        const info = await readPageCount(first.file);
        if (info.encrypted) {
          toast.error(fileErrors.password);
          continue;
        }
        if (!info.pageCount) {
          toast.error(fileErrors.unopenable);
          continue;
        }
        add("diff", [{ ...first, pageCount: info.pageCount }]);
        setPageCount(first.id, info.pageCount);
      } catch {
        toast.error(fileErrors.unopenable);
      }
    }
    setResults(null);
    sound.play("confirm");
    haptic("success");
  };

  const run = async () => {
    if (!a || !b) return;
    const aCount = a.pageCount ?? 0;
    const bCount = b.pageCount ?? 0;
    const maxPages = Math.min(MAX_PAGES, Math.max(aCount, bCount));
    setCapped(Math.max(aCount, bCount) > MAX_PAGES);
    const controller = new AbortController();
    controllerRef.current = controller;
    setBusy(true);
    setProgress(0);
    setLabel("Rendering");
    setResults(null);
    sound.startLoop("tick");
    haptic("tap");
    try {
      const range = (n: number) => Array.from({ length: Math.min(n, MAX_PAGES) }, (_, i) => i + 1);
      const aThumbs = await runThumbs(
        { file: a.file, pages: range(aCount), width: 640 },
        { signal: controller.signal, onProgress: (p) => setProgress(p * 0.35) },
      );
      const bThumbs = await runThumbs(
        { file: b.file, pages: range(bCount), width: 640 },
        { signal: controller.signal, onProgress: (p) => setProgress(0.35 + p * 0.35) },
      );
      const aByPage = new Map(aThumbs.map((t) => [t.page, t.blob]));
      const bByPage = new Map(bThumbs.map((t) => [t.page, t.blob]));

      const out: DiffResult[] = [];
      for (let pageNo = 1; pageNo <= maxPages; pageNo++) {
        if (controller.signal.aborted) throw new CancelledError();
        const aBlob = aByPage.get(pageNo);
        const bBlob = bByPage.get(pageNo);
        if (!aBlob || !bBlob) {
          const only = aBlob ? "only-a" : "only-b";
          const blob = (aBlob ?? bBlob)!;
          out.push({ page: pageNo, status: only, pct: 100, url: URL.createObjectURL(blob), blob });
          continue;
        }
        const canvasA = await decodeToCanvas(aBlob);
        const bmpB = await createImageBitmap(bBlob);
        const bCanvas = document.createElement("canvas");
        bCanvas.width = canvasA.width;
        bCanvas.height = canvasA.height;
        const bCtx = bCanvas.getContext("2d");
        if (!bCtx) throw new Error("no 2d context");
        bCtx.fillStyle = "#ffffff";
        bCtx.fillRect(0, 0, bCanvas.width, bCanvas.height);
        bCtx.drawImage(bmpB, 0, 0, bCanvas.width, bCanvas.height);
        bmpB.close();

        const ctxA = canvasA.getContext("2d");
        if (!ctxA) throw new Error("no 2d context");
        const dataA = ctxA.getImageData(0, 0, canvasA.width, canvasA.height);
        const dataB = bCtx.getImageData(0, 0, bCanvas.width, bCanvas.height);
        const diff = ctxA.createImageData(canvasA.width, canvasA.height);
        let changed = 0;
        const totalPx = canvasA.width * canvasA.height;
        for (let i = 0; i < dataA.data.length; i += 4) {
          const d = Math.max(
            Math.abs(dataA.data[i] - dataB.data[i]),
            Math.abs(dataA.data[i + 1] - dataB.data[i + 1]),
            Math.abs(dataA.data[i + 2] - dataB.data[i + 2]),
          );
          if (d > 30) {
            changed++;
            diff.data[i] = 255;
            diff.data[i + 1] = 72;
            diff.data[i + 2] = 72;
            diff.data[i + 3] = 255;
          } else {
            diff.data[i] = dataA.data[i];
            diff.data[i + 1] = dataA.data[i + 1];
            diff.data[i + 2] = dataA.data[i + 2];
            diff.data[i + 3] = 255;
          }
        }
        const diffCanvas = document.createElement("canvas");
        diffCanvas.width = canvasA.width;
        diffCanvas.height = canvasA.height;
        diffCanvas.getContext("2d")?.putImageData(diff, 0, 0);
        const blob = await canvasToBlob(diffCanvas);
        const pct = totalPx ? (changed / totalPx) * 100 : 0;
        out.push({
          page: pageNo,
          status: pct < 0.1 ? "same" : "changed",
          pct,
          url: URL.createObjectURL(blob),
          blob,
        });
        setProgress(0.7 + (pageNo / maxPages) * 0.3);
      }

      sound.stopLoop("tick");
      sound.play("success");
      haptic("success");
      setResults(out);
    } catch (e) {
      sound.stopLoop("tick");
      sound.play("error");
      haptic("error");
      if (e instanceof CancelledError) return;
      toast.error(calmError(e, "Compare failed. Try smaller files."));
    } finally {
      setBusy(false);
      controllerRef.current = null;
    }
  };

  const downloadReport = async () => {
    if (!results || !a || !b) return;
    try {
      const { PDFDocument } = await import("pdf-lib");
      const doc = await PDFDocument.create();
      for (const r of results) {
        const img = await doc.embedJpg(await r.blob.arrayBuffer());
        const page = doc.addPage([595.28, 841.89]);
        const scale = Math.min(515 / img.width, 742 / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        page.drawImage(img, { x: (595.28 - w) / 2, y: (841.89 - h) / 2, width: w, height: h });
      }
      const bytes = await doc.save({ useObjectStreams: true });
      const copy = new Uint8Array(bytes.byteLength);
      copy.set(bytes);
      const stemA = safeStem(a.name.replace(/\.pdf$/i, ""));
      const stemB = safeStem(b.name.replace(/\.pdf$/i, ""));
      await downloadBlob(new Blob([copy.buffer], { type: "application/pdf" }), `${stemA}-vs-${stemB}-diff.pdf`);
    } catch {
      toast.error("Could not build the diff PDF. Try again.");
    }
  };

  const changedCount = results?.filter((r) => r.status !== "same").length ?? 0;

  return (
    <section aria-label="Compare PDFs visually" className="mt-8 flex flex-col gap-4">
      {files.length < 2 ? (
        <DropZone
          accept={["pdf"]}
          label="Add two PDFs"
          hint="Add the original first, then the revised version. Nothing is uploaded."
          onFiles={(i) => void addFiles(i)}
        />
      ) : null}

      {files.map((f, idx) => (
        <FileHead
          key={f.id}
          name={`${idx === 0 ? "Original: " : "Revised: "}${f.name}`}
          meta={`${f.pageCount ? `${f.pageCount} pages` : "PDF"} · ${formatBytes(f.size)}`}
          onRemove={() => {
            remove("diff", f.id);
            setResults(null);
          }}
        />
      ))}

      {files.length === 2 ? (
        <ToolCard>
          <h2 className="font-display text-h3 font-semibold">What changed?</h2>
          <p className="mt-1.5 text-body leading-6 text-muted">
            Pages are rendered side by side and compared pixel by pixel. Changed regions are painted red;
            the percentage is the share of the page that differs.
          </p>
          <ToolNote className="mt-3">
            Re-exporting a file can change rendering slightly (compression, fonts, anti-aliasing). Small
            percentages on every page usually mean that, not real edits.
          </ToolNote>
          {capped ? (
            <p className="mt-3 text-small text-peach">Only the first {MAX_PAGES} pages are compared in this browser session.</p>
          ) : null}
        </ToolCard>
      ) : null}

      {busy ? (
        <BusyCard progress={progress} label={label || "Comparing…"} onCancel={() => controllerRef.current?.abort()} />
      ) : null}

      {results ? (
        <ToolCard>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-h3 font-semibold">
              {results.length} pages compared · {changedCount} changed
            </h2>
            <Button variant="surface" size="md" onClick={() => void downloadReport()}>
              Download diff PDF
            </Button>
          </div>
          <ul className="mt-4 space-y-2">
            {results.map((r) => (
              <li key={r.page} className="flex items-center gap-3.5 rounded-[12px] border border-line bg-ink px-3 py-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={r.url} alt={`Diff preview page ${r.page}`} className="h-14 w-11 flex-none rounded-[6px] border border-line object-cover object-top" />
                <span className="min-w-0 flex-1">
                  <span className="block text-[14px] font-medium text-cream">Page {r.page}</span>
                  <span className="block text-[12px] text-shell-mute">
                    {r.status === "same"
                      ? "No visible difference"
                      : r.status === "changed"
                        ? `${r.pct.toFixed(1)}% of the page differs`
                        : r.status === "only-a"
                          ? "Only in the original"
                          : "Only in the revised"}
                  </span>
                </span>
                <span
                  className={`flex-none rounded-[8px] border px-2.5 py-1 text-[11px] font-semibold ${
                    r.status === "same"
                      ? "border-line text-shell-mute"
                      : r.status === "changed"
                        ? "border-gold/40 bg-gold/10 text-gold"
                        : "border-peach/40 bg-peach/10 text-peach"
                  }`}
                >
                  {r.status === "same" ? "Same" : r.status === "changed" ? "Changed" : r.status === "only-a" ? "Only original" : "Only revised"}
                </span>
              </li>
            ))}
          </ul>
        </ToolCard>
      ) : null}

      {!results && files.length === 2 ? (
        <StickyAction>
          <Button disabled={!ready} className="w-full" size="lg" onClick={() => void run()} aria-busy={busy}>
            {busy ? `Comparing… ${Math.round(progress * 100)}%` : "Compare visually"}
          </Button>
        </StickyAction>
      ) : null}
    </section>
  );
}
