"use client";

/**
 * Landing hero: split panel with a functional drop zone on the right.
 * Chrome (sidebar, topbar, palette) comes from SiteShell.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import { useRef, useState, type ReactNode } from "react";
import { SiteShell } from "@/components/site/SiteShell";
import { IconGitHub } from "@/components/ui/Social";
import { PRIMARY_COUNT } from "@/lib/tools";
import { filesFromTransfer, makeFileItems, pickFiles, type FileItem } from "@/lib/files";
import { useToolFiles } from "@/lib/store/docs";
import { toast } from "@/lib/store/toasts";
import { sound } from "@/lib/sound";
import { haptic } from "@/lib/haptics";
import { springs } from "@/lib/motion";
import { REPO_URL } from "@/lib/links";
import { useSettings } from "@/lib/store/settings";
import { translate } from "@/lib/i18n";

function DocCard({ lines, className = "", accent = false }: { lines: number[]; className?: string; accent?: boolean }) {
  return (
    <div className={`relative overflow-hidden rounded-[10px] border p-3.5 ${accent ? "border-gold/40 bg-gold/10" : "border-[#3A3A3A] bg-[#232323]"} ${className}`}>
      <svg viewBox="0 0 24 24" className="absolute right-0 top-0 h-6 w-6" aria-hidden="true">
        <path d="M24 0H14.5L24 9.5Z" fill={accent ? "rgba(223,160,26,0.35)" : "#2E2E2E"} />
      </svg>
      <div className="space-y-2.5 pt-3">
        {lines.map((w, i) => (
          <div key={i} className={`h-[5px] rounded-full ${accent ? "bg-gold/30" : "bg-[#3D3D3D]"}`} style={{ width: `${w}%` }} />
        ))}
      </div>
    </div>
  );
}

function DocsArt({ hot, reduce }: { hot: boolean; reduce: boolean }) {
  const spring = { type: "spring" as const, ...springs.soft };
  return (
    <motion.div
      className="relative h-[178px] w-[214px]"
      animate={reduce ? undefined : { y: [0, -6, 0] }}
      transition={reduce ? undefined : { duration: 5, repeat: Infinity, ease: "easeInOut" }}
      aria-hidden="true"
    >
      <motion.div className="absolute left-0 top-2" animate={{ rotate: hot ? -11 : -6, x: hot ? -16 : 0, y: hot ? -5 : 0 }} transition={spring}>
        <DocCard lines={[82, 100, 100, 58]} className="h-[148px] w-[116px]" />
      </motion.div>
      <motion.div className="absolute left-[76px] top-7" animate={{ rotate: hot ? 6 : 2, x: hot ? 14 : 0, y: hot ? 3 : 0 }} transition={spring}>
        <DocCard lines={[78, 100, 92, 44]} className="h-[148px] w-[116px]" />
      </motion.div>
      <motion.div className="absolute -bottom-1 -left-1" animate={{ rotate: hot ? -13 : -9, y: hot ? 6 : 0 }} transition={spring}>
        <DocCard lines={[70, 88]} accent className="h-[58px] w-[88px]" />
      </motion.div>
    </motion.div>
  );
}

export function LandingShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const reduce = useReducedMotion() ?? false;
  const [hot, setHot] = useState(false);
  const depth = useRef(0);
  const addFiles = useToolFiles((s) => s.add);
  const language = useSettings((s) => s.language);

  const handleFiles = async (files: File[]) => {
    if (!files.length) return;
    const given = await makeFileItems(files, { accept: ["pdf"], toolLabel: "this tool" });
    given.rejects.forEach((r) => toast.error(r.reason));
    if (!given.items.length) return;
    const items: FileItem[] = given.items;
    addFiles("home", items);
    sound.play("confirm");
    haptic("success");
    router.push(items.length > 1 ? "/merge-pdf" : "/app/tools");
  };

  const openPicker = async () => {
    const files = await pickFiles({ accept: ".pdf,application/pdf,application/octet-stream", multiple: true });
    await handleFiles(files);
  };

  return (
    <SiteShell crumb="Home" openApp landingMobile>
      <div className="mx-auto w-full max-w-[1120px] px-4 pt-4 md:px-5 md:pt-4">
        <section aria-label="Bifolium introduction" className="grid overflow-hidden rounded-[16px] border border-line bg-shell-panel lg:min-h-[500px] lg:grid-cols-[1.04fr_0.96fr]">
          <div className="flex flex-col justify-center px-6 py-10 md:px-10 lg:py-12 lg:pl-[52px] lg:pr-9">
            <p className="mb-4 text-[13px] text-shell-mute">
              <b className="font-semibold text-text-2">{translate(language, "tagline")}</b> {translate(language, "freePrivate")}
            </p>
            <h1 className="max-w-[470px] font-body text-[clamp(30px,3.2vw,40px)] font-semibold leading-[1.18] tracking-[-0.025em]">
              Every essential PDF tool, without the <span className="text-gold">upload</span>.
            </h1>
            <p className="mt-4 max-w-[410px] text-[15px] leading-[1.65] text-shell-mute">
              Merge, split, compress, convert and sign documents locally in your browser. Processing happens on this device, not on a server.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => void openPicker()}
                className="inline-flex h-[50px] items-center gap-2.5 rounded-[10px] bg-gold px-5 text-[14px] font-semibold text-[#211503] transition-transform active:scale-[0.98]"
              >
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M7 3h7l4 4v13a1 1 0 01-1 1H7a1 1 0 01-1-1V4a1 1 0 011-1z" />
                  <path d="M14 3v4h4M12 11v7M9.5 15.5L12 18l2.5-2.5" />
                </svg>
                {translate(language, "chooseFile")}
              </button>
              <Link href="#tools" className="inline-flex h-[50px] items-center rounded-[10px] border border-line px-[18px] text-[14px] font-medium text-text-2 hover:bg-shell-hover">
                {translate(language, "browseTools")}
              </Link>
            </div>
            <p className="mt-[22px] text-[13px] text-dim-2">
              <b className="font-semibold text-text-2">{PRIMARY_COUNT} tools</b>
              <span className="mx-2.5 text-[#444]">|</span>No sign-up required
            </p>
          </div>

          <div
            role="button"
            tabIndex={0}
            aria-label="Add a PDF file"
            onClick={() => void openPicker()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                void openPicker();
              }
            }}
            onDragEnter={(e) => {
              e.preventDefault();
              depth.current += 1;
              setHot(true);
            }}
            onDragOver={(e) => e.preventDefault()}
            onDragLeave={(e) => {
              e.preventDefault();
              depth.current -= 1;
              if (depth.current <= 0) {
                depth.current = 0;
                setHot(false);
              }
            }}
            onDrop={async (e) => {
              e.preventDefault();
              depth.current = 0;
              setHot(false);
              await handleFiles(filesFromTransfer(e.dataTransfer));
            }}
            className={`m-3.5 flex cursor-pointer flex-col items-center justify-center rounded-[12px] border border-dashed bg-shell-inset px-6 py-10 text-center transition-colors lg:m-[14px] lg:ml-1 ${
              hot ? "border-gold" : "border-[#3A3A3A] hover:border-[#4A4A4A]"
            }`}
          >
            <DocsArt hot={hot} reduce={reduce} />
            <p className={`mt-6 text-[18px] font-semibold tracking-[-0.01em] transition-colors ${hot ? "text-gold" : "text-cream"}`}>
              {hot ? translate(language, "releaseToAdd") : translate(language, "dragDrop")}
            </p>
            <p className="mt-1.5 max-w-[300px] text-[13px] leading-[1.55] text-shell-mute">
              {translate(language, "dropHint")}
            </p>
          </div>
        </section>

        <p className="mb-2 mt-[18px] text-center text-[12px] text-dim-2">Built for private document work</p>
        <section aria-label="Proof of privacy" className="grid overflow-hidden rounded-[14px] border border-line bg-shell-panel2 md:grid-cols-3 lg:grid-cols-[1fr_1fr_1fr_auto]">
          <Link href="/proof" className="flex items-center gap-3 px-5 py-[18px] transition-colors hover:bg-shell-hover">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#9D9D9D" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true" className="flex-none">
              <path d="M12 3l8 3v6c0 4.5-3.2 7.7-8 9-4.8-1.3-8-4.5-8-9V6z" />
              <path d="M9 12l2 2 4-4" />
            </svg>
            <span>
              <span className="block text-[14px] font-semibold">No server uploads</span>
              <span className="block text-[12px] text-shell-mute">Outbound connections are blocked by policy</span>
            </span>
          </Link>
          <a href={REPO_URL} target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 border-t border-line-soft px-5 py-[18px] transition-colors hover:bg-shell-hover md:border-l md:border-t-0">
            <span className="text-shell-mute"><IconGitHub size={17} /></span>
            <span>
              <span className="block text-[14px] font-semibold">Open source</span>
              <span className="block text-[12px] text-shell-mute">The full codebase is public</span>
            </span>
          </a>
          <Link href="/app" className="flex items-center gap-3 border-t border-line-soft px-5 py-[18px] transition-colors hover:bg-shell-hover md:border-l md:border-t-0">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#9D9D9D" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true" className="flex-none">
              <rect x="7" y="2.5" width="10" height="19" rx="2.5" />
              <path d="M11 18.2h2" />
            </svg>
            <span>
              <span className="block text-[14px] font-semibold">Works offline</span>
              <span className="block text-[12px] text-shell-mute">Install once, use anywhere</span>
            </span>
          </Link>
          <Link href="/privacy" className="flex items-center border-t border-line-soft px-5 py-[18px] text-[13px] font-medium text-shell-mute transition-colors hover:bg-shell-hover hover:text-cream md:col-span-3 lg:col-span-1 lg:border-l lg:border-t-0">
            How privacy works
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" className="ml-1.5" aria-hidden="true">
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </Link>
        </section>
      </div>

      {children}
    </SiteShell>
  );
}
