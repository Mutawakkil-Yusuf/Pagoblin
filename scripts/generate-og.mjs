/**
 * Generate public/og.png (1200x630) from the brand SVG and system DejaVu fonts.
 * Committed output means the OG image is available to crawlers without a
 * runtime image service. Re-run with `npm run og` after changing the copy.
 */
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const root = process.cwd();
const markSvg = await readFile(path.join(root, "public/favicon.svg"));
const markPng = await sharp(markSvg).resize(320, 320).png().toBuffer();

const background = `
<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630">
  <rect width="1200" height="630" fill="#151515"/>
  <rect x="0" y="0" width="1200" height="10" fill="#DFA01A"/>
  <circle cx="232" cy="315" r="195" fill="#1E1E1E"/>
  <circle cx="1080" cy="90" r="210" fill="#1E1E1E"/>
  <circle cx="1120" cy="580" r="150" fill="#1E1E1E"/>
  <text x="420" y="190" font-family="DejaVu Sans" font-weight="bold" font-size="82" fill="#EFE9DC" letter-spacing="-2">Pagoblin</text>
  <text x="420" y="280" font-family="DejaVu Sans" font-size="38" fill="#EFE9DC">PDF tools that never ask</text>
  <text x="420" y="330" font-family="DejaVu Sans" font-size="38" fill="#EFE9DC">for your files.</text>
  <text x="420" y="410" font-family="DejaVu Sans" font-weight="bold" font-size="25" fill="#DFA01A">No uploads  ·  No accounts  ·  Works offline</text>
  <text x="420" y="505" font-family="DejaVu Sans" font-size="24" fill="#A6A6A6">pagoblin.vercel.app</text>
  <text x="420" y="545" font-family="DejaVu Sans" font-size="20" fill="#A6A6A6">Free core  ·  AGPL-3.0  ·  Open source</text>
</svg>`;

const png = await sharp(Buffer.from(background))
  .composite([{ input: markPng, left: 72, top: 155 }])
  .png()
  .toBuffer();

await writeFile(path.join(root, "public/og.png"), png);
console.log("wrote public/og.png");
