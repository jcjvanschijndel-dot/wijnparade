// Haalt de sheet "Wijnparade locaties — eigen ervaring" op en zet de rijen met
// "Zelf geweest" = ja om in own-experience.json: slug -> { rating, nl, en }.
// Draait in build.sh vóór build-indexes.js, dat het bestand inleest en het blok
// "Eigen ervaring" op de bijbehorende locatiepagina's zet (NL en EN).
//
// Kolommen (op naam van de kop, volgorde maakt niet uit):
//   Naam · Type · Adres · Link · Zelf geweest (ja/nee) · Eigen rating (0-10, 1 decimaal) ·
//   Steekwoorden / eigen ervaring · Steekwoorden / eigen ervaring (EN)
//
// Lukt het ophalen niet, of ziet de sheet er niet goed uit, dan blijft het bestaande
// own-experience.json staan (of, als dat er nog niet is, komt er een leeg object).
// De build faalt hier nooit op.
const fs = require('fs');
const path = require('path');

const SHEET_ID = '1-JxuZY8HV0Su-ptF4Oie9mcT_XhBN-mYui0a9odd7AA';
const GID = '0';
const URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/export?format=csv&gid=${GID}`;
const FILE = path.join(__dirname, 'own-experience.json');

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
    console.log('build-own-experience: sheet niet opgehaald (' + e.message + '), bestaande own-experience.json blijft staan');
    return;
  }

  const rows = parseCSV(text);
  const head = rows.shift().map(h => clean(h).toLowerCase());
  const col = name => head.findIndex(h => h.startsWith(name));
  const C = {
    link: col('link'), been: col('zelf geweest'), rating: col('eigen rating'),
    nl: head.findIndex(h => h.startsWith('steekwoorden') && !h.includes('(en)')),
    en: head.findIndex(h => h.startsWith('steekwoorden') && h.includes('(en)')),
  };
  const missing = ['link', 'been', 'rating', 'nl'].filter(k => C[k] < 0);
  if (missing.length) { console.log('build-own-experience: kolommen niet gevonden (' + missing.join(', ') + '), bestaande own-experience.json blijft staan'); return; }

  const result = {};
  let count = 0;
  for (const r of rows) {
    if (!yes(r[C.been])) continue;
    const nl = clean(r[C.nl]);
    const rating = clean(r[C.rating]);
    const link = clean(r[C.link]);
    if (!nl || !rating || !link) continue;
    const m = link.match(/\/locations\/([a-z0-9-]+)/i);
    if (!m) continue;
    const en = C.en >= 0 ? clean(r[C.en]) : '';
    result[m[1].toLowerCase()] = { rating, nl, en };
    count++;
  }

  fs.writeFileSync(FILE, JSON.stringify(result, null, 2));
  console.log(`build-own-experience: ${count} locaties met eigen ervaring`);
}

main().catch(e => console.log('build-own-experience: fout (' + e.message + '), bestaande own-experience.json blijft staan'));
