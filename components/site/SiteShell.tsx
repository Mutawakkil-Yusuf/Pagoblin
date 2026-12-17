"use client";

/**
 * Shared site shell: fixed sidebar (collapsible), top search bar with the
 * Ctrl+K palette, and phone top bar. Used by the landing page and by every
 * AppPage screen so the whole product feels like one app.
 */
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useState, type ReactNode } from "react";
import { BifoliumMark } from "@/components/ui/Logo";
import { CommandPalette } from "@/components/site/CommandPalette";
import { InstallButton } from "@/components/pwa/InstallButton";
import { HeaderActions } from "@/components/nav/Chrome";
import { IconBack, IconCheck, IconFlows, IconGear, IconHome, IconSoundOff, IconSoundOn, IconTools } from "@/components/ui/Icons";
import { IconGitHub, IconX } from "@/components/ui/Social";
import { LIBRARY_TOOLS, TOOL_GROUPS, readRecentTools, recordRecentTool, type ToolEntry } from "@/lib/tools";
import { useSettings } from "@/lib/store/settings";
import { sound } from "@/lib/sound";
import { haptic } from "@/lib/haptics";
import { springs } from "@/lib/motion";
import { translate } from "@/lib/i18n";
import { REPO_URL, X_URL } from "@/lib/links";

function GroupIcon({ d }: { d: string }) {
  return (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="flex-none">
      <path d={d} />
    </svg>
  );
}

const IconClock = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true" className="flex-none">
    <circle cx="12" cy="12" r="9" />
    <path d="M12 7v5l3 2" />
  </svg>
);

const IconSupport = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true" className="flex-none">
    <path d="M4 13a8 8 0 0116 0" />
    <rect x="2.5" y="13" width="4" height="6" rx="1.8" />
    <rect x="17.5" y="13" width="4" height="6" rx="1.8" />
    <path d="M19.5 19a3 3 0 01-3 3h-2.5" />
  </svg>
);

const IconShield = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true" className="flex-none">
    <path d="M12 3l8 3v6c0 4.5-3.2 7.7-8 9-4.8-1.3-8-4.5-8-9V6z" />
  </svg>
);

const IconSearch = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true" className="flex-none">
    <circle cx="11" cy="11" r="7" />
    <path d="M20 20l-3.8-3.8" />
  </svg>
);

function crumbFor(pathname: string, fallback?: string): string {
  if (fallback) return fallback;
  if (pathname === "/" || pathname === "/app") return "Home";
  const tool = LIBRARY_TOOLS.find((t) => t.href === pathname);
  if (tool) return tool.name;
  if (pathname.startsWith("/app/tools")) return "Tools";
  if (pathname.startsWith("/flows")) return "Flows";
  if (pathname.startsWith("/settings")) return "Settings";
  if (pathname.startsWith("/proof")) return "Proof of privacy";
  const seg = pathname.split("/").filter(Boolean)[0] ?? "Home";
  return seg.charAt(0).toUpperCase() + seg.slice(1).replace(/-/g, " ");
}

