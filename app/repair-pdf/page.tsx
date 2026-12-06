import type { Metadata } from "next";
import { RepairTool } from "@/components/tools/RepairTool";
import { ToolLanding } from "@/components/tools/ToolLanding";
import { repairFAQ } from "@/lib/seo/faq";

export const metadata: Metadata = {
  title: "Repair a damaged PDF free — no upload",
  description:
    "Rebuild a broken PDF's structure locally in your browser with qpdf. See the full repair report. Free, no signup, files never leave your device.",
  alternates: { canonical: "/repair-pdf" },
};

export default function RepairPdfPage() {
  return (
    <ToolLanding
      title="Repair a PDF"
      intro="Rebuild a damaged file's structure and see exactly what qpdf reported. Runs locally, nothing is uploaded."
      faq={repairFAQ}
    >
      <RepairTool />
    </ToolLanding>
  );
}
