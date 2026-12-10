// Avisa Bing, Yandex e outros buscadores (IndexNow) das páginas que mudaram.
// Uso: node _src/indexnow.mjs <commit-anterior>   (padrão: HEAD~1)
//      node _src/indexnow.mjs --todas             (manda o sitemap inteiro)
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const SITE = 'https://utilidigital.com.br';
const { indexNowKey: KEY } = JSON.parse(fs.readFileSync(path.join(ROOT, '_src/config.json'), 'utf8'));
if (!KEY) { console.log('IndexNow desligado (sem indexNowKey no config).'); process.exit(0); }

// só URLs que estão no sitemap (páginas públicas e indexáveis)
const noSitemap = new Set([...fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]));
const arg = process.argv[2] || 'HEAD~1';
let urls;
if (arg === '--todas') urls = [...noSitemap];
else {
  let files = [];
  try { files = execSync(`git diff --name-only ${arg} HEAD`, { cwd: ROOT, encoding: 'utf8' }).split('\n'); }
  catch { console.log('Não deu para comparar com', arg, '— nada enviado.'); process.exit(0); }
  urls = files.filter(f => f.endsWith('.html') && !f.startsWith('_src/'))
    .map(f => SITE + '/' + f.replace(/\.html$/, '').replace(/^index$/, ''))
    .filter(u => noSitemap.has(u));
}
urls = [...new Set(urls)].slice(0, 10000);
if (!urls.length) { console.log('Nenhuma página pública mudou.'); process.exit(0); }

const res = await fetch('https://api.indexnow.org/indexnow', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json; charset=utf-8' },
  body: JSON.stringify({ host: 'utilidigital.com.br', key: KEY, keyLocation: `${SITE}/${KEY}.txt`, urlList: urls })
});
console.log(`IndexNow: ${res.status} para ${urls.length} página(s)`);
urls.forEach(u => console.log(' ', u));
if (res.status >= 400) process.exitCode = 1;