export function SiteShell(props: {
  children: ReactNode;
  crumb?: string;
  back?: string;
  /** Show the gold "Open app" topbar action (landing only). */
  openApp?: boolean;
  /** Landing-style phone bar (mark + wordmark + search + Open app). */
  landingMobile?: boolean;
}) {
  const { children, crumb, back, openApp = false, landingMobile = false } = props;
  const pathname = usePathname() ?? "/";
  const router = useRouter();
  const reduce = useReducedMotion() ?? false;
  const [collapsed, setCollapsed] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({});
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [recent, setRecent] = useState<ToolEntry[]>([]);
  const soundOn = useSettings((s) => s.soundOn);
  const language = useSettings((s) => s.language);
  const setSoundOn = useSettings((s) => s.setSoundOn);

  useEffect(() => {
    try {
      setCollapsed(localStorage.getItem("pagoblin.sidebar-collapsed") === "1");
    } catch {
      /* storage unavailable: default expanded */
    }
    setRecent(readRecentTools());
  }, []);

  useEffect(() => {
    const tool = LIBRARY_TOOLS.find((t) => t.href === pathname);
    if (tool) setRecent(recordRecentTool(tool.href));
  }, [pathname]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      } else if (e.key === "Escape") {
        setPaletteOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const toggleCollapsed = () => {
    setCollapsed((v) => {
      const next = !v;
      try {
        localStorage.setItem("pagoblin.sidebar-collapsed", next ? "1" : "0");
      } catch {
        /* ignore */
      }
      return next;
    });
  };

  const pickTool = (tool: ToolEntry) => {
    setRecent(recordRecentTool(tool.href));
    setPaletteOpen(false);
    sound.play("pop");
    router.push(tool.href);
  };

  const label = crumbFor(pathname, crumb);
  const toolHere = LIBRARY_TOOLS.find((t) => t.href === pathname);
  const homeActive = pathname === "/" || pathname === "/app";
  const flowsActive = pathname.startsWith("/flows");
  const toolsActive = pathname.startsWith("/app/tools") || Boolean(toolHere && toolHere.href !== "/flows");
  const homeHref = pathname === "/" ? "/" : "/app";

  const sideItem = "flex h-[34px] items-center gap-2.5 rounded-[8px] px-2.5 text-text-2 hover:bg-shell-hover";
  const sideActive = "bg-shell-hover font-medium text-cream";
  const centered = collapsed ? "justify-center px-0" : "";

  return (
    <div className="min-h-dvh bg-shell-bg text-cream">
      {/* Sidebar */}
      <aside aria-label="Bifolium sections" className={`fixed inset-y-0 left-0 z-40 hidden flex-col overflow-y-auto border-r border-line bg-shell-side px-3 pb-3 pt-3.5 transition-[width] duration-300 ease-out md:flex ${collapsed ? "md:w-[84px]" : "md:w-[264px]"}`}>
        <div className={`mb-4 flex h-11 items-center gap-2.5 px-2 ${collapsed ? "justify-center px-0" : ""}`}>
          <BifoliumMark size={34} className="flex-none" />
          {!collapsed ? <span className="flex-1 text-[15px] font-semibold tracking-[-0.01em]">Bifolium</span> : null}
          <button
            type="button"
            onClick={toggleCollapsed}
            aria-expanded={!collapsed}
            aria-label={collapsed ? translate(language, "expand") : translate(language, "collapse")}
            className="flex h-9 w-9 flex-none items-center justify-center rounded-[8px] text-dim-2 hover:bg-shell-hover hover:text-text-2"
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true" style={{ transform: collapsed ? "scaleX(-1)" : undefined }}>
              <rect x="3" y="4" width="18" height="16" rx="3" />
              <path d="M9.5 4v16" />
            </svg>
          </button>
        </div>

        {!collapsed ? <p className="px-2.5 pb-1.5 pt-1 text-[12px] text-dim-2">{translate(language, "menu")}</p> : null}
        <nav aria-label="Primary" className="flex flex-col gap-0.5">
          <Link href={homeHref} aria-current={homeActive ? "page" : undefined} title={collapsed ? "Home" : undefined} className={`${sideItem} ${centered} ${homeActive ? sideActive : ""}`}>
            <IconHome width={17} height={17} />
            {!collapsed ? <span>{translate(language, "home")}</span> : null}
          </Link>
          {recent.length ? (
            <Link href={recent[0].href} title={collapsed ? "Recent" : undefined} className={`${sideItem} ${centered}`}>
              <IconClock />
              {!collapsed ? <span>{translate(language, "recent")}</span> : null}
            </Link>
          ) : null}
          <Link href="/app/tools" aria-current={toolsActive ? "page" : undefined} title={collapsed ? "All tools" : undefined} className={`${sideItem} ${centered} ${toolsActive ? sideActive : ""}`}>
            <IconTools width={17} height={17} />
            {!collapsed ? <span>{translate(language, "allTools")}</span> : null}
          </Link>
          <Link href="/flows" aria-current={flowsActive ? "page" : undefined} title={collapsed ? "Flows" : undefined} className={`${sideItem} ${centered} ${flowsActive ? sideActive : ""}`}>
            <IconFlows width={17} height={17} />
            {!collapsed ? <span>{translate(language, "flows")}</span> : null}
          </Link>
        </nav>

        {!collapsed ? <p className="px-2.5 pb-1.5 pt-4 text-[12px] text-dim-2">{translate(language, "pdfTools")}</p> : null}
        <div className="mt-1 flex flex-col gap-0.5">
          {TOOL_GROUPS.map((group) => {
            const open = Boolean(openGroups[group.id]);
            if (collapsed) {
              return (
                <Link key={group.id} href="/app/tools" title={group.label} aria-label={`${group.label} tools`} className={`${sideItem} justify-center px-0`}>
                  <GroupIcon d={group.icon} />
                </Link>
              );
            }
            return (
              <div key={group.id}>
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setOpenGroups((s) => ({ ...s, [group.id]: !s[group.id] }))}
                  className={`${sideItem} w-full text-left`}
                >
                  <span className="text-shell-mute"><GroupIcon d={group.icon} /></span>
                  <span className="flex-1">{group.label}</span>
                  <span className="text-[12px] tabular-nums text-dim-2">{group.tools.length}</span>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true" className="text-dim-2 transition-transform duration-150" style={{ transform: open ? "rotate(180deg)" : undefined }}>
                    <path d="M6 9l6 6 6-6" />
                  </svg>
                </button>
                <AnimatePresence initial={false}>
                  {open ? (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: "auto", opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={reduce ? { duration: 0 } : { type: "spring", ...springs.soft }}
                      className="overflow-hidden"
                    >
                      <div className="pb-1.5 pl-[37px] pr-2 pt-0.5">
                        {group.tools.map((tool) => (
                          <Link key={tool.href} href={tool.href} aria-current={pathname === tool.href ? "page" : undefined} className={`block rounded-[6px] px-1.5 py-[5px] text-[13px] hover:bg-shell-hover ${pathname === tool.href ? "font-medium text-cream" : "text-shell-mute"}`}>
                            {tool.name}
                          </Link>
                        ))}
                      </div>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>
            );
          })}
        </div>

        <div className="flex-1" />
        <div className="mt-3 border-t border-line-soft pt-2.5">
          <nav aria-label="Account and support" className="flex flex-col gap-0.5">
            <Link href="/settings" aria-current={pathname === "/settings" ? "page" : undefined} title={collapsed ? "Settings" : undefined} className={`${sideItem} ${centered} ${pathname === "/settings" ? sideActive : ""}`}>
              <IconGear width={17} height={17} />
              {!collapsed ? <span>{translate(language, "settings")}</span> : null}
            </Link>
            <Link href="/support" title={collapsed ? "Support" : undefined} className={`${sideItem} ${centered}`}>
              <IconSupport />
              {!collapsed ? <span>{translate(language, "support")}</span> : null}
            </Link>
            <Link href="/privacy" title={collapsed ? "Privacy" : undefined} className={`${sideItem} ${centered}`}>
              <IconShield />
              {!collapsed ? <span>{translate(language, "privacy")}</span> : null}
            </Link>
            <Link href="/proof" aria-current={pathname === "/proof" ? "page" : undefined} title={collapsed ? "Proof of privacy" : undefined} className={`${sideItem} ${centered} ${pathname === "/proof" ? sideActive : ""}`}>
              <span className="text-shell-mute"><IconCheck width={17} height={17} /></span>
              {!collapsed ? <span>{translate(language, "proof")}</span> : null}
            </Link>
          </nav>
          <div className={`mt-2.5 flex gap-2 ${collapsed ? "flex-col items-center" : ""}`}>
            <a href={REPO_URL} target="_blank" rel="noopener noreferrer" title="Source code" className={`flex h-[38px] flex-none items-center justify-center gap-2 rounded-[9px] border border-line text-[13px] font-medium text-text-2 hover:bg-shell-hover ${collapsed ? "w-[38px]" : "flex-1"}`}>
              <IconGitHub size={15} />
              {!collapsed ? <span>{translate(language, "source")}</span> : null}
            </a>
            <a href={X_URL} target="_blank" rel="noopener noreferrer" aria-label="Bifolium on X" className="flex h-[38px] w-[38px] flex-none items-center justify-center rounded-[9px] border border-line text-shell-mute hover:bg-shell-hover hover:text-cream">
              <IconX size={13} />
            </a>
          </div>
        </div>
      </aside>

      {/* Main column */}
      <div className={`min-w-0 transition-[padding] duration-300 ease-out ${collapsed ? "md:pl-[84px]" : "md:pl-[264px]"}`}>
        {landingMobile ? (
          <div className="sticky top-0 z-40 flex h-14 items-center gap-2.5 border-b border-line bg-shell-bg px-4 md:hidden">
            <BifoliumMark size={32} />
            <span className="flex-1 text-[15px] font-semibold">Bifolium</span>
            <button type="button" onClick={() => setPaletteOpen(true)} aria-label="Search tools" className="flex h-[42px] w-[42px] items-center justify-center rounded-[9px] border border-line text-shell-mute">
              <IconSearch />
            </button>
            <Link href="/app" className="inline-flex h-[42px] items-center rounded-[9px] bg-gold px-4 text-[13px] font-semibold text-[#211503]">
              {translate(language, "openApp")}
            </Link>
          </div>
        ) : (
          <div className="sticky top-0 z-40 flex items-center gap-2.5 border-b border-line bg-shell-bg/90 px-4 pb-2.5 pt-[max(10px,env(safe-area-inset-top))] backdrop-blur md:hidden">
            {back ? (
              <>
                <div className="flex w-[100px]">
                  <Link href={back} aria-label="Back" className="flex h-[42px] w-[42px] items-center justify-center rounded-[9px] border border-line bg-shell-panel text-text-2">
                    <IconBack width={17} height={17} />
                  </Link>
                </div>
                <div className="min-w-0 flex-1 text-center">
                  <span className="block truncate text-[15px] font-semibold text-cream">{label}</span>
                </div>
              </>
            ) : (
              <>
                <BifoliumMark size={36} />
                <span className="flex-1" />
              </>
            )}
            <div className="flex w-[100px] justify-end">
              <HeaderActions />
            </div>
          </div>
        )}

        <header className="sticky top-0 z-40 hidden h-[60px] items-center gap-2.5 border-b border-line bg-shell-bg px-[18px] md:flex">
          {back ? (
            <span className="flex items-center gap-2.5">
              <Link href={back} aria-label="Back" className="flex h-[38px] w-[38px] items-center justify-center rounded-[9px] border border-line bg-shell-panel text-text-2 hover:bg-shell-hover hover:text-cream">
                <IconBack width={16} height={16} />
              </Link>
              <span className="whitespace-nowrap font-medium text-text-2">{label}</span>
            </span>
          ) : (
            <span className="whitespace-nowrap font-medium text-text-2">{label}</span>
          )}
          <button
            type="button"
            onClick={() => setPaletteOpen(true)}
            aria-haspopup="dialog"
            className="ml-auto flex h-[38px] w-[min(400px,42vw)] items-center gap-2 rounded-[9px] border border-line bg-shell-input px-3 text-[13px] text-dim-2 transition-colors hover:border-[#363636]"
          >
            <IconSearch />
            {translate(language, "searchTools")}
            <span className="ml-auto flex gap-1">
              <kbd>ctrl</kbd>
              <kbd>k</kbd>
            </span>
          </button>
          <span className="h-[22px] w-px bg-line" aria-hidden="true" />
          <button
            type="button"
            aria-label={soundOn ? "Turn sound off" : "Turn sound on"}
            aria-pressed={soundOn}
            onClick={() => {
              setSoundOn(!soundOn);
              sound.play(soundOn ? "toggle-off" : "toggle-on");
              haptic("tap");
            }}
            className="flex h-[38px] w-[38px] items-center justify-center rounded-[9px] text-shell-mute hover:bg-shell-hover hover:text-cream"
          >
            {soundOn ? <IconSoundOn width={17} height={17} /> : <IconSoundOff width={17} height={17} />}
          </button>
          <a href={REPO_URL} target="_blank" rel="noopener noreferrer" aria-label="Bifolium source code on GitHub" className="flex h-[38px] w-[38px] items-center justify-center rounded-[9px] text-shell-mute hover:bg-shell-hover hover:text-cream">
            <IconGitHub size={17} />
          </a>
          <InstallButton label={translate(language, "install")} className="inline-flex h-[38px] items-center rounded-[9px] border border-line px-3.5 text-[13px] font-medium text-text-2 hover:bg-shell-hover" />
          {openApp ? (
            <Link href="/app" className="inline-flex h-[38px] items-center rounded-[9px] bg-gold px-4 text-[13px] font-semibold text-[#211503] transition-transform active:scale-[0.97]">
              {translate(language, "openApp")}
            </Link>
          ) : null}
        </header>

        {children}
      </div>

      <CommandPalette open={paletteOpen} tools={LIBRARY_TOOLS} recent={recent} onClose={() => setPaletteOpen(false)} onPick={pickTool} />
    </div>
  );
}
