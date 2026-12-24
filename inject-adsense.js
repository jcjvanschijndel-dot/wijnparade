// Zet de Google AdSense-script in de inhoudelijke pagina's van wijn-parade.nl:
// de hoofdpagina's, artikelen, regiogidsen en wijn-spijs — niet op de dunne,
// automatisch gegenereerde locatie- en overzichtspagina's (locations/, restaurants/,
// wijnbars/, wijnhuizen/, wijnwinkels/, wijntips/, locaties.html), de shop, de
// studiehulp of de wijnquiz. Draait als laatste stap in build.sh.
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const SKIP_DIRS = new Set(['.git', 'node_modules', 'admin', 'dist-en', 'uploads', 'content', 'netlify', '.netlify', '.claude']);
const TAG = '<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-8489437464070051" crossorigin="anonymous"></script>';

const ALLOW_FILES = new Set([
  'index.html', 'wijnkaart.html', 'wijnreizen.html', 'wijn-spijs.html',
  'en/index.html', 'en/wine-map.html', 'en/wine-travel.html', 'en/wine-pairing.html',
]);
const ALLOW_DIRS = ['artikelen', 'wijnreis', 'wijn-bij', 'eten-bij', 'en/articles', 'en/wine-travel', 'en/wine-with', 'en/food-with'];

function allowed(rel) {
  if (ALLOW_FILES.has(rel)) return true;
  return ALLOW_DIRS.some(d => rel === d || rel.startsWith(d + '/'));
}

let n = 0;
function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) walk(p); continue; }
    if (!e.name.endsWith('.html')) continue;
    const rel = path.relative(ROOT, p).split(path.sep).join('/');
    if (!allowed(rel)) continue;
    let s = fs.readFileSync(p, 'utf8');
    if (s.includes('pagead2.googlesyndication.com') || !s.includes('</head>')) continue;
    s = s.replace(/<\/head>(?![\s\S]*<\/head>)/, TAG + '\n</head>');
    fs.writeFileSync(p, s);
    n++;
  }
}
walk(ROOT);
console.log(`inject-adsense: AdSense-script toegevoegd aan ${n} pagina's`);
