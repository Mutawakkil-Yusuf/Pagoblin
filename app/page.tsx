import type { Metadata } from "next";
import Link from "next/link";
import { PagoblinMark } from "@/components/ui/Logo";
import { Credit, IconGitHub, SourceLink } from "@/components/ui/Social";
import { InstallButton } from "@/components/pwa/InstallButton";
import { LandingShell } from "@/components/site/LandingShell";
import { Reveal } from "@/components/ui/Reveal";
import { ALL_TOOLS } from "@/lib/tools";
import { AUTHOR_NAME, INSTAGRAM_URL, REPO_URL, X_URL } from "@/lib/links";

export const metadata: Metadata = {
  title: "Pagoblin — free, private PDF tools. Nothing uploaded.",
  alternates: { canonical: "/" },
};

const FEATURED_HREFS = ["/merge-pdf", "/split-pdf", "/compress-pdf", "/convert-pdf", "/sign-pdf", "/protect-pdf"];
const FEATURED = FEATURED_HREFS.map((href) => ALL_TOOLS.find((t) => t.href === href)).filter(
  (t): t is NonNullable<typeof t> => Boolean(t),
);

const WHY = [
  { t: "Private by design", d: "Your files are processed on your device. We never see them, store them or upload them.", bg: "bg-amber" },
  { t: "No ads, no signup", d: "Open it and use it. No accounts, no watermarks, no daily limits.", bg: "bg-cream" },
  { t: "Hits the exact size", d: "Need under 2 MB for a visa portal? Say the number and the tool squeezes to fit.", bg: "bg-peach" },
] as const;

const GUIDES = [
  { href: "/compress-pdf-to-2mb", title: "Compress to 2 MB", sub: "For visa portals, job forms and upload limits." },
  { href: "/redact-pdf-offline", title: "Redact offline", sub: "Remove the content, not just cover it." },
  { href: "/offline-pdf-tools", title: "Offline PDF tools", sub: "How the local model works, and its limits." },
] as const;

const wrap = "mx-auto w-full max-w-[1120px] px-5 md:px-8";
const head = "font-body font-semibold tracking-[-0.025em]";

function Tick({ ok }: { ok: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="flex-none">
      {ok ? <path d="M5 12l5 5L20 7" /> : <path d="M6 6l12 12M18 6L6 18" />}
    </svg>
  );
}

const DocIcon = () => (
  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M7 3h7l4 4v13a1 1 0 01-1 1H7a1 1 0 01-1-1V4a1 1 0 011-1z" />
    <path d="M14 3v4h4" />
  </svg>
);

const ArrowRight = ({ className = "" }: { className?: string }) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
    <path d="M5 12h14M13 6l6 6-6 6" />
  </svg>
);

