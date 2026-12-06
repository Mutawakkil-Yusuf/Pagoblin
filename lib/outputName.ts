/**
 * Output file naming from a user pattern (Settings). Tokens:
 * {name} = tool's own stem, {ext} = extension, {date} = YYYY-MM-DD,
 * {time} = HHmm. No {ext} token means the extension is appended.
 */
export function applyOutputPattern(
  pattern: string,
  parts: { stem: string; ext: string; date?: Date },
): string {
  const date = parts.date ?? new Date();
  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  const hh = String(date.getHours()).padStart(2, "0");
  const mi = String(date.getMinutes()).padStart(2, "0");
  const p = (pattern ?? "").trim();
  if (!p || p === "{name}") return `${parts.stem}.${parts.ext}`;
  let out = p
    .replaceAll("{name}", parts.stem)
    .replaceAll("{date}", `${yyyy}-${mm}-${dd}`)
    .replaceAll("{time}", `${hh}${mi}`)
    .replaceAll("{ext}", parts.ext);
  out = out.replace(/[\\/:*?"<>|]/g, "-").replace(/\s+/g, " ").trim().replace(/^\.+/, "");
  if (!out) return `${parts.stem}.${parts.ext}`;
  if (!p.includes("{ext}")) out = `${out}.${parts.ext}`;
  return out;
}
