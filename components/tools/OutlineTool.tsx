"use client";

/**
 * Outline tool: read the PDF's embedded bookmarks, then extract whole
 * sections (each top-level bookmark to the next) as separate PDFs.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { DropZone } from "@/components/ui/DropZone";
import { Button } from "@/components/ui/core";
import { BusyCard, FileHead, StickyAction, ToolCard, ToolNote, useSinglePdf } from "@/components/tools/ToolParts";
import { useDoneStore } from "@/lib/store/done";
import { CancelledError, EngineError, runOutline, runSplit } from "@/lib/engine/client";
import type { OutlineEntry } from "@/lib/engine/types";
import { sectionsFromOutline, rangesForSections } from "@/lib/engine/impl/outline-ranges";
import { fileErrors } from "@/lib/files";
import { calmError } from "@/lib/errors";
import { formatBytes, pluralPages } from "@/lib/format";
import { toast } from "@/lib/store/toasts";
import { sound } from "@/lib/sound";
import { haptic } from "@/lib/haptics";

export function OutlineTool() {
  const router = useRouter();
  const { item, pageCount, addFile, clearTool } = useSinglePdf("outline");
  const setResult = useDoneStore((s) => s.setResult);

  const [entries, setEntries] = useState<OutlineEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const [picked, setPicked] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!item) {
      setEntries([]);
      setLoadedFor(null);
      return;
    }
    if (loadedFor === item.id) return;
    let alive = true;
    setLoading(true);
    void (async () => {
      try {
        const out = await runOutline({ file: item.file });
        if (!alive) return;
        setEntries(out.entries);
        setTotal(out.pageCount);
        setLoadedFor(item.id);
      } catch (e) {
        if (!alive) return;
        if (e instanceof EngineError && e.code === "password") toast.error(fileErrors.password);
        else toast.error(calmError(e, "Could not read the outline of this PDF."));
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [item, loadedFor]);

  const sections = useMemo(() => sectionsFromOutline(entries, total || pageCount), [entries, total, pageCount]);

  useEffect(() => {
    if (sections.length && loadedFor === item?.id) {
      setPicked(new Set(sections.map((_, i) => i)));
    }
  }, [sections.length, loadedFor, item?.id]);

  const toggle = (i: number) => {
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
    sound.play("pop");
  };

  const run = async () => {
    if (!item) return;
    const ranges = rangesForSections(sections, picked);
    if (!ranges.length) {
      toast.error("Choose at least one section to extract.");
      return;
    }
    const controller = new AbortController();
    controllerRef.current = controller;
    setBusy(true);
    setProgress(0);
    sound.startLoop("tick");
    haptic("tap");
    try {
      const buffer = await item.file.arrayBuffer();
      const out = await runSplit(
        { mode: "ranges", file: buffer, ranges },
        {
          signal: controller.signal,
          onProgress: (p) => setProgress(p),
        },
      );
      sound.stopLoop("tick");
      sound.play("success");
      haptic("success");
      const stem = item.name.replace(/\.pdf$/i, "");
      setResult({
        id: `outline-${Date.now()}`,
        tool: "outline",
        headline: "Extracted!",
        sentence: `${item.name}: ${out.count} ${out.count === 1 ? "section" : "sections"} pulled out by bookmark.`,
        beforeAfter: { pages: total || pageCount, count: out.count },
        outputs: out.blobs.map((b, i) => ({ blob: b.blob, name: `${stem}-section-${String(i + 1).padStart(2, "0")}.pdf` })),
        zipped: out.blobs.length > 1,
        at: Date.now(),
      });
      clearTool();
      setEntries([]);
      setLoadedFor(null);
      router.push("/done");
    } catch (e) {
      sound.stopLoop("tick");
      sound.play("error");
      haptic("error");
      if (e instanceof CancelledError) return;
      toast.error(calmError(e, "Extraction failed. Try again."));
    } finally {
      setBusy(false);
      controllerRef.current = null;
    }
  };

  return (
    <section aria-label="Outline tool" className="mt-8 flex flex-col gap-4">
      {!item ? (
        <DropZone
          accept={["pdf"]}
          label="Add a PDF"
          hint="Read its bookmarks and pull out whole sections. Nothing is uploaded."
          onFiles={(i) => void addFile(i)}
        />
      ) : (
        <>
          <FileHead
            name={item.name}
            meta={`${pageCount ? pluralPages(pageCount) : "PDF"} · ${formatBytes(item.size)}`}
            onRemove={() => {
              clearTool();
              setEntries([]);
              setLoadedFor(null);
            }}
          />

          <ToolCard>
            {loading ? (
              <p className="text-body text-muted" role="status">Reading the outline…</p>
            ) : entries.length === 0 ? (
              <div>
                <h2 className="font-display text-h3 font-semibold">No bookmarks in this PDF</h2>
                <p className="mt-2 text-body leading-6 text-muted">
                  Some PDFs never had an outline embedded. The Split tool can still cut by pages or ranges.
                </p>
              </div>
            ) : (
              <>
                <h2 className="font-display text-h3 font-semibold">Bookmarks ({entries.length})</h2>
                <ul className="mt-3 max-h-[320px] space-y-0.5 overflow-auto pr-1">
                  {entries.map((e, i) => (
                    <li
                      key={i}
                      className="flex items-center gap-2.5 rounded-[8px] px-2 py-1.5 text-[13px] text-text-2 hover:bg-shell-hover"
                      style={{ paddingLeft: `${8 + e.depth * 18}px` }}
                    >
                      <span className="min-w-0 flex-1 truncate">{e.title}</span>
                      <span className="tnum flex-none text-[11px] text-dim-2">{e.page > 0 ? `p. ${e.page}` : "—"}</span>
                    </li>
                  ))}
                </ul>

                <h2 className="mt-6 font-display text-h3 font-semibold">Sections to extract</h2>
                <p className="mt-1 text-small text-muted">
                  Each top-level bookmark runs until the next one. Tick the sections you want as separate PDFs.
                </p>
                <ul className="mt-3 space-y-2">
                  {sections.map((s, i) => (
                    <li key={i}>
                      <label className="flex min-h-[48px] cursor-pointer items-center gap-3 rounded-[10px] border border-line bg-ink px-3.5 py-2.5 hover:border-[#363636]">
                        <input
                          type="checkbox"
                          checked={picked.has(i)}
                          onChange={() => toggle(i)}
                          className="h-5 w-5 flex-none accent-amber"
                          aria-label={`Extract ${s.title}`}
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[14px] font-medium text-cream">{s.title}</span>
                          <span className="block text-[12px] text-shell-mute">
                            Pages {s.start}–{s.end}
                          </span>
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              </>
            )}
            <ToolNote className="mt-4">
              Only bookmarks embedded in the file can be read. PDFs exported without an outline will not gain one here.
            </ToolNote>
          </ToolCard>

          {busy ? (
            <BusyCard progress={progress} label="Extracting…" onCancel={() => controllerRef.current?.abort()} />
          ) : null}

          <StickyAction>
            <Button disabled={!item || busy || sections.length === 0 || picked.size === 0} className="w-full" size="lg" onClick={() => void run()} aria-busy={busy}>
              {busy ? `Extracting… ${Math.round(progress * 100)}%` : `Extract ${picked.size} ${picked.size === 1 ? "section" : "sections"}`}
            </Button>
          </StickyAction>
        </>
      )}
    </section>
  );
}