export default function Home() {
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Pagoblin",
    applicationCategory: "UtilitiesApplication",
    operatingSystem: "Any (runs in the browser)",
    description:
      "Free, private PDF toolkit. Merge, split, compress and sign PDFs in your browser. Files never leave your device.",
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    author: { "@type": "Person", name: AUTHOR_NAME, sameAs: [INSTAGRAM_URL, X_URL, REPO_URL] },
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <LandingShell>
        {/* Tools */}
        <section id="tools" className={`${wrap} pt-12`}>
          <Reveal>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className={`${head} text-[26px]`}>Tools</h2>
                <p className="mt-1.5 max-w-[520px] text-[14px] leading-[1.6] text-shell-mute">
                  Everything runs on this device. No uploads, no watermarks, no account.
                </p>
              </div>
              <Link href="/app/tools" className="group inline-flex items-center gap-1.5 text-[13px] font-medium text-shell-mute hover:text-[#E8E8E8]">
                View all tools
                <ArrowRight className="transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>
          </Reveal>
          <Reveal delay={0.08}>
            <div className="mt-5 overflow-hidden rounded-[14px] border border-line bg-shell-panel">
              {FEATURED.map((tool, i) => (
                <Link
                  key={tool.href}
                  href={tool.href}
                  className={`group flex items-center gap-3.5 px-4 py-3.5 transition-colors hover:bg-shell-hover ${i > 0 ? "border-t border-line-soft" : ""}`}
                >
                  <span className="flex h-9 w-9 flex-none items-center justify-center rounded-[9px] border border-line bg-shell-panel2 text-shell-mute">
                    <DocIcon />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[14px] font-medium text-[#E8E8E8]">{tool.name}</span>
                    <span className="block truncate text-[12px] text-shell-mute">{tool.short}</span>
                  </span>
                  <span className="ml-auto hidden flex-none text-[12px] text-dim-2 sm:block">{tool.group}</span>
                  <ArrowRight className="flex-none text-dim-2 transition-transform group-hover:translate-x-0.5" />
                </Link>
              ))}
            </div>
          </Reveal>
        </section>

        {/* Why */}
        <section id="why" className={`${wrap} pt-14`}>
          <Reveal>
            <h2 className={`${head} text-[26px]`}>Why Pagoblin is different</h2>
          </Reveal>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {WHY.map((c, i) => (
              <Reveal key={c.t} delay={i * 0.08}>
                <div className={`h-full rounded-[18px] p-6 text-ink ${c.bg}`}>
                  <h3 className={`${head} text-[20px]`}>{c.t}</h3>
                  <p className="mt-2 text-[14px] leading-[1.6]">{c.d}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        {/* Compare */}
        <section className={`${wrap} pt-14`}>
          <Reveal>
            <h2 className={`${head} text-[26px]`}>Other PDF sites versus Pagoblin</h2>
          </Reveal>
          <Reveal delay={0.06}>
            <div className="mt-6 grid gap-4 md:grid-cols-2">
              <div className="rounded-[18px] border border-line-soft bg-shell-panel p-7">
                <h3 className={`${head} text-[18px] text-shell-mute`}>Typical PDF sites</h3>
                <ul className="mt-4 space-y-3 text-[15px] text-shell-mute">
                  {["Upload your files to a server", "Daily task limits", "Ads and upsell pop-ups", "An account wall"].map((t) => (
                    <li key={t} className="flex items-center gap-3"><Tick ok={false} />{t}</li>
                  ))}
                </ul>
              </div>
              <div className="rounded-[18px] bg-cream p-7 text-ink">
                <h3 className={`${head} text-[18px]`}>Pagoblin</h3>
                <ul className="mt-4 space-y-3 text-[15px]">
                  {["Files never leave your device", "No daily limits", "Zero ads", "No account, ever"].map((t) => (
                    <li key={t} className="flex items-center gap-3"><Tick ok />{t}</li>
                  ))}
                </ul>
              </div>
            </div>
          </Reveal>
          <Reveal delay={0.1}>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link href="/compare" className="inline-flex h-[48px] items-center rounded-[10px] bg-gold px-5 text-[14px] font-semibold text-[#211503]">
                Read the honest comparisons
              </Link>
              <Link href="/offline-pdf-tools" className="inline-flex h-[48px] items-center rounded-[10px] border border-line px-5 text-[14px] font-medium text-text-2 hover:bg-shell-hover">
                Offline PDF tools
              </Link>
            </div>
          </Reveal>
        </section>

        {/* Guides */}
        <section className={`${wrap} pt-14`}>
          <Reveal>
            <h2 className={`${head} text-[26px]`}>Guides for the jobs people actually search for</h2>
            <p className="mt-2 max-w-[560px] text-[14px] leading-[1.6] text-shell-mute">
              Short, practical pages for the things people need to finish — not keyword filler.
            </p>
          </Reveal>
          <Reveal delay={0.08}>
            <div className="mt-6 overflow-hidden rounded-[14px] border border-line bg-shell-panel">
              {GUIDES.map((guide, i) => (
                <Link
                  key={guide.href}
                  href={guide.href}
                  className={`group flex items-center gap-3.5 px-4 py-4 transition-colors hover:bg-shell-hover ${i > 0 ? "border-t border-line-soft" : ""}`}
                >
                  <span className="flex h-9 w-9 flex-none items-center justify-center rounded-[9px] border border-line bg-shell-panel2 text-shell-mute">
                    <DocIcon />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[14px] font-medium text-[#E8E8E8]">{guide.title}</span>
                    <span className="block truncate text-[12px] text-shell-mute">{guide.sub}</span>
                  </span>
                  <ArrowRight className="ml-auto flex-none text-dim-2 transition-transform group-hover:translate-x-0.5" />
                </Link>
              ))}
            </div>
          </Reveal>
          <p className="mt-4 flex flex-wrap gap-5 text-[13px] text-dim-2">
            <Link href="/docs" className="hover:text-[#E8E8E8]">Read the docs</Link>
            <Link href="/faq" className="hover:text-[#E8E8E8]">FAQ</Link>
            <Link href="/compare" className="hover:text-[#E8E8E8]">Compare with cloud suites</Link>
          </p>
        </section>

        {/* Open source */}
        <section id="source" className={`${wrap} pt-14`}>
          <Reveal>
            <div className="grid items-center gap-7 rounded-[18px] border border-line bg-shell-panel p-7 md:p-9 lg:grid-cols-[1fr_auto]">
              <div>
                <p className="flex items-center gap-2 text-[13px] font-semibold text-gold">
                  <IconGitHub size={16} /> Public source
                </p>
                <h2 className={`${head} mt-3 text-[26px]`}>Do not trust us. Read the code.</h2>
                <p className="mt-2 max-w-[540px] text-[14px] leading-[1.65] text-shell-mute">
                  Every line of Pagoblin is public on GitHub. Check that your files never leave the page, send a fix, or run your own copy.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <SourceLink className="inline-flex h-[48px] items-center gap-2.5 rounded-[10px] bg-cream px-5 text-[14px] font-semibold text-ink">
                  <IconGitHub size={18} /> View on GitHub
                </SourceLink>
                <Link href="/proof" className="inline-flex h-[48px] items-center rounded-[10px] bg-gold px-5 text-[14px] font-semibold text-[#211503]">
                  See the proof
                </Link>
                <Link href="/privacy" className="inline-flex h-[48px] items-center rounded-[10px] border border-line px-5 text-[14px] font-medium text-text-2 hover:bg-shell-hover">
                  How privacy works
                </Link>
              </div>
            </div>
          </Reveal>
        </section>

        {/* CTA band */}
        <section className={`${wrap} pt-14`}>
          <Reveal>
            <div className="flex flex-wrap items-center gap-8 rounded-[20px] bg-amber p-8 text-ink md:p-11">
              <PagoblinMark size={118} className="-rotate-3" />
              <div className="min-w-0 flex-1 basis-[320px]">
                <div className={`${head} text-[clamp(28px,4vw,42px)] leading-[1.05]`}>Start with a PDF.</div>
                <p className="mb-6 mt-3 max-w-[460px] text-[15px] leading-[1.6]">Free to use, on your phone or your laptop. Install it and it works offline.</p>
                <div className="flex flex-wrap gap-3">
                  <Link href="/app" className="inline-flex h-[50px] items-center rounded-[10px] bg-ink px-6 text-[14px] font-semibold text-cream">
                    Open Pagoblin
                  </Link>
                  <InstallButton
                    className="inline-flex h-[50px] items-center rounded-[10px] border-2 border-ink px-5 text-[14px] font-semibold text-ink"
                    label="Install app"
                  />
                </div>
              </div>
            </div>
          </Reveal>
        </section>

        <footer className="mt-14 border-t border-line-soft">
          <div className={`${wrap} grid gap-10 py-11 md:grid-cols-[1fr_auto]`}>
            <div>
              <div className="flex items-center gap-2.5">
                <PagoblinMark size={32} />
                <span className="font-body text-[19px] font-semibold tracking-[-0.02em]">Pagoblin</span>
              </div>
              <p className="mt-3 max-w-[340px] text-[13px] leading-[1.6] text-dim-2">Built so your files stay yours.</p>
              <Credit className="mt-6" />
            </div>
            <nav className="grid grid-cols-2 gap-x-6 gap-y-2.5 self-start text-[13px] text-dim-2 md:gap-y-3" aria-label="Footer">
              <Link href="/app/tools" className="hover:text-[#E8E8E8]">Tools</Link>
              <Link href="/compare" className="hover:text-[#E8E8E8]">Compare</Link>
              <Link href="/docs" className="hover:text-[#E8E8E8]">Docs</Link>
              <Link href="/faq" className="hover:text-[#E8E8E8]">FAQ</Link>
              <Link href="/support" className="hover:text-[#E8E8E8]">Support</Link>
              <Link href="/status" className="hover:text-[#E8E8E8]">Status</Link>
              <Link href="/privacy" className="hover:text-[#E8E8E8]">Privacy</Link>
              <Link href="/proof" className="hover:text-[#E8E8E8]">Proof</Link>
              <Link href="/terms" className="hover:text-[#E8E8E8]">Terms</Link>
              <Link href="/about" className="hover:text-[#E8E8E8]">About</Link>
              <Link href="/pro" className="hover:text-[#E8E8E8]">Pro</Link>
              <a href={`${REPO_URL}/blob/main/LICENSE`} target="_blank" rel="noopener noreferrer" className="hover:text-[#E8E8E8]">Licence</a>
              <SourceLink className="hover:text-[#E8E8E8]">Source on GitHub</SourceLink>
            </nav>
          </div>
          <div className={`${wrap} pb-8 text-[13px] text-dim-2`}>© {new Date().getFullYear()} Pagoblin. Your files stay yours.</div>
        </footer>
      </LandingShell>
    </>
  );
}
