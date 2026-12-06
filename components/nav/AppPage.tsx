"use client";

import { useEffect, type ReactNode } from "react";
import { motion } from "motion/react";
import { SiteShell } from "@/components/site/SiteShell";
import { AppChrome } from "@/components/nav/Chrome";

const MAX_W = {
  480: "max-w-[480px]",
  720: "max-w-[720px]",
  wide: "max-w-[1120px]",
  tool: "max-w-[1120px]",
} as const;

/**
 * Shared app page scaffold on the unified site shell (sidebar + topbar).
 * Phone keeps the floating pill nav and round add button via AppChrome.
 */
export function AppPage(props: {
  title?: string;
  /** Route for the back control; also turns the title into a centred header row. */
  back?: string;
  children: ReactNode;
  /** 480 and 720 are single columns; "wide" and "tool" give laptop layouts room (phone is unchanged). */
  width?: 480 | 720 | "wide" | "tool";
  /** Renders the floating add button + pill nav. */
  chrome?: boolean;
}) {
  const { title, back, children, width = 480, chrome = true } = props;
  useEffect(() => {
    // Only pages that opt in with a title override the document title. Pages
    // without one keep the title Next generated from their metadata instead of
    // being reset to the bare app name.
    if (title) document.title = `${title} · Bifolium`;
  }, [title]);
  return (
    <>
      <SiteShell crumb={title} back={back}>
        {back && title ? (
          <h1 className={`mx-auto mt-8 hidden w-full px-page-x font-display text-h2 text-cream md:block md:px-8 ${MAX_W[width]}`}>{title}</h1>
        ) : null}
        <motion.main
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className={`mx-auto w-full px-page-x pb-40 md:px-8 md:pb-20 ${MAX_W[width]} ${back ? "md:pt-6" : ""}`}
        >
          {children}
          {chrome ? <div className="h-16" /> : null}
        </motion.main>
      </SiteShell>
      {chrome ? <AppChrome /> : null}
    </>
  );
}
