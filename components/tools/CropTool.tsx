"use client";

/**
 * Crop tool: trim page margins by percent, live preview shaded, applied to
 * all pages or a typed range.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { DropZone } from "@/components/ui/DropZone";
import { Button, Chip } from "@/components/ui/core";
import { BusyCard, FileHead, StickyAction, ToolCard, ToolNote, useSinglePdf } from "@/components/tools/ToolParts";
import { useDoneStore } from "@/lib/store/done";
import { CancelledError, EngineError, runCrop, runThumbs } from "@/lib/engine/client";
import { fileErrors } from "@/lib/files";
import { calmError } from "@/lib/errors";
import { formatBytes, pluralPages } from "@/lib/format";
import { parseRanges } from "@/lib/ranges";
import { toast } from "@/lib/store/toasts";
import { sound } from "@/lib/sound";
import { haptic } from "@/lib/haptics";

type Scope = "all" | "range";
const inputCls =
  "min-h-[44px] w-full rounded-[10px] border border-line bg-ink px-3.5 py-2.5 text-[14px] text-cream outline-none focus:border-amber";

export function CropTool() {
  const router = useRouter();
  const { item, pageCount, addFile, clearTool } = useSinglePdf("crop");
  const setResult = useDoneStore((s) => s.setResult);

  const [margins, setMargins] = useState({ top: 5, right: 5, bottom: 5, left: 5 });
  const [scope, setScope] = useState<Scope>("all");
  const [range, setRange] = useState("");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [label, setLabel] = useState("");
  const controllerRef = useRef<AbortController | null>(null);

  const parsed = useMemo(() => (scope === "range" ? parseRanges(range, pageCount) : null), [scope, range, pageCount]);
  const rangeError = parsed && range.length > 0 && !parsed.ok ? parsed.tokens.find((t) => t.type === "error") : null;

  const setMargin = (key: keyof typeof margins) => (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = Math.max(0, Math.min(40, Number(e.target.value) || 0));
    setMargins((m) => ({ ...m, [key]: v }));
  };

  useEffect(() => {
    if (!item) return;
    let alive = true;
    let url: string | null = null;
    void (async () => {
      try {
        const out = await runThumbs({ file: item.file, pages: [1], width: 640 });
        if (!alive || !out[0]) return;
        url = URL.createObjectURL(out[0].blob);
        setPreviewUrl(url);
      } catch {
        /* preview is a nicety */
      }
    })();
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [item]);

  const run = async () => {
    if (!item) return;
    const pages = scope === "range" ? (parsed?.pages ?? []) : "all";
    if (scope === "range" && (!parsed?.ok || pages.length === 0)) {
      toast.error("Choose a valid page range, like 1-3, 5.");
      return;
    }
    const controller = new AbortController();
    controllerRef.current = controller;
    setBusy(true);
    setProgress(0);
    setLabel("Cropping");
    sound.startLoop("tick");
    haptic("tap");
    try {
      const out = await runCrop(
        {
          file: item.file,
          margins: {
            top: margins.top / 100,
            right: margins.right / 100,
            bottom: margins.bottom / 100,
            left: margins.left / 100,
          },
          pages,
        },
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
        id: `crop-${Date.now()}`,
        tool: "crop",
        headline: "Cropped!",
        sentence: `${item.name}: margins trimmed on ${out.cropped} of ${pluralPages(out.pages)}.`,
        beforeAfter: { pages: out.pages },
        outputs: [{ blob: out.blob, name: `${stem}-cropped.pdf` }],
        at: Date.now(),
      });
      clearTool();
      router.push("/done");
    } catch (e) {
      sound.stopLoop("tick");
      sound.play("error");
      haptic("error");
      if (e instanceof CancelledError) return;
      if (e instanceof EngineError && e.code === "password") toast.error(fileErrors.password);
      else toast.error(calmError(e, "Cropping failed. Try a smaller file."));
    } finally {
      setBusy(false);
      controllerRef.current = null;
    }
  };

  const marginFields: { key: keyof typeof margins; label: string }[] = [
    { key: "top", label: "Top %" },
    { key: "right", label: "Right %" },
    { key: "bottom", label: "Bottom %" },
    { key: "left", label: "Left %" },
  ];

  return (
    <section aria-label="Crop tool" className="mt-8 flex flex-col gap-4">
      {!item ? (
        <DropZone
          accept={["pdf"]}
          label="Add a PDF"
          hint="Trim margins from scans and exports. Nothing is uploaded."
          onFiles={(i) => void addFile(i)}
        />
      ) : (
        <>
          <FileHead
            name={item.name}
            meta={`${pageCount ? pluralPages(pageCount) : "PDF"} · ${formatBytes(item.size)}`}
            onRemove={clearTool}
          />

          <ToolCard>
            <div className="grid gap-6 lg:grid-cols-2">
              <div>
                <h2 className="font-display text-h3 font-semibold">Margins to trim</h2>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  {marginFields.map((f) => (
                    <div key={f.key}>
                      <label htmlFor={`crop-${f.key}`} className="mb-1.5 block text-[12px] font-semibold text-text-2">
                        {f.label}
                      </label>
                      <input
                        id={`crop-${f.key}`}
                        type="number"
                        min={0}
                        max={40}
                        value={margins[f.key]}
                        onChange={setMargin(f.key)}
                        inputMode="numeric"
                        className={inputCls}
                      />
                    </div>
                  ))}
                </div>

                <h2 className="mt-6 font-display text-h3 font-semibold">Pages</h2>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Chip label="All pages" selected={scope === "all"} onClick={() => setScope("all")} />
                  <Chip label="Choose a range" selected={scope === "range"} onClick={() => setScope("range")} />
                </div>
                {scope === "range" ? (
                  <div className="mt-3">
                    <label htmlFor="crop-range" className="mb-1.5 block text-[12px] font-semibold text-text-2">
                      Pages to crop
                    </label>
                    <input
                      id="crop-range"
                      value={range}
                      onChange={(e) => setRange(e.target.value)}
                      placeholder={pageCount ? `1-${pageCount}` : "1-3, 5"}
                      inputMode="numeric"
                      aria-invalid={!!rangeError}
                      aria-describedby={rangeError ? "crop-range-error" : undefined}
                      className={inputCls}
                    />
                    {rangeError ? (
                      <p id="crop-range-error" className="mt-1 text-small text-peach">
                        {rangeError.type === "error" ? rangeError.message : ""}
                      </p>
                    ) : (
                      <p className="mt-1 text-small text-muted">
                        {parsed?.ok ? `${parsed.pages.length} of ${pageCount} pages selected.` : "Example: 1-3, 5, 8-"}
                      </p>
                    )}
                  </div>
                ) : null}

                <ToolNote className="mt-4">
                  Cropping shrinks the page itself, so trimmed edges are gone from the output. Keep the original
                  if you might need them back.
                </ToolNote>
              </div>

              <div>
                <h2 className="font-display text-h3 font-semibold">Preview (page 1)</h2>
                <div className="relative mx-auto mt-3 w-full max-w-[420px] overflow-hidden rounded-[10px] border border-line bg-ink" aria-hidden={previewUrl ? undefined : true}>
                  {previewUrl ? (
                    <>
                      <img src={previewUrl} alt="First page preview with crop margins shaded" className="block w-full max-w-full" />
                      <div className="absolute inset-x-0 top-0 bg-black/55" style={{ height: `${margins.top}%` }} />
                      <div className="absolute inset-x-0 bottom-0 bg-black/55" style={{ height: `${margins.bottom}%` }} />
                      <div className="absolute inset-y-0 left-0 bg-black/55" style={{ width: `${margins.left}%` }} />
                      <div className="absolute inset-y-0 right-0 bg-black/55" style={{ width: `${margins.right}%` }} />
                      <div
                        className="pointer-events-none absolute border border-dashed border-gold/70"
                        style={{
                          top: `${margins.top}%`,
                          bottom: `${margins.bottom}%`,
                          left: `${margins.left}%`,
                          right: `${margins.right}%`,
                        }}
                      />
                    </>
                  ) : (
                    <p className="px-4 py-16 text-center text-small text-muted">Loading preview…</p>
                  )}
                </div>
                <p className="mt-2 text-center text-small text-muted">Shaded edges are trimmed away.</p>
              </div>
            </div>
          </ToolCard>

          {busy ? (
            <BusyCard progress={progress} label={label || "Cropping…"} onCancel={() => controllerRef.current?.abort()} />
          ) : null}

          <StickyAction>
            <Button disabled={!item || busy} className="w-full" size="lg" onClick={() => void run()} aria-busy={busy}>
              {busy ? `Cropping… ${Math.round(progress * 100)}%` : "Crop pages"}
            </Button>
          </StickyAction>
        </>
      )}
    </section>
  );
}
