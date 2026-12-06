"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { AppPage } from "@/components/nav/AppPage";
import { useToolFiles } from "@/lib/store/docs";
import { TOOL_GROUPS } from "@/lib/tools";
import { easeOut } from "@/lib/motion";

const DocIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M7 3h7l4 4v13a1 1 0 01-1 1H7a1 1 0 01-1-1V4a1 1 0 011-1z" />
    <path d="M14 3v4h4" />
  </svg>
);

export default function ToolsGrid() {
  const homeFiles = useToolFiles((s) => s.files.home);
  // Files dropped on the Home hero flow to merge automatically when many,
  // otherwise they wait here and the person picks a tool.
  return (
    <AppPage width="wide">
      <div className="mt-10 md:mt-8">
        <h1 className="font-display text-[34px] font-semibold tracking-[-1px] text-cream md:text-[44px]">Tools</h1>
        {homeFiles.length === 1 ? (
          <p className="mt-1.5 text-[13px] text-shell-mute">“{homeFiles[0].name}” is ready. Pick a tool.</p>
        ) : null}
      </div>

      {TOOL_GROUPS.map((group, gi) => (
        <motion.section
          key={group.id}
          className="mt-9"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: gi * 0.05, duration: 0.3, ease: easeOut }}
          aria-label={group.label}
        >
          <h2 className="text-[13px] font-medium text-shell-mute">
            {group.label} <span className="text-dim-2">({group.tools.length})</span>
          </h2>
          <div className="mt-3 overflow-hidden rounded-[14px] border border-line bg-shell-panel">
            {group.tools.map((tool, i) => (
              <Link
                key={tool.href}
                href={tool.href}
                className={`group flex items-center gap-3.5 px-4 py-3.5 transition-colors hover:bg-shell-hover ${i > 0 ? "border-t border-line-soft" : ""}`}
              >
                <span className="flex h-9 w-9 flex-none items-center justify-center rounded-[9px] border border-line bg-shell-panel2 text-shell-mute" aria-hidden="true">
                  <DocIcon />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-medium text-cream">{tool.name}</span>
                  <span className="block truncate text-[12px] text-shell-mute">{tool.short}</span>
                </span>
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true" className="flex-none text-dim-2 transition-transform group-hover:translate-x-0.5">
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </Link>
            ))}
          </div>
        </motion.section>
      ))}

      <p className="mt-8 text-[13px] text-dim-2">
        Everything runs on this device. No uploads, no watermarks.
        <Link href="/flows" className="ml-2 font-medium text-shell-mute hover:text-cream">Open Flows</Link>
      </p>
    </AppPage>
  );
}
