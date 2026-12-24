import type { APIContext } from "astro";
import { site } from "../config";
import { excerpt, getWears, hasText, houseOf, nameOf, pathOf } from "../lib/journal";
const x = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
export async function GET({ site: base }: APIContext) {
  const items = (await getWears()).filter(hasText).map((w) => {
    const url = new URL(pathOf(w), base).href;
    return `<item><title>${x(`${nameOf(w)}, ${houseOf(w)}`)}</title><link>${url}</link><guid>${url}</guid><pubDate>${new Date(`${w.data.date}T12:00:00Z`).toUTCString()}</pubDate><description>${x(excerpt(w.body!))}</description></item>`;
  });
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${x(site.name)}</title><link>${base}</link><description>${x(site.description)}</description>${items.join("")}</channel></rss>`,
    { headers: { "Content-Type": "application/xml; charset=utf-8" } },
  );
}
