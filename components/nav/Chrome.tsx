"use client";

import { BifoliumMark } from "@/components/ui/Logo";
/** Floating pill nav (phone) + round add button, action sheet, desktop top nav.
 * The active pill slides between items with a shared layoutId. */
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, LayoutGroup, motion } from "motion/react";
import { useState } from "react";
import { IconFlows, IconHome, IconPlus, IconTools, IconGear, IconSoundOff, IconSoundOn } from "@/components/ui/Icons";
import { useSettings } from "@/lib/store/settings";
import { sound } from "@/lib/sound";
import { haptic } from "@/lib/haptics";
import { springs } from "@/lib/motion";
import { pickFiles, makeFileItems, type FileKind } from "@/lib/files";
import { addFilesToTool, ACTIVE_TOOL_KINDS, activeToolForPath } from "@/lib/toolRouting";

const NAV_ITEMS = [
  { href: "/app", label: "Home", icon: IconHome },
  { href: "/app/tools", label: "Tools", icon: IconTools },
  { href: "/flows", label: "Flows", icon: IconFlows },
] as const;

export function AppChrome() {
  const pathname = usePathname();
  const isDesktopLayout = false; // replaced by CSS-driven rendering in both navs
  void isDesktopLayout;
  return (
    <>
      <PhoneNav pathname={pathname} />
      <AddButton />
    </>
  );
}

function activeFor(pathname: string): string {
  if (pathname.startsWith("/app/tools")) return "/app/tools";
  if (pathname.startsWith("/flows")) return "/flows";
  return "/app";
}

function PhoneNav({ pathname }: { pathname: string }) {
  const active = activeFor(pathname);
  return (
    <nav
      aria-label="App sections"
      className="md:hidden fixed bottom-[max(10px,env(safe-area-inset-bottom))] left-[10px] z-40 flex gap-0.5 rounded-[36px] border border-line bg-surface px-1.5 py-1.5 shadow-pop"
    >
      <LayoutGroup id="phone-nav">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const isActive = active === href;
          return (
            <Link
              key={href}
              href={href}
              aria-label={label}
              aria-current={isActive ? "page" : undefined}
              onClick={() => {
                sound.play("pop");
                haptic("tap");
              }}
              className="relative flex h-[50px] w-[50px] items-center justify-center rounded-[25px]"
            >
              {isActive && (
                <motion.span
                  layoutId="phone-nav-pill"
                  className="absolute inset-0 rounded-[25px] bg-amber"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                />
              )}
              <span className={`relative z-10 ${isActive ? "text-ink" : "text-muted"}`}>
                <Icon />
              </span>
            </Link>
          );
        })}
      </LayoutGroup>
    </nav>
  );
}

/** Round orange add button; rotates 90° when the action sheet opens. */
function AddButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <motion.button
        type="button"
        aria-label={open ? "Close add options" : "Add file"}
        aria-expanded={open}
        onClick={() => {
          sound.play(open ? "pop" : "confirm");
          haptic("tap");
          setOpen((v) => !v);
        }}
        className="fixed bottom-[max(10px,env(safe-area-inset-bottom))] right-[10px] z-50 flex h-[68px] w-[68px] items-center justify-center rounded-[34px] bg-gold text-ink shadow-pop md:hidden"
        animate={{ rotate: open ? 90 : 0 }}
        transition={{ type: "spring", ...springs.snappy }}
        whileTap={{ scale: 0.96 }}
      >
        <IconPlus width={30} height={30} />
      </motion.button>
      <AddSheet open={open} onClose={() => setOpen(false)} />
    </>
  );
}

export function AddSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const pathname = usePathname();
  const kinds: FileKind[] = ACTIVE_TOOL_KINDS(activeToolForPath(pathname));
  const go = (href: string) => {
    onClose();
    router.push(href);
  };
  return (
    <>
      {/* scrim */}
      <AnimatePresence>
        {open && (
          <motion.button
            type="button"
            aria-label="Close"
            className="fixed inset-0 z-40 bg-ink/60 md:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            onClick={onClose}
          />
        )}
      </AnimatePresence>

      {/* action sheet */}
      <AnimatePresence>
        {open && (
          <motion.div
            role="dialog"
            aria-label="Add files"
            className="fixed bottom-[calc(max(10px,env(safe-area-inset-bottom))+76px)] right-[10px] left-[10px] z-50 md:hidden"
            initial={{ y: 24, opacity: 0, scale: 0.98 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 18, opacity: 0, scale: 0.98 }}
            transition={{ type: "spring", ...springs.soft }}
          >
            <div className="rounded-card-l border border-line bg-surface p-2">
              <button
                className="flex min-h-[56px] w-full items-center gap-3 rounded-card px-4 text-left text-body font-bold text-cream"
                onClick={async () => {
                  onClose();
                  const files = await pickFiles({ accept: ".pdf,application/pdf,image/*", multiple: true });
                  if (!files.length) return;
                  const given = await makeFileItems(files, { accept: kinds, toolLabel: "this tool" });
                  if (given.items.length) {
                    sound.play("confirm");
                    haptic("success");
                    addFilesToTool(activeToolForPath(pathname), given.items);
                  }
                  given.rejects.forEach((r) =>
                    // careful error copy, no jokes
                    import("@/lib/store/toasts").then(({ toast }) => toast.error(r.reason)),
                  );
                }}
              >
                <IconPlus /> Add files here
              </button>
              <button
                className="flex min-h-[56px] w-full items-center gap-3 rounded-card px-4 text-left text-body font-bold text-cream"
                onClick={() => go("/app/tools")}
              >
                <IconTools /> Open tools
              </button>
              <button
                className="flex min-h-[56px] w-full items-center gap-3 rounded-card px-4 text-left text-body font-bold text-cream"
                onClick={() => go("/flows")}
              >
                <IconFlows /> New flow
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

/** Sound toggle + settings, shown in the phone top bar (and reusable anywhere). */
export function HeaderActions({ className = "" }: { className?: string }) {
  const pathname = usePathname();
  const soundOn = useSettings((s) => s.soundOn);
  const setSoundOn = useSettings((s) => s.setSoundOn);
  const btn = "flex h-[38px] w-[38px] items-center justify-center rounded-[9px] border border-line bg-shell-panel text-text-2 hover:bg-shell-hover hover:text-cream";
  return (
    <div className={`flex items-center gap-1.5 ${className}`}>
      <button
        type="button"
        aria-label={soundOn ? "Turn sound off" : "Turn sound on"}
        aria-pressed={soundOn}
        className={btn}
        onClick={() => {
          setSoundOn(!soundOn);
          sound.play(soundOn ? "toggle-off" : "toggle-on");
          haptic("tap");
        }}
      >
        {soundOn ? <IconSoundOn /> : <IconSoundOff />}
      </button>
      <Link
        href="/settings"
        aria-label="Settings"
        className={`${btn} ${pathname === "/settings" ? "text-amber" : "text-cream"}`}
        onClick={() => haptic("tap")}
      >
        <IconGear />
      </Link>
    </div>
  );
}

/** App navigation mark: the mature page-P logo (see components/ui/Logo). */
export function MiniMark() {
  return <BifoliumMark size={38} />;
}
