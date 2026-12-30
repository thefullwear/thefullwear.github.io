# The Full Wear

Static site built with Astro. Posts come from Notion.

- `scripts/sync-notion.mjs` lê os registros com "Publish" marcado (só leitura) e gera `src/content/wears/`, que não vai para o GitHub. A foto só entra quando "My photo" está marcada no perfume.
- `.github/workflows/publish.yml` publica todo dia às 5h23, 6h23 e 7h23 (Brasília), a cada envio e pelo botão "Run workflow". Precisa do segredo `NOTION_TOKEN`.
- A página principal mostra o mês mais recente com lançamentos. Os outros ficam em uma página por mês (`/2026-11/`), listada no fim.
- Calendário: `src/components/Calendar.astro`, uma página por mês, gerada dos mesmos registros.
- Resumos do mês: um arquivo por mês em `src/content/monthly/` (título, data e, se quiser, um texto). Os números são calculados dos registros publicados.
- Nome e bloqueio de buscadores (`preview`): `src/config.ts`. Texto do About: `src/pages/about.astro`.
- Prévia local: `npm run dev` e http://localhost:4330
