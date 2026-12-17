"use client";

/** Shared tool furniture so every Phase 1 tool speaks the same visual language. */
import type { ReactNode } from "react";
import { motion } from "motion/react";
import { Button } from "@/components/ui/core";
import { IconClose } from "@/components/ui/Icons";
import { sound } from "@/lib/sound";
import { haptic } from "@/lib/haptics";
import { useToolFiles } from "@/lib/store/docs";
import { readPageCount } from "@/lib/engine/client";
import { fileErrors, nextId, type FileItem } from "@/lib/files";
import { toast } from "@/lib/store/toasts";
import { addFilesToTool, type ToolKey } from "@/lib/toolRouting";
import { useRouter } from "next/navigation";

export function FileHead(props: {
  name: string;
  meta?: string;
  onRemove?: () => void;
  tone?: "amber" | "surface";
}) {
  const { name, meta, onRemove } = props;
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex items-center justify-between gap-3 rounded-[12px] border border-line bg-surface px-3.5 py-3 text-cream"
    >
      <span className="flex h-9 w-9 flex-none items-center justify-center rounded-[9px] border border-line bg-shell-panel2 text-shell-mute" aria-hidden="true">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
          <path d="M7 3h7l4 4v13a1 1 0 01-1 1H7a1 1 0 01-1-1V4a1 1 0 011-1z" />
          <path d="M14 3v4h4" />
        </svg>
      </span>
      <span className="min-w-0 flex-1 truncate text-[14px] font-medium">{name}</span>
      {meta ? <span className="tnum shrink-0 text-[12px] text-shell-mute">{meta}</span> : null}
      {onRemove ? (
        <button
          type="button"
          aria-label={`Remove ${name}`}
          className="flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-[9px] text-shell-mute hover:bg-shell-hover hover:text-cream"
          onClick={() => {
            onRemove();
            sound.play("pop");
          }}
        >
          <IconClose width={16} height={16} />
        </button>
      ) : null}
    </motion.div>
  );
}

export function BusySpinner({ className = "mx-auto" }: { className?: string }) {
  return <div className={`h-11 w-11 rounded-full border-2 border-line border-t-amber pg-spinner ${className}`} aria-hidden="true" />;
}

/** Single-PDF tool plumbing: add with page-count probe and calm errors. */
export function useSinglePdf(tool: ToolKey) {
  const router = useRouter();
  const files = useToolFiles((s) => s.files[tool]);
  const add = useToolFiles((s) => s.add);
  const clear = useToolFiles((s) => s.clear);
  const item: FileItem | undefined = files[0];

  const addFile = async (incoming: FileItem[]) => {
    clear(tool);
    const first = incoming[0];
    if (!first) return;
    try {
      const info = await readPageCount(first.file);
      if (info.encrypted) {
        const carried: FileItem = { id: nextId(), file: first.file, name: first.name, size: first.size, kind: first.kind };
        toast.action(fileErrors.password, {
          label: "Unlock now",
          onClick: () => {
            addFilesToTool("protect", [carried]);
            router.push("/protect-pdf");
          },
        }, 12000);
        return;
      }
      if (!info.pageCount) {
        toast.error(fileErrors.unopenable);
        return;
      }
      add(tool, [{ ...first, pageCount: info.pageCount }]);
      sound.play("confirm");
      haptic("success");
    } catch {
      toast.error(fileErrors.unopenable);
    }
  };

  return { item, pageCount: item?.pageCount ?? 0, addFile, clearTool: () => clear(tool) };
}

export function BusyCard(props: {
  progress: number;
  label?: string;
  onCancel?: () => void;
  cancelLabel?: string;
}) {
  const pct = Math.max(0, Math.min(100, Math.round(props.progress * 100)));
  return (
    <div className="rounded-card-l bg-surface p-5 text-center" role="status" aria-live="polite">
      <BusySpinner />
      <p className="mt-2 min-h-[22px] text-body text-muted">{props.label || "Working…"}</p>
      <div className="relative mx-auto mt-3 h-[10px] max-w-[320px] overflow-hidden rounded-pill bg-ink">
        {pct === 0 ? (
          <div className="pg-indeterminate absolute inset-y-0 w-1/3 rounded-pill bg-amber" aria-hidden="true" />
        ) : (
          <motion.div
            className="h-full rounded-pill bg-amber"
            initial={{ width: "0%" }}
            animate={{ width: `${pct}%` }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          />
        )}
      </div>
      <p className="tnum mt-2 text-small text-muted">{pct}%</p>
      {props.onCancel ? (
        <Button variant="surface" size="md" className="mt-3" onClick={props.onCancel}>
          {props.cancelLabel ?? "Cancel"}
        </Button>
      ) : null}
    </div>
  );
}

export function ToolCard(props: { children: ReactNode; className?: string }) {
  return <div className={`rounded-card-l bg-surface p-5 ${props.className ?? ""}`}>{props.children}</div>;
}

export function ToolNote(props: { children: ReactNode; className?: string }) {
  return (
    <p className={`flex items-start gap-2 text-small leading-5 text-muted ${props.className ?? ""}`}>
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="mt-0.5 shrink-0 text-amber"
      >
        <rect x="4" y="10" width="16" height="11" rx="3" />
        <path d="M8 10V7a4 4 0 018 0v3" />
      </svg>
      <span>{props.children}</span>
    </p>
  );
}

export function StickyAction(props: { children: ReactNode }) {
  return <div className="sticky bottom-28 z-10 md:bottom-8">{props.children}</div>;
}
