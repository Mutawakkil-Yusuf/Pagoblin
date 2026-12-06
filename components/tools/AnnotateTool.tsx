"use client";

/**
 * Annotate tool: highlight, underline, sticky notes, text boxes and freehand
 * strokes drawn over a page preview, flattened into the PDF on output.
 * Includes find-and-highlight for every occurrence of a term.
 */
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { DropZone } from "@/components/ui/DropZone";
import { Button, Chip } from "@/components/ui/core";
import { BusyCard, FileHead, StickyAction, ToolCard, ToolNote, useSinglePdf } from "@/components/tools/ToolParts";
import { IconClose } from "@/components/ui/Icons";
import { useDoneStore } from "@/lib/store/done";
import { CancelledError, EngineError, runAnnotate, runFindText, runThumbs } from "@/lib/engine/client";
import type { AnnotationItem } from "@/lib/engine/types";
import { fileErrors } from "@/lib/files";
import { calmError } from "@/lib/errors";
import { formatBytes, pluralPages } from "@/lib/format";
import { toast } from "@/lib/store/toasts";
import { sound } from "@/lib/sound";
import { haptic } from "@/lib/haptics";

type Mode = "highlight" | "underline" | "text" | "note" | "draw";
const MODES: { key: Mode; label: string }[] = [
  { key: "highlight", label: "Highlight" },
  { key: "underline", label: "Underline" },
  { key: "text", label: "Text" },
  { key: "note", label: "Note" },
  { key: "draw", label: "Draw" },
];
const COLORS = ["#FFD94D", "#9CE6A3", "#FFAFCC", "#A8C8FF", "#E86A1E", "#2456C8", "#17130F"];
const inputCls =
  "min-h-[44px] w-full rounded-[10px] border border-line bg-ink px-3.5 py-2.5 text-[14px] text-cream outline-none focus:border-amber";

function normalize(a: { x: number; y: number }, b: { x: number; y: number }) {
  const x = Math.min(a.x, b.x);
  const y = Math.min(a.y, b.y);
  return { x, y, w: Math.max(0, Math.abs(b.x - a.x)), h: Math.max(0, Math.abs(b.y - a.y)) };
}

