# The Full Wear

Static site built with Astro. Posts come from Notion.

- `scripts/sync-notion.mjs` lê os registros com "Publish" marcado (só leitura) e gera `src/content/wears/`, que não vai para o GitHub. A foto só entra quando "My photo" está marcada no perfume.
- `.github/workflows/publish.yml` publica todo dia às 5h23, 6h23 e 7h23 (Brasília), a cada envio e pelo botão "Run workflow". Precisa do segredo `NOTION_TOKEN`.
- Resumos do mês: um arquivo por mês em `src/content/monthly/`.
- Nome e bloqueio de buscadores (`preview`): `src/config.ts`. Texto do About: `src/pages/about.astro`.
- Prévia local: `npm run dev` e http://localhost:4330
