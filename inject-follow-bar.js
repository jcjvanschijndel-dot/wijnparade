// Zet de volgbalk (/follow-bar.js) in elke gepubliceerde HTML-pagina.
// Draait als laatste stap in build.sh. Overslaan: de studiehulp en de wijnquiz
// (die hebben hun eigen volgvraag), het CMS en mappen die niet gepubliceerd worden.
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const SKIP_DIRS = new Set(['.git', 'node_modules', 'admin', 'dist-en', 'uploads', 'content', 'studiehulp', 'wijnquiz', 'netlify', '.netlify', '.claude']);
const TAG = '<script src="/follow-bar.js" defer></script>';

let n = 0;
function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) walk(p); continue; }
    if (!e.name.endsWith('.html')) continue;
    let s = fs.readFileSync(p, 'utf8');
    if (s.includes('/follow-bar.js') || !s.includes('</body>')) continue;
    s = s.replace(/<\/body>(?![\s\S]*<\/body>)/, TAG + '\n</body>');
    fs.writeFileSync(p, s);
    n++;
  }
}
walk(ROOT);
console.log(`inject-follow-bar: volgbalk toegevoegd aan ${n} pagina's`);
