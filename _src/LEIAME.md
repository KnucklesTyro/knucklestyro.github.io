# Como mexer no site da UtiliDigital

O site é gerado por um script. **Não edite os .html da raiz à mão** — edite os arquivos em `_src/` e rode o build.

```
node _src/build.mjs      # gera as páginas na raiz
node _src/serve.mjs      # abre em http://localhost:8080 para conferir
```

## Novo post do blog
1. Crie `_src/posts/nome-do-post.html` copiando um post existente.
2. No bloco entre `---`, ajuste `title`, `description`, `date` (AAAA-MM-DD), `path` (ex.: `blog/jan27/nome-do-post`), `image`, `category` e `tool` (ferramenta divulgada no fim do post).
3. Capa: `python _src/capa.py "Título da capa" "Categoria" assets/img/blog/nome.webp "#cor1" "#cor2"`.
4. `node _src/build.mjs`, commit e push.

**Agendar:** coloque uma `date` no futuro. O post fica guardado e a Action `Publicar posts agendados` (todo dia às 06:00 de Brasília) coloca no ar na data certa, atualizando blog, sitemap e RSS.

## Nova ferramenta
Adicione no catálogo `TOOLS` em `_src/build.mjs` (aparece na home, no menu, no rodapé e no llms.txt), crie a página em `_src/pages/` e o script em `assets/js/`.

## Analytics e anúncios
Tudo em `_src/config.json`:
- `googleAnalytics`: ID do GA4 (`G-...`).
- `adsenseClient`: cole o ID de editor do AdSense (`pub-...` ou `ca-pub-...`). O build coloca o código do AdSense e a meta de verificação em todas as páginas e cria o `ads.txt`. Vazio = desligado.
- `monetag` / `adsterra`: `true` ou `false` para ligar/desligar cada rede.

Depois de mudar, `node _src/build.mjs`, commit e push. Os códigos das redes ficam em `_src/partials/`. Para tirar anúncios de uma página específica, use `"ads": false` nos metadados dela.
