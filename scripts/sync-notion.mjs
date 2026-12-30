// Lê no Notion os registros do Wear Journal marcados com "Publish" e gera os
// arquivos do blog. Só lê; nunca grava no Notion.
//
// Uso: NOTION_TOKEN=... node scripts/sync-notion.mjs
//
// Os registros do GitHub Actions são públicos: este programa só escreve
// contagens, nunca títulos ou textos.
import { mkdir, readdir, rm, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import sharp from "sharp";

const API = process.env.NOTION_API ?? "https://api.notion.com";
const TOKEN = process.env.NOTION_TOKEN?.trim();
const JOURNAL = "42729817-4439-81b1-8c32-000b77415177";
const OUT = process.env.WEARS_DIR ?? fileURLToPath(new URL("../src/content/wears", import.meta.url));
const PHOTOS = path.join(OUT, "photos");

// Nomes de casa mais curtos do que no Fragrantica.
const HOUSES = {
  "Frederic Malle Editions de Parfums": "Frederic Malle",
  "Rosendo Mateu Olfactive Expressions": "Rosendo Mateu",
  "Marina Barcenilla Parfums": "Marina Barcenilla",
};

if (!TOKEN) {
  console.error("Falta a chave do Notion (segredo NOTION_TOKEN).");
  process.exit(1);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function notion(method, route, body) {
  for (let attempt = 1; ; attempt++) {
    let res;
    try {
      res = await fetch(`${API}/v1/${route}`, {
        method,
        headers: {
          Authorization: `Bearer ${TOKEN}`,
          "Notion-Version": "2025-09-03",
          "Content-Type": "application/json",
        },
        body: body && JSON.stringify(body),
        signal: AbortSignal.timeout(30_000),
      });
    } catch (e) {
      if (attempt >= 5) throw new Error(`Notion não respondeu (${e.name}).`);
      await sleep(1000 * 2 ** attempt);
      continue;
    }
    if (res.ok) return res.json();
    if ((res.status === 429 || res.status >= 500) && attempt < 5) {
      await sleep(1000 * (Number(res.headers.get("retry-after")) || 2 ** attempt));
      continue;
    }
    const hint = {
      401: "a chave está errada ou foi trocada",
      403: "a chave não tem permissão de leitura",
      404: "a conexão não tem acesso ao Wear Journal ou a Fragrances",
    }[res.status];
    throw new Error(`Notion respondeu ${res.status}${hint ? `: ${hint}` : ""}.`);
  }
}

const text = (p) => (p?.rich_text ?? p?.title ?? []).map((t) => t.plain_text).join("").trim();
const num = (p) => p?.number ?? undefined;
const one = (p) => p?.select?.name?.toLowerCase();
const many = (p) => (p?.multi_select ?? []).map((o) => o.name.toLowerCase());
const level = (p) => one(p)?.split("·").at(-1).trim(); // "3 · Moderate" → "moderate"
const slug = (s) =>
  s.replace(/º/g, "").normalize("NFKD").replace(/[^\x00-\x7f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
// Escapa sinais que o Markdown interpretaria.
const escape = (s) =>
  s.replace(/\s*\n\s*/g, "\n\n") // cada quebra de linha do Notion vira um parágrafo
    .replace(/([\\*_`[\]<>#~|])/g, "\\$1")
    .replace(/^(\s*)([-+=])/gm, "$1\\$2")
    .replace(/^(\s*\d+)([.)])/gm, "$1\\$2");

async function journal() {
  const rows = [];
  let start_cursor;
  do {
    const page = await notion("POST", `data_sources/${JOURNAL}/query`, {
      filter: { property: "Publish", checkbox: { equals: true } },
      sorts: [{ property: "Date", direction: "ascending" }],
      page_size: 100,
      ...(start_cursor && { start_cursor }),
    });
    rows.push(...page.results);
    start_cursor = page.has_more ? page.next_cursor : undefined;
  } while (start_cursor);
  // Ordem de criação: endereços repetidos no mesmo dia (-2, -3) não trocam de lugar.
  return rows
    // Confere de novo aqui: só o que está marcado sai do Notion.
    .filter((r) => r.properties.Publish?.checkbox === true)
    .sort((a, b) => a.created_time.localeCompare(b.created_time) || a.id.localeCompare(b.id));
}

const skipped = { "sem data": 0, "sem perfume": 0, "foto em formato não aceito": 0, "foto que não baixou": 0 };

async function savePhoto(id, prop) {
  const file = prop?.files?.[0];
  const url = file?.file?.url ?? file?.external?.url;
  if (!url) return;
  let res;
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  } catch {}
  if (!res?.ok) return void skipped["foto que não baixou"]++;
  try {
    // Regravar a imagem descarta os dados embutidos pela câmera, como a localização.
    await sharp(Buffer.from(await res.arrayBuffer()))
      .rotate()
      .resize({ width: 1600, withoutEnlargement: true })
      .jpeg({ quality: 88 })
      .toFile(path.join(PHOTOS, `${id}.jpg`));
  } catch {
    return void skipped["foto em formato não aceito"]++;
  }
  return `./photos/${id}.jpg`;
}

const cache = new Map();
async function fragrance(id) {
  if (!cache.has(id)) {
    const p = (await notion("GET", `pages/${id}`)).properties;
    const full = text(p.House);
    const house = HOUSES[full] ?? full;
    let name = text(p.Fragrance);
    if (house && name.startsWith(`${house} `)) name = name.slice(house.length + 1);
    // Só fotos marcadas como do próprio autor.
    const photo = p["My photo"]?.checkbox === true ? await savePhoto(id, p.Photo) : undefined;
    cache.set(id, { name, house, photo });
    await sleep(350); // limite do Notion: cerca de 3 pedidos por segundo
  }
  return cache.get(id);
}

const rows = await journal();
if (!rows.length) throw new Error("Nenhum registro marcado com Publish. O site fica como está.");

await mkdir(PHOTOS, { recursive: true });
for (const f of await readdir(PHOTOS)) await rm(path.join(PHOTOS, f));

const files = new Map();
for (const { properties: p } of rows) {
  const date = p.Date?.date?.start?.slice(0, 10);
  const ids = (p.Fragrance?.relation ?? []).map((r) => r.id);
  if (!date) { skipped["sem data"]++; continue; }
  if (!ids.length) { skipped["sem perfume"]++; continue; }
  const worn = [];
  for (const id of ids) worn.push(await fragrance(id));

  const base = `${date}-${slug(worn.map((f) => f.name).join(" ")) || "wear"}`;
  let id = base;
  for (let i = 2; files.has(id); i++) id = `${base}-${i}`;

  const where = many(p["Applied where"]);
  // Zero hora não existe: conta como "não avaliada", igual à caixa do Notion.
  const longevity = num(p["Longevity (h)"]) || undefined;
  const data = {
    date,
    fragrances: worn.map(({ name, house }) => ({ name, house })),
    time: one(p["Time of day"]),
    rating: num(p["Wear rating"]),
    longevity: longevity ?? (p["Longevity not assessed"]?.checkbox || num(p["Longevity (h)"]) === 0 ? "not assessed" : undefined),
    projection: level(p.Projection),
    sillage: level(p.Sillage),
    sprays: num(p.Sprays),
    applied: where.length ? where : many(p["Applied to"]),
    temperature: num(p["Temperature (°C)"]),
    weather: one(p.Weather),
    where: many(p.Context),
    mood: many(p["How I felt"]),
    performanceNotes: text(p["Performance notes"]) || undefined,
    applicationNotes: text(p["Application notes"]) || undefined,
    photo: worn.find((f) => f.photo)?.photo,
  };
  const head = Object.entries(data)
    .filter(([, v]) => v !== undefined && !(Array.isArray(v) && !v.length))
    .map(([k, v]) => `${k}: ${JSON.stringify(v)}`)
    .join("\n");
  files.set(id, `---\n${head}\n---\n\n${escape(text(p.Impressions))}\n`);
}
if (!files.size) throw new Error("Nenhum registro completo para publicar. O site fica como está.");

// Só troca os arquivos depois que tudo foi lido sem erro.
for (const f of await readdir(OUT)) if (f.endsWith(".md")) await rm(path.join(OUT, f));
for (const [id, body] of files) await writeFile(path.join(OUT, `${id}.md`), body);

console.log(`${files.size} registros prontos; ${[...cache.values()].filter((f) => f.photo).length} fotos.`);
for (const [why, n] of Object.entries(skipped)) if (n) console.log(`::warning::${n} ${why}.`);
