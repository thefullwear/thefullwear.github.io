import { getCollection, type CollectionEntry } from "astro:content";

export type Wear = CollectionEntry<"wears">;
export type Monthly = { id: string; data: { title: string; date: string }; note?: CollectionEntry<"monthly"> };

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
/**
 * Um resumo por mês encerrado, com data do dia 1º seguinte. Surge sozinho na primeira publicação do mês novo.
 * Um arquivo em src/content/monthly/ (2026-11.md) é opcional: troca o título ou a data e acrescenta um texto.
 */
export async function getMonthly(): Promise<Monthly[]> {
  const now = new Intl.DateTimeFormat("sv-SE", { timeZone: "America/Sao_Paulo" }).format(new Date()).slice(0, 7);
  const notes = await getCollection("monthly");
  const months = new Set([...(await getWears()).map((w) => w.data.date.slice(0, 7)).filter((m) => m < now), ...notes.map((n) => n.id)]);
  return [...months].sort().reverse().map((id) => {
    const note = notes.find((n) => n.id === id);
    const [y, m] = id.split("-").map(Number);
    const date = m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`;
    return { id, data: note?.data ?? { title: `${monthName(id)} in fragrances`, date }, note };
  });
}

const fmt = (iso: string, o: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", ...o }).format(new Date(`${iso}T00:00:00Z`));
export const shortDate = (iso: string) =>
  fmt(iso, { day: "numeric", month: "short", year: "numeric" }).replace("Sept", "Sep");
export const dayHeading = (iso: string) => `${fmt(iso, { weekday: "short" })} ${shortDate(iso)}`;

/** Meses com usos, do mais recente ao mais antigo. A página principal mostra o primeiro. */
export const journalMonths = (wears: Wear[]) =>
  [...new Set(wears.map((w) => w.data.date.slice(0, 7)))].sort().reverse();
export const journalPath = (month: string) => `/${month}/`;

/* Calendário */
export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;
export const monthName = (month: string) => fmt(`${month}-01`, { month: "long", year: "numeric" });
export const monthPath = (month: string) => `/calendar/${month}/`;
/** Todos os meses entre o primeiro e o último uso, do mais antigo ao mais recente. */
export function calendarMonths(wears: Wear[]): string[] {
  const dates = wears.map((w) => w.data.date.slice(0, 7)).sort();
  const out: string[] = [];
  for (let m = dates[0]; m && m <= dates.at(-1)!; ) {
    out.push(m);
    const [y, n] = m.split("-").map(Number);
    m = n === 12 ? `${y + 1}-01` : `${y}-${String(n + 1).padStart(2, "0")}`;
  }
  return out;
}
/** O perfume que representa o dia: o "scent of the day" ou, na falta dele, o de maior nota. */
export const mainWear = (ws: Wear[]): Wear | undefined =>
  ["scent of the day", "all day", "day"].map((t) => ws.find((w) => w.data.time === t)).find(Boolean) ??
  [...ws].sort((a, b) => (b.data.rating ?? 0) - (a.data.rating ?? 0))[0];
/** Média das notas, só quando pelo menos metade dos usos tem nota. */
export function averageRating(ws: Wear[]): string | undefined {
  const r = ws.flatMap((w) => w.data.rating ?? []);
  return r.length && r.length * 2 >= ws.length ? (r.reduce((a, b) => a + b) / r.length).toFixed(1) : undefined;
}
export const sprayCount = (ws: Wear[]) => ws.reduce((n, w) => n + (w.data.sprays ?? 0), 0);
export const fragranceCount = (ws: Wear[]) =>
  new Set(ws.flatMap((w) => w.data.fragrances.map((f) => `${f.name}|${f.house}`))).size;

/* Resumo do mês */
export type Count = { name: string; house?: string; n: number };
/** Conta e ordena do maior para o menor. `alone` desempata pelos usos sem layering; depois vale o mais recente. */
export function countBy(items: { name: string; house?: string; alone?: boolean; date: string }[]): Count[] {
  const map = new Map<string, Count & { alone: number; last: string }>();
  for (const { name, house, alone, date } of items) {
    const c = map.get(`${name}|${house}`) ?? { name, house, n: 0, alone: 0, last: "" };
    c.n++;
    if (alone) c.alone++;
    if (date > c.last) c.last = date;
    map.set(`${name}|${house}`, c);
  }
  return [...map.values()].sort((a, b) => b.n - a.n || b.alone - a.alone || b.last.localeCompare(a.last) || a.name.localeCompare(b.name));
}
/** Os primeiros da lista, sem cortar um empate no meio quando sobram pelo menos três. */
export function top(list: Count[], max = 5): Count[] {
  const cut = list.slice(0, max);
  const whole = cut.filter((c) => c.n > (list[max]?.n ?? 0));
  return whole.length >= 3 ? whole : cut;
}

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
