import type { Metadata } from "next";
import { PrintTool } from "@/components/tools/PrintTool";
import { ToolLanding } from "@/components/tools/ToolLanding";
import { printFAQ } from "@/lib/seo/faq";

export const metadata: Metadata = {
  title: "PDF print layouts — 2-up, 4-up and booklets",
  description:
    "Turn a PDF into printable 2-up handouts, 4-up sheets or saddle-stitch booklets on A4 or Letter, right in your browser. Free, no upload.",
  alternates: { canonical: "/print-pdf" },
};

export default function PrintPdfPage() {
  return (
    <ToolLanding
      title="Print layouts"
      intro="Lay pages out as 2-up handouts, 4-up sheets or a foldable booklet, ready to print."
      faq={printFAQ}
    >
      <PrintTool />
    </ToolLanding>
  );
}
