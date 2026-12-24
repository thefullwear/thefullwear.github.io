import { getCollection, type CollectionEntry } from "astro:content";

export type Wear = CollectionEntry<"wears">;
export type Monthly = CollectionEntry<"monthly">;

const ORDER = ["morning", "day", "all day", "scent of the day", "afternoon", "evening"];
const rank = (w: Wear) => (w.data.time ? ORDER.indexOf(w.data.time) : ORDER.length);

/** Apóstrofos e aspas curvos, como o Astro já faz no corpo do relato. */
export const curly = (s: string) =>
  s.replace(/(^|[\s(\[–])"/g, "$1“").replace(/"/g, "”").replace(/(^|[\s(\[–])'/g, "$1‘").replace(/'/g, "’");
export const nameOf = (w: Wear) => curly(w.data.fragrances.map((f) => f.name).join(" + "));
export const houseOf = (w: Wear) => curly([...new Set(w.data.fragrances.map((f) => f.house))].join(", "));
export const hasText = (w: Wear) => Boolean(w.body?.trim());
/** Arquivo 2026-12-23-promise.md → /2026-12-23/promise/ */
export const slugOf = (w: Wear) => w.id.slice(11);
export const pathOf = (w: Wear) => `/${w.data.date}/${slugOf(w)}/`;
export const monthlyPath = (m: Monthly) => `/monthly/${m.id}/`;

/** Dias mais recentes primeiro; dentro do dia, da manhã para a noite. */
export async function getWears(): Promise<Wear[]> {
  return (await getCollection("wears")).sort(
    (a, b) => b.data.date.localeCompare(a.data.date) || rank(a) - rank(b) || a.id.localeCompare(b.id),
  );
}
export async function getMonthly(): Promise<Monthly[]> {
  return (await getCollection("monthly")).sort((a, b) => b.data.date.localeCompare(a.data.date));
}

const fmt = (iso: string, o: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...o }).format(new Date(`${iso}T00:00:00Z`));
export const shortDate = (iso: string) =>
  fmt(iso, { day: "numeric", month: "short", year: "numeric" }).replace("Sept", "Sep");
export const dayHeading = (iso: string) => `${fmt(iso, { weekday: "short" })} ${shortDate(iso)}`;

/** Primeiras frases inteiras do relato, até cerca de 180 caracteres. */
export function excerpt(text: string, max = 180): string {
  const t = curly(text.replace(/\\([\\*_`[\]<>#~|\-+=.)])/g, "$1").replace(/\s+/g, " ").trim());
  if (t.length <= max) return t;
  let out = "";
  for (const s of new Intl.Segmenter("en", { granularity: "sentence" }).segment(t)) {
    if ((out + s.segment).trim().length > max) break;
    out += s.segment;
  }
  if (out.trim()) return out.trim();
  return t.slice(0, max).replace(/[\s,;:–-]+\S*$/, "") + "…";
}
