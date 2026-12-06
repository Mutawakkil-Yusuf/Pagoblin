/**
 * UI chrome translations (shell navigation, search, hero actions).
 * Long-form content (docs, FAQ, tool intros) remains English for now;
 * missing keys fall back to English rather than showing raw keys.
 */
import type { UiLanguage } from "@/lib/store/settings";

export type ChromeKey =
  | "menu"
  | "home"
  | "recent"
  | "allTools"
  | "flows"
  | "pdfTools"
  | "settings"
  | "support"
  | "privacy"
  | "proof"
  | "source"
  | "searchTools"
  | "openApp"
  | "install"
  | "collapse"
  | "expand"
  | "chooseFile"
  | "browseTools"
  | "dragDrop"
  | "releaseToAdd"
  | "dropHint"
  | "freePrivate"
  | "tagline";

const STRINGS: Record<UiLanguage, Record<ChromeKey, string>> = {
  en: {
    menu: "Menu",
    home: "Home",
    recent: "Recent",
    allTools: "All tools",
    flows: "Flows",
    pdfTools: "PDF tools",
    settings: "Settings",
    support: "Support",
    privacy: "Privacy",
    proof: "Proof of privacy",
    source: "Source",
    searchTools: "Search tools",
    openApp: "Open app",
    install: "Install",
    collapse: "Collapse sidebar",
    expand: "Expand sidebar",
    chooseFile: "Choose a file",
    browseTools: "Browse tools",
    dragDrop: "Drag & drop your PDF",
    releaseToAdd: "Release to add your PDF",
    dropHint: "or browse to choose one. We will open the right tool for it.",
    freePrivate: "Free to use. Your files never leave this device.",
    tagline: "Gather your pages. Keep them yours.",
  },
  es: {
    menu: "Menú",
    home: "Inicio",
    recent: "Recientes",
    allTools: "Todas las herramientas",
    flows: "Flujos",
    pdfTools: "Herramientas PDF",
    settings: "Ajustes",
    support: "Soporte",
    privacy: "Privacidad",
    proof: "Prueba de privacidad",
    source: "Código fuente",
    searchTools: "Buscar herramientas",
    openApp: "Abrir la app",
    install: "Instalar",
    collapse: "Contraer panel",
    expand: "Expandir panel",
    chooseFile: "Elegir un archivo",
    browseTools: "Explorar herramientas",
    dragDrop: "Arrastra y suelta tu PDF",
    releaseToAdd: "Suelta para añadir tu PDF",
    dropHint: "o busca uno para elegir. Abriremos la herramienta adecuada.",
    freePrivate: "Gratis. Tus archivos nunca salen de este dispositivo.",
    tagline: "Reúne tus páginas. Guárdalas para ti.",
  },
  fr: {
    menu: "Menu",
    home: "Accueil",
    recent: "Récents",
    allTools: "Tous les outils",
    flows: "Flux",
    pdfTools: "Outils PDF",
    settings: "Paramètres",
    support: "Assistance",
    privacy: "Confidentialité",
    proof: "Preuve de confidentialité",
    source: "Code source",
    searchTools: "Rechercher des outils",
    openApp: "Ouvrir l'app",
    install: "Installer",
    collapse: "Réduire le panneau",
    expand: "Développer le panneau",
    chooseFile: "Choisir un fichier",
    browseTools: "Parcourir les outils",
    dragDrop: "Glissez-déposez votre PDF",
    releaseToAdd: "Relâchez pour ajouter votre PDF",
    dropHint: "ou parcourez pour en choisir un. Nous ouvrirons le bon outil.",
    freePrivate: "Gratuit et privé. Vos fichiers ne quittent jamais cet appareil.",
    tagline: "Rassemblez vos pages. Gardez-les pour vous.",
  },
  de: {
    menu: "Menü",
    home: "Start",
    recent: "Zuletzt",
    allTools: "Alle Tools",
    flows: "Abläufe",
    pdfTools: "PDF-Tools",
    settings: "Einstellungen",
    support: "Support",
    privacy: "Datenschutz",
    proof: "Datenschutz",
    source: "Quellcode",
    searchTools: "Tools suchen",
    openApp: "App öffnen",
    install: "Installieren",
    collapse: "Panel einklappen",
    expand: "Panel ausklappen",
    chooseFile: "Datei wählen",
    browseTools: "Tools ansehen",
    dragDrop: "PDF hier ablegen",
    releaseToAdd: "Loslassen, um deine PDF hinzuzufügen",
    dropHint: "oder durchsuche, um eine zu wählen. Wir öffnen das passende Tool.",
    freePrivate: "Kostenlos und privat. Deine Dateien verlassen dieses Gerät nie.",
    tagline: "Sammle deine Seiten. Behalte sie bei dir.",
  },
};

export function translate(lang: UiLanguage, key: ChromeKey): string {
  return STRINGS[lang]?.[key] ?? STRINGS.en[key];
}
