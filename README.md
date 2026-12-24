# The Full Wear

Static site built with Astro. Posts come from Notion.

- `scripts/sync-notion.mjs` lê os registros com "Publish" marcado (só leitura) e gera `src/content/wears/`, que não vai para o GitHub. A foto só entra quando "My photo" está marcada no perfume.
- `.github/workflows/publish.yml` publica todo dia às 7h10 (Brasília), a cada envio e pelo botão "Run workflow". Precisa do segredo `NOTION_TOKEN`.
- Resumos do mês: um arquivo por mês em `src/content/monthly/`.
- Nome, bloqueio de buscadores (`preview`) e página About: `src/config.ts`.
- Prévia local: `npm run dev` e http://localhost:4330
