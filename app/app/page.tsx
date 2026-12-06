"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { AppPage } from "@/components/nav/AppPage";
import { DropZone } from "@/components/ui/DropZone";
import { IconClose } from "@/components/ui/Icons";
import { makeFileItems, nextId, type FileItem } from "@/lib/files";
import { useToolFiles } from "@/lib/store/docs";
import { useSettings } from "@/lib/store/settings";
import { ALL_TOOLS, FLOWS_TOOL, LIBRARY_TOOLS, type ToolEntry } from "@/lib/tools";
import { listHistory, deleteHistoryEntry, clearHistory, type HistoryEntry } from "@/lib/history";
import { activeToolForPath, addFilesToTool } from "@/lib/toolRouting";
import { formatBytes } from "@/lib/format";
import { springs, riseIn } from "@/lib/motion";
import { Welcome } from "@/components/welcome/Welcome";

const STUDENT_ORDER = [
  "/ocr-pdf", "/compress-pdf", "/merge-pdf", "/pdf-to-text", "/split-pdf", "/crop-pdf",
  "/annotate-pdf", "/convert-pdf", "/organize-pdf", "/redact-pdf", "/batch-pdf", "/sign-pdf",
  "/form-pdf", "/repair-pdf", "/diff-pdf", "/finish-pdf", "/print-pdf", "/outline-pdf",
  "/verify-pdf", "/protect-pdf", "/sanitize-pdf", "/pdf-metadata",
];
const PROFESSIONAL_ORDER = [
  "/redact-pdf", "/sanitize-pdf", "/merge-pdf", "/sign-pdf", "/compress-pdf", "/batch-pdf",
  "/protect-pdf", "/diff-pdf", "/finish-pdf", "/verify-pdf", "/convert-pdf", "/organize-pdf",
  "/ocr-pdf", "/split-pdf", "/crop-pdf", "/annotate-pdf", "/print-pdf", "/outline-pdf",
  "/form-pdf", "/repair-pdf", "/pdf-metadata",
];
const GENERAL_ORDER = [
  "/merge-pdf", "/split-pdf", "/organize-pdf", "/compress-pdf", "/convert-pdf",
  "/sign-pdf", "/redact-pdf", "/ocr-pdf", "/batch-pdf", "/crop-pdf",
];

function buildQuickFixes(persona: string): ToolEntry[] {
  const order = persona === "student" ? STUDENT_ORDER : persona === "professional" ? PROFESSIONAL_ORDER : GENERAL_ORDER;
  const picked = order
    .map((href) => ALL_TOOLS.find((t) => t.href === href))
    .filter((t): t is ToolEntry => Boolean(t))
    .slice(0, 9);
  return [...picked, FLOWS_TOOL];
}

const SHORT_SUBS: Record<string, string> = {
  "/merge-pdf": "Combine files",
  "/split-pdf": "Extract pages",
  "/organize-pdf": "Reorder pages",
  "/compress-pdf": "Target size",
  "/convert-pdf": "PDF and images",
  "/sign-pdf": "Draw or type",
  "/redact-pdf": "Remove content",
  "/ocr-pdf": "Searchable scans",
  "/batch-pdf": "Queue and zip",
  "/flows": "Chain steps",
};

const DocIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M7 3h7l4 4v13a1 1 0 01-1 1H7a1 1 0 01-1-1V4a1 1 0 011-1z" />
    <path d="M14 3v4h4" />
  </svg>
);

