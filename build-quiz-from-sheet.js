// Haalt de wijnquizvragen uit de Google Sheet (tabblad "Wijnquiz") en zet ze in
// studiehulp/index.html (const QZ=...). Draait in build.sh vóór build-wijnquiz.js.
//
// Kolommen (op naam van de kop, volgorde maakt niet uit):
//   Quiz (1-5) · Vraag · Goed antwoord · Fout 1 · Fout 2 · Uitleg · Live (ja/nee)
//   Weetje voor de quizmaster · Weetje live (ja/nee)
// Alleen rijen met Live = ja komen op de site; het weetje alleen als Weetje live = ja.
//
// Lukt het ophalen niet, of ziet de sheet er niet goed uit, dan blijft de versie
// die al in studiehulp/index.html staat gewoon staan. De build faalt hier nooit op.
const fs = require('fs');
const path = require('path');

const SHEET_ID = '1PL1-dvhjgMWfAQLXY3q5l6RPDmVKZrwbHhirRJpTdxo';
const GID = '1274418192';
const URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=${GID}`;
const FILE = path.join(__dirname, 'studiehulp', 'index.html');
const MIN_PER_QUIZ = 10;

const QUIZ_META = [
  ['Quiz 1'], ['Quiz 2'], ['Quiz 3'], ['Quiz 4'], ['Quiz 5'],
].map(([t]) => ({ t, d: '30 vragen door elkaar: records, film en beroemdheden, weetjes, druiven en landen, bubbels en kelders.' }));

function parseCSV(text) {
  const rows = []; let row = []; let f = ''; let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { f += '"'; i++; } else q = false; }
      else f += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n') { row.push(f); rows.push(row); row = []; f = ''; }
    else if (c !== '\r') f += c;
  }
  if (f !== '' || row.length) { row.push(f); rows.push(row); }
  return rows;
}

const clean = s => String(s || '').replace(/\s+/g, ' ').trim();
const yes = s => clean(s).toLowerCase() === 'ja';

async function main() {
  let text;
  try {
    const res = await fetch(URL, { redirect: 'follow' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    text = await res.text();
    if (/^\s*</.test(text)) throw new Error('geen CSV (staat de sheet op "iedereen met de link"?)');
  } catch (e) {
    console.log('build-quiz-from-sheet: sheet niet opgehaald (' + e.message + '), bestaande quiz blijft staan');
    return;
  }

  const rows = parseCSV(text);
  const head = rows.shift().map(h => clean(h).toLowerCase());
  const col = name => head.findIndex(h => h.startsWith(name));
  const C = {
    quiz: col('quiz'), q: col('vraag'), a: col('goed antwoord'), w1: col('fout 1'), w2: col('fout 2'),
    e: col('uitleg'), live: col('live'), x: col('weetje voor'), xlive: col('weetje live'),
  };
  const missing = Object.entries(C).filter(([, i]) => i < 0).map(([k]) => k);
  if (missing.length) { console.log('build-quiz-from-sheet: kolommen niet gevonden (' + missing.join(', ') + '), bestaande quiz blijft staan'); return; }

  const quizzes = QUIZ_META.map(m => ({ ...m, data: [] }));
  let skipped = 0;
  for (const r of rows) {
    if (!yes(r[C.live])) continue;
    const n = parseInt(clean(r[C.quiz]), 10);
    const item = { q: clean(r[C.q]), a: clean(r[C.a]), w: [clean(r[C.w1]), clean(r[C.w2])], e: clean(r[C.e]) };
    if (!(n >= 1 && n <= 5) || !item.q || !item.a || !item.w[0] || !item.w[1] || !item.e) { skipped++; continue; }
    if (!/[.!?)]$/.test(item.e)) item.e += '.';
    const x = clean(r[C.x]);
    if (x && yes(r[C.xlive])) item.x = /[.!?)]$/.test(x) ? x : x + '.';
    quizzes[n - 1].data.push(item);
  }
  const small = quizzes.filter(z => z.data.length < MIN_PER_QUIZ);
  if (small.length) { console.log('build-quiz-from-sheet: te weinig vragen in ' + small.map(z => z.t).join(', ') + ', bestaande quiz blijft staan'); return; }
  quizzes.forEach(z => { z.d = `${z.data.length} vragen door elkaar: records, film en beroemdheden, weetjes, druiven en landen, bubbels en kelders.`; });

  const html = fs.readFileSync(FILE, 'utf8');
  const re = /const QZ=\[.*?\];\n/;
  if (!re.test(html)) { console.log('build-quiz-from-sheet: const QZ niet gevonden in studiehulp/index.html'); return; }
  const json = JSON.stringify(quizzes).replace(/</g, '\\u003c');
  fs.writeFileSync(FILE, html.replace(re, () => `const QZ=${json};\n`));
  const total = quizzes.reduce((s, z) => s + z.data.length, 0);
  const weetjes = quizzes.reduce((s, z) => s + z.data.filter(q => q.x).length, 0);
  console.log(`build-quiz-from-sheet: ${total} vragen (${quizzes.map(z => z.data.length).join('/')}), ${weetjes} weetjes${skipped ? `, ${skipped} onvolledige rijen overgeslagen` : ''}`);
}

main().catch(e => console.log('build-quiz-from-sheet: fout (' + e.message + '), bestaande quiz blijft staan'));
