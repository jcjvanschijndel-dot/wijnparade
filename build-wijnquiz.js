// Maakt /wijnquiz/index.html: dezelfde app als de studiehulp, maar met het tabblad
// "Quizvragen" als start en eigen titel, beschrijving en SEO-tekst.
// De quizvragen staan in studiehulp/index.html (const QZ=...). Draait in build.sh.
const fs = require('fs');
const path = require('path');

const SITE = 'https://wijn-parade.nl';
const src = fs.readFileSync(path.join(__dirname, 'studiehulp', 'index.html'), 'utf8');

const TITLE = 'Wijnquiz: 150 leuke wijnvragen voor je pubquiz (gratis)';
const DESC = 'Gratis wijnquiz met 5 quizzen van 30 vragen over wijnrecords, wijn in films, beroemdheden met een eigen wijngoed, fabels en Champagne. Voor een wijnavond of je eigen wijn-pubquiz.';
const URL = SITE + '/wijnquiz/';

const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const m = src.match(/const QZ=(\[.*?\]);\n/);
if (!m) throw new Error('build-wijnquiz: QZ niet gevonden in studiehulp/index.html');
const QZ = JSON.parse(m[1]);

let out = src;
function swap(re, to, label) {
  if (!re.test(out)) throw new Error('build-wijnquiz: niet gevonden: ' + label);
  out = out.replace(re, to);
}

swap(/<meta name="description" content="[^"]*">/, `<meta name="description" content="${esc(DESC)}">`, 'description');
swap(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${URL}">`, 'canonical');
swap(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${esc(TITLE)}">`, 'og:title');
swap(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${esc(DESC)}">`, 'og:description');
swap(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${URL}">`, 'og:url');
swap(/<title>[^<]*<\/title>/, `<title>${esc(TITLE)}</title>`, 'title');

const faq = [
  ['Is de wijnquiz gratis?', 'Ja. Je hoeft geen account aan te maken. We vragen je alleen om De Wijnparade te volgen op Instagram.'],
  ['Kan ik de vragen gebruiken voor een wijn-pubquiz?', 'Ja. De wijnquiz heeft 5 quizzen van 30 vragen met drie antwoordopties en een korte uitleg. Lees ze voor op je wijnavond of speel ze samen op je telefoon.'],
  ['Moet ik veel van wijn weten?', 'Nee. De vragen gaan over weetjes, records, films en beroemdheden. Bij elk antwoord lees je het verhaal erachter, dus je leert vanzelf.'],
];
const ld = [
  { '@context': 'https://schema.org', '@type': 'WebPage', name: TITLE, url: URL, description: DESC, inLanguage: 'nl', isPartOf: { '@type': 'WebSite', name: 'de_wijnparade', url: SITE + '/' } },
  { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
];
swap(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`, 'ld+json');

swap(/<h1>[^<]*<\/h1>/, '<h1>Wijnquiz</h1>', 'h1');
swap(/<p class="lead">[\s\S]*?<\/p>/, '<p class="lead">150 leuke wijnvragen in 5 quizzen. Over de duurste wijn ter wereld, wijn in films, beroemdheden met een eigen wijngoed, hardnekkige fabels en Champagne. Speel alleen of met vrienden, of gebruik de vragen voor je eigen pubquiz.</p>', 'lead');

let seo = '<section class="seo" aria-labelledby="seo-h">\n<h2 id="seo-h">Een wijnquiz voor je wijnavond</h2>\n';
seo += '<p>De wijnquiz heeft 5 quizzen van 30 meerkeuzevragen. Na elk antwoord zie je meteen het verhaal erachter. Zo leer je onderweg van alles over wijn, zonder dat het als studeren voelt.</p>\n';
seo += '<p>Elke quiz is een mix van vijf onderwerpen: records en superlatieven, wijn in film en muziek en beroemdheden, weetjes en fabels, druiven en verrassende wijnplekken, en bubbels, flessen en kelders.</p>\n';
seo += '<p>Studeer je voor een wijnexamen? Bekijk dan ook de <a href="/studiehulp/">studiehulp met oefenvragen voor SDEN en WSET</a>.</p>\n';
seo += '<h2>Veelgestelde vragen</h2>\n' + faq.map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('\n') + '\n';
seo += '<h2>Voorbeeldvragen</h2>\n<p>Een kleine greep uit de wijnquiz.</p>\n';
for (const z of QZ) {
  seo += `<h3>${esc(z.t)}</h3>\n`;
  for (const q of z.data.slice(0, 3)) seo += `<details><summary>${esc(q.q)}</summary><p><strong>${esc(q.a)}</strong> — ${esc(q.e)}</p></details>\n`;
}
seo += '</section>';
swap(/<section class="seo"[\s\S]*?<\/section>/, seo, 'seo-sectie');

swap(/<div class="brand">(<a [^>]*>de_wijnparade<\/a>) <span>studiehulp<\/span><\/div>/, '<div class="brand">$1 <span>wijnquiz</span></div>', 'brand');
swap(/<a href="\/wijnquiz\/">Wijnquiz<\/a>/, '<a href="/studiehulp/">Studiehulp</a>', 'topnav-link');
swap(/<h2 id="gt">[^<]*<\/h2>/, '<h2 id="gt">Welkom bij de wijnquiz van De Wijnparade</h2>', 'gate-titel');
swap(/<p>Deze studiehulp is gratis\./, '<p>Deze wijnquiz is gratis.', 'gate-tekst');
swap(/en hoor je als eerste over nieuwe vragen\./, 'en hoor je als eerste over nieuwe quizvragen.', 'gate-tekst2');
swap(/>Verder naar de studiehulp</, '>Verder naar de wijnquiz<', 'gate-knop');
swap(/<\/head>/, '<style>#tabs{display:none!important}#lvinfo{margin-top:14px}</style>\n</head>', 'tabs verbergen');
swap(/let level="sden3";/, 'let level="quiz";', 'level');

fs.mkdirSync(path.join(__dirname, 'wijnquiz'), { recursive: true });
fs.writeFileSync(path.join(__dirname, 'wijnquiz', 'index.html'), out);
console.log('build-wijnquiz: wijnquiz/index.html gemaakt (' + QZ.reduce((n, z) => n + z.data.length, 0) + ' vragen)');
