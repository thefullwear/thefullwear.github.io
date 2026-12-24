import type { APIContext } from "astro";
import { getMonthly, getWears, hasText, monthlyPath, pathOf } from "../lib/journal";
export async function GET({ site: base }: APIContext) {
  const paths = [
    "/", "/about/", "/monthly/",
    ...(await getMonthly()).map(monthlyPath),
    ...(await getWears()).filter(hasText).map(pathOf),
  ];
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${paths.map((p) => `<url><loc>${new URL(p, base).href}</loc></url>`).join("")}</urlset>`,
    { headers: { "Content-Type": "application/xml; charset=utf-8" } },
  );
}
