"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { filterTools, type ToolEntry } from "@/lib/tools";
import { springs } from "@/lib/motion";

const DOC = (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M7 3h7l4 4v13a1 1 0 01-1 1H7a1 1 0 01-1-1V4a1 1 0 011-1z" />
    <path d="M14 3v4h4" />
  </svg>
);

export function CommandPalette(props: {
  open: boolean;
  tools: ToolEntry[];
  recent: ToolEntry[];
  onClose: () => void;
  onPick: (tool: ToolEntry) => void;
}) {
  const { open, tools, recent, onClose, onPick } = props;
  const [query, setQuery] = useState("");
  const [sel, setSel] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const filtered = useMemo(() => filterTools(query, tools), [query, tools]);
  const showRecent = !query && recent.length > 0;

  useEffect(() => {
    if (!open) return;
    setQuery("");
    setSel(0);
    const t = setTimeout(() => inputRef.current?.focus(), 30);
    return () => clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (sel >= filtered.length) setSel(0);
  }, [filtered.length, sel]);

  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${sel}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [sel, filtered.length]);

  const pick = (tool: ToolEntry) => {
    onPick(tool);
  };

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          className="fixed inset-0 z-[100] flex items-start justify-center bg-black/60 px-4 pt-[10vh]"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label="Search tools"
        >
          <motion.div
            className="w-full max-w-[540px] overflow-hidden rounded-[12px] border border-[#303030] bg-shell-panel shadow-[0_20px_50px_rgba(0,0,0,0.5)]"
            initial={{ opacity: 0, y: 8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.98 }}
            transition={{ type: "spring", ...springs.snappy }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-2.5 border-b border-line-soft px-4 py-3">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#9D9D9D" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="M20 20l-3.8-3.8" />
              </svg>
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSel(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setSel((s) => Math.min(s + 1, filtered.length - 1));
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setSel((s) => Math.max(s - 1, 0));
                  } else if (e.key === "Enter") {
                    const tool = filtered[sel];
                    if (tool) pick(tool);
                  } else if (e.key === "Escape") {
                    onClose();
                  }
                }}
                placeholder="Search tools"
                aria-label="Search tools"
                className="min-w-0 flex-1 bg-transparent text-[15px] text-[#E8E8E8] outline-none placeholder:text-dim-2"
              />
              <kbd>esc</kbd>
            </div>

            <div ref={listRef} className="max-h-[44vh] overflow-auto p-1.5">
              {showRecent ? (
                <>
                  <p className="px-2.5 pb-1 pt-2 text-[11px] font-semibold text-dim-2">Recent</p>
                  {recent.map((tool) => (
                    <button
                      key={`recent-${tool.href}`}
                      type="button"
                      onClick={() => pick(tool)}
                      className="flex w-full items-center gap-3 rounded-[8px] px-2.5 py-2 text-left text-[#E8E8E8] hover:bg-shell-hover"
                    >
                      <span className="text-shell-mute">{DOC}</span>
                      <span className="min-w-0">
                        <span className="block font-medium">{tool.name}</span>
                        <span className="block truncate text-[12px] text-shell-mute">{tool.short}</span>
                      </span>
                      <span className="ml-auto flex-none text-[11px] text-dim-2">{tool.group}</span>
                    </button>
                  ))}
                  <p className="px-2.5 pb-1 pt-3 text-[11px] font-semibold text-dim-2">All tools</p>
                </>
              ) : null}
              {filtered.length ? (
                filtered.map((tool, i) => (
                  <button
                    key={tool.href}
                    type="button"
                    data-index={i}
                    onClick={() => pick(tool)}
                    onMouseEnter={() => setSel(i)}
                    className={`flex w-full items-center gap-3 rounded-[8px] px-2.5 py-2 text-left text-[#E8E8E8] ${i === sel ? "bg-shell-hover" : ""}`}
                  >
                    <span className="text-shell-mute">{DOC}</span>
                    <span className="min-w-0">
                      <span className="block font-medium">{tool.name}</span>
                      <span className="block truncate text-[12px] text-shell-mute">{tool.short}</span>
                    </span>
                    <span className="ml-auto flex-none text-[11px] text-dim-2">{tool.group}</span>
                  </button>
                ))
              ) : (
                <p className="px-2.5 py-3 text-[13px] text-shell-mute">No tools match your search.</p>
              )}
            </div>

            <div className="flex items-center gap-4 border-t border-line-soft px-4 py-2.5 text-[11px] text-dim-2">
              <span className="flex items-center gap-1.5"><kbd>↑</kbd><kbd>↓</kbd> navigate</span>
              <span className="flex items-center gap-1.5"><kbd>↵</kbd> open</span>
              <span className="flex items-center gap-1.5"><kbd>esc</kbd> close</span>
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
