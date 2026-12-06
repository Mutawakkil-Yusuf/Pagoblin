/**
 * Generated sample PDF for "Try a sample file" buttons. Built locally with
 * pdf-lib (dynamically imported so its chunk stays off initial page loads).
 * Three pages: cover text, an invoice table, and a notes page — enough
 * shape for every tool to demonstrate itself.
 */
export async function generateSamplePdf(): Promise<File> {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const doc = await PDFDocument.create();
  const body = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const ink = rgb(0.09, 0.09, 0.09);
  const mute = rgb(0.45, 0.45, 0.45);
  const gold = rgb(0.87, 0.63, 0.1);

  // Page 1: cover text
  const p1 = doc.addPage([595.28, 841.89]);
  p1.drawText("Sample document", { x: 56, y: 740, size: 30, font: bold, color: ink });
  p1.drawText("Generated locally for trying Pagoblin tools. Nothing was uploaded.", {
    x: 56,
    y: 712,
    size: 12,
    font: body,
    color: mute,
  });
  p1.drawRectangle({ x: 56, y: 696, width: 90, height: 3, color: gold });
  const lines1 = [
    "This page is plain selectable text, so extraction, search and",
    "find-and-highlight all have something real to work with.",
    "",
    "Try merging this file with itself, splitting page 2 alone,",
    "or extracting the invoice table on the next page as CSV.",
  ];
  lines1.forEach((line, i) => {
    p1.drawText(line, { x: 56, y: 660 - i * 20, size: 12, font: body, color: ink });
  });

  // Page 2: invoice table
  const p2 = doc.addPage([595.28, 841.89]);
  p2.drawText("Invoice 2026-104", { x: 56, y: 760, size: 20, font: bold, color: ink });
  const cols = [56, 300, 400, 500];
  const headers = ["Item", "Qty", "Price", "Total"];
  const rows: string[][] = [
    ["Design work", "2", "450.00", "900.00"],
    ["Hosting (year)", "1", "120.00", "120.00"],
    ["Domain renewal", "1", "25.00", "25.00"],
    ["Support hours", "6", "80.00", "480.00"],
  ];
  headers.forEach((h, i) =>
    p2.drawText(h, { x: cols[i], y: 712, size: 12, font: bold, color: ink }),
  );
  p2.drawLine({ start: { x: 48, y: 700 }, end: { x: 547, y: 700 }, thickness: 1.2, color: gold });
  rows.forEach((row, r) => {
    const y = 668 - r * 26;
    row.forEach((cell, i) => p2.drawText(cell, { x: cols[i], y, size: 12, font: body, color: ink }));
    p2.drawLine({ start: { x: 48, y: y - 8 }, end: { x: 547, y: y - 8 }, thickness: 0.6, color: rgb(0.8, 0.8, 0.8) });
  });
  p2.drawText("Total due: 1525.00", { x: 400, y: 540, size: 14, font: bold, color: ink });

  // Page 3: notes
  const p3 = doc.addPage([595.28, 841.89]);
  p3.drawText("Study notes", { x: 56, y: 760, size: 20, font: bold, color: ink });
  const lines3 = [
    "Photosynthesis converts light energy into chemical energy.",
    "The light-dependent reactions split water and release oxygen.",
    "The Calvin cycle fixes carbon dioxide into sugars.",
    "Exam tip: define the terms first, then give the equation.",
  ];
  lines3.forEach((line, i) => {
    p3.drawText(line, { x: 56, y: 712 - i * 22, size: 12, font: body, color: ink });
  });
  p3.drawRectangle({ x: 56, y: 560, width: 483, height: 64, color: rgb(0.98, 0.94, 0.8), borderColor: gold, borderWidth: 1 });
  p3.drawText("Highlight the word \"photosynthesis\" with the Annotate tool.", {
    x: 68,
    y: 596,
    size: 11,
    font: body,
    color: ink,
  });

  const bytes = await doc.save({ useObjectStreams: true });
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new File([copy.buffer], "sample-document.pdf", { type: "application/pdf" });
}
