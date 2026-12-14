// Zet de Google AdSense-script in elke gepubliceerde HTML-pagina van wijn-parade.nl.
// Draait als laatste stap in build.sh.
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const SKIP_DIRS = new Set(['.git', 'node_modules', 'admin', 'dist-en', 'uploads', 'content', 'netlify', '.netlify', '.claude']);
const TAG = '<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-8489437464070051" crossorigin="anonymous"></script>';

let n = 0;
function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) walk(p); continue; }
    if (!e.name.endsWith('.html')) continue;
    let s = fs.readFileSync(p, 'utf8');
    if (s.includes('pagead2.googlesyndication.com') || !s.includes('</head>')) continue;
    s = s.replace(/<\/head>(?![\s\S]*<\/head>)/, TAG + '\n</head>');
    fs.writeFileSync(p, s);
    n++;
  }
}
walk(ROOT);
console.log(`inject-adsense: AdSense-script toegevoegd aan ${n} pagina's`);