export default function AppHome() {
  const add = useToolFiles((s) => s.add);
  const router = useRouter();
  const persona = useSettings((s) => s.persona);
  const historyEnabled = useSettings((s) => s.historyEnabled);
  const quickFixes = useMemo(() => buildQuickFixes(persona), [persona]);
  const [history, setHistory] = useState<HistoryEntry[]>([]);

  useEffect(() => {
    if (!historyEnabled) {
      setHistory([]);
      return;
    }
    let alive = true;
    void listHistory().then((entries) => {
      if (alive) setHistory(entries);
    });
    return () => {
      alive = false;
    };
  }, [historyEnabled]);

  const openHistory = (entry: HistoryEntry) => {
    const file = new File([entry.blob], entry.name, { type: entry.type || "application/pdf" });
    const item: FileItem = { id: nextId(), file, name: entry.name, size: entry.size, kind: "pdf" };
    addFilesToTool(activeToolForPath(entry.href), [item]);
    router.push(entry.href);
  };

  const removeHistory = async (id: string) => {
    await deleteHistoryEntry(id);
    setHistory((prev) => prev.filter((e) => e.id !== id));
  };

  const onFiles = async (items: FileItem[]) => {
    add("home", items);
    // One file: straight to tools to pick a job. Many: merge is the obvious first move.
    router.push(items.length > 1 ? "/merge-pdf" : "/app/tools");
  };

  return (
    <AppPage width="wide">
      <div className="mt-10 md:mt-8">
        <h1 className="font-display text-h2 tracking-[-1px] text-cream md:text-[44px] md:leading-[48px]">What needs fixing today?</h1>
        <p className="mt-2 text-body text-muted">Drop a PDF below, or pick a tool. Everything runs on this device.</p>
      </div>

      {historyEnabled && history.length ? (
        <section aria-label="Recent files" className="mt-8">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-h3 text-cream">Recent files</h2>
            <button
              type="button"
              className="text-[13px] font-medium text-shell-mute hover:text-cream"
              onClick={async () => {
                await clearHistory();
                setHistory([]);
              }}
            >
              Clear
            </button>
          </div>
          <div className="mt-3 overflow-hidden rounded-[14px] border border-line bg-shell-panel">
            {history.map((entry, i) => {
              const tool = LIBRARY_TOOLS.find((t) => t.href === entry.href);
              return (
                <div key={entry.id} className={`flex items-center gap-3.5 px-4 py-3 ${i > 0 ? "border-t border-line-soft" : ""}`}>
                  <span className="flex h-9 w-9 flex-none items-center justify-center rounded-[9px] border border-line bg-shell-panel2 text-shell-mute" aria-hidden="true">
                    <DocIcon />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-medium text-cream">{entry.name}</span>
                    <span className="block text-[12px] text-shell-mute">
                      {formatBytes(entry.size)} · {new Date(entry.at).toLocaleDateString(undefined, { month: "short", day: "numeric" })} · {tool?.name ?? "Tools"}
                    </span>
                  </span>
                  <button type="button" className="h-10 flex-none rounded-[9px] border border-line px-3.5 text-[13px] font-semibold text-text-2 hover:bg-shell-hover" onClick={() => openHistory(entry)}>
                    Open
                  </button>
                  <button type="button" aria-label={`Remove ${entry.name} from recent files`} className="flex h-10 w-10 flex-none items-center justify-center rounded-[9px] text-shell-mute hover:bg-shell-hover hover:text-cream" onClick={() => void removeHistory(entry.id)}>
                    <IconClose width={14} height={14} />
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {/* Phone: one column. Laptop: drop zone on the left, shortcuts on the right. */}
      <div className="mt-10 md:mt-8 lg:grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] lg:items-stretch lg:gap-12">
        <div className="mx-auto max-w-md lg:mx-0 lg:max-w-none">
          <DropZone accept={["pdf"]} onFiles={onFiles} variant="hero" className="lg:h-full lg:min-h-[420px]" />
        </div>

        <div>
          {/* Tip card with the amber card fanned behind, one tilted moment per screen */}
          <motion.section
            className="relative mx-auto mt-14 h-[150px] max-w-md md:mx-0 lg:mt-3 lg:max-w-none"
            {...riseIn(20)}
          >
            <div className="absolute inset-0 rounded-card bg-amber" style={{ transform: "rotate(-3deg)" }} aria-hidden="true" />
            <motion.div
              className="absolute inset-0 rounded-card bg-cream p-5 text-ink"
              animate={{ y: [0, -1.5, 0] }}
              transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
            >
              <h2 className="font-display text-[22px] font-semibold leading-6 tracking-[-0.02em]">Portal says max 2 MB?</h2>
              <p className="mt-1.5 w-[230px] text-body leading-5 md:w-full">Squeeze any PDF to the size it asks for.</p>
              <button
                type="button"
                className="absolute bottom-4 right-4 flex h-[44px] items-center gap-2 rounded-[10px] bg-amber px-4.5 font-semibold text-[14px] text-ink"
                onClick={() => router.push("/compress-pdf")}
              >
                Try it
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </button>
            </motion.div>
          </motion.section>

          {/* Quick fixes: quiet rows, two columns on wide screens */}
          <div className="mt-12 lg:mt-10">
            <h2 className="font-display text-h3 text-cream">Quick fixes</h2>
            <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
              {quickFixes.map((tool, i) => (
                <QuickFix key={tool.href} tool={tool} index={i} />
              ))}
            </div>
          </div>
        </div>
      </div>
      <Welcome />
    </AppPage>
  );
}

function QuickFix({ tool, index }: { tool: ToolEntry; index: number }) {
  return (
    <motion.a
      href={tool.href}
      className="group flex min-h-[56px] items-center gap-3 rounded-[12px] border border-line bg-surface px-3.5 py-2.5 hover:bg-shell-hover"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.03, duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
      whileHover={{ y: -2 }}
      whileTap={{ scale: 0.97 }}
    >
      <span className="flex h-9 w-9 flex-none items-center justify-center rounded-[9px] border border-line bg-shell-panel2 text-shell-mute" aria-hidden="true">
        <DocIcon />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[14px] font-medium text-cream">{tool.name}</span>
        <span className="block truncate text-[12px] text-shell-mute">{SHORT_SUBS[tool.href] ?? tool.short}</span>
      </span>
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true" className="flex-none text-dim-2 transition-transform group-hover:translate-x-0.5">
        <path d="M5 12h14M13 6l6 6-6 6" />
      </svg>
    </motion.a>
  );
}
