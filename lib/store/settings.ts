"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import { setSoundMuted } from "@/lib/sound";

export type MotionSetting = "system" | "on" | "off";
export type Persona = "general" | "student" | "professional";
export type UiLanguage = "en" | "es" | "fr" | "de";

type Settings = {
  soundOn: boolean;
  haptics: boolean;
  motion: MotionSetting;
  welcomeSeen: boolean;
  installCardShown: boolean;
  persona: Persona;
  outputPattern: string;
  historyEnabled: boolean;
  language: UiLanguage;
  setSoundOn: (on: boolean) => void;
  setHaptics: (on: boolean) => void;
  setMotion: (m: MotionSetting) => void;
  markWelcomeSeen: () => void;
  markInstallCardShown: () => void;
  setPersona: (p: Persona) => void;
  setOutputPattern: (p: string) => void;
  setHistoryEnabled: (on: boolean) => void;
  setLanguage: (l: UiLanguage) => void;
  clearAll: () => void;
};

export const useSettings = create<Settings>()(
  persist(
    (set) => ({
      soundOn: true,
      haptics: true,
      motion: "system",
      welcomeSeen: false,
      installCardShown: false,
      persona: "general",
      outputPattern: "{name}",
      historyEnabled: false,
      language: "en",
      setSoundOn: (on) => {
        set({ soundOn: on });
        setSoundMuted(!on);
      },
      setHaptics: (on) => set({ haptics: on }),
      setMotion: (m) => set({ motion: m }),
      markWelcomeSeen: () => set({ welcomeSeen: true }),
      markInstallCardShown: () => set({ installCardShown: true }),
      setPersona: (persona) => set({ persona }),
      setOutputPattern: (outputPattern) => set({ outputPattern }),
      setHistoryEnabled: (historyEnabled) => set({ historyEnabled }),
      setLanguage: (language) => set({ language }),
      clearAll: () => {
        setSoundMuted(false);
        set({
          soundOn: true,
          haptics: true,
          motion: "system",
          welcomeSeen: true,
          installCardShown: true,
          persona: "general",
          outputPattern: "{name}",
          historyEnabled: false,
          language: "en",
        });
      },
    }),
    {
      name: "pagoblin.settings",
      version: 1,
      onRehydrateStorage: () => (state) => {
        if (state) setSoundMuted(!state.soundOn);
      },
    },
  ),
);
