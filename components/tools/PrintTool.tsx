"use client";

/**
 * Print tool: impose pages into 2-up handouts, 4-up sheets or saddle-stitch
 * booklets on A4/Letter. Runs in the pdf-tool worker.
 */
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { DropZone } from "@/components/ui/DropZone";
import { Button, Chip } from "@/components/ui/core";
import { BusyCard, FileHead, StickyAction, ToolCard, ToolNote, useSinglePdf } from "@/components/tools/ToolParts";
import { useDoneStore } from "@/lib/store/done";
import { CancelledError, EngineError, runImpose } from "@/lib/engine/client";
import type { ImposeInput } from "@/lib/engine/types";
import { fileErrors } from "@/lib/files";
import { calmError } from "@/lib/errors";
import { formatBytes, pluralPages } from "@/lib/format";
import { toast } from "@/lib/store/toasts";
import { sound } from "@/lib/sound";
import { haptic } from "@/lib/haptics";

type Mode = ImposeInput["mode"];
type Paper = ImposeInput["paper"];

const MODE_HINTS: Record<Mode, string> = {
  "2up": "Two pages stacked on each portrait sheet. Good for reading on paper.",
  "4up": "Four pages per portrait sheet. Compact, smaller text.",
  booklet: "Landscape sheets ordered for folding. Print double-sided, flip on short edge, fold in half.",
};

export function PrintTool() {
  const router = useRouter();
  const { item, pageCount, addFile, clearTool } = useSinglePdf("print");
  const setResult = useDoneStore((s) => s.setResult);
  const [mode, setMode] = useState<Mode>("2up");
  const [paper, setPaper] = useState<Paper>("a4");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [label, setLabel] = useState("");
  const controllerRef = useRef<AbortController | null>(null);

  const run = async () => {
    if (!item) return;
    const controller = new AbortController();
    controllerRef.current = controller;
    setBusy(true);
    setProgress(0);
    setLabel("Laying out");
    sound.startLoop("tick");
    haptic("tap");
    try {
      const out = await runImpose(
        { file: item.file, mode, paper },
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
        id: `print-${Date.now()}`,
        tool: "print",
        headline: "Print ready!",
        sentence: `${item.name}: ${pluralPages(out.pages)} laid out as ${out.sheets} printable ${out.sheets === 1 ? "sheet" : "sheets"}.`,
        beforeAfter: { pages: out.pages, count: out.sheets },
        outputs: [{ blob: out.blob, name: `${stem}-print.pdf` }],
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
      else toast.error(calmError(e, "Layout failed. Try a smaller file."));
    } finally {
      setBusy(false);
      controllerRef.current = null;
    }
  };

  return (
    <section aria-label="Print layouts tool" className="mt-8 flex flex-col gap-4">
      {!item ? (
        <DropZone
          accept={["pdf"]}
          label="Add a PDF"
          hint="Lay pages out for printing. Nothing is uploaded."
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
            <h2 className="font-display text-h3 font-semibold">Layout</h2>
            <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Layout">
              <Chip label="2-up handout" selected={mode === "2up"} onClick={() => setMode("2up")} />
              <Chip label="4-up sheet" selected={mode === "4up"} onClick={() => setMode("4up")} />
              <Chip label="Booklet" selected={mode === "booklet"} onClick={() => setMode("booklet")} />
            </div>
            <p className="mt-2 text-small text-muted">{MODE_HINTS[mode]}</p>

            <h2 className="mt-5 font-display text-h3 font-semibold">Paper</h2>
            <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Paper size">
              <Chip label="A4" selected={paper === "a4"} onClick={() => setPaper("a4")} />
              <Chip label="Letter" selected={paper === "letter"} onClick={() => setPaper("letter")} />
            </div>

            <ToolNote className="mt-4">
              Booklets pad to a multiple of four pages with blanks, so short documents get empty back pages. That
              is how folded booklets work.
            </ToolNote>
          </ToolCard>

          {busy ? (
            <BusyCard progress={progress} label={label || "Laying out…"} onCancel={() => controllerRef.current?.abort()} />
          ) : null}

          <StickyAction>
            <Button disabled={!item || busy} className="w-full" size="lg" onClick={() => void run()} aria-busy={busy}>
              {busy ? `Laying out… ${Math.round(progress * 100)}%` : "Build print layout"}
            </Button>
          </StickyAction>
        </>
      )}
    </section>
  );
}
