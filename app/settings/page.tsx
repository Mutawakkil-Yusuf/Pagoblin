"use client";

import Link from "next/link";
import { AppPage } from "@/components/nav/AppPage";
import { Chip, Toggle } from "@/components/ui/core";
import { clearHistory } from "@/lib/history";
import { useSettings } from "@/lib/store/settings";
import { useToolFiles } from "@/lib/store/docs";
import { useDoneStore } from "@/lib/store/done";
import { clearFlows } from "@/lib/store/flows";
import { toast } from "@/lib/store/toasts";
import { haptic } from "@/lib/haptics";
import { VERSION } from "@/lib/version";
import { Credit, SourceLink, IconGitHub } from "@/components/ui/Social";
import { InstallButton } from "@/components/pwa/InstallButton";
import { OfflineRow } from "@/components/pwa/OfflineRow";
import { usePwa } from "@/lib/pwa";

export default function SettingsPage() {
  const s = useSettings();
  const { installed, deferred } = usePwa();
  const clearToolFiles = useToolFiles((st) => st.clearAll);
  const clearDone = useDoneStore((st) => st.clear);

  const clearAllData = () => {
    void (async () => {
      clearToolFiles();
      clearDone();
      s.clearAll();
      await clearFlows();
      await clearHistory();
      try {
        localStorage.clear();
      } catch {
        /* ignore */
      }
      try {
        if ("caches" in window) await caches.delete("share-target");
      } catch {
        /* no shared files */
      }
      haptic("success");
      toast.success("Cleared. Nothing of yours is left on this device.");
    })();
  };

  return (
    <AppPage title="Settings" back="/app" chrome width={720}>
      <div className="mt-6 flex flex-col items-center gap-2 text-center">
        <h2 className="sr-only">Settings</h2>
        <p className="text-small text-muted">Your choices live on this device only.</p>
      </div>

      <div className="mt-8 rounded-card-l border border-line bg-surface p-5">
        <Row label="Sound" hint="Small sounds while tools run. Off is always fine.">
          <Toggle on={s.soundOn} onToggle={s.setSoundOn} label="Sound" />
        </Row>
        <div className="my-3 h-px bg-line" />
        <Row label="Vibrate" hint="Short buzzes on phones that support them.">
          <Toggle on={s.haptics} onToggle={s.setHaptics} label="Vibrate" />
        </Row>
        <div className="my-3 h-px bg-line" />
        <Row label="Reduce motion" hint="Drops the idle wiggles and confetti.">
          <Segmented
            value={s.motion}
            onChange={s.setMotion}
            options={[
              { key: "system", label: "Auto" },
              { key: "on", label: "On" },
              { key: "off", label: "Off" },
            ]}
          />
        </Row>
      </div>

      <div className="mt-4 rounded-card-l border border-line bg-surface p-5">
        <Row label="You are a" hint="Orders your quick fixes and surfaces matching flow templates.">
          <div className="flex flex-wrap gap-2">
            <Chip label="Student" selected={s.persona === "student"} onClick={() => s.setPersona("student")} />
            <Chip label="Professional" selected={s.persona === "professional"} onClick={() => s.setPersona("professional")} />
            <Chip label="General" selected={s.persona === "general"} onClick={() => s.setPersona("general")} />
          </div>
        </Row>
        <div className="my-3 h-px bg-line" />
        <Row label="Interface language" hint="Navigation and common controls. Long-form docs stay in English for now.">
          <div className="flex flex-wrap gap-2">
            <Chip label="English" selected={s.language === "en"} onClick={() => s.setLanguage("en")} />
            <Chip label="Español" selected={s.language === "es"} onClick={() => s.setLanguage("es")} />
            <Chip label="Français" selected={s.language === "fr"} onClick={() => s.setLanguage("fr")} />
            <Chip label="Deutsch" selected={s.language === "de"} onClick={() => s.setLanguage("de")} />
          </div>
        </Row>
        <div className="my-3 h-px bg-line" />
        <div>
          <label htmlFor="settings-output-pattern" className="font-semibold text-cream">
            Download file names
          </label>
          <p className="mt-0.5 text-small text-muted">
            Tokens: {"{name}"}, {"{ext}"}, {"{date}"}, {"{time}"}. The default {"{name}"} keeps each tool&apos;s own name.
          </p>
          <input
            id="settings-output-pattern"
            value={s.outputPattern}
            onChange={(e) => s.setOutputPattern(e.target.value)}
            placeholder="{name}-{date}"
            className="mt-2 min-h-[44px] w-full rounded-[10px] border border-line bg-ink px-3.5 py-2.5 text-[14px] text-cream outline-none focus:border-amber"
          />
        </div>
        <div className="my-3 h-px bg-line" />
        <Row
          label="Recent files"
          hint="Keep copies of opened files on this device so you can resume from Home. Off by default."
        >
          <Toggle
            on={s.historyEnabled}
            onToggle={(on) => {
              s.setHistoryEnabled(on);
              if (!on) void clearHistory();
            }}
            label="Recent files"
          />
        </Row>
        {s.historyEnabled ? (
          <div className="mt-3">
            <button
              type="button"
              className="min-h-[44px] rounded-[10px] border border-line px-4 text-[13px] font-semibold text-text-2 hover:bg-shell-hover"
              onClick={async () => {
                await clearHistory();
                toast.success("Recent files cleared.");
              }}
            >
              Clear recent files
            </button>
          </div>
        ) : null}
      </div>

      <div className="mt-4 rounded-card-l border border-line bg-surface p-5">
        <Row
          label="Install Bifolium"
          hint={
            installed
              ? "Installed. Open it from your home screen or apps."
              : deferred
                ? "Add it to your device. It opens like an app."
                : "Use your browser menu and choose Install app or Add to Home Screen."
          }
        >
          {installed ? (
            <span className="rounded-pill bg-ink px-3 py-1.5 text-small font-bold text-amber">Installed</span>
          ) : (
            <InstallButton className="min-h-[44px] rounded-[10px] bg-amber px-5 font-semibold text-ink" label="Install" />
          )}
        </Row>
        <div className="my-3 h-px bg-line" />
        <OfflineRow />
      </div>

      <button
        type="button"
        className="mt-4 min-h-[52px] w-full rounded-[12px] border border-line bg-surface px-5 text-left font-semibold text-cream"
        onClick={clearAllData}
      >
        Clear saved preferences, files and flows
      </button>

      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <Link
          href="/privacy"
          className="inline-flex min-h-[44px] items-center rounded-[12px] border border-line bg-surface px-4 py-3 font-semibold text-cream"
        >
          Privacy
        </Link>
        <Link
          href="/terms"
          className="inline-flex min-h-[44px] items-center rounded-[12px] border border-line bg-surface px-4 py-3 font-semibold text-cream"
        >
          Terms
        </Link>
        <Link
          href="/about"
          className="inline-flex min-h-[44px] items-center rounded-[12px] border border-line bg-surface px-4 py-3 font-semibold text-cream"
        >
          About
        </Link>
        <SourceLink className="inline-flex min-h-[44px] items-center gap-2 rounded-[12px] border border-line bg-surface px-4 py-3 font-semibold text-cream">
          <IconGitHub size={18} /> Source
        </SourceLink>
      </div>
      <Credit className="mt-8 rounded-card-l border border-line bg-surface p-5" />
      <p className="mt-6 text-center text-small text-muted">Version {VERSION}</p>
    </AppPage>
  );
}

function Row(props: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="min-w-0">
        <div className="font-semibold text-cream">{props.label}</div>
        {props.hint ? <div className="text-small text-muted">{props.hint}</div> : null}
      </div>
      {props.children}
    </div>
  );
}

function Segmented(props: {
  value: string;
  onChange: (v: "system" | "on" | "off") => void;
  options: { key: "system" | "on" | "off"; label: string }[];
}) {
  return (
    <div className="flex rounded-pill border border-line bg-ink p-1" role="radiogroup" aria-label="Reduce motion">
      {props.options.map((o) => (
        <button
          key={o.key}
          role="radio"
          aria-checked={props.value === o.key}
          onClick={() => props.onChange(o.key)}
          className={`min-h-[44px] rounded-pill px-3.5 text-small font-semibold ${
            props.value === o.key ? "bg-amber text-ink" : "text-muted"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
