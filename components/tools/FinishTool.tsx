"use client";

/**
 * Finish tool: headers, footers, Bates numbers and a diagonal watermark
 * drawn onto every page. Tokens {page} {pages} {date} {file} are filled
 * in per page by the engine.
 */
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { DropZone } from "@/components/ui/DropZone";
import { Button, Chip } from "@/components/ui/core";
import { BusyCard, FileHead, StickyAction, ToolCard, ToolNote, useSinglePdf } from "@/components/tools/ToolParts";
import { useDoneStore } from "@/lib/store/done";
import { CancelledError, EngineError, runFinish } from "@/lib/engine/client";
import type { FinishAlign } from "@/lib/engine/impl/finish";
import { fileErrors } from "@/lib/files";
import { calmError } from "@/lib/errors";
import { formatBytes, pluralPages } from "@/lib/format";
import { toast } from "@/lib/store/toasts";
import { sound } from "@/lib/sound";
import { haptic } from "@/lib/haptics";

const inputCls =
  "min-h-[44px] w-full rounded-[10px] border border-line bg-ink px-3.5 py-2.5 text-[14px] text-cream outline-none focus:border-amber";
const labelCls = "mb-1.5 block text-[12px] font-semibold text-text-2";

function AlignChips(props: { value: FinishAlign; onChange: (v: FinishAlign) => void; label: string }) {
  const opts: { key: FinishAlign; label: string }[] = [
    { key: "left", label: "Left" },
    { key: "center", label: "Centre" },
    { key: "right", label: "Right" },
  ];
  return (
    <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label={props.label}>
      {opts.map((o) => (
        <Chip key={o.key} label={o.label} selected={props.value === o.key} onClick={() => props.onChange(o.key)} />
      ))}
    </div>
  );
}

