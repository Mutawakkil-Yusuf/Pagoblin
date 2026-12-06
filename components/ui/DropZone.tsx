"use client";

/**
 * Drop zone used everywhere: drag and drop, paste, file picker.
 * Dashed border marches while a file hovers and the circle pulses.
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { filesFromTransfer, makeFileItems, nextId, pickFiles, type FileItem, type FileKind, fileErrors } from "@/lib/files";
import { useRouter } from "next/navigation";
import { addFilesToTool } from "@/lib/toolRouting";
import { IconClose } from "@/components/ui/Icons";
import { sound } from "@/lib/sound";
import { haptic } from "@/lib/haptics";
import { toast } from "@/lib/store/toasts";

export function DropZone(props: {
  accept: FileKind[];
  onFiles: (items: FileItem[]) => void | Promise<void>;
  children?: ReactNode;
  className?: string;
  /** Big hero variant (Home) vs compact inline variant. */
  variant?: "hero" | "inline";
  label?: string;
  hint?: string;
  disabled?: boolean;
}) {
  const { accept, onFiles, children, className, variant = "inline", label, hint, disabled } = props;
  const [hot, setHot] = useState(false);
  const [recoveries, setRecoveries] = useState<{ file: File; name: string }[]>([]);
  const router = useRouter();
  const reduce = useReducedMotion();
  const depth = useRef(0);

  const handleFiles = useCallback(
    async (files: File[]) => {
      if (!files.length) return;
      const items = await makeFileItems(files, { accept, toolLabel: "this tool" });
      items.rejects.forEach((r) => toast.error(r.reason));
      const recoverable = items.rejects.filter((r) => r.reason === fileErrors.unopenable && r.file);
      if (recoverable.length) {
        setRecoveries((prev) => [...prev, ...recoverable.map((r) => ({ file: r.file as File, name: r.name }))].slice(-3));
      }
      if (items.items.length) {
        sound.play("confirm");
        haptic("success");
        await onFiles(items.items);
      }
    },
    [accept, onFiles],
  );

  const openPicker = useCallback(async () => {
    if (disabled) return;
    const parts: string[] = [];
    // Extensions first: some Android pickers only read the first token. The
    // octet-stream entry keeps PDFs selectable when a provider reports no type
    // (otherwise DocumentsUI greys them out as "not supported").
    if (accept.includes("pdf")) parts.push(".pdf", "application/pdf", "application/octet-stream");
    if (accept.includes("image")) parts.push("image/*", ".jpg", ".jpeg", ".png", ".webp", ".gif", ".heic", ".heif");
    if (accept.includes("text")) parts.push(".txt", ".md", ".csv", "text/plain", "text/markdown", "text/csv");
    // pickFiles clicks the input synchronously, inside the tap that called us (iOS needs that).
    const files = await pickFiles({ accept: parts.join(","), multiple: true });
    await handleFiles(files);
  }, [accept, disabled, handleFiles]);

  // Paste support on the whole window while this zone is mounted.
  useEffect(() => {
    if (disabled) return;
    const onPaste = (e: ClipboardEvent) => {
      if (e.defaultPrevented) return;
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) return;
      const files = filesFromTransfer(e.clipboardData);
      if (files.length) {
        e.preventDefault();
        void handleFiles(files);
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, [disabled, handleFiles]);

  return (
    <section
      aria-label={label ?? "Add files"}
      data-testid="dropzone"
      className={`dropzone group relative cursor-pointer overflow-hidden rounded-card-l border-2 transition-colors ${
        hot ? "dropzone-hot border-amber bg-surface" : "border-dashed border-line bg-transparent"
      } ${variant === "hero" ? "flex flex-col justify-center px-6 py-10" : "px-4 py-6 md:py-14"} ${className ?? ""}`}
      onClick={(e) => {
        const t = e.target as HTMLElement;
        if (t.closest("button,a,input,textarea")) return;
        void openPicker();
      }}
      onDragEnter={(e) => {
        if (disabled) return;
        e.preventDefault();
        depth.current += 1;
        setHot(true);
      }}
      onDragOver={(e) => {
        e.preventDefault();
      }}
      onDragLeave={() => {
        depth.current -= 1;
        if (depth.current <= 0) {
          depth.current = 0;
          setHot(false);

        }
      }}
      onDrop={async (e) => {
        if (disabled) return;
        e.preventDefault();
        depth.current = 0;
        setHot(false);

        void handleFiles(filesFromTransfer(e.dataTransfer));
      }}
    >
      {/* marching dashes */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
        preserveAspectRatio="none"
        viewBox="0 0 100 100"
      >
        <rect
          x="1"
          y="1"
          width="98"
          height="98"
          fill="none"
          stroke="var(--amber)"
          strokeWidth="0.6"
          strokeDasharray="4 3"
          className={hot && !reduce ? "pg-march" : ""}
          style={{ opacity: hot ? 1 : 0, transition: "opacity .15s" }}
        />
      </svg>

      <div className="drop-glow relative z-10 flex flex-col items-center gap-3">
        {variant === "hero" ? (
          <>
            <motion.div
              aria-hidden="true"
              className="flex h-[68px] w-[68px] items-center justify-center rounded-pill border-2 border-dashed border-amber text-amber"
              animate={hot && !reduce ? { scale: [1, 1.08, 1] } : { scale: 1 }}
              transition={hot && !reduce ? { duration: 1.1, repeat: Infinity, ease: "easeInOut" } : undefined}
            >
              <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 5v14M5 12h14" />
              </svg>
            </motion.div>
            {label ? <span className="text-body font-bold text-cream">{label}</span> : <span className="text-body font-bold text-cream">Add file</span>}
            <span className="text-small text-muted">{hint ?? "Drop or paste a PDF. Files never leave your device."}</span>
          </>
        ) : (
          <span id="dz-label" className="text-body font-bold text-cream">
            {label ?? "Add file"}
          </span>
        )}
        {variant === "inline" ? (
          <div>{children}</div>
        ) : (
          <div>{children}</div>
        )}
        <VisuallyHiddenPicker onOpen={openPicker} />
        {accept.includes("pdf") && !disabled ? (
          <button
            type="button"
            className="min-h-[44px] rounded-[10px] px-4 text-small font-semibold text-shell-mute underline-offset-4 hover:text-cream hover:underline"
            onClick={async (e) => {
              e.stopPropagation();
              try {
                const { generateSamplePdf } = await import("@/lib/sample");
                const file = await generateSamplePdf();
                await handleFiles([file]);
              } catch {
                toast.error("The sample file could not be created. Try again.");
              }
            }}
          >
            Try a sample file
          </button>
        ) : null}
      </div>
      {recoveries.length ? (
        <div className="relative z-10 mx-4 mb-4 mt-2 space-y-2">
          {recoveries.map((rec, i) => (
            <div key={`${rec.name}-${i}`} className="flex flex-wrap items-center gap-3 rounded-[10px] border border-line bg-surface px-3.5 py-2.5 text-left">
              <p className="min-w-0 flex-1 text-[13px] text-text-2">
                <span className="font-medium text-cream">{rec.name}</span> could not be opened.
              </p>
              <button
                type="button"
                className="h-10 rounded-[9px] bg-amber px-3.5 text-[13px] font-semibold text-ink"
                onClick={() => {
                  const item: FileItem = { id: nextId(), file: rec.file, name: rec.name, size: rec.file.size, kind: "pdf" };
                  addFilesToTool("repair", [item]);
                  setRecoveries((prev) => prev.filter((_, j) => j !== i));
                  router.push("/repair-pdf");
                }}
              >
                Try Repair
              </button>
              <button
                type="button"
                aria-label="Dismiss"
                className="flex h-10 w-10 items-center justify-center rounded-[9px] text-shell-mute hover:bg-shell-hover hover:text-cream"
                onClick={() => setRecoveries((prev) => prev.filter((_, j) => j !== i))}
              >
                <IconClose width={14} height={14} />
              </button>
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}

function VisuallyHiddenPicker(props: { onOpen: () => void | Promise<void> }) {
  return (
    <button
      type="button"
      className="min-h-[44px] rounded-pill px-4 text-small font-bold text-amber underline-offset-4 hover:underline"
      onClick={() => void props.onOpen()}
    >
      Browse files
    </button>
  );
}

export const fileErrorCopy = fileErrors;
