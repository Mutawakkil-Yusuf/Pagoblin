"use client";

/**
 * Welcome overlay: two scroll-snap slides over the home screen.
 * Shows once; "Let's go" marks welcomeSeen. Reduced motion: no bounce.
 */
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "motion/react";
import { BifoliumMark } from "@/components/ui/Logo";
import { useSettings } from "@/lib/store/settings";
import { sound } from "@/lib/sound";
import { haptic } from "@/lib/haptics";
import { springs } from "@/lib/motion";

export function Welcome() {
  const seen = useSettings((s) => s.welcomeSeen);
  const markSeen = useSettings((s) => s.markWelcomeSeen);
  const reduce = !!useReducedMotion();
  const router = useRouter();
  const pagerRef = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(0);

  if (seen) return null;

  const finish = (href?: string) => {
    markSeen();
    if (href) {
      sound.play("pop");
      router.push(href);
    }
  };

  return (
    <div className="fixed inset-0 z-101 bg-ink">
      <div
        ref={pagerRef}
        className="pager no-scrollbar flex h-full snap-x snap-mandatory overflow-x-auto"
        onScroll={(e) => {
          const el = e.currentTarget;
          setPage(Math.round(el.scrollLeft / el.clientWidth));
        }}
      >
        {/* Slide 1: the promise */}
        <div className="flex h-full w-full flex-none snap-center flex-col items-center justify-center px-page-x text-center">
          <BifoliumMark size={104} />
          <h1 className="mt-8 max-w-[340px] font-display text-h1 font-semibold leading-[1.1] text-cream">
            Your PDFs stay on your device.
          </h1>
          <p className="mt-3 max-w-[340px] text-body-l leading-6 text-muted">
            Free PDF tools that run locally in your browser. Nothing is uploaded, ever.
          </p>
          <div className="mt-10 flex items-center gap-3">
            <button
              type="button"
              className="min-h-[52px] rounded-pill bg-orange px-8 font-display text-[17px] font-semibold text-ink"
              onClick={() => {
                sound.play("confirm");
                haptic("tap");
                pagerRef.current?.scrollTo({ left: pagerRef.current.clientWidth, behavior: reduce ? "auto" : "smooth" });
              }}
            >
              Show me around
            </button>
          </div>
          <div className="mt-6 flex gap-1.5" aria-hidden="true">
            {[0, 1].map((i) => (
              <span key={i} className={`h-[7px] w-[7px] rounded-full ${page === i ? "bg-amber" : "bg-line"}`} />
            ))}
          </div>
        </div>

        {/* Slide 2: why it is different */}
        <div className="flex h-full w-full flex-none snap-center flex-col items-center justify-center px-page-x text-center">
          <BifoliumMark size={72} />
          <h1 className="mt-8 max-w-[320px] font-display text-h1 font-semibold leading-[1.1] text-cream">Built for private work</h1>
          <ul className="mt-6 space-y-3 text-left">
            <li className="flex items-start gap-3 text-body text-cream">
              <Dot /> Free tools, no watermark, no daily limits.
            </li>
            <li className="flex items-start gap-3 text-body text-cream">
              <Dot /> Nothing uploaded. Your files never leave this device.
            </li>
            <li className="flex items-start gap-3 text-body text-cream">
              <Dot /> Works offline once installed.
            </li>
          </ul>
          <motion.button
            type="button"
            className="mt-10 min-h-[58px] rounded-pill bg-orange px-10 font-display text-[18px] font-semibold text-ink"
            whileTap={reduce ? undefined : { scale: 0.96 }}
            transition={{ type: "spring", ...springs.snappy }}
            onClick={() => finish("/app")}
          >
            Let&apos;s go
          </motion.button>
        </div>
      </div>
    </div>
  );
}

function Dot() {
  return (
    <span aria-hidden="true" className="mt-[7px] h-[8px] w-[8px] flex-none rounded-full bg-amber" />
  );
}