export function AnnotateTool() {
  const router = useRouter();
  const { item, pageCount, addFile, clearTool } = useSinglePdf("annotate");
  const setResult = useDoneStore((s) => s.setResult);

  const [page, setPage] = useState(1);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>("highlight");
  const [color, setColor] = useState(COLORS[0]);
  const [annotations, setAnnotations] = useState<AnnotationItem[]>([]);
  const [draft, setDraft] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const [stroke, setStroke] = useState<{ x: number; y: number }[] | null>(null);
  const [pending, setPending] = useState<{ x: number; y: number; type: "text" | "note" } | null>(null);
  const [pendingText, setPendingText] = useState("");
  const [term, setTerm] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [label, setLabel] = useState("");
  const controllerRef = useRef<AbortController | null>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const startRef = useRef<{ x: number; y: number } | null>(null);
  const urlsRef = useRef<Record<number, string>>({});

  const pageAnns = annotations.filter((a) => a.page === page);

  useEffect(() => {
    return () => {
      Object.values(urlsRef.current).forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  useEffect(() => {
    if (!item || !pageCount) return;
    let alive = true;
    if (urlsRef.current[page]) {
      setPreviewUrl(urlsRef.current[page]);
      return;
    }
    void (async () => {
      try {
        const out = await runThumbs({ file: item.file, pages: [page], width: 900 });
        if (!alive || !out[0]) return;
        const url = URL.createObjectURL(out[0].blob);
        urlsRef.current[page] = url;
        setPreviewUrl(url);
      } catch {
        /* preview is a nicety */
      }
    })();
    return () => {
      alive = false;
    };
  }, [item, page, pageCount]);

  const resetAll = () => {
    Object.values(urlsRef.current).forEach((u) => URL.revokeObjectURL(u));
    urlsRef.current = {};
    setPreviewUrl(null);
    setAnnotations([]);
    setPage(1);
    setDraft(null);
    setStroke(null);
    setPending(null);
  };

  const pointFromEvent = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = overlayRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height)),
    };
  };

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!item || busy) return;
    const p = pointFromEvent(e);
    e.currentTarget.setPointerCapture(e.pointerId);
    if (mode === "text" || mode === "note") {
      setPending({ x: Math.min(p.x, 0.62), y: Math.min(p.y, 0.8), type: mode });
      setPendingText("");
      return;
    }
    if (mode === "draw") {
      startRef.current = p;
      setStroke([p]);
      return;
    }
    startRef.current = p;
    setDraft({ x: p.x, y: p.y, w: 0, h: 0 });
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!startRef.current) return;
    const p = pointFromEvent(e);
    if (mode === "draw") {
      setStroke((s) => {
        if (!s) return s;
        const last = s[s.length - 1];
        if (Math.hypot(p.x - last.x, p.y - last.y) < 0.004) return s;
        return [...s, p];
      });
    } else if (mode === "highlight" || mode === "underline") {
      setDraft(normalize(startRef.current, p));
    }
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    if (!startRef.current) return;
    const start = startRef.current;
    startRef.current = null;
    if (mode === "draw") {
      const pts = stroke ?? [start];
      setStroke(null);
      if (pts.length < 2) return;
      const xs = pts.map((p) => p.x);
      const ys = pts.map((p) => p.y);
      setAnnotations((prev) => [
        ...prev,
        {
          page,
          type: "draw",
          color,
          points: pts,
          x: Math.min(...xs),
          y: Math.min(...ys),
          w: Math.max(...xs) - Math.min(...xs),
          h: Math.max(...ys) - Math.min(...ys),
        },
      ]);
      sound.play("toggle-on");
      haptic("tap");
      return;
    }
    if (mode === "highlight" || mode === "underline") {
      const box = normalize(start, pointFromEvent(e));
      setDraft(null);
      if (box.w < 0.01 || box.h < (mode === "underline" ? 0.002 : 0.005)) return;
      setAnnotations((prev) => [...prev, { page, type: mode, color, ...box }]);
      sound.play("toggle-on");
      haptic("tap");
    }
  };

  const savePending = () => {
    if (!pending || !pendingText.trim()) return;
    setAnnotations((prev) => [
      ...prev,
      {
        page,
        type: pending.type,
        color,
        x: pending.x,
        y: pending.y,
        w: pending.type === "note" ? 0.3 : 0.34,
        h: pending.type === "note" ? 0.14 : 0.09,
        text: pendingText.trim(),
      },
    ]);
    setPending(null);
    setPendingText("");
    sound.play("confirm");
    haptic("success");
  };

  const findAndHighlight = async () => {
    if (!item || !term.trim()) return;
    setBusy(true);
    setProgress(0);
    setLabel("Searching");
    sound.startLoop("tick");
    try {
      const out = await runFindText(
        { file: item.file, pages: "all", term: term.trim() },
        { onProgress: (p, l) => { setProgress(p); if (l) setLabel(l); } },
      );
      sound.stopLoop("tick");
      const capped = out.matches.slice(0, 500);
      const added: AnnotationItem[] = capped.map((m) => ({
        page: m.page,
        type: "highlight",
        color,
        x: m.x,
        y: Math.max(0, 1 - m.y - m.h),
        w: m.w,
        h: m.h,
      }));
      setAnnotations((prev) => [...prev, ...added]);
      sound.play("success");
      haptic("success");
      toast.success(
        added.length
          ? `Highlighted ${added.length} ${added.length === 1 ? "mention" : "mentions"} of “${term.trim()}”.`
          : `No mentions of “${term.trim()}” found.`,
      );
      if (added.length) setPage(added[0].page);
    } catch (e) {
      sound.stopLoop("tick");
      sound.play("error");
      haptic("error");
      if (!(e instanceof CancelledError)) toast.error(calmError(e, "Search failed. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const removeAnn = (index: number) => {
    setAnnotations((prev) => prev.filter((_, i) => i !== index));
    sound.play("pop");
  };

  const run = async () => {
    if (!item || annotations.length === 0) return;
    const controller = new AbortController();
    controllerRef.current = controller;
    setBusy(true);
    setProgress(0);
    setLabel("Annotating");
    sound.startLoop("tick");
    haptic("tap");
    try {
      const out = await runAnnotate(
        { file: item.file, annotations },
        {
          signal: controller.signal,
          onProgress: (p, l) => {
            setProgress(p);
            if (l) setLabel(l);
          },
        },
      );
      sound.stopLoop("tick");
      sound.play("success");
      haptic("success");
      const stem = item.name.replace(/\.pdf$/i, "");
      setResult({
        id: `annotate-${Date.now()}`,
        tool: "annotate",
        headline: "Annotated!",
        sentence: `${item.name}: ${out.applied} ${out.applied === 1 ? "annotation" : "annotations"} added and flattened into the pages.`,
        beforeAfter: { pages: out.pages },
        outputs: [{ blob: out.blob, name: `${stem}-annotated.pdf` }],
        at: Date.now(),
      });
      resetAll();
      clearTool();
      router.push("/done");
    } catch (e) {
      sound.stopLoop("tick");
      sound.play("error");
      haptic("error");
      if (e instanceof CancelledError) return;
      if (e instanceof EngineError && e.code === "password") toast.error(fileErrors.password);
      else toast.error(calmError(e, "Annotating failed. Try again."));
    } finally {
      setBusy(false);
      controllerRef.current = null;
    }
  };

  const annLabel = (a: AnnotationItem) =>
    a.type === "highlight" ? "Highlight" : a.type === "underline" ? "Underline" : a.type === "note" ? "Note" : a.type === "draw" ? "Drawing" : "Text";

  return (
    <section aria-label="Annotate tool" className="mt-8 flex flex-col gap-4">
      {!item ? (
        <DropZone
          accept={["pdf"]}
          label="Add a PDF"
          hint="Mark up pages with highlights, notes and drawings. Nothing is uploaded."
          onFiles={(i) => {
            resetAll();
            void addFile(i);
          }}
        />
      ) : (
        <>
          <FileHead
            name={item.name}
            meta={`${pageCount ? pluralPages(pageCount) : "PDF"} · ${formatBytes(item.size)}`}
            onRemove={() => {
              resetAll();
              clearTool();
            }}
          />

          <ToolCard>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Annotation type">
              {MODES.map((m) => (
                <Chip key={m.key} label={m.label} selected={mode === m.key} onClick={() => setMode(m.key)} />
              ))}
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2" role="group" aria-label="Annotation colour">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-label={`Colour ${c}`}
                  aria-pressed={color === c}
                  onClick={() => setColor(c)}
                  className={`h-9 w-9 rounded-full border border-line ${color === c ? "outline outline-2 outline-amber outline-offset-2" : ""}`}
                  style={{ background: c }}
                />
              ))}
              <span className="text-[13px] text-shell-mute">
                {mode === "highlight" || mode === "underline" ? "Drag over the page to mark it." : mode === "draw" ? "Drag to draw freehand." : "Click the page to place text."}
              </span>
            </div>

            <div className="mt-4 flex items-center justify-center gap-3">
              <Button variant="surface" size="md" disabled={page <= 1 || busy} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                Previous
              </Button>
              <span className="tnum text-[13px] text-shell-mute" aria-live="polite">
                Page {page} of {pageCount}
              </span>
              <Button variant="surface" size="md" disabled={page >= pageCount || busy} onClick={() => setPage((p) => Math.min(pageCount, p + 1))}>
                Next
              </Button>
            </div>

            <div className="relative mx-auto mt-4 w-full max-w-[640px]">
              <div
                ref={overlayRef}
                className="relative w-full touch-none select-none overflow-hidden rounded-[10px] border border-line bg-white"
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={onPointerUp}
                onPointerCancel={onPointerUp}
                role="application"
                aria-label={`Page ${page} preview. Choose a tool above, then drag or click on the page to annotate.`}
              >
                {previewUrl ? (
                  <img src={previewUrl} alt={`Page ${page} preview`} className="block h-auto w-full" draggable={false} />
                ) : (
                  <p className="px-4 py-24 text-center text-small text-[#8A8A8A]">Loading page…</p>
                )}
                {pageAnns.map((a, i) => {
                  const idx = annotations.indexOf(a);
                  if (a.type === "draw" && a.points) {
                    return (
                      <svg key={idx} className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                        <polyline points={a.points.map((p) => `${p.x * 100},${p.y * 100}`).join(" ")} fill="none" stroke={a.color ?? "#17130F"} strokeWidth={0.45} strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    );
                  }
                  if (a.type === "underline") {
                    return <div key={idx} className="pointer-events-none absolute" style={{ left: `${a.x * 100}%`, top: `${(a.y + a.h) * 100}%`, width: `${a.w * 100}%`, height: 2, background: a.color ?? "#E86A1E" }} />;
                  }
                  if (a.type === "text") {
                    return (
                      <div key={idx} className="pointer-events-none absolute whitespace-pre-wrap text-[11px] leading-[1.3] text-[#17130F]" style={{ left: `${a.x * 100}%`, top: `${a.y * 100}%`, width: `${a.w * 100}%`, color: a.color && a.color !== "#FFD94D" ? a.color : undefined }}>
                        {a.text}
                      </div>
                    );
                  }
                  if (a.type === "note") {
                    return (
                      <div key={idx} className="pointer-events-none absolute overflow-hidden border border-amber/60 bg-[#FFF3B0] p-1 text-[10px] leading-tight text-[#17130F]" style={{ left: `${a.x * 100}%`, top: `${a.y * 100}%`, width: `${a.w * 100}%`, height: `${a.h * 100}%` }}>
                        {a.text}
                      </div>
                    );
                  }
                  return <div key={idx} className="pointer-events-none absolute" style={{ left: `${a.x * 100}%`, top: `${a.y * 100}%`, width: `${a.w * 100}%`, height: `${a.h * 100}%`, background: a.color ?? "#FFD94D", opacity: 0.42 }} />;
                })}
                {draft && mode !== "draw" ? (
                  <div className="pointer-events-none absolute border border-dashed border-[#17130F]/60" style={{ left: `${draft.x * 100}%`, top: `${draft.y * 100}%`, width: `${draft.w * 100}%`, height: `${draft.h * 100}%`, background: color, opacity: 0.35 }} />
                ) : null}
                {mode === "draw" && stroke && stroke.length > 1 ? (
                  <svg className="pointer-events-none absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                    <polyline points={stroke.map((p) => `${p.x * 100},${p.y * 100}`).join(" ")} fill="none" stroke={color} strokeWidth={0.45} strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                ) : null}
                {pending ? (
                  <div
                    className="absolute z-10 w-[240px] max-w-[85%] rounded-[10px] border border-line bg-surface p-2.5 shadow-lg"
                    style={{ left: `${pending.x * 100}%`, top: `${pending.y * 100}%` }}
                    onPointerDown={(e) => e.stopPropagation()}
                  >
                    <label htmlFor="ann-text" className="sr-only">{pending.type === "note" ? "Note text" : "Text to add"}</label>
                    <textarea
                      id="ann-text"
                      value={pendingText}
                      onChange={(e) => setPendingText(e.target.value)}
                      rows={3}
                      autoFocus
                      placeholder={pending.type === "note" ? "Write the note…" : "Type the text…"}
                      className="w-full rounded-[8px] border border-line bg-ink px-2.5 py-2 text-[13px] text-cream outline-none focus:border-amber"
                    />
                    <div className="mt-2 flex gap-2">
                      <Button size="md" className="flex-1" disabled={!pendingText.trim()} onClick={savePending}>Add</Button>
                      <Button variant="surface" size="md" className="flex-1" onClick={() => setPending(null)}>Cancel</Button>
                    </div>
                  </div>
                ) : null}
              </div>
            </div>

            {pageAnns.length ? (
              <div className="mx-auto mt-4 w-full max-w-[640px]">
                <div className="flex items-center justify-between">
                  <h3 className="text-[13px] font-semibold text-text-2">On this page ({pageAnns.length})</h3>
                  <button
                    type="button"
                    className="text-[13px] font-medium text-shell-mute hover:text-cream"
                    onClick={() => {
                      setAnnotations((prev) => prev.filter((a) => a.page !== page));
                      sound.play("pop");
                    }}
                  >
                    Clear page
                  </button>
                </div>
                <ul className="mt-2 space-y-1.5">
                  {pageAnns.map((a, i) => (
                    <li key={i} className="flex items-center gap-2.5 rounded-[10px] border border-line bg-ink px-3 py-2 text-[13px] text-text-2">
                      <span className="h-3 w-3 flex-none rounded-full border border-line" style={{ background: a.color ?? "#FFD94D" }} aria-hidden="true" />
                      <span className="flex-1 truncate">
                        <span className="font-medium text-cream">{annLabel(a)}</span>
                        {a.text ? <span className="text-shell-mute"> — {a.text}</span> : null}
                      </span>
                      <button type="button" aria-label={`Delete ${annLabel(a).toLowerCase()} on page ${page}`} className="flex h-10 w-10 flex-none items-center justify-center rounded-[9px] text-shell-mute hover:bg-shell-hover hover:text-cream" onClick={() => removeAnn(annotations.indexOf(a))}>
                        <IconClose width={14} height={14} />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="mx-auto mt-5 w-full max-w-[640px] border-t border-line-soft pt-4">
              <label htmlFor="ann-find" className="mb-1.5 block text-[12px] font-semibold text-text-2">
                Find &amp; highlight a term (all pages)
              </label>
              <div className="flex gap-2">
                <input
                  id="ann-find"
                  value={term}
                  onChange={(e) => setTerm(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void findAndHighlight();
                  }}
                  placeholder="e.g. photosynthesis"
                  className={`${inputCls} flex-1`}
                />
                <Button variant="surface" disabled={!term.trim() || busy} onClick={() => void findAndHighlight()}>
                  Highlight all
                </Button>
              </div>
            </div>

            <ToolNote className="mt-4">
              Annotations are drawn onto the pages and flattened into the output, so they print exactly as shown
              and cannot be removed later. Keep the original if you need a clean copy.
            </ToolNote>
          </ToolCard>

          {busy ? (
            <BusyCard progress={progress} label={label || "Annotating…"} onCancel={() => controllerRef.current?.abort()} />
          ) : null}

          <StickyAction>
            <Button disabled={!item || busy || annotations.length === 0} className="w-full" size="lg" onClick={() => void run()} aria-busy={busy}>
              {busy
                ? `Annotating… ${Math.round(progress * 100)}%`
                : `Add ${annotations.length} ${annotations.length === 1 ? "annotation" : "annotations"}`}
            </Button>
          </StickyAction>
        </>
      )}
    </section>
  );
}
