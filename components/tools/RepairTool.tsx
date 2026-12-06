"use client";

/**
 * Repair tool: rewrite a damaged PDF with qpdf (same worker as Protect).
 * Shows qpdf's report lines so warnings are visible, not hidden.
 */
import { useRef, useState } from "react";
import { DropZone } from "@/components/ui/DropZone";
import { Button } from "@/components/ui/core";
import { BusyCard, FileHead, StickyAction, ToolCard, ToolNote } from "@/components/tools/ToolParts";
import { useToolFiles } from "@/lib/store/docs";
import { CancelledError, runRepair } from "@/lib/engine/client";
import { downloadBlob } from "@/lib/deliver";
import type { FileItem } from "@/lib/files";
import { calmError } from "@/lib/errors";
import { formatBytes } from "@/lib/format";
import { toast } from "@/lib/store/toasts";
import { sound } from "@/lib/sound";
import { haptic } from "@/lib/haptics";

export function RepairTool() {
  const files = useToolFiles((s) => s.files.repair);
  const add = useToolFiles((s) => s.add);
  const clear = useToolFiles((s) => s.clear);
  const item: FileItem | undefined = files[0];

  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [report, setReport] = useState<string[] | null>(null);
  const [repaired, setRepaired] = useState<Blob | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  const addFile = (incoming: FileItem[]) => {
    clear("repair");
    setReport(null);
    setRepaired(null);
    add("repair", incoming.slice(0, 1));
    sound.play("confirm");
    haptic("success");
  };

  const run = async () => {
    if (!item) return;
    const controller = new AbortController();
    controllerRef.current = controller;
    setBusy(true);
    setProgress(0);
    setReport(null);
    setRepaired(null);
    sound.startLoop("tick");
    haptic("tap");
    try {
      const out = await runRepair(
        { file: item.file, password: password || undefined },
        { signal: controller.signal, onProgress: (p) => setProgress(p) },
      );
      sound.stopLoop("tick");
      sound.play("success");
      haptic("success");
      setRepaired(out.blob);
      const lines = (out.report ?? []).map((l) => l.trim()).filter(Boolean);
      setReport(lines.length ? lines.slice(-14) : ["qpdf rewrote the file with no warnings."]);
    } catch (e) {
      sound.stopLoop("tick");
      sound.play("error");
      haptic("error");
      if (e instanceof CancelledError) return;
      toast.error(
        calmError(e, "Repair could not rebuild this file. If it is encrypted, add its password and try again."),
      );
    } finally {
      setBusy(false);
      controllerRef.current = null;
    }
  };

  return (
    <section aria-label="Repair tool" className="mt-8 flex flex-col gap-4">
      {!item ? (
        <DropZone
          accept={["pdf"]}
          label="Add a damaged PDF"
          hint="Rebuilds the file structure locally. Nothing is uploaded."
          onFiles={addFile}
        />
      ) : (
        <>
          <FileHead
            name={item.name}
            meta={formatBytes(item.size)}
            onRemove={() => {
              clear("repair");
              setReport(null);
              setRepaired(null);
            }}
          />

          <ToolCard>
            <label htmlFor="repair-password" className="mb-1.5 block text-[12px] font-semibold text-text-2">
              Password (only if the file is encrypted)
            </label>
            <input
              id="repair-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Leave empty for most files"
              autoComplete="off"
              className="min-h-[44px] w-full rounded-[10px] border border-line bg-ink px-3.5 py-2.5 text-[14px] text-cream outline-none focus:border-amber"
            />
            <ToolNote className="mt-4">
              Repair rewrites the file structure. It cannot invent bytes that are simply missing, and it will say
              so plainly if the file cannot be rebuilt.
            </ToolNote>

            {report ? (
              <div className="mt-5 rounded-[12px] border border-line bg-ink p-4" aria-label="Repair report">
                <p className="text-[13px] font-semibold text-cream">qpdf report</p>
                <ul className="mt-2 space-y-1 font-mono text-[11px] leading-5 text-shell-mute">
                  {report.map((line, i) => (
                    <li key={i} className="break-words">{line}</li>
                  ))}
                </ul>
              </div>
            ) : null}
          </ToolCard>

          {busy ? (
            <BusyCard progress={progress} label="Repairing…" onCancel={() => controllerRef.current?.abort()} />
          ) : null}

          {repaired ? (
            <Button
              className="w-full"
              size="lg"
              onClick={() => {
                const stem = item.name.replace(/\.pdf$/i, "");
                void downloadBlob(repaired, `${stem}-repaired.pdf`);
              }}
            >
              Download repaired PDF
            </Button>
          ) : (
            <StickyAction>
              <Button disabled={!item || busy} className="w-full" size="lg" onClick={() => void run()} aria-busy={busy}>
                {busy ? `Repairing… ${Math.round(progress * 100)}%` : "Repair this PDF"}
              </Button>
            </StickyAction>
          )}
        </>
      )}
    </section>
  );
}