export function FinishTool() {
  const router = useRouter();
  const { item, pageCount, addFile, clearTool } = useSinglePdf("finish");
  const setResult = useDoneStore((s) => s.setResult);

  const [headerText, setHeaderText] = useState("");
  const [headerAlign, setHeaderAlign] = useState<FinishAlign>("center");
  const [footerText, setFooterText] = useState("");
  const [footerAlign, setFooterAlign] = useState<FinishAlign>("center");
  const [watermarkText, setWatermarkText] = useState("");
  const [watermarkOpacity, setWatermarkOpacity] = useState(18);
  const [watermarkSize, setWatermarkSize] = useState(48);
  const [batesOn, setBatesOn] = useState(false);
  const [batesPrefix, setBatesPrefix] = useState("PG-");
  const [batesStart, setBatesStart] = useState("1");
  const [batesPos, setBatesPos] = useState<"bottom-left" | "bottom-center" | "bottom-right">("bottom-right");

  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [label, setLabel] = useState("");
  const controllerRef = useRef<AbortController | null>(null);

  const hasAnything =
    headerText.trim() !== "" || footerText.trim() !== "" || watermarkText.trim() !== "" || batesOn;

  const run = async () => {
    if (!item) return;
    if (!hasAnything) {
      toast.error("Add a header, footer, watermark or Bates number first.");
      return;
    }
    const controller = new AbortController();
    controllerRef.current = controller;
    setBusy(true);
    setProgress(0);
    setLabel("Finishing");
    sound.startLoop("tick");
    haptic("tap");
    try {
      const out = await runFinish(
        {
          file: item.file,
          fileName: item.name,
          header: headerText.trim() ? { text: headerText.trim(), align: headerAlign } : undefined,
          footer: footerText.trim() ? { text: footerText.trim(), align: footerAlign } : undefined,
          watermark: watermarkText.trim()
            ? { text: watermarkText.trim(), opacity: watermarkOpacity / 100, size: watermarkSize }
            : undefined,
          bates: batesOn
            ? { enabled: true, prefix: batesPrefix, start: Math.max(0, parseInt(batesStart, 10) || 0), position: batesPos }
            : undefined,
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
        id: `finish-${Date.now()}`,
        tool: "finish",
        headline: "Finished!",
        sentence: `${item.name}: headers, stamps and numbers added across ${pluralPages(out.pages)}.`,
        beforeAfter: { pages: out.pages },
        outputs: [{ blob: out.blob, name: `${stem}-finished.pdf` }],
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
      else toast.error(calmError(e, "Finishing failed. Try a smaller file."));
    } finally {
      setBusy(false);
      controllerRef.current = null;
    }
  };

  return (
    <section aria-label="Finish tool" className="mt-8 flex flex-col gap-4">
      {!item ? (
        <DropZone
          accept={["pdf"]}
          label="Add a PDF"
          hint="Add headers, page numbers or a watermark. Nothing is uploaded."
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
            <h2 className="font-display text-h3 font-semibold">Header</h2>
            <div className="mt-3">
              <label htmlFor="finish-header" className={labelCls}>Header text (optional)</label>
              <input
                id="finish-header"
                value={headerText}
                onChange={(e) => setHeaderText(e.target.value)}
                placeholder="Client report — {date}"
                className={inputCls}
              />
              <AlignChips value={headerAlign} onChange={setHeaderAlign} label="Header alignment" />
            </div>

            <h2 className="mt-6 font-display text-h3 font-semibold">Footer</h2>
            <div className="mt-3">
              <label htmlFor="finish-footer" className={labelCls}>Footer text (optional)</label>
              <input
                id="finish-footer"
                value={footerText}
                onChange={(e) => setFooterText(e.target.value)}
                placeholder="Page {page} of {pages}"
                className={inputCls}
              />
              <AlignChips value={footerAlign} onChange={setFooterAlign} label="Footer alignment" />
            </div>

            <h2 className="mt-6 font-display text-h3 font-semibold">Watermark</h2>
            <div className="mt-3">
              <label htmlFor="finish-mark" className={labelCls}>Watermark word (optional)</label>
              <input
                id="finish-mark"
                value={watermarkText}
                onChange={(e) => setWatermarkText(e.target.value)}
                placeholder="DRAFT or CONFIDENTIAL"
                className={inputCls}
              />
              <div className="mt-3 flex flex-wrap items-center gap-4">
                <label className="flex items-center gap-2 text-[13px] text-shell-mute">
                  Opacity
                  <input
                    type="range"
                    min={5}
                    max={60}
                    value={watermarkOpacity}
                    onChange={(e) => setWatermarkOpacity(Number(e.target.value))}
                    className="w-36 accent-amber"
                    aria-label="Watermark opacity"
                  />
                  <span className="tnum w-10">{watermarkOpacity}%</span>
                </label>
                <div className="flex gap-2" role="group" aria-label="Watermark size">
                  {[32, 48, 64].map((s) => (
                    <Chip key={s} label={s === 32 ? "Small" : s === 48 ? "Medium" : "Large"} selected={watermarkSize === s} onClick={() => setWatermarkSize(s)} />
                  ))}
                </div>
              </div>
            </div>

            <h2 className="mt-6 font-display text-h3 font-semibold">Bates numbers</h2>
            <div className="mt-3">
              <Chip label={batesOn ? "Bates numbers on" : "Bates numbers off"} selected={batesOn} onClick={() => setBatesOn((v) => !v)} />
              {batesOn ? (
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="finish-bates-prefix" className={labelCls}>Prefix</label>
                    <input id="finish-bates-prefix" value={batesPrefix} onChange={(e) => setBatesPrefix(e.target.value)} className={inputCls} />
                  </div>
                  <div>
                    <label htmlFor="finish-bates-start" className={labelCls}>Start number</label>
                    <input id="finish-bates-start" value={batesStart} onChange={(e) => setBatesStart(e.target.value.replace(/[^\d]/g, ""))} inputMode="numeric" className={inputCls} />
                  </div>
                  <div className="flex flex-wrap gap-2 sm:col-span-2" role="group" aria-label="Bates position">
                    {(
                      [
                        { key: "bottom-left", label: "Bottom left" },
                        { key: "bottom-center", label: "Bottom centre" },
                        { key: "bottom-right", label: "Bottom right" },
                      ] as const
                    ).map((o) => (
                      <Chip key={o.key} label={o.label} selected={batesPos === o.key} onClick={() => setBatesPos(o.key)} />
                    ))}
                  </div>
                </div>
              ) : null}
            </div>

            <ToolNote className="mt-5">
              Tokens available in header and footer: {"{page}"}, {"{pages}"}, {"{date}"}, {"{file}"}. Text is drawn
              over the pages, so keep it in the margins.
            </ToolNote>
          </ToolCard>

          {busy ? (
            <BusyCard progress={progress} label={label || "Finishing…"} onCancel={() => controllerRef.current?.abort()} />
          ) : null}

          <StickyAction>
            <Button disabled={!item || busy || !hasAnything} className="w-full" size="lg" onClick={() => void run()} aria-busy={busy}>
              {busy ? `Finishing… ${Math.round(progress * 100)}%` : "Add finishing touches"}
            </Button>
          </StickyAction>
        </>
      )}
    </section>
  );
}
