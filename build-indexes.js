#!/usr/bin/env node
/**
 * Build script: generates _index.json files from CMS markdown content
 * Runs during Netlify build so the site loads content locally (no GitHub API)
 */

const fs = require('fs');
const path = require('path');

const CONTENT_DIR = path.join(__dirname, 'content');

// Eigen ervaring per locatie (slug -> {rating, nl, en}), door build-own-experience.js
// uit de sheet "Wijnparade locaties — eigen ervaring" gehaald. Ontbreekt het bestand
// (sheet nog niet opgehaald), dan toont geen enkele locatie dit blok.
let OWN_EXPERIENCE = {};
try {
  OWN_EXPERIENCE = JSON.parse(fs.readFileSync(path.join(__dirname, 'own-experience.json'), 'utf8'));
} catch { /* bestand ontbreekt nog, geen probleem */ }

// ============================================================
// INSTAGRAM: volgknop in de header en volgblok onderaan elke pagina
//   (zelfde HTML staat ook in de vaste pagina's zoals index.html)
// ============================================================
const IG_URL = 'https://www.instagram.com/de_wijnparade/';
// Instagram-logo in de officiële kleuren: vierkant (header) en rond (volgblok)
const IG_LOGO = '<svg class="ig-logo" viewBox="0 0 24 24" aria-hidden="true"><defs><radialGradient id="ig-grad" cx="30%" cy="107%" r="150%"><stop offset="0" stop-color="#fdf497"/><stop offset=".05" stop-color="#fdf497"/><stop offset=".45" stop-color="#fd5949"/><stop offset=".6" stop-color="#d6249f"/><stop offset=".9" stop-color="#285AEB"/></radialGradient></defs><rect width="24" height="24" rx="6" fill="url(#ig-grad)"/><rect x="5" y="5" width="14" height="14" rx="4" fill="none" stroke="#fff" stroke-width="1.8"/><circle cx="12" cy="12" r="3.3" fill="none" stroke="#fff" stroke-width="1.8"/><circle cx="16.3" cy="7.7" r="1.1" fill="#fff"/></svg>';
const IG_LOGO_ROUND = '<svg class="ig-logo-round" viewBox="0 0 24 24" aria-hidden="true"><defs><radialGradient id="ig-grad" cx="30%" cy="107%" r="150%"><stop offset="0" stop-color="#fdf497"/><stop offset=".05" stop-color="#fdf497"/><stop offset=".45" stop-color="#fd5949"/><stop offset=".6" stop-color="#d6249f"/><stop offset=".9" stop-color="#285AEB"/></radialGradient></defs><circle cx="12" cy="12" r="12" fill="url(#ig-grad)"/><rect x="6" y="6" width="12" height="12" rx="3.5" fill="none" stroke="#fff" stroke-width="1.6"/><circle cx="12" cy="12" r="2.9" fill="none" stroke="#fff" stroke-width="1.6"/><circle cx="15.6" cy="8.4" r="0.9" fill="#fff"/></svg>';
const SHOP_URL = 'https://wijnparade.listedwines.com/';
// (de Shop-knop in de header is weg; de shop staat als tegel op de homepage)
const shopBtn = () => '';
const igFollowBtn = (lang = 'nl') =>
  `<a href="${IG_URL}" target="_blank" rel="noopener" class="ig-follow-btn" aria-label="${lang === 'en' ? 'Follow us on Instagram' : 'Volg ons op Instagram'}" title="Instagram">${IG_LOGO}</a>`;
// Kruimelpad onder de header, plus BreadcrumbList voor Google.
//   items: [{ name, path }]; het laatste item is de huidige pagina (zonder link).
const breadcrumb = (items, lang = 'nl') => {
  const esc = t => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const ld = { '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: String(it.name),
      ...(it.path ? { item: SITE_URL + it.path } : {}) })) };
  const li = items.map((it, i) => i < items.length - 1 && it.path
    ? `<li><a href="${esc(it.path)}">${esc(it.name)}</a></li>`
    : `<li aria-current="page">${esc(it.name)}</li>`).join('');
  return `<nav class="breadcrumb" aria-label="${lang === 'en' ? 'Breadcrumb' : 'Kruimelpad'}"><div class="container"><ol>${li}</ol></div></nav>
  <script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`;
};
const footerLinksHtml = (lang = 'nl') => lang === 'en'
  ? `<nav class="footer-links"><a href="/en/about">About</a><a href="/en/contact">Contact</a><a href="/en/privacy">Privacy</a></nav>`
  : `<nav class="footer-links"><a href="/over">Over ons</a><a href="/contact">Contact</a><a href="/privacy">Privacy</a></nav>`;
const igFollowCard = (lang = 'nl') => `<section class="ig-card-section"><div class="container">
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Grand+Hotel&display=swap&text=Instagram" media="print" onload="this.media='all'">
    <a href="${IG_URL}" target="_blank" rel="noopener" class="ig-promo">
      ${IG_LOGO_ROUND}
      <span class="ig-promo-text">
        <span class="ig-promo-top">${lang === 'en' ? 'Follow us on' : 'Volg ons op'}</span>
        <span class="ig-promo-word">Instagram</span>
      </span>
    </a>
  </div></section>`;

console.log('🔨 Generating content indexes...');

// Get all subdirectories in content/
let dirs;
try {
    dirs = fs.readdirSync(CONTENT_DIR, { withFileTypes: true })
        .filter(d => d.isDirectory())
        .map(d => d.name);
} catch (e) {
    console.log('No content directory found, skipping.');
    process.exit(0);
}

for (const dir of dirs) {
    const dirPath = path.join(CONTENT_DIR, dir);
    
    // Get all .md files
    const files = fs.readdirSync(dirPath).filter(f => f.endsWith('.md'));
    
    if (files.length === 0) {
        fs.writeFileSync(path.join(dirPath, '_index.json'), '[]');
        console.log(`  📁 ${dir}: 0 entries`);
        continue;
    }
    
    const items = [];
    
    for (const file of files) {
        const filePath = path.join(dirPath, file);
        const content = fs.readFileSync(filePath, 'utf8');
        const parsed = parseFrontmatter(content);
        
        if (parsed) {
            parsed._id = file.replace('.md', '');
            items.push(parsed);
        }
    }
    
    fs.writeFileSync(path.join(dirPath, '_index.json'), JSON.stringify(items, null, 2));
    console.log(`  📁 ${dir}: ${items.length} entries`);
}

console.log('✅ Content indexes generated!');

// ============================================================
// STATISCHE LOCATIEPAGINA'S GENEREREN
// ============================================================

const SITE_URL = 'https://wijn-parade.nl';

// Schema.org-type per soort locatie (in plaats van algemeen LocalBusiness)
const SCHEMA_TYPE = { restaurant: 'Restaurant', wijnbar: 'BarOrPub', wijnwinkel: 'LiquorStore', wijnhuis: 'Winery' };
// Alt-tekst voor locatiefoto's: "Bar Bowie, restaurant in Den Haag"
const ALT_TYPE = { nl: { wijnbar: 'wijnbar', wijnwinkel: 'wijnwinkel', wijnhuis: 'wijnhuis', restaurant: 'restaurant' },
                   en: { wijnbar: 'wine bar', wijnwinkel: 'wine shop', wijnhuis: 'winery', restaurant: 'restaurant' } };
function locAlt(l, lang = 'nl') {
  const name = String(l.title || l.name || ''), type = (ALT_TYPE[lang] || ALT_TYPE.nl)[l.type] || '';
  const city = cityFromAddress(l.address);
  const inCity = city && !name.toLowerCase().includes(city.toLowerCase()) ? ` in ${city}` : '';
  return (type ? `${name}, ${type}${inCity}` : name).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
}

// Tekst voor Google (meta description) uit een beschrijving: hele zinnen tot ~160 tekens.
// Een kort aanloopje als eerste zin ("Dit is nou een echte wijnbar!") wordt overgeslagen.
function metaFromText(text) {
  const s = String(text || '').replace(/\s+/g, ' ').trim();
  let sentences = s.match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g) || [s];
  sentences = sentences.map(x => x.trim()).filter(Boolean);
  if (sentences.length > 1 && sentences[0].length < 45 && sentences.slice(1).join(' ').length >= 100) sentences.shift();
  let out = '';
  for (const x of sentences) {
    if ((out ? out + ' ' + x : x).length > 160) break;
    out = out ? out + ' ' + x : x;
  }
  // Te kort gebleven omdat de volgende zin lang is: aanvullen tot ~155 tekens en afsluiten met …
  if (out.length < 110) {
    const rest = sentences.slice(out ? sentences.findIndex(x => !out.includes(x)) : 0).join(' ');
    if (rest) out = ((out ? out + ' ' : '') + rest).slice(0, 157).replace(/[\s,;:—–-]+\S*$/, '') + '…';
  }
  return out;
}

// Plaatsnaam uit een adres halen (voor paginatitels als "Café de Klepel – restaurant in Amsterdam")
const COUNTRY_WORDS = /^(frankrijk|france|italië|italie|italy|italia|spanje|spain|españa|duitsland|germany|deutschland|oostenrijk|austria|österreich|portugal|griekenland|greece|nederland|netherlands|the netherlands|belgië|belgie|belgium|verenigd koninkrijk|united kingdom|uk|engeland|hongarije|hungary|slovenië|kroatië|polen|servië|georgië|turkije|marokko|liechtenstein|zwitserland|rheinland-pfalz|illes balears)$/i;
function cityFromAddress(addr) {
  if (!addr) return '';
  const parts = String(addr).split(/[,|]/)
    .map(s => s.replace(/\(.*$/, '').replace(/^[A-Z0-9]{4}\+[A-Z0-9]{2,3}\s+/, '').trim())
    .filter(p => p && !COUNTRY_WORDS.test(p));
  const clean = c => {
    c = c.split('/')[0].replace(/\s+[A-Z]{2}$/, '').replace(/\s+\d[\d\s]*$/, '').trim();
    if (!c || /\d/.test(c) || COUNTRY_WORDS.test(c)) return '';
    if (c === c.toUpperCase() || c === c.toLowerCase()) c = c.toLowerCase().replace(/(^|[\s-])\p{L}/gu, m => m.toUpperCase());
    return c;
  };
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i];
    const m = p.match(/(?:^|\s)\d{4}\s?[A-Z]{2}\s+(.+)$/)        // NL: 1015 DD Amsterdam
           || p.match(/(?:^|\s)\d{4}-\d{3}\s+(.+)$/)             // PT: 5085-042 Pinhão
           || p.match(/(?:^|\s)\d{2}-\d{3}\s+(.+)$/)             // PL: 00-032 Warszawa
           || p.match(/(?:^|\s)(?:[A-Z]{1,2}-)?\d{4,5}\s+(.+)$/)  // FR/DE/IT/ES/AT/BE: 21200 Beaune
           || p.match(/^(.+?)\s+[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/); // UK: London SW1A 1EF
    if (m) { const c = clean(m[1]); if (c) return c; }
  }
  for (let i = parts.length - 1; i >= 0; i--) {
    const c = clean(parts[i]);
    if (c && c.length < 30) return c;
  }
  return '';
}
// ============================================================
// LOCATIEPAGINA-TEMPLATE (NL en EN gebruiken dezelfde opmaak)
// ============================================================
const LOC_TEXT = {
  nl: { address: 'Adres', about: 'Over deze locatie', website: 'Bezoek website →', awards: 'Onderscheidingen',
        stay: 'Overnachten', stayBooking: 'Bekijk beschikbaarheid op Booking.com', stayAirbnb: 'Bekijk op Airbnb',
        stayWebsite: 'Bekijk de kamers op de website',
        stayDisclosure: 'Boek je via Booking.com, dan krijgt de_wijnparade een kleine vergoeding. Jij betaalt niets extra.' },
  en: { address: 'Address', about: 'About this location', website: 'Visit website →', awards: 'Awards',
        stay: 'Stay here', stayBooking: 'Check availability on Booking.com', stayAirbnb: 'View on Airbnb',
        stayWebsite: 'See the rooms on the website',
        stayDisclosure: 'If you book through Booking.com, de_wijnparade receives a small commission at no extra cost to you.' },
};
// Overnachten (CMS-velden stay_type, stay_note, stay_note_en, booking_url, airbnb_url)
const STAY_TYPES = {
  hotel:          { nl: 'Hotel', en: 'Hotel' },
  gastenkamers:   { nl: 'Gastenkamers (B&B)', en: 'Guest rooms (B&B)' },
  vakantiewoning: { nl: 'Vakantiewoning', en: 'Holiday home' },
  agriturismo:    { nl: 'Agriturismo', en: 'Agriturismo' },
  appartementen:  { nl: 'Appartementen', en: 'Apartments' },
};
const hasStay = loc => !!(loc && STAY_TYPES[String(loc.stay_type || '').trim()]);
// Affiliate-instellingen (affiliate.json): booking.link_template met {url} en {sid}, bv. een CJ-deeplink.
// Leeg = gewone Booking.com-link.
const AFFILIATE = (() => {
  try { return JSON.parse(fs.readFileSync(path.join(__dirname, 'affiliate.json'), 'utf8')); } catch (e) { return {}; }
})();
const bookingTemplate = String((AFFILIATE.booking || {}).link_template || '').trim();
function bookingLink(url, sid) {
  url = String(url || '').trim();
  if (!/^https:\/\/(www\.)?booking\.com\//.test(url)) return '';
  if (!bookingTemplate) return url;
  return bookingTemplate.replace('{url}', encodeURIComponent(url)).replace('{sid}', encodeURIComponent(sid || ''));
}
// Winalist (proeverijen boeken): CMS-veld winalist_url, en in affiliate.json óf winalist.params
// (UTM-parameters die achter elke Winalist-link worden gezet) óf winalist.link_template (deeplink met {url} en {sid}).
const winalistParams = String((AFFILIATE.winalist || {}).params || '').trim().replace(/^[?&]+/, '');
const winalistTemplate = String((AFFILIATE.winalist || {}).link_template || '').trim();
const winalistAffiliate = !!(winalistParams || winalistTemplate);
function winalistLink(url, sid) {
  url = String(url || '').trim();
  if (!/^https:\/\/(www\.)?winalist\.com\//.test(url)) return '';
  if (winalistParams) {
    const [base, hash] = url.split('#');
    return base + (base.includes('?') ? '&' : '?') + winalistParams + (hash ? '#' + hash : '');
  }
  if (!winalistTemplate) return url;
  return winalistTemplate.replace('{url}', encodeURIComponent(url)).replace('{sid}', encodeURIComponent(sid || ''));
}
const TASTE_TEXT = {
  nl: { label: 'Proeverij', btn: 'Boek een proeverij op Winalist', site: 'Bekijk de proeverijen op de website', website: 'Website',
        disclosure: 'Boek je via Winalist, dan krijgt de_wijnparade een kleine vergoeding. Jij betaalt niets extra.' },
  en: { label: 'Tastings', btn: 'Book a tasting on Winalist', site: 'See the tastings on the website', website: 'Website',
        disclosure: 'If you book through Winalist, de_wijnparade receives a small commission at no extra cost to you.' },
};
const siteUrl = loc => loc.website ? (String(loc.website).startsWith('http') ? String(loc.website).trim() : 'https://' + String(loc.website).trim()) : '';
const siteLabel = url => url.replace(/^https?:\/\/(www\.)?/, '').replace(/[?#].*$/, '').replace(/\/$/, '');
const hasTaste = loc => !!(loc && (String(loc.taste_note || '').trim() || winalistLink(loc.winalist_url)));
// Vlak Proeverij (CMS-velden taste_note, taste_note_en, winalist_url), zelfde opmaak als Overnachten
const tasteBlock = (loc, lang, { disclosure = true } = {}) => {
  if (!hasTaste(loc)) return '';
  const t = TASTE_TEXT[lang];
  const esc = x => String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const note = String((lang === 'en' && loc.taste_note_en) || loc.taste_note || '').trim();
  const link = winalistLink(loc.winalist_url, loc._id);
  const site = siteUrl(loc);
  return `<div class="loc-stay loc-taste"><div class="loc-address-label">${t.label}</div>
      ${note ? `<p>${esc(note)}</p>` : ''}
      ${link ? `<div class="loc-stay-btns"><a href="${esc(link)}" target="_blank" rel="sponsored noopener" class="loc-stay-btn">${t.btn}</a></div>`
             : site ? `<div class="loc-stay-btns"><a href="${esc(site)}" target="_blank" rel="noopener" class="loc-stay-btn">${t.site}</a></div>` : ''}
      ${disclosure && link && winalistAffiliate ? `<p class="loc-stay-disclosure">${t.disclosure}</p>` : ''}</div>`;
};
// Opmaak van het vlak Overnachten (locatiepagina's en artikelen)
const STAY_CSS = `.loc-stay{padding:.75rem 1rem;background:var(--gray-50);border-radius:10px;margin-bottom:1rem;font-size:.9rem;color:var(--gray-900)}
    .loc-stay .loc-address-label{font-weight:600;color:var(--navy);margin-bottom:.35rem}
    .loc-stay p{margin:0}
    .loc-stay strong{font-weight:600}
    .loc-stay-btns{display:flex;flex-wrap:wrap;gap:.5rem;margin-top:.65rem}
    .loc-stay-btn{display:inline-block;padding:.5rem 1rem;background:var(--navy);color:#fff!important;text-decoration:none!important;border-radius:8px;font-weight:500;font-size:.85rem}
    .loc-stay-btn-alt{background:#fff;color:var(--navy)!important;border:1px solid var(--navy)}
    .loc-stay-link{display:inline-block;margin-top:.4rem;color:var(--navy);font-weight:500}
    .loc-stay-disclosure{margin-top:.5rem!important;font-size:.72rem;color:var(--gray-600)}
    .art-loc-img{display:block;width:100%;height:auto;aspect-ratio:16/9;object-fit:cover;border-radius:12px;margin:1rem 0 .75rem}
`;
// In artikelen: een alinea met alleen [[overnachten:locatie-id]] wordt het vlak Overnachten van die locatie
function injectStayBlocks(html, lang) {
  let any = false;
  const out = html.replace(/<p>\[\[overnachten:([^\]]+)\]\]<\/p>/g, (m, id) => {
    const loc = allLocations.find(l => l._id === id.trim());
    if (!loc || !hasStay(loc)) { console.warn(`  ⚠️  artikel: [[overnachten:${id}]] heeft geen overnachting`); return ''; }
    if (bookingLink(loc.booking_url, loc._id)) any = true;
    // Foto van de locatie boven het vlak (eigen foto's uit /uploads)
    const img = loc.image ? `<img src="${loc.image}" alt="${locAlt(loc, lang)}" class="art-loc-img" loading="lazy">` : '';
    return img + stayBlock(loc, lang, { disclosure: false });
  });
  let anyTaste = false;
  const out2 = out.replace(/<p>\[\[proeverij:([^\]]+)\]\]<\/p>/g, (m, id) => {
    const loc = allLocations.find(l => l._id === id.trim());
    const block = loc && tasteBlock(loc, lang, { disclosure: false });
    if (!block) { console.warn(`  ⚠️  artikel: [[proeverij:${id}]] heeft geen proeverij`); return ''; }
    if (winalistLink(loc.winalist_url)) anyTaste = true;
    return block;
  });
  return out2
    + (any && bookingTemplate ? `<p class="loc-stay-disclosure">${LOC_TEXT[lang].stayDisclosure}</p>` : '')
    + (anyTaste && winalistAffiliate ? `<p class="loc-stay-disclosure">${TASTE_TEXT[lang].disclosure}</p>` : '');
}
const stayBlock = (loc, lang, { disclosure = true } = {}) => {
  if (!hasStay(loc)) return '';
  const t = LOC_TEXT[lang];
  const esc = x => String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const note = String((lang === 'en' && loc.stay_note_en) || loc.stay_note || '').trim();
  const booking = bookingLink(loc.booking_url, loc._id);
  const airbnb = /^https:\/\/(www\.)?airbnb\.[a-z.]+\//.test(String(loc.airbnb_url || '').trim()) ? String(loc.airbnb_url).trim() : '';
  const site = loc.website ? (loc.website.startsWith('http') ? loc.website : 'https://' + loc.website) : '';
  const btns = [
    booking ? `<a href="${esc(booking)}" target="_blank" rel="sponsored noopener" class="loc-stay-btn">${t.stayBooking}</a>` : '',
    airbnb ? `<a href="${esc(airbnb)}" target="_blank" rel="noopener" class="loc-stay-btn loc-stay-btn-alt">${t.stayAirbnb}</a>` : '',
  ].filter(Boolean).join('');
  return `<div class="loc-stay"><div class="loc-address-label">${t.stay}</div>
      <p><strong>${STAY_TYPES[loc.stay_type][lang]}</strong>${note ? ` · ${esc(note)}` : ''}</p>
      ${btns ? `<div class="loc-stay-btns">${btns}</div>` : site ? `<div class="loc-stay-btns"><a href="${esc(site)}" target="_blank" rel="noopener" class="loc-stay-btn">${t.stayWebsite}</a></div>` : ''}
      ${disclosure && booking && bookingTemplate ? `<p class="loc-stay-disclosure">${t.stayDisclosure}</p>` : ''}</div>`;
};
// Onderscheidingen (CMS-veld "awards"): [{ name, detail, detail_en, year }]
const locAwards = loc => (Array.isArray(loc.awards) ? loc.awards : [])
  .filter(a => a && String(a.name || '').trim())
  .map(a => ({ name: String(a.name).trim(), detail: String(a.detail || '').trim(), detailEn: String(a.detail_en || '').trim(),
               year: String(a.year || '').trim() }));
const awardText = (a, lang) => [a.name, (lang === 'en' && a.detailEn) || a.detail, a.year].filter(Boolean).join(' · ');
const awardsBlock = (loc, lang) => {
  const list = locAwards(loc);
  if (!list.length) return '';
  const esc = x => String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  return `<div class="loc-awards"><div class="loc-address-label">${LOC_TEXT[lang].awards}</div>
      <ul>${list.map(a => {
        const rest = [(lang === 'en' && a.detailEn) || a.detail, a.year].filter(Boolean).map(esc).join(' · ');
        return `<li><strong>${esc(a.name)}</strong>${rest ? `<span>${rest}</span>` : ''}</li>`;
      }).join('')}</ul></div>`;
};
// Eigen ervaring van Hans (sheet via own-experience.json), als blok onder de beschrijving
const ownExperienceBlock = (loc, lang) => {
  const entry = OWN_EXPERIENCE[loc._id];
  if (!entry) return '';
  const text = (lang === 'en' ? entry.en : entry.nl) || entry.nl;
  if (!text) return '';
  const esc = x => String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const rating = lang === 'en' ? String(entry.rating).replace(',', '.') : String(entry.rating).replace('.', ',');
  const label = lang === 'en' ? "Hans's own experience" : 'Eigen ervaring van Hans';
  return `<div class="own-experience">
      <div class="own-experience-head">
        <span class="own-experience-badge">${esc(rating)}</span>
        <span class="own-experience-label">${esc(label)}</span>
      </div>
      <p class="own-experience-text">${esc(text)}</p>
    </div>`;
};
function renderLocationPage({ lang = 'nl', loc, name, description, metaDesc, typeLabel, city, seoTitle, h1, image, pageUrl, schema,
                              logoHref = '/wijnkaart', headExtra = '', headerExtra = '', afterHeader = '', beforeCard = '' }) {
  const t = LOC_TEXT[lang];
  // Adres linkt naar de eigen wijnkaart, ingezoomd op deze locatie (met de popup open)
  const mapUrl = loc.lat && loc.lng
    ? `${lang === 'en' ? '/en/wine-map' : '/wijnkaart'}?lat=${loc.lat}&lng=${loc.lng}&zoom=15&id=${encodeURIComponent(loc._id || '')}` : '';
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0">
  <meta name="theme-color" content="#1e3a8a">
  <title>${seoTitle}</title>
  <meta name="description" content="${metaDesc.replace(/"/g,'&quot;')}">
  <meta property="og:title" content="${seoTitle}">
  <meta property="og:description" content="${metaDesc.replace(/"/g,'&quot;')}">
  <meta property="og:image" content="${image}">
  <meta property="og:url" content="${pageUrl}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:image" content="${image}">
  <link rel="canonical" href="${pageUrl}">
  <script type="application/ld+json">${JSON.stringify(schema).replace(/</g, '\\u003c')}</script>
  ${headExtra}
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/styles.css">
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" integrity="sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=" crossorigin="">
  <link rel="icon" type="image/x-icon" href="/favicon.ico">
  <style>
    .location-hero{width:100%;height:350px;object-fit:cover;border-radius:12px;margin-bottom:1.25rem}
    .loc-title{font-size:1.5rem;font-weight:700;color:var(--navy);line-height:1.3;margin-bottom:1.25rem}
    .loc-address{display:grid;gap:.35rem;padding:.75rem 1rem;background:var(--gray-50);border-radius:10px;margin-bottom:1rem;font-size:.9rem}
    .loc-address-row{display:flex;flex-wrap:wrap;align-items:baseline;gap:.25rem .75rem;min-width:0}
    .loc-address-row a{overflow-wrap:anywhere}
    .loc-address-label{font-weight:600;color:var(--navy)}
    .loc-awards{padding:.75rem 1rem;background:var(--gray-50);border-radius:10px;margin-bottom:1rem;font-size:.9rem}
    .loc-awards .loc-address-label{margin-bottom:.35rem}
    ${STAY_CSS}
    .loc-awards ul{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:.3rem 1.5rem;list-style:none;margin:0;padding:0}
    .loc-awards li{display:flex;align-items:center;gap:.45rem;min-width:0;white-space:nowrap;color:var(--gray-900)}
    .loc-awards li strong{font-weight:600;color:var(--navy);flex-shrink:0}
    .loc-awards li span{color:var(--gray-600);overflow:hidden;text-overflow:ellipsis}
    .loc-address a{color:var(--gray-900);text-decoration:underline;text-decoration-color:var(--gray-300);text-underline-offset:3px}
    .loc-address a:hover{color:var(--navy);text-decoration-color:var(--navy)}
    .location-map{height:350px;border-radius:12px;border:1px solid var(--gray-200);margin:2rem 0}
    .info-section{padding:1.5rem;background:var(--gray-50);border-radius:12px;margin-bottom:1.5rem}
    .info-label{font-size:1.1rem;font-weight:600;color:var(--navy);margin-bottom:1rem}
    .info-value{font-size:1rem;color:var(--gray-900);line-height:1.8}
    .info-value p+p{margin-top:1em}
    .website-btn{display:inline-block;padding:0.75rem 1.5rem;background:var(--navy);color:#fff;text-decoration:none;border-radius:8px;font-weight:500;margin:1rem 0}
    .own-experience{background:#eef2ff;border-left:4px solid var(--navy);border-radius:0 10px 10px 0;padding:1rem 1.1rem;margin-bottom:1.5rem}
    .own-experience-head{display:flex;align-items:center;gap:.65rem;margin-bottom:.5rem}
    .own-experience-badge{display:inline-flex;align-items:center;justify-content:center;min-width:2.4rem;height:2.4rem;padding:0 .4rem;border-radius:50%;background:var(--navy);color:#fff;font-weight:700;font-size:.95rem;flex-shrink:0}
    .own-experience-label{font-weight:600;color:var(--navy);font-size:.92rem}
    .own-experience-text{font-size:.9rem;line-height:1.6;color:var(--gray-900);margin:0}
    @media(max-width:768px){.location-hero{height:250px}.location-map{height:300px}.loc-title{font-size:1.3rem}}
  </style>
</head>
<script async src="https://www.googletagmanager.com/gtag/js?id=G-57CJ2STYT6"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-57CJ2STYT6');</script>
<body>
  <header class="header"><div class="container">
    <div class="header-inner">
      <a href="${logoHref}" class="header-logo">
        <span class="header-logo-name">de_wijnparade</span>
      </a>
      ${shopBtn(lang)}${igFollowBtn(lang)}
      ${headerExtra}
    </div>
  </div></header>
  ${afterHeader}
  <main class="main"><div class="container">
    ${loc.image ? `<img src="${loc.image}" alt="${locAlt(loc, lang)}" class="location-hero">` : ''}
    <h1 class="loc-title">${h1 ? String(h1).replace(/&/g, '&amp;').replace(/</g, '&lt;') : `${name} — ${typeLabel}${city ? ` in ${city}` : ''}`}</h1>
    ${awardsBlock(loc, lang)}
    <div class="info-section"><div class="info-value">${String(description).split(/\n+/).map(p => `<p>${p}</p>`).join('')}</div></div>
    ${ownExperienceBlock(loc, lang)}
    ${tasteBlock(loc, lang)}
    ${stayBlock(loc, lang)}
    ${loc.address || siteUrl(loc) ? `<div class="loc-address">
      ${loc.address ? `<div class="loc-address-row"><span class="loc-address-label">${t.address}</span>${mapUrl ? `<a href="${mapUrl}">${loc.address}</a>` : `<span>${loc.address}</span>`}</div>` : ''}
      ${siteUrl(loc) ? `<div class="loc-address-row"><span class="loc-address-label">${TASTE_TEXT[lang].website}</span><a href="${siteUrl(loc)}" target="_blank" rel="noopener">${siteLabel(siteUrl(loc))}</a></div>` : ''}
    </div>` : ''}
    ${siteUrl(loc) && !hasStay(loc) && !hasTaste(loc) ? `<a href="${siteUrl(loc)}" target="_blank" rel="noopener" class="website-btn">${t.website}</a>` : ''}
    ${loc.lat && loc.lng ? `<div class="location-map" id="locationMap"></div>` : ''}
  </div></main>
  ${beforeCard}${igFollowCard(lang)}
  <footer class="footer"><div class="container">
    ${footerLinksHtml(lang)}
    <p>&copy; 2025 de_wijnparade | <a href="https://www.instagram.com/de_wijnparade/" target="_blank">@de_wijnparade</a></p>
  </div></footer>
  ${loc.lat && loc.lng ? `
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" integrity="sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo=" crossorigin=""></script>
  <script>
    const map = L.map('locationMap').setView([${loc.lat}, ${loc.lng}], 15);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {attribution:'© OpenStreetMap',maxZoom:19}).addTo(map);
    const icons = {wijnbar:'🍾',wijnwinkel:'🏪',wijnhuis:'🏰',restaurant:'🍽️'};
    const emoji = icons['${loc.type}'] || '📍';
    L.marker([${loc.lat}, ${loc.lng}], {icon: L.divIcon({className:'',html:'<div style="background:#1e3a8a;width:40px;height:40px;border-radius:50%;border:3px solid white;display:flex;align-items:center;justify-content:center;font-size:20px;box-shadow:0 2px 8px rgba(0,0,0,.3)">'+emoji+'</div>',iconSize:[40,40],iconAnchor:[20,20]})}).addTo(map);
  </script>` : ''}
</body></html>`;

}

const typeNouns = { wijnbar: 'wijnbar', wijnwinkel: 'wijnwinkel', wijnhuis: 'wijnhuis', restaurant: 'restaurant' };
const locationsDir = path.join(CONTENT_DIR, 'locations');
const staticLocationsDir = path.join(__dirname, 'locations');

if (!fs.existsSync(staticLocationsDir)) fs.mkdirSync(staticLocationsDir);

const locationFiles = fs.existsSync(locationsDir)
    ? fs.readdirSync(locationsDir).filter(f => f.endsWith('.md'))
    : [];

const typeLabels = {
    wijnbar: 'Wijnbar', wijnwinkel: 'Wijnwinkel',
    wijnhuis: 'Wijnhuis', restaurant: 'Restaurant'
};

const sitemapUrls = [
    `${SITE_URL}/`, `${SITE_URL}/wijnkaart`, `${SITE_URL}/value-score`,
    `${SITE_URL}/wijnreizen`, `${SITE_URL}/shop`, `${SITE_URL}/studiehulp/`, `${SITE_URL}/wijnquiz/`,
    `${SITE_URL}/over`, `${SITE_URL}/contact`, `${SITE_URL}/privacy`,
];
// lastmod per URL, gevuld terwijl de pagina's gemaakt worden; ontbreekt een URL
// hierin, dan laat de sitemap <lastmod> weg (zie gitDate/gitDateDir hieronder).
const lastmodByUrl = {};
const setLastmodUrl = (url, date) => { if (date) lastmodByUrl[url] = date; return date; };

for (const file of locationFiles) {
    const id = file.replace('.md', '');
    const raw = fs.readFileSync(path.join(locationsDir, file), 'utf8');
    const loc = parseFrontmatter(raw);
    if (!loc || !loc.name) continue;

    const name = loc.title || loc.name;
    const description = loc.description || '';
    const metaDesc = loc.meta_description ? String(loc.meta_description).replace(/\s+/g, ' ').trim() : metaFromText(description);
    const typeLabel = typeLabels[loc.type] || loc.type || '';
    const image = loc.image ? `${SITE_URL}${loc.image}` : `${SITE_URL}/profile-photo.jpg`;
    const pageUrl = `${SITE_URL}/locations/${id}`;
    const city = cityFromAddress(loc.address);
    const typeNoun = typeNouns[loc.type] || '';
    const seoTitle = loc.seo_title ? `${String(loc.seo_title).trim()} | de_wijnparade`
      : `${name}${typeNoun ? ` – ${typeNoun}${city ? ` in ${city}` : ''}` : ''} | de_wijnparade`;

    const schema = {
        '@context': 'https://schema.org', '@type': SCHEMA_TYPE[loc.type] || 'LocalBusiness',
        name, description, image, url: loc.website || pageUrl, mainEntityOfPage: pageUrl,
        address: { '@type': 'PostalAddress', streetAddress: loc.address || '', ...(city ? { addressLocality: city } : {}) },
        ...(loc.lat && loc.lng ? { geo: { '@type': 'GeoCoordinates', latitude: loc.lat, longitude: loc.lng } } : {}),
        ...(locAwards(loc).length ? { award: locAwards(loc).map(a => awardText(a, 'nl')) } : {})
    };

    const h1 = loc.h1 ? String(loc.h1).trim() : '';

    const html = renderLocationPage({ loc: { ...loc, _id: id }, name, description, metaDesc, typeLabel, city, seoTitle, h1, image, pageUrl, schema });

    fs.writeFileSync(path.join(staticLocationsDir, `${id}.html`), html);
    sitemapUrls.push(pageUrl.replace(".html", ""));
}

console.log(`  📍 locations: ${locationFiles.length} statische pagina's gegenereerd`);

// sitemap.xml
const today = new Date().toISOString().split('T')[0];
// Laatste wijzigingsdatum per bronbestand uit git (één git-aanroep voor de hele map).
// Zonder git of bij een fout valt lastmod terug op vandaag.
const GIT_DATES = (() => {
  const dates = {};
  try {
    const out = require('child_process').execSync(
      'git -c core.quotePath=false log --format=%x00%cs --name-only -- content index.html wijnkaart.html wijnreizen.html value-score.html shop.html studiehulp/index.html over.html contact.html privacy.html',
      { cwd: __dirname, encoding: 'utf8', maxBuffer: 1 << 28, stdio: ['ignore', 'pipe', 'ignore'] });
    let date = null;
    for (const line of out.split('\n')) {
      if (line.startsWith('\0')) date = line.slice(1).trim();
      else if (line && date && !dates[line.normalize('NFC')]) dates[line.normalize('NFC')] = date;
    }
  } catch (e) {}
  return dates;
})();
const GIT_DATES_EMPTY = Object.keys(GIT_DATES).length === 0;
if (GIT_DATES_EMPTY) console.warn('  ⚠️  geen git-datums gevonden (GIT_DATES is leeg); lastmod valt overal terug op vandaag');
// Nieuwste datum van de gegeven bronbestanden, of null als geen enkele een
// git-datum heeft (behalve wanneer git helemaal niet werkte: dan vandaag).
const gitDate = (...files) => {
  const found = files.map(f => GIT_DATES[f.normalize('NFC')]).filter(Boolean).sort().pop();
  return found || (GIT_DATES_EMPTY ? today : null);
};
// Nieuwste datum van alle bronbestanden onder een map, voor overzichtspagina's
// die van een hele contentmap gemaakt worden.
const gitDateDir = prefix => {
  if (GIT_DATES_EMPTY) return today;
  let best = null;
  for (const k in GIT_DATES) if (k.startsWith(prefix) && (!best || GIT_DATES[k] > best)) best = GIT_DATES[k];
  return best;
};
setLastmodUrl(`${SITE_URL}/`, gitDate('index.html'));
setLastmodUrl(`${SITE_URL}/wijnkaart`, gitDate('wijnkaart.html'));
setLastmodUrl(`${SITE_URL}/value-score`, gitDate('value-score.html'));
setLastmodUrl(`${SITE_URL}/wijnreizen`, gitDate('wijnreizen.html'));
setLastmodUrl(`${SITE_URL}/shop`, gitDate('shop.html'));
setLastmodUrl(`${SITE_URL}/over`, gitDate('over.html'));
setLastmodUrl(`${SITE_URL}/contact`, gitDate('contact.html'));
setLastmodUrl(`${SITE_URL}/privacy`, gitDate('privacy.html'));
setLastmodUrl(`${SITE_URL}/studiehulp/`, gitDate('studiehulp/index.html'));
setLastmodUrl(`${SITE_URL}/wijnquiz/`, gitDate('studiehulp/index.html'));
const locImages = {};   // pagina-URL -> afbeelding, voor de afbeeldingen in de sitemap
for (const file of locationFiles) {
  const loc = parseFrontmatter(fs.readFileSync(path.join(locationsDir, file), 'utf8'));
  if (loc && loc.name && loc.image) locImages[`${SITE_URL}/locations/${file.replace('.md', '')}`] = SITE_URL + loc.image;
  if (loc && loc.name) setLastmodUrl(`${SITE_URL}/locations/${file.replace('.md', '')}`, gitDate(`content/locations/${file}`));
}
const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${sitemapUrls.map(url => {
  const isLoc = url.includes('/locations/');
  const lastmod = lastmodByUrl[url];
  const img = locImages[url] ? `<image:image><image:loc>${encodeURI(locImages[url])}</image:loc></image:image>` : '';
  return `  <url><loc>${url}</loc>${lastmod ? `<lastmod>${lastmod}</lastmod>` : ''}<changefreq>weekly</changefreq><priority>${url === SITE_URL + '/' ? '1.0' : isLoc ? '0.8' : '0.7'}</priority>${img}</url>`;
}).join('\n')}
</urlset>`;
fs.writeFileSync(path.join(__dirname, 'sitemap.xml'), sitemap);
console.log(`  🗺️  sitemap.xml: ${sitemapUrls.length} URLs`);

// robots.txt
const robotsPath = path.join(__dirname, 'robots.txt');
if (!fs.existsSync(robotsPath)) {
    fs.writeFileSync(robotsPath, `User-agent: *\nAllow: /\nSitemap: ${SITE_URL}/sitemap.xml\n`);
} else {
    let robots = fs.readFileSync(robotsPath, 'utf8');
    if (!robots.includes('Sitemap:')) {
        robots += `\nSitemap: ${SITE_URL}/sitemap.xml\n`;
        fs.writeFileSync(robotsPath, robots);
    }
}



/**
 * Parse YAML frontmatter from markdown content
 * Handles: quoted strings, colons in values, multi-line scalars, nested lists
 */
function parseFrontmatter(content) {
    const match = content.match(/^---\s*\n([\s\S]*?)\n---/);
    if (!match) return null;
    
    const yaml = match[1];
    const lines = yaml.split('\n');
    const result = {};
    
    let i = 0;
    
    while (i < lines.length) {
        const line = lines[i];
        
        // Skip empty lines
        if (line.trim() === '') { i++; continue; }
        
        // Top-level key: value (not indented, not a list item)
        const topMatch = line.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*:\s*(.*)/);
        if (topMatch) {
            const key = topMatch[1];
            let rawValue = topMatch[2].trim();
            
            // Check if value is empty (next lines are a list or block scalar)
            const isBlockScalar = /^[>|][+-]?[1-9]?$/.test(rawValue);
            if (rawValue === '' || isBlockScalar) {
                // Check if it's a block scalar (>, >-, >+, |, |-, |+)
                if (isBlockScalar) {
                    const fold = rawValue.startsWith('>');
                    const strip = rawValue.endsWith('-');
                    i++;
                    let blockLines = [];
                    while (i < lines.length && (lines[i].startsWith('  ') || lines[i].trim() === '')) {
                        blockLines.push(lines[i].replace(/^  /, ''));
                        i++;
                    }
                    // Gevouwen (>): gewone regeleinden worden spaties, een lege regel blijft
                    // een regeleinde (= alinea-scheiding), zoals YAML het voorschrijft
                    let text = fold
                        ? blockLines.reduce((acc, l) => {
                              const t = l.replace(/\s+/g, ' ').trim();
                              if (!t) return acc ? acc + '\n' : acc;
                              return acc && !acc.endsWith('\n') ? acc + ' ' + t : acc + t;
                          }, '').replace(/\n+$/, '')
                        : blockLines.join('\n');
                    if (strip) text = text.replace(/\n+$/, '');
                    result[key] = text;
                    continue;
                }
                
                // Check if next line starts a list
                if (i + 1 < lines.length && lines[i + 1].trim().startsWith('- ')) {
                    i++;
                    const list = parseList(lines, i);
                    result[key] = list.items;
                    i = list.nextIndex;
                    continue;
                }
                
                // Empty value
                result[key] = '';
                i++;
                continue;
            }
            
            // Quoted string ("..." of '...'), ook verdeeld over meerdere regels en met \" erin
            if (rawValue.startsWith('"') || rawValue.startsWith("'")) {
                const q = rawValue[0];
                // Positie van het afsluitende aanhalingsteken in een stuk tekst, of -1
                const closeAt = (str, from) => {
                    for (let p = from; p < str.length; p++) {
                        if (q === '"' && str[p] === '\\') { p++; continue; }
                        if (str[p] === q) {
                            if (q === "'" && str[p + 1] === "'") { p++; continue; }
                            return p;
                        }
                    }
                    return -1;
                };
                let raw = rawValue.slice(1);
                let end = closeAt(raw, 0);
                let parts = [];
                if (end === -1) {
                    parts.push(raw);
                    while (++i < lines.length) {
                        const ln = lines[i].trim();
                        end = closeAt(ln, 0);
                        if (end === -1) { parts.push(ln); continue; }
                        parts.push(ln.slice(0, end));
                        break;
                    }
                } else {
                    parts.push(raw.slice(0, end));
                }
                // Regels samenvoegen zoals YAML dat doet: enkele regelovergang = spatie, lege regel = nieuwe regel
                let text = parts.map((x, n) => x === '' ? '\n' : (n ? ' ' : '') + x).join('').replace(/ ?\n ?/g, '\n');
                text = q === '"'
                    ? text.replace(/\\(["\\\/nt])/g, (m, c) => c === 'n' ? '\n' : c === 't' ? '\t' : c)
                    : text.replace(/''/g, "'");
                result[key] = text.trim();
                i++;
                continue;
            }
            
            // Check for continuation lines (YAML folded scalars without explicit > marker)
            // Decap CMS wraps long values like:
            //   description: first part of text
            //     continued on next line
            let fullValue = rawValue;
            while (i + 1 < lines.length) {
                const nextLine = lines[i + 1];
                // Continuation line: starts with spaces but is NOT a list item and NOT a new key
                if (nextLine.match(/^  \S/) && !nextLine.trim().startsWith('- ') && !nextLine.match(/^[a-zA-Z_][a-zA-Z0-9_]*\s*:/)) {
                    fullValue += ' ' + nextLine.trim();
                    i++;
                } else {
                    break;
                }
            }
            
            // Plain value - convert numbers, keep strings
            result[key] = convertValue(fullValue);
            i++;
            continue;
        }
        
        i++;
    }
    
    return result;
}

/**
 * Parse a YAML list starting at index i
 */
function parseList(lines, startIndex) {
    const items = [];
    let i = startIndex;
    
    while (i < lines.length) {
        const line = lines[i];
        const trimmed = line.trim();
        
        // Not a list item or indented content? We're done
        if (!trimmed.startsWith('- ') && !line.startsWith('  ') && !line.startsWith('\t')) {
            break;
        }
        if (trimmed === '') { i++; continue; }
        
        // List item
        if (trimmed.startsWith('- ')) {
            const afterDash = trimmed.substring(2).trim();
            
            // Check if it's an object item (has key: value)
            const objMatch = afterDash.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*:\s*(.*)/);
            if (objMatch) {
                // Object in list
                const obj = {};
                const firstKey = objMatch[1];
                const firstVal = objMatch[2].trim();
                obj[firstKey] = convertValue(stripQuotes(firstVal));
                
                // Read additional properties
                i++;
                while (i < lines.length) {
                    const propLine = lines[i];
                    const propTrimmed = propLine.trim();
                    
                    // Must be indented and not a new list item
                    if (!propLine.startsWith('    ') && !propLine.startsWith('\t\t')) break;
                    if (propTrimmed.startsWith('- ')) break;
                    if (propTrimmed === '') { i++; continue; }
                    
                    const propMatch = propTrimmed.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*:\s*(.*)/);
                    if (propMatch) {
                        obj[propMatch[1]] = convertValue(stripQuotes(propMatch[2].trim()));
                    }
                    i++;
                }
                
                items.push(obj);
                continue;
            } else {
                // Simple list item
                items.push(convertValue(stripQuotes(afterDash)));
                i++;
                continue;
            }
        }
        
        i++;
    }
    
    return { items, nextIndex: i };
}

function stripQuotes(str) {
    if (!str) return str;
    if ((str.startsWith('"') && str.endsWith('"')) ||
        (str.startsWith("'") && str.endsWith("'"))) {
        return str.slice(1, -1);
    }
    return str;
}

function convertValue(val) {
    if (typeof val !== 'string') return val;
    val = stripQuotes(val);
    if (val === 'true') return true;
    if (val === 'false') return false;
    if (val === '') return '';
    if (!isNaN(val) && val.trim() !== '') return Number(val);
    return val;
}

// ============================================================
// REGIO PAGINA'S GENEREREN (gelezen uit content/regions/*.md)
// ============================================================

// Lees regio-definities uit CMS markdown bestanden
const regionsContentPath = path.join(CONTENT_DIR, 'regions');
let REGIONS = [];
if (fs.existsSync(regionsContentPath)) {
  const regionFiles = fs.readdirSync(regionsContentPath).filter(f => f.endsWith('.md'));
  for (const file of regionFiles) {
    const raw = fs.readFileSync(path.join(regionsContentPath, file), 'utf8');
    const parsed = parseFrontmatter(raw);
    if (!parsed || !parsed.name) continue;
    REGIONS.push({
      id: file.replace('.md', ''),
      name: parsed.name,
      country: parsed.country || '',
      emoji: parsed.emoji || '🍷',
      description: parsed.description || '',
      shortDescription: parsed.short_description || '',
      seoTitle: parsed.seo_title || '',
      metaDescription: parsed.meta_description || '',
      h1: parsed.h1 || '',
      intro: parsed.intro || '',
      picks: [1, 2, 3, 4, 5].map(n => parsed[`aanrader_${n}`]).filter(Boolean),
      faq: parsed.faq || '',
      wijnbarsArtikel: parsed.wijnbars_artikel || '',
      wijnbarsLink: parsed.wijnbars_link || '',
      wijnbarsLinkEn: parsed.wijnbars_link_en || '',
      bgImage: parsed.bg_image || '',
      centerLat: parseFloat(parsed.centerLat) || 0,
      centerLng: parseFloat(parsed.centerLng) || 0,
      zoom: parseInt(parsed.zoom) || 10,
      bounds: {
        minLat: parseFloat(parsed.minLat) || 0,
        maxLat: parseFloat(parsed.maxLat) || 0,
        minLng: parseFloat(parsed.minLng) || 0,
        maxLng: parseFloat(parsed.maxLng) || 0,
      }
    });
  }
  console.log(`  📖 ${REGIONS.length} regio-definities gelezen uit CMS`);
} else {
  console.log('  ⚠️  content/regions/ map niet gevonden, geen regiogidsen gegenereerd');
}


const SITE_URL_REGIONS = 'https://wijn-parade.nl';


for (const dir of ['wijnreis', 'wijntips']) {
  if (!fs.existsSync(path.join(__dirname, dir))) fs.mkdirSync(path.join(__dirname, dir));
}

const typeLabelsReg = { wijnbar: 'Wijnbar', wijnwinkel: 'Wijnwinkel', wijnhuis: 'Wijnhuis', restaurant: 'Restaurant' };
const typeLabelsPlural = { wijnbar: 'Wijnbars', wijnwinkel: 'Wijnwinkels', wijnhuis: 'Wijnhuizen', restaurant: 'Restaurants' };
// Stedelijke regio's krijgen "Wijntips <stad>" in plaats van "Wijnreis <regio>"
const CITY_REGIONS = new Set(['amsterdam', 'rotterdam', 'parijs', 't-gooi', 'utrecht', 'antwerpen']);
function regionPath(id) {
  return `/${CITY_REGIONS.has(id) ? 'wijntips' : 'wijnreis'}/${id}`;
}
// Meta description van een regiogids: de korte tekst van de regio plus wat je in
// de gids vindt, als dat binnen 160 tekens past. Zonder korte tekst: de oude zin met
// de regionaam en de eerste locaties.
function regionMetaDesc(lang, short, isCity, name, names) {
  const en = lang === 'en';
  const types = isCity ? (en ? 'wine bars, wine shops and restaurants' : 'wijnbars, wijnwinkels en restaurants')
                       : (en ? 'wineries, wine bars and restaurants' : 'wijnhuizen, wijnbars en restaurants');
  if (short) {
    const s = String(short).replace(/\s+/g, ' ').trim();
    const full = `${s} ${en ? 'Tips for' : 'Tips voor'} ${types}.`;
    return full.length <= 160 ? full : s;
  }
  const list = names.slice(0, 3).join(', ');
  return (en
    ? `${isCity ? 'Wine tips for' : 'Tips for a wine trip to'} ${name}: ${types}, including ${list}. Selected by de_wijnparade.`
    : `${isCity ? 'Wijntips voor' : 'Tips voor je wijnreis naar'} ${name}: ${types}, waaronder ${list}. Geselecteerd door de_wijnparade.`).substring(0, 160);
}

// Pagina's per type binnen een gids (bijv. /wijnbars/amsterdam), alleen bij minstens
// TYPE_PAGE_MIN adressen van dat type. Eigen titel voor zoekopdrachten als "wijnbar Antwerpen".
const TYPE_PAGE_MIN = 3;
// Boven dit aandeel van de gids is de typepagina vrijwel een kopie van de gids zelf
// (zelfde adressen, zwakkere titel): dan maken we geen typepagina, en sturen we de
// oude URL door naar de gids.
const TYPE_PAGE_MAX_SHARE = 0.8;
const TYPE_PAGES = {
  wijnhuis:   { nl: 'wijnhuizen',  en: 'wineries',
                nlTitle: n => `Wijnhuizen bezoeken in ${n}: wijnproeverijen en tips`, nlH1: n => `Wijnhuizen in ${n}`,
                enTitle: n => `Wineries to visit in ${n}: wine tastings and tips`, enH1: n => `Wineries in ${n}` },
  wijnbar:    { nl: 'wijnbars',    en: 'wine-bars',
                nlTitle: n => `Wijnbars in ${n}: tips voor een goed glas wijn`, nlH1: n => `Wijnbars in ${n}`,
                enTitle: n => `Wine bars in ${n}: where to drink good wine`, enH1: n => `Wine bars in ${n}` },
  restaurant: { nl: 'restaurants', en: 'restaurants',
                nlTitle: n => `Restaurants in ${n} met een goede wijnkaart`, nlH1: n => `Restaurants in ${n}`,
                enTitle: n => `Restaurants in ${n} with a great wine list`, enH1: n => `Restaurants in ${n}` },
  wijnwinkel: { nl: 'wijnwinkels', en: 'wine-shops',
                nlTitle: n => `Wijnwinkels en wijnhandels in ${n}: waar koop je goede wijn`, nlH1: n => `Wijnwinkels en wijnhandels in ${n}`,
                enTitle: n => `Wine shops in ${n}: where to buy good wine`, enH1: n => `Wine shops in ${n}`,
                // Mensen zoeken ook op "wijnhandel"; alleen de NL-teksten van deze typepagina
                // krijgen dat woord erbij (meta description en de eerste zin onder de H1).
                nlPluralFull: 'wijnwinkels en wijnhandels' },
};
const TYPE_PLURAL_LC = { nl: { wijnhuis: 'wijnhuizen', wijnbar: 'wijnbars', restaurant: 'restaurants', wijnwinkel: 'wijnwinkels' },
                         en: { wijnhuis: 'wineries', wijnbar: 'wine bars', restaurant: 'restaurants', wijnwinkel: 'wine shops' } };
function typePageCounts(locs) {
  return Object.fromEntries(Object.keys(TYPE_PAGES).map(t => [t, locs.filter(l => l.type === t).length]));
}
const typePageTypes = locs => {
  const counts = typePageCounts(locs);
  return Object.keys(TYPE_PAGES).filter(t => counts[t] >= TYPE_PAGE_MIN && counts[t] < TYPE_PAGE_MAX_SHARE * locs.length);
};
// Typen die zonder TYPE_PAGE_MAX_SHARE wel een typepagina zouden krijgen, maar er nu
// overheen zitten: voor de 301-redirects naar de gids.
const typePageDroppedTypes = locs => {
  const counts = typePageCounts(locs);
  return Object.keys(TYPE_PAGES).filter(t => counts[t] >= TYPE_PAGE_MIN && counts[t] >= TYPE_PAGE_MAX_SHARE * locs.length);
};
// Intro en meta description van een typepagina
function typePageTexts(lang, type, name, items) {
  const en = lang === 'en';
  const pl = (!en && TYPE_PAGES[type].nlPluralFull) ? TYPE_PAGES[type].nlPluralFull : TYPE_PLURAL_LC[lang][type];
  const n = items.length;
  const names = items.map(l => {
    const city = cityFromAddress(l.address);
    return (l.title || l.name) + (city && !name.toLowerCase().includes(city.toLowerCase()) ? ` (${city})` : '');
  });
  const intro = en
    ? `${n} ${pl} in ${name}, selected by de_wijnparade, each with a short description, address and website. For wineries, wine bars, restaurants and wine shops together, see the full ${name} guide.`
    : `${n} ${pl} in ${name}, geselecteerd door de_wijnparade, elk met een korte beschrijving, adres en website. Voor wijnhuizen, wijnbars, restaurants en wijnwinkels samen, zie de volledige gids ${name}.`;
  let meta = '';
  for (let k = Math.min(3, n); k >= 0; k--) {
    const list = names.slice(0, k).join(', ').replace(/, ([^,]*)$/, ` ${en ? 'and' : 'en'} $1`);
    meta = en ? `${n} ${pl} in ${name}${k ? `, including ${list}` : ''}. With descriptions, addresses and tips from de_wijnparade.`
              : `${n} ${pl} in ${name}${k ? `, waaronder ${list}` : ''}. Met beschrijvingen, adressen en tips van de_wijnparade.`;
    if (meta.length <= 160) break;
  }
  return { intro, meta: meta.substring(0, 160) };
}
// Links onderaan een typepagina: terug naar de gids en naar de andere typepagina's
function typePageMore(lang, type, name, guidePath, guideLabel, siblings) {
  const en = lang === 'en';
  const others = siblings.filter(s => s.type !== type)
    .map(s => `<a href="${s.path}">${REGION_TEXT[lang].plural[s.type]} in ${name}</a>`).join(' &nbsp;·&nbsp; ');
  return `<div class="region-more">
        <a href="${guidePath}">← ${guideLabel}</a>${others ? `<br>${en ? 'Also in' : 'Ook in'} ${name}: ${others}` : ''}
      </div>`;
}

function regionSeo(region) {
  return CITY_REGIONS.has(region.id)
    ? { h1: `Wijntips ${region.name}`, title: region.seoTitle || `Wijntips ${region.name}: de beste wijnbars, wijnwinkels en restaurants`, link: `Wijntips ${region.name}` }
    : { h1: `Wijnreis ${region.name}: tips`, title: region.seoTitle || `Wijnreis ${region.name}: tips voor wijnhuizen, wijnbars en restaurants`, link: `Wijnreis ${region.name}` };
}

// ============================================================
// REGIOGIDS-TEMPLATE (NL en EN gebruiken dezelfde opmaak)
// ============================================================
const REGION_TEXT = {
  nl: { more: 'Lees meer', label: typeLabelsReg, single: typeLabelsReg, plural: typeLabelsPlural },
  en: { more: 'Read more',
        label: { wijnbar: 'Wine bars', wijnwinkel: 'Wine shops', wijnhuis: 'Wineries', restaurant: 'Restaurants' },
        single: { wijnbar: 'Wine bar', wijnwinkel: 'Wine shop', wijnhuis: 'Winery', restaurant: 'Restaurant' },
        plural: { wijnbar: 'Wine bars', wijnwinkel: 'Wine shops', wijnhuis: 'Wineries', restaurant: 'Restaurants' } },
};
// Adres op één regel: zonder het land aan het eind (bv. "…, 51480 Cormoyeux, Frankrijk" → "…, 51480 Cormoyeux")
const shortAddress = a => {
  const parts = String(a || '').split(',').map(p => p.trim()).filter(Boolean);
  if (parts.length >= 3 && !/\d/.test(parts[parts.length - 1])) parts.pop();
  return parts.join(', ');
};
// Eenvoudige HTML-escape voor losse tekstvelden op de regiopagina's (onafhankelijk van
// escHtml, die verderop in dit bestand wordt gedefinieerd en hier nog niet bestaat)
const escSimple = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// "Onze aanraders": vlakke velden "<locatie-slug> | zin" boven de lijsten op de hub
function regionPicks(raw, lang, allLocs, locHref) {
  const picks = (raw || []).map(line => {
    const m = String(line).match(/^\s*([^|]+?)\s*\|\s*(.+)$/);
    if (!m) return null;
    const loc = allLocs.find(l => l._id === m[1].trim());
    return loc ? { loc, text: m[2].trim() } : null;
  }).filter(Boolean);
  if (!picks.length) return '';
  const heading = lang === 'en' ? 'Wijnparade favourites' : 'Wijnparade favorieten';
  const readMoreLabel = lang === 'en' ? 'Read more →' : 'Lees meer →';
  return `<div class="region-section region-picks">
    <h2 class="region-section-title">${heading}</h2>
    <div class="region-locs">
      ${picks.map(p => `
        <div class="region-loc-card${p.loc.image ? '' : ' no-img'}">
          ${p.loc.image ? `<img src="${p.loc.image}" alt="${locAlt(p.loc, lang)}" class="region-loc-img" loading="lazy">` : ''}
          <div class="region-loc-body">
            <h3 class="region-loc-name"><a href="${locHref(p.loc)}">${escSimple(p.loc.title || p.loc.name)}</a></h3>
            <div class="region-loc-desc">${escSimple(p.text)}</div>
            <a href="${locHref(p.loc)}" class="region-loc-link">${readMoreLabel}</a>
          </div>
        </div>`).join('')}
    </div>
  </div>`;
}

// Veelgestelde vragen: markdown met per vraag een kop "### Vraag"
function parseFaqMd(md) {
  const text = String(md || '').replace(/\r/g, '').trim();
  if (!text) return [];
  return text.split(/\n(?=###\s)/).map(p => p.trim()).filter(Boolean).map(p => {
    const m = p.match(/^###\s+(.+?)\s*\n([\s\S]*)$/);
    return m ? { q: m[1].trim(), a: m[2].trim() } : null;
  }).filter(Boolean);
}
const stripTagsForSchema = html => String(html).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
function regionFaq(md, lang) {
  const list = parseFaqMd(md);
  if (!list.length) return { html: '', schema: null };
  const heading = lang === 'en' ? 'Frequently asked questions' : 'Veelgestelde vragen';
  const html = `<section class="region-faq">
    <h2 class="region-section-title">${heading}</h2>
    ${list.map(item => `<div class="region-faq-item"><h3>${escSimple(item.q)}</h3>${mdToHtml(item.a)}</div>`).join('')}
  </section>`;
  const schema = { '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: list.map(item => ({ '@type': 'Question', name: item.q,
      acceptedAnswer: { '@type': 'Answer', text: stripTagsForSchema(mdToHtml(item.a)) } })) };
  return { html, schema };
}

function renderRegionPage({ lang = 'nl', name, description, h1, title, metaDesc, canonical, pageUrl, logoHref, locs,
                            locHref, locDesc, readMore, headExtra = '', headerExtra = '', afterHeader = '',
                            typeLinks = {}, beforeSections = '', afterSections = '', bgImage = '', introHtml = '',
                            faqHtml = '', faqSchema = null }) {
  const t = REGION_TEXT[lang];
  const byType = { wijnhuis: [], wijnbar: [], restaurant: [], wijnwinkel: [] };
  locs.forEach(l => { if (byType[l.type]) byType[l.type].push(l); });
  // Lijst met alle adressen op de pagina, zodat Google ze als lijst herkent
  const itemList = { '@context': 'https://schema.org', '@type': 'ItemList', name: h1,
    itemListElement: Object.values(byType).flat().map((l, i) => ({ '@type': 'ListItem', position: i + 1,
      name: l.title || l.name, url: SITE_URL + locHref(l) })) };

  const renderSection = (type, items) => {
    if (!items.length) return '';
    const heading = `${t.plural[type]} in ${name}`;
    return `<div class="region-section">
      <h2 class="region-section-title">
        ${typeLinks[type] ? `<a href="${typeLinks[type]}">${heading} →</a>` : heading}
      </h2>
      <div class="region-locs">
        ${items.map(l => `
          <div class="region-loc-card${l.image ? '' : ' no-img'}">
            ${l.image ? `<img src="${l.image}" alt="${locAlt(l, lang)}" class="region-loc-img" loading="lazy">` : ''}
            <div class="region-loc-body">
              <h3 class="region-loc-name"><a href="${locHref(l)}">${l.title || l.name}</a>${hasStay(l) ? `<span class="region-loc-stay">${lang === 'en' ? 'stay' : 'overnachten'}</span>` : ''}</h3>
              <div class="region-loc-address">${shortAddress(l.address)}</div>
              ${locDesc(l) ? `<div class="region-loc-desc">${locDesc(l).substring(0, 200)}${locDesc(l).length > 200 ? '…' : ''}</div>` : ''}
              <a href="${locHref(l)}" class="region-loc-link">${readMore(l)}</a>
              ${l.website ? `<a href="${l.website.startsWith('http') ? l.website : 'https://' + l.website}" target="_blank" rel="noopener" class="region-loc-link region-loc-web">Website →</a>` : ''}
            </div>
          </div>`).join('')}
      </div>
    </div>`;
  };

  const tx = t;
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0">
  <meta name="theme-color" content="#1e3a8a">
  <title>${title} | de_wijnparade</title>
  <meta name="description" content="${metaDesc.replace(/"/g,'&quot;')}">
  <meta property="og:title" content="${title} | de_wijnparade">
  <meta property="og:description" content="${metaDesc.replace(/"/g,'&quot;')}">
  <meta property="og:url" content="${pageUrl}">
  <meta property="og:type" content="article">
  ${bgImage ? `<meta property="og:image" content="${SITE_URL}${bgImage}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:image" content="${SITE_URL}${bgImage}">` : ''}
  <link rel="canonical" href="${canonical || pageUrl}">
  <script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@type': 'TouristDestination', name, description, url: pageUrl }).replace(/</g, '\\u003c')}</script>
  <script type="application/ld+json">${JSON.stringify(itemList).replace(/</g, '\\u003c')}</script>
  ${faqSchema ? `<script type="application/ld+json">${JSON.stringify(faqSchema).replace(/</g, '\\u003c')}</script>` : ''}
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/styles.css">
  <link rel="icon" type="image/x-icon" href="/favicon.ico">
  ${headExtra}
  <style>
    .region-hero{padding:1rem 0 0.25rem}
    .region-hero h1{font-size:1.15rem;font-weight:600;line-height:1.3;color:var(--navy);margin-bottom:0.35rem}
    .region-hero-desc{line-height:1.5;color:var(--gray-600);font-size:0.82rem;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;margin:0}
    .region-hero-desc.open{display:block}
    .region-desc-more{background:none;border:0;padding:0;margin-top:0.2rem;color:var(--navy);font:inherit;font-size:0.8rem;font-weight:500;cursor:pointer}
    .region-stats{display:flex;gap:0.25rem;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;margin:0.75rem 0 1.25rem}
    main.main{padding-top:0}
    .region-stat{display:flex;align-items:baseline;gap:0.25rem;flex-shrink:0;white-space:nowrap;background:rgba(255,255,255,.92);border:0.5px solid var(--gray-200);border-radius:999px;padding:0.1rem 0.45rem}
    .region-stat-num{font-size:0.74rem;font-weight:600;color:var(--navy)}
    .region-stat-label{font-size:0.7rem;color:var(--gray-600)}
    .region-section{margin-bottom:1.5rem}
    .region-section-title{font-size:0.8rem;font-weight:600;color:var(--gray-600);letter-spacing:0.05em;text-transform:uppercase;margin:0 0 0.5rem}
    .region-section-title a{color:inherit;text-decoration:none}
    .region-section-title a:hover{color:var(--navy)}
    .region-more{padding-top:0.5rem;margin-bottom:1.5rem;line-height:1.8;font-size:0.9rem}
    .region-more a{color:var(--navy);font-weight:500}
    .region-locs{display:grid;gap:0.5rem}
    .region-loc-card{display:grid;grid-template-columns:96px 1fr;gap:0.85rem;background:var(--white);border:0.5px solid var(--gray-200);border-radius:10px;overflow:hidden;transition:all 0.2s ease}
    .region-loc-card:hover{border-color:var(--navy);box-shadow:0 2px 8px rgba(30,58,138,0.08)}
    .region-loc-card.no-img{grid-template-columns:1fr;padding-left:1rem}
    .region-loc-img{width:96px;height:100%;min-height:96px;object-fit:cover}
    .region-loc-body{padding:0.6rem 0.9rem 0.6rem 0;min-width:0}
    .region-loc-name{font-weight:600;font-size:0.95rem;color:var(--navy);margin-bottom:0.1rem}
    .region-loc-stay{display:inline-block;margin-left:.4rem;padding:0 .4rem;border:0.5px solid var(--gray-300);border-radius:999px;font-size:.66rem;font-weight:500;color:var(--gray-600);vertical-align:2px;white-space:nowrap}
    .region-loc-name a{color:inherit;text-decoration:none}
    .region-loc-address{font-size:0.75rem;color:var(--gray-600);margin-bottom:0.25rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .region-loc-desc{font-size:0.83rem;line-height:1.5;color:var(--gray-900);margin-bottom:0.3rem;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
    .region-loc-link{display:inline-block;font-size:0.78rem;color:var(--navy);font-weight:500;text-decoration:none;margin-right:0.75rem}
    .region-loc-link:hover{text-decoration:underline}
    @media(max-width:600px){.region-loc-card{grid-template-columns:76px 1fr;gap:0.7rem}.region-loc-img{width:76px;min-height:76px}.region-loc-desc{-webkit-line-clamp:3}}
    .region-intro{line-height:1.7;color:var(--gray-900);font-size:0.95rem;margin:0.5rem 0 0}
    .region-intro p,.region-intro ul,.region-intro ol{margin:0 0 0.9rem}
    .region-intro li{margin-bottom:0.3rem}
    .region-intro a{color:var(--navy);font-weight:500}
    .region-article-link{margin:0 0 1.25rem;font-size:0.9rem}
    .region-article-link a{color:var(--navy);font-weight:600}
    .region-faq{margin-top:1rem}
    .region-faq-item{margin-bottom:1.25rem}
    .region-faq-item h3{font-size:1rem;color:var(--navy);margin:0 0 0.35rem}
    .region-faq-item p{margin:0 0 0.6rem;font-size:0.9rem;line-height:1.6;color:var(--gray-900)}
  </style>
</head>
<script async src="https://www.googletagmanager.com/gtag/js?id=G-57CJ2STYT6"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-57CJ2STYT6');</script>
<body${bgImage ? ` class="bg-vineyard" style="--bg-img:url('${bgImage}')"` : ''}>
  <header class="header">
    <div class="container">
      <div class="header-inner">
        <a href="${logoHref}" class="header-logo">
          <span class="header-logo-name">de_wijnparade</span>
        </a>
        ${shopBtn(lang)}${igFollowBtn(lang)}
        ${headerExtra}
      </div>
    </div>
  </header>
  ${afterHeader}

  <div class="region-hero">
    <div class="container">
      <h1>${h1}</h1>
      ${introHtml ? `<div class="region-intro">${introHtml}</div>` : `
      <p class="region-hero-desc" id="regionDesc">${description}</p>
      <button type="button" class="region-desc-more" id="regionDescMore" hidden>${t.more}</button>
      <script>(function(){var d=document.getElementById('regionDesc'),b=document.getElementById('regionDescMore');
        if(d.scrollHeight>d.clientHeight+2){b.hidden=false;b.onclick=function(){d.classList.add('open');b.hidden=true;};}})();</script>`}
    </div>
  </div>

  <main class="main">
    <div class="container">
      ${beforeSections}
      <div class="region-stats">
        ${Object.entries(byType).filter(([,v])=>v.length).map(([t,v])=>`
          <div class="region-stat">
            <span class="region-stat-num">${v.length}</span>
            <span class="region-stat-label">${String(v.length === 1 ? tx.single[t] : tx.plural[t]).toLowerCase()}</span>
          </div>`).join('')}
      </div>
      ${renderSection('wijnhuis', byType.wijnhuis)}
      ${renderSection('restaurant', byType.restaurant)}
      ${renderSection('wijnbar', byType.wijnbar)}
      ${renderSection('wijnwinkel', byType.wijnwinkel)}
      ${afterSections}
      ${faqHtml}
    </div>
  </main>

  ${igFollowCard(lang)}
  <footer class="footer">
    <div class="container">
      ${footerLinksHtml(lang)}
      <p>&copy; 2025 de_wijnparade | <a href="https://www.instagram.com/de_wijnparade/" target="_blank">@de_wijnparade</a></p>
    </div>
  </footer>
</body>
</html>`;
}

// ============================================================
// ARTIKELEN: eenvoudige markdown naar HTML en het artikel-template
// ============================================================
// AdSense in-article-advertentie, halverwege elk artikel (NL en EN).
const AD_SLOT_ARTICLE = '<ins class="adsbygoogle" style="display:block; text-align:center;" data-ad-layout="in-article" data-ad-format="fluid" data-ad-client="ca-pub-8489437464070051" data-ad-slot="7911279911"></ins>\n<script>(adsbygoogle = window.adsbygoogle || []).push({});</script>';
function injectMidArticleAd(html) {
  const blocks = html.split('\n');
  if (blocks.length < 4) return html; // te kort voor een advertentie halverwege
  let mid = Math.floor(blocks.length / 2);
  while (mid < blocks.length - 1 && !blocks[mid].startsWith('<p>')) mid++;
  blocks.splice(mid + 1, 0, AD_SLOT_ARTICLE);
  return blocks.join('\n');
}

// Ondersteunt: ## en ### koppen, alinea's, lijsten (- en 1.), > citaat,
// **vet**, *cursief*, [link](url) en ![foto](pad).
function mdToHtml(md) {
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const inline = s => esc(s)
    .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, '<img src="$2" alt="$1" loading="lazy">')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, t, u) => `<a href="${u.replace(/"/g, '%22')}"${/^https?:/.test(u) && !u.includes('wijn-parade.nl') ? ' target="_blank" rel="noopener"' : ''}>${t}</a>`)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>');
  // Bouwt een (geneste) <ul>/<ol> op uit lijstregels met hun insprong. Regels op
  // dezelfde insprong worden zustervermeldingen; direct diepere insprong na een
  // regel wordt een geneste lijst binnen diens <li>.
  function buildList(items) {
    const baseIndent = items[0].indent;
    const ordered = /^\d/.test(items[0].marker);
    let html = '', i = 0;
    while (i < items.length && items[i].indent === baseIndent) {
      let li = inline(items[i].content);
      i++;
      if (i < items.length && items[i].indent > baseIndent) {
        const start = i;
        while (i < items.length && items[i].indent > baseIndent) i++;
        li += buildList(items.slice(start, i));
      }
      html += `<li>${li}</li>`;
    }
    return `<${ordered ? 'ol' : 'ul'}>${html}</${ordered ? 'ol' : 'ul'}>`;
  }
  return String(md || '').replace(/\r/g, '').split(/\n\s*\n/).map(b => b.trim()).filter(Boolean).map(b => {
    const rawLines = b.split('\n').map(l => l.replace(/\s+$/, ''));
    const lines = rawLines.map(l => l.trim());
    let m;
    if ((m = b.match(/^(#{2,3})\s+(.*)$/)) && lines.length === 1) return `<h${m[1].length}>${inline(m[2])}</h${m[1].length}>`;
    const listItems = rawLines.map(l => {
      const lm = l.match(/^(\s*)([-*]|\d+[.)])\s+(.*)$/);
      return lm ? { indent: lm[1].length, marker: lm[2], content: lm[3] } : null;
    });
    if (listItems.every(Boolean)) return buildList(listItems);
    if (lines.every(l => l.startsWith('>'))) return `<blockquote>${inline(lines.map(l => l.replace(/^>\s?/, '')).join(' '))}</blockquote>`;
    if (/^!\[[^\]]*\]\([^)]+\)$/.test(b)) return `<figure>${inline(b)}</figure>`;
    return `<p>${inline(lines.join(' '))}</p>`;
  }).join('\n');
}

function renderArticlePage({ lang = 'nl', title, seoTitle = '', description, metaDesc = '', date, image, bodyHtml, pageUrl, logoHref,
                             relatedHtml = '', headExtra = '', headerExtra = '', afterHeader = '' }) {
  const en = lang === 'en';
  const dateStr = date ? new Date(date).toLocaleDateString(en ? 'en-GB' : 'nl-NL', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
  const ld = { '@context': 'https://schema.org', '@type': 'Article', headline: title, description,
    ...(date ? { datePublished: String(date).slice(0, 10) } : {}), ...(image ? { image: SITE_URL + image } : {}),
    author: { '@type': 'Organization', name: 'de_wijnparade', url: SITE_URL }, mainEntityOfPage: pageUrl, inLanguage: lang };
  const e = s => String(s ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
  return `<!DOCTYPE html>
<html lang="${lang}">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0">
  <meta name="theme-color" content="#1e3a8a">
  <title>${e(seoTitle || title)} | de_wijnparade</title>
  <meta name="description" content="${e(metaDesc || description)}">
  <meta property="og:title" content="${e(title)}">
  <meta property="og:description" content="${e(metaDesc || description)}">
  <meta property="og:url" content="${pageUrl}">
  <meta property="og:type" content="article">
  ${image ? `<meta property="og:image" content="${SITE_URL}${image}">` : ''}
  <link rel="canonical" href="${pageUrl}">
  <script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/styles.css">
  <link rel="icon" type="image/x-icon" href="/favicon.ico">
  ${headExtra}
  <style>
    .article{max-width:720px;margin:0 auto;padding:1.5rem 0 2rem}
    .article h1{font-size:1.8rem;line-height:1.25;color:var(--navy);margin-bottom:0.5rem}
    .article-date{font-size:0.85rem;color:var(--gray-600);margin-bottom:1.25rem}
    .article-hero{width:100%;max-height:420px;object-fit:cover;border-radius:12px;margin-bottom:1.5rem}
    .article-lead{font-size:1.1rem;line-height:1.7;color:var(--gray-900);margin-bottom:1.5rem;font-weight:500}
    .article-body{line-height:1.8;color:var(--gray-900)}
    .article-body p,.article-body ul,.article-body ol,.article-body blockquote,.article-body figure{margin:0 0 1.1rem}
    .article-body h2{font-size:1.35rem;color:var(--navy);margin:2rem 0 0.75rem}
    .article-body h3{font-size:1.1rem;color:var(--navy);margin:1.5rem 0 0.5rem}
    .article-body ul,.article-body ol{padding-left:1.4rem}
    .article-body a{color:var(--navy);font-weight:500}
    .article-body blockquote{border-left:3px solid var(--navy);padding-left:1rem;color:var(--gray-600);font-style:italic}
    .article-body img{width:100%;max-height:420px;object-fit:cover;border-radius:10px}
    .article-related{max-width:720px;margin:0 auto 2.5rem}
    ${STAY_CSS}
    .article-related h2{font-size:1.2rem;color:var(--navy);margin-bottom:1rem}
    .article-related ul{list-style:none;padding:0;display:grid;gap:0.6rem}
    .article-related li a{color:var(--navy);font-weight:600}
    .article-related li span{color:var(--gray-600);font-size:0.85rem}
    .article-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:1rem;margin-bottom:1rem}
    .article-card{display:block;background:var(--gray-50);border:1px solid var(--gray-200);border-radius:12px;overflow:hidden;text-decoration:none;color:inherit}
    .article-card:hover{box-shadow:0 4px 12px rgba(30,58,138,0.1)}
    .article-card img{width:100%;height:130px;object-fit:cover;display:block}
    .article-card div{padding:0.6rem 0.75rem}
    .article-card strong{display:block;color:var(--navy);font-size:0.95rem}
    .article-card span{font-size:0.8rem;color:var(--gray-600)}
    @media(max-width:600px){.article h1{font-size:1.45rem}}
  </style>
</head>
<script async src="https://www.googletagmanager.com/gtag/js?id=G-57CJ2STYT6"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-57CJ2STYT6');</script>
<body>
  <header class="header">
    <div class="container">
      <div class="header-inner">
        <a href="${logoHref}" class="header-logo">
          <span class="header-logo-name">de_wijnparade</span>
        </a>
        ${shopBtn(lang)}${igFollowBtn(lang)}
        ${headerExtra}
      </div>
    </div>
  </header>
  ${afterHeader}
  <main class="main">
    <div class="container">
      <article class="article">
        <h1>${e(title)}</h1>
        ${dateStr ? `<div class="article-date">${dateStr}</div>` : ''}
        ${image ? `<img src="${image}" alt="${e(title)}" class="article-hero">` : ''}
        ${description ? `<p class="article-lead">${e(description)}</p>` : ''}
        <div class="article-body">
${bodyHtml}
        </div>
      </article>
      ${relatedHtml}
    </div>
  </main>
  ${igFollowCard(lang)}
  <footer class="footer">
    <div class="container">
      ${footerLinksHtml(lang)}
      <p>&copy; 2025 de_wijnparade | <a href="https://www.instagram.com/de_wijnparade/" target="_blank">@de_wijnparade</a></p>
    </div>
  </footer>
</body>
</html>`;
}

// Read all location items from the already-generated _index.json
let allLocations = [];
try {
  const locIdx = path.join(CONTENT_DIR, 'locations', '_index.json');
  if (fs.existsSync(locIdx)) allLocations = JSON.parse(fs.readFileSync(locIdx, 'utf8'));
} catch(e) {}

const regionsIndex = [];
const regionLastmod = {};   // gids-id -> laatste wijziging van de gids of een van zijn adressen
const typePageUrls = [];   // { path, region, type, lastmod } voor sitemap en Engelse versie
const droppedTypePages = [];   // { id, type } voor typepagina's die TYPE_PAGE_MAX_SHARE vervalt, voor de 301's
const regionEnPathById = {};   // regio-id -> EN-pad, gevuld in het EN-blok, gebruikt bij diezelfde 301's

// Vroege, beperkte indexering van artikelen (titel, Engelse titel/slug), alleen om de
// canonical en linkregel van een wijnbars-typepagina met een "wijnbars_artikel" te kunnen
// zetten. De volledige artikel-rendering (met body-HTML) gebeurt verderop in dit bestand.
const articlesMetaById = new Map();
{
  const articlesDirEarly = path.join(CONTENT_DIR, 'articles');
  if (fs.existsSync(articlesDirEarly)) {
    for (const f of fs.readdirSync(articlesDirEarly).filter(f => f.endsWith('.md'))) {
      const d = parseFrontmatter(fs.readFileSync(path.join(articlesDirEarly, f), 'utf8')) || {};
      const id = f.replace('.md', '');
      const slugEn = String(d.slug_en || id).trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-');
      articlesMetaById.set(id, {
        title: d.title || '', titleEn: d.title_en || '', slugEn,
        hasEn: !!(d.title_en && String(d.body_en || '').trim()),
      });
    }
  }
}
// Linkregel boven een wijnbars-typepagina die naar haar eigen artikel verwijst, bv.
// "Uitgebreide gids per wijk: De wijnbars van Amsterdam →". Heeft de regio een vaste
// tekst (wijnbars_link/wijnbars_link_en, vorm "<label>: <korte titel>"), dan geldt die.
// Anders worden het label ("per wijk"/"per buurt") en de korte titel afgeleid van het
// artikel zelf (het stuk vóór de eerste dubbele punt, en het laatste stuk na de laatste
// komma van de rest).
function wijnbarsArticleLink(art, lang, fixedLink) {
  if (fixedLink) {
    const idx = fixedLink.indexOf(': ');
    if (idx === -1) return { prefix: '', short: fixedLink.trim() };
    return { prefix: fixedLink.slice(0, idx).trim(), short: fixedLink.slice(idx + 2).trim() };
  }
  const title = lang === 'en' ? art.titleEn : art.title;
  if (!title) return null;
  const [before, ...rest] = title.split(':');
  const short = before.trim();
  if (lang === 'en') return { prefix: 'Full guide by neighbourhood', short };
  const afterColon = rest.join(':').trim();
  const lastPart = afterColon.split(',').pop().trim();
  return { prefix: `Uitgebreide gids${lastPart ? ` ${lastPart}` : ''}`, short };
}

for (const region of REGIONS) {
  // Filter locations that fall within bounding box
  const locs = allLocations.filter(l => {
    const lat = parseFloat(l.lat), lng = parseFloat(l.lng);
    if (isNaN(lat) || isNaN(lng)) return false;
    return lat >= region.bounds.minLat && lat <= region.bounds.maxLat &&
           lng >= region.bounds.minLng && lng <= region.bounds.maxLng;
  });

  const pageUrl = `${SITE_URL_REGIONS}${regionPath(region.id)}`;
  const seo = regionSeo(region);
  const metaDesc = region.metaDescription || regionMetaDesc('nl', region.shortDescription, CITY_REGIONS.has(region.id), region.name, locs.map(l => l.title || l.name));

  const types = typePageTypes(locs);
  for (const t of typePageDroppedTypes(locs)) droppedTypePages.push({ id: region.id, type: t });
  const typePath = t => `/${TYPE_PAGES[t].nl}/${region.id}`;
  const siblings = types.map(t => ({ type: t, path: typePath(t) }));
  const locHrefNl = l => `/locations/${l._id}`;
  const introHtml = region.intro ? mdToHtml(region.intro) : '';
  const picksHtml = regionPicks(region.picks, 'nl', allLocations, locHrefNl);
  const faq = regionFaq(region.faq, 'nl');
  const artMeta = region.wijnbarsArtikel && articlesMetaById.get(region.wijnbarsArtikel);

  const html = renderRegionPage({ bgImage: region.bgImage,
    name: region.name, description: region.description, h1: region.h1 || seo.h1, title: seo.title,
    metaDesc, pageUrl,
    logoHref: '/wijnreizen', locs, locHref: locHrefNl, locDesc: l => l.description, readMore: () => 'Lees meer →',
    typeLinks: Object.fromEntries(siblings.map(s => [s.type, s.path])),
    introHtml, beforeSections: picksHtml, faqHtml: faq.html, faqSchema: faq.schema,
    afterHeader: breadcrumb([{ name: 'Home', path: '/' }, { name: 'Reisgidsen', path: '/wijnreizen' }, { name: region.name }]) });

  fs.writeFileSync(path.join(__dirname, regionPath(region.id).slice(1) + '.html'), html);

  regionLastmod[region.id] = gitDate(`content/regions/${region.id}.md`, ...locs.map(l => `content/locations/${l._id}.md`));
  // Typepagina's (wijnbars, restaurants, ...) van deze gids
  for (const t of types) {
    const items = locs.filter(l => l.type === t);
    const tx = typePageTexts('nl', t, region.name, items);
    const p = typePath(t);
    const wbLink = t === 'wijnbar' && artMeta ? wijnbarsArticleLink(artMeta, 'nl', region.wijnbarsLink) : null;
    const typeHtml = renderRegionPage({ bgImage: region.bgImage,
      name: region.name, description: tx.intro, h1: TYPE_PAGES[t].nlH1(region.name), title: TYPE_PAGES[t].nlTitle(region.name),
      metaDesc: tx.meta, pageUrl: SITE_URL_REGIONS + p,
      canonical: wbLink ? `${SITE_URL_REGIONS}/artikelen/${region.wijnbarsArtikel}` : undefined,
      beforeSections: wbLink ? `<p class="region-article-link"><a href="/artikelen/${region.wijnbarsArtikel}">${escSimple(wbLink.prefix)}: ${escSimple(wbLink.short)} →</a></p>` : '',
      logoHref: '/wijnreizen', locs: items, locHref: locHrefNl, locDesc: l => l.description, readMore: () => 'Lees meer →',
      afterSections: typePageMore('nl', t, region.name, regionPath(region.id), `Volledige gids: ${seo.link}`, siblings),
      afterHeader: breadcrumb([{ name: 'Home', path: '/' }, { name: 'Reisgidsen', path: '/wijnreizen' },
        { name: region.name, path: regionPath(region.id) }, { name: REGION_TEXT.nl.plural[t] }]) });
    fs.mkdirSync(path.join(__dirname, TYPE_PAGES[t].nl), { recursive: true });
    fs.writeFileSync(path.join(__dirname, p.slice(1) + '.html'), typeHtml);
    typePageUrls.push({ path: p, region: region.id, type: t,
      lastmod: gitDate(`content/regions/${region.id}.md`, ...items.map(l => `content/locations/${l._id}.md`)) });
  }

  regionsIndex.push({
    id: region.id,
    name: region.name,
    country: region.country,
    emoji: region.emoji,
    description: region.description,
    shortDescription: region.shortDescription,
    centerLat: region.centerLat,
    centerLng: region.centerLng,
    zoom: region.zoom,
    locationCount: locs.length,
    url: regionPath(region.id),
    linkText: seo.link,
    mapUrl: `/wijnkaart?lat=${region.centerLat}&lng=${region.centerLng}&zoom=${region.zoom}`
  });
}

// Write regions index
const regionsContentDir = path.join(CONTENT_DIR, 'regions');
if (!fs.existsSync(regionsContentDir)) fs.mkdirSync(regionsContentDir);
fs.writeFileSync(path.join(regionsContentDir, '_index.json'), JSON.stringify(regionsIndex, null, 2));

// Add region URLs to sitemap
const sitemapPath = path.join(__dirname, 'sitemap.xml');
if (fs.existsSync(sitemapPath)) {
  let sitemap = fs.readFileSync(sitemapPath, 'utf8');
  const regionUrls = regionsIndex.map(r => { setLastmodUrl(SITE_URL_REGIONS + r.url, regionLastmod[r.id]);
    return `  <url>\n    <loc>${SITE_URL_REGIONS}${r.url}</loc>\n    ${regionLastmod[r.id] ? `<lastmod>${regionLastmod[r.id]}</lastmod>\n    ` : ''}<changefreq>monthly</changefreq>\n    <priority>0.8</priority>\n  </url>`; }).join('\n');
  const typeUrls = typePageUrls.map(u => { setLastmodUrl(SITE_URL_REGIONS + u.path, u.lastmod);
    return `  <url><loc>${SITE_URL_REGIONS}${u.path}</loc>${u.lastmod ? `<lastmod>${u.lastmod}</lastmod>` : ''}<changefreq>monthly</changefreq><priority>0.7</priority></url>`; }).join('\n');
  sitemap = sitemap.replace('</urlset>', regionUrls + '\n' + typeUrls + '\n</urlset>');
  console.log(`  🗂️  typepagina's: ${typePageUrls.length} (wijnbars/restaurants/wijnhuizen/wijnwinkels per gids)`);
  fs.writeFileSync(sitemapPath, sitemap);
}

// ============================================================
// INTERNE LINKS (SEO): zodat Google alle pagina's via links kan vinden
//   1. Elke locatiepagina krijgt "Meer in <regio>" met links naar
//      de regiogids en naar locaties in de buurt
//   2. /wijnreizen en /wijnkaart krijgen een vaste lijst met links
//      naar alle regiogidsen (naast de bestaande JavaScript-weergave)
// ============================================================

const escHtml = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const inBounds = (l, r) => {
  const lat = parseFloat(l.lat), lng = parseFloat(l.lng);
  if (isNaN(lat) || isNaN(lng)) return false;
  return lat >= r.bounds.minLat && lat <= r.bounds.maxLat &&
         lng >= r.bounds.minLng && lng <= r.bounds.maxLng;
};
const boxSize = r => (r.bounds.maxLat - r.bounds.minLat) * (r.bounds.maxLng - r.bounds.minLng);
const dist2 = (a, b) => {
  const dLat = parseFloat(a.lat) - parseFloat(b.lat);
  const dLng = (parseFloat(a.lng) - parseFloat(b.lng)) * Math.cos(parseFloat(a.lat) * Math.PI / 180);
  return dLat * dLat + dLng * dLng;
};
const hasGeo = l => !isNaN(parseFloat(l.lat)) && !isNaN(parseFloat(l.lng));

// --- 1. "Meer in deze regio" op locatiepagina's ---
const LINK_MARKER = '<!-- interne-links -->';
let linkedCount = 0;
const geoLocs = allLocations.filter(l => l.name && hasGeo(l));

for (const loc of allLocations) {
  if (!loc.name || !loc._id) continue;
  const pagePath = path.join(staticLocationsDir, `${loc._id}.html`);
  if (!fs.existsSync(pagePath)) continue;
  let page = fs.readFileSync(pagePath, 'utf8');
  if (page.includes(LINK_MARKER)) continue;

  // Meest specifieke regio (kleinste kader) waar deze locatie in valt
  const region = REGIONS.filter(r => inBounds(loc, r)).sort((a, b) => boxSize(a) - boxSize(b))[0];
  page = page.replace('</header>', '</header>\n  ' + breadcrumb(region
    ? [{ name: 'Home', path: '/' }, { name: 'Reisgidsen', path: '/wijnreizen' }, { name: region.name, path: regionPath(region.id) }, { name: loc.title || loc.name }]
    : [{ name: 'Home', path: '/' }, { name: 'Alle locaties', path: '/locaties' }, { name: loc.title || loc.name }]));

  // Dichtstbijzijnde andere locaties (binnen de regio als die er is)
  const pool = (region ? geoLocs.filter(l => inBounds(l, region)) : geoLocs)
    .filter(l => l._id !== loc._id);
  const nearby = hasGeo(loc)
    ? pool.sort((a, b) => dist2(loc, a) - dist2(loc, b)).slice(0, 6)
    : [];

  const title = region ? `Meer in ${escHtml(region.name)}` : 'Meer in de buurt';
  const block = `${LINK_MARKER}
  <section class="more-links"><div class="container">
    <h2 style="font-size:1.2rem;color:var(--navy);margin:2rem 0 1rem">${title}</h2>
    ${nearby.length ? `<ul style="list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:.5rem 1.5rem;margin:0 0 1rem">
      ${nearby.map(l => `<li><a href="/locations/${escHtml(l._id)}" style="color:var(--navy)">${escHtml(l.title || l.name)}</a> <span style="color:var(--gray-600);font-size:.85em">${escHtml(typeLabelsReg[l.type] || '')}</span></li>`).join('\n      ')}
    </ul>` : ''}
    <p style="margin:0 0 2rem">
      ${region ? `<a href="${regionPath(region.id)}" style="color:var(--navy);font-weight:600">${escHtml(regionSeo(region).link)}: alle tips →</a> &nbsp;·&nbsp; ` : ''}<a href="/wijnreizen" style="color:var(--navy)">Alle wijnreisgidsen</a> &nbsp;·&nbsp; <a href="/locaties" style="color:var(--navy)">Alle locaties</a>
    </p>
  </div></section>
`;
  const anchor = '<section class="ig-card-section">';
  page = page.includes(anchor) ? page.replace(anchor, block + '  ' + anchor)
                               : page.replace('<footer', block + '<footer');
  fs.writeFileSync(pagePath, page);
  linkedCount++;
}
console.log(`  🔗 interne links toegevoegd aan ${linkedCount} locatiepagina's`);
const outside = allLocations.filter(l => l.name && !REGIONS.some(r => inBounds(l, r)));
console.log(`  ℹ️  ${outside.length} locaties vallen buiten een regio (wel bereikbaar via /locaties)`);

// --- 2. Vaste regiolijst op /wijnreizen en /wijnkaart ---
const regionsByCountry = {};
for (const r of regionsIndex) (regionsByCountry[r.country || 'Overig'] ||= []).push(r);
const regionListHtml = `<!-- REGIO-LINKS -->
<section class="region-link-list"><div class="container">
  <h2 style="font-size:1.2rem;color:var(--navy);margin:2rem 0 1rem">Alle wijnreisgidsen per land</h2>
  ${Object.keys(regionsByCountry).sort((a, b) => a.localeCompare(b, 'nl')).map(c => `<div style="margin-bottom:1rem">
    <strong>${escHtml(c)}</strong><br>
    ${regionsByCountry[c].sort((a, b) => a.name.localeCompare(b.name, 'nl')).map(r =>
      `<a href="${r.url}" style="color:var(--navy);margin-right:1rem;display:inline-block">${escHtml(r.linkText || r.name)} (${r.locationCount})</a>`).join('\n    ')}
  </div>`).join('\n  ')}
  <p style="margin:0 0 2rem"><a href="/locaties" style="color:var(--navy);font-weight:600">Of bekijk alle ${allLocations.filter(l => l.name).length} locaties op een rij →</a></p>
</div></section>
<!-- /REGIO-LINKS -->`;

for (const f of ['wijnreizen.html', 'wijnkaart.html']) {
  const fp = path.join(__dirname, f);
  if (!fs.existsSync(fp) || !regionsIndex.length) continue;
  let page = fs.readFileSync(fp, 'utf8');
  if (/<!-- REGIO-LINKS -->[\s\S]*?<!-- \/REGIO-LINKS -->/.test(page)) {
    page = page.replace(/<!-- REGIO-LINKS -->[\s\S]*?<!-- \/REGIO-LINKS -->/, regionListHtml);
  } else if (page.includes('<section class="ig-card-section">')) {
    page = page.replace('<section class="ig-card-section">', regionListHtml + '\n    <section class="ig-card-section">');
  } else if (page.includes('<footer')) {
    page = page.replace('<footer', regionListHtml + '\n<footer');
  } else {
    page = page.replace('</body>', regionListHtml + '\n</body>');
  }
  fs.writeFileSync(fp, page);
  console.log(`  🔗 regiolijst toegevoegd aan ${f}`);
}

// Land per locatie (ook gebruikt door de Engelse versie)
const COUNTRY_BY_ID = new Map();

// --- 3. Overzichtspagina /locaties met ALLE locaties (per land) ---
{
  const all = allLocations.filter(l => l.name && l._id &&
    fs.existsSync(path.join(staticLocationsDir, `${l._id}.html`)));
  // Landnamen herkennen in het adres (Nederlands, Engels en lokale spelling)
  const COUNTRY_ALIASES = {
    'Nederland': ['nederland', 'netherlands', 'the netherlands', 'holland', 'nl'],
    'België': ['belgië', 'belgie', 'belgium', 'belgique', 'belgien'],
    'Luxemburg': ['luxemburg', 'luxembourg'],
    'Frankrijk': ['frankrijk', 'france', 'francia', 'frankreich'],
    'Italië': ['italië', 'italie', 'italy', 'italia', 'italien'],
    'Spanje': ['spanje', 'spain', 'españa', 'espana', 'espanya', 'spanien'],
    'Portugal': ['portugal'],
    'Duitsland': ['duitsland', 'germany', 'deutschland', 'allemagne'],
    'Oostenrijk': ['oostenrijk', 'austria', 'österreich', 'osterreich', 'autriche'],
    'Zwitserland': ['zwitserland', 'switzerland', 'schweiz', 'suisse', 'svizzera'],
    'Verenigd Koninkrijk': ['verenigd koninkrijk', 'united kingdom', 'uk', 'engeland', 'england', 'great britain', 'scotland', 'schotland', 'wales'],
    'Ierland': ['ierland', 'ireland', 'éire'],
    'Griekenland': ['griekenland', 'greece', 'ελλάδα', 'ellada', 'hellas'],
    'Hongarije': ['hongarije', 'hungary', 'magyarország', 'magyarorszag'],
    'Slovenië': ['slovenië', 'slovenie', 'slovenia', 'slovenija'],
    'Kroatië': ['kroatië', 'kroatie', 'croatia', 'hrvatska'],
    'Tsjechië': ['tsjechië', 'tsjechie', 'czechia', 'czech republic', 'česko', 'cesko'],
    'Slowakije': ['slowakije', 'slovakia', 'slovensko'],
    'Denemarken': ['denemarken', 'denmark', 'danmark'],
    'Zweden': ['zweden', 'sweden', 'sverige'],
    'Noorwegen': ['noorwegen', 'norway', 'norge'],
    'Polen': ['polen', 'poland', 'polska'],
    'Roemenië': ['roemenië', 'roemenie', 'romania', 'românia'],
    'Bulgarije': ['bulgarije', 'bulgaria', 'българия'],
    'Georgië': ['georgië', 'georgie', 'georgia', 'sakartvelo'],
    'Cyprus': ['cyprus', 'κύπρος'],
    'Malta': ['malta'],
    'Monaco': ['monaco'],
    'Liechtenstein': ['liechtenstein'],
    'Servië': ['servië', 'servie', 'serbia', 'srbija'],
    'Turkije': ['turkije', 'turkey', 'türkiye', 'turkiye'],
    'Marokko': ['marokko', 'morocco', 'maroc'],
  };
  // Eilanden en streken die als "land" in adressen staan
  const PLACE_ALIASES = { 'mallorca': 'Spanje', 'ibiza': 'Spanje', 'menorca': 'Spanje',
    'samos': 'Griekenland', 'santorini': 'Griekenland', 'kreta': 'Griekenland', 'crete': 'Griekenland',
    'corsica': 'Frankrijk', 'corse': 'Frankrijk', 'sicilia': 'Italië', 'sicily': 'Italië',
    'sardegna': 'Italië', 'rheinland-pfalz': 'Duitsland', 'la rioja': 'Spanje' };
  const aliasToCountry = { ...PLACE_ALIASES };
  for (const [c, list] of Object.entries(COUNTRY_ALIASES)) list.forEach(a => aliasToCountry[a] = c);
  const norm = s => String(s || '').toLowerCase().trim();
  const unknown = [];
  const fromAddress = l => {
    // 0. het CMS-veld "Land", als dat is ingevuld
    if (l.country && String(l.country).trim()) return aliasToCountry[norm(l.country)] || String(l.country).trim();
    const parts = String(l.address || '').split(/[,|]/).map(norm).reverse();
    // 1. een los adresdeel dat precies een landnaam is (van achter naar voor)
    for (const p of parts) if (aliasToCountry[p]) return aliasToCountry[p];
    // 2. een landnaam die ergens als los woord in het adres staat
    const addr = ' ' + norm(l.address).replace(/[,.|()\d]/g, ' ') + ' ';
    for (const [alias, c] of Object.entries(aliasToCountry))
      if (alias.length > 2 && addr.includes(' ' + alias + ' ')) return c;
    // 3. Nederlandse postcode (1234 AB)
    if (/\b[1-9]\d{3}\s?[A-Z]{2}\b/.test(String(l.address || ''))) return 'Nederland';
    // 4. het land van de regio waar de locatie in valt
    const r = REGIONS.filter(r => inBounds(l, r)).sort((a, b) => boxSize(a) - boxSize(b))[0];
    if (r && r.country && aliasToCountry[norm(r.country)]) return aliasToCountry[norm(r.country)];
    return null;
  };
  // Eerste ronde: wat uit CMS-veld of adres te halen is
  const known = new Map();
  for (const l of all) { const c = fromAddress(l); if (c) known.set(l._id, c); }
  // Tweede ronde: land van de dichtstbijzijnde locatie met bekend land (binnen ~150 km)
  const knownGeo = all.filter(l => known.has(l._id) && hasGeo(l));
  const countryOf = l => {
    if (known.has(l._id)) return known.get(l._id);
    if (hasGeo(l) && knownGeo.length) {
      const nearest = knownGeo.reduce((best, k) => dist2(l, k) < dist2(l, best) ? k : best);
      if (dist2(l, nearest) < 1.8) return known.get(nearest._id);   // ~1,35° ≈ 150 km
    }
    unknown.push(`${l._id} → "${l.address || ''}"`);
    return 'Overig';
  };
  const groups = {};
  for (const l of all) (groups[countryOf(l)] ||= []).push(l);
  for (const [c, ls] of Object.entries(groups)) for (const l of ls) COUNTRY_BY_ID.set(l._id, c);
  const countries = Object.keys(groups).sort((a, b) =>
    a === 'Overig' ? 1 : b === 'Overig' ? -1 : a.localeCompare(b, 'nl'));

  const html = `<!DOCTYPE html>
<html lang="nl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0">
  <meta name="theme-color" content="#1e3a8a">
  <title>Alle wijnlocaties in Europa — wijnhuizen, wijnbars en restaurants | de_wijnparade</title>
  <meta name="description" content="Overzicht van alle ${all.length} wijnhuizen, wijnbars, restaurants en wijnwinkels van de_wijnparade, per land.">
  <link rel="canonical" href="${SITE_URL}/locaties">
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/styles.css">
  <link rel="icon" type="image/x-icon" href="/favicon.ico">
  <style>
    .loc-country{margin:2rem 0 .75rem;color:var(--navy);font-size:1.2rem;border-bottom:2px solid var(--gray-200);padding-bottom:.4rem}
    .loc-list{list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:.4rem 1.5rem}
    .loc-list a{color:var(--navy);text-decoration:none}
    .loc-list a:hover{text-decoration:underline}
    .loc-type{color:var(--gray-600);font-size:.85em}
    .loc-region{margin:1.2rem 0 .5rem;font-size:1rem;color:var(--gray-600)}
  </style>
</head>
<script async src="https://www.googletagmanager.com/gtag/js?id=G-57CJ2STYT6"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-57CJ2STYT6');</script>
<body>
  <header class="header"><div class="container"><div class="header-inner">
    <a href="/" class="header-logo">
      <span class="header-logo-name">de_wijnparade</span>
    </a>
    ${shopBtn()}${igFollowBtn()}
  </div></div></header>
  ${breadcrumb([{ name: 'Home', path: '/' }, { name: 'Alle locaties' }])}
  <main class="main"><div class="container">
    <h1 style="color:var(--navy);margin-top:1rem">Alle wijnlocaties</h1>
    <p>${all.length} wijnhuizen, wijnbars, restaurants en wijnwinkels in ${countries.length} landen.</p>
    ${countries.map(c => {
      const byName = (a, b) => String(a.title || a.name).localeCompare(String(b.title || b.name), 'nl');
      const li = l => `<li><a href="/locations/${escHtml(l._id)}">${escHtml(l.title || l.name)}</a> <span class="loc-type">${escHtml(typeLabelsReg[l.type] || '')}</span></li>`;
      // Binnen een land: groeperen op het CMS-veld "Regio" als dat bij locaties is ingevuld
      const regs = {};
      for (const l of groups[c]) (regs[String(l.region || '').trim()] ||= []).push(l);
      const names = Object.keys(regs).sort((a, b) => !a ? 1 : !b ? -1 : a.localeCompare(b, 'nl'));
      const body = names.length === 1
        ? `<ul class="loc-list">\n      ${regs[names[0]].sort(byName).map(li).join('\n      ')}\n    </ul>`
        : names.map(r => `<h3 class="loc-region">${escHtml(r || 'Overige plekken')}</h3>
    <ul class="loc-list">\n      ${regs[r].sort(byName).map(li).join('\n      ')}\n    </ul>`).join('\n    ');
      return `<h2 class="loc-country">${escHtml(c)} (${groups[c].length})</h2>\n    ${body}`;
    }).join('\n    ')}
  </div></main>
  ${igFollowCard()}
  <footer class="footer"><div class="container">
    ${footerLinksHtml()}
    <p>&copy; 2025 de_wijnparade | <a href="https://www.instagram.com/de_wijnparade/" target="_blank">@de_wijnparade</a></p>
  </div></footer>
</body>
</html>`;
  fs.writeFileSync(path.join(__dirname, 'locaties.html'), html);

  const smPath = path.join(__dirname, 'sitemap.xml');
  if (fs.existsSync(smPath)) {
    let sm = fs.readFileSync(smPath, 'utf8');
    if (!sm.includes(`${SITE_URL}/locaties<`)) {
      { const d = setLastmodUrl(`${SITE_URL}/locaties`, gitDateDir('content/locations/'));
        sm = sm.replace('</urlset>', `  <url><loc>${SITE_URL}/locaties</loc>${d ? `<lastmod>${d}</lastmod>` : ''}<changefreq>weekly</changefreq><priority>0.9</priority></url>\n</urlset>`); }
      fs.writeFileSync(smPath, sm);
    }
  }
  console.log(`  📋 locaties.html: ${all.length} locaties in ${countries.length} landen`);
  if (unknown.length) {
    console.log(`  ⚠️  ${unknown.length} locaties zonder herkenbaar land (staan onder "Overig"):`);
    unknown.slice(0, 40).forEach(u => console.log('     - ' + u));
  }
}

console.log(`  🌍 regio: ${regionsIndex.length} regio-pagina's gegenereerd`);
console.log('✅ Regio build klaar!');

// ============================================================
// PRODUCT PAGINA'S GENEREREN (uit Google Sheet)
// ============================================================

const https = require('https');
const http = require('http');

function fetchCSV(url) {
  return new Promise((resolve, reject) => {
    const client = url.startsWith('https') ? https : http;
    client.get(url, (res) => {
      // Follow redirects
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return fetchCSV(res.headers.location).then(resolve).catch(reject);
      }
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => resolve(data));
    }).on('error', reject);
  });
}

function parseCSVRow(row) {
  const result = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < row.length; i++) {
    if (row[i] === '"') { inQuotes = !inQuotes; }
    else if (row[i] === ',' && !inQuotes) { result.push(current.trim()); current = ''; }
    else { current += row[i]; }
  }
  result.push(current.trim());
  return result;
}

function slugify(str) {
  return str.toLowerCase()
    .replace(/[àáâäã]/g,'a').replace(/[èéêë]/g,'e').replace(/[ìíîï]/g,'i')
    .replace(/[òóôöõ]/g,'o').replace(/[ùúûü]/g,'u').replace(/[ñ]/g,'n')
    .replace(/[^a-z0-9\s-]/g,'').replace(/\s+/g,'-').replace(/-+/g,'-').trim();
}

const SHOP_CSV_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vRiNczSnAUOxSJ6YUCy5wocv8CI7Ic5MWei2KZoEaBJk8iAfiixA04RnvxMPr6n8stYFpqELKELYBW5/pub?output=csv';
const productsDir = path.join(__dirname, 'products');
if (!fs.existsSync(productsDir)) fs.mkdirSync(productsDir);

(async () => {
  try {
    const csv = await fetchCSV(SHOP_CSV_URL);
    const rows = csv.split('\n').filter(r => r.trim());
    const headers = parseCSVRow(rows[0]).map(h => h.toLowerCase().trim());

    const findCol = (names) => {
      for (const n of names) { const i = headers.indexOf(n); if (i >= 0) return i; }
      return -1;
    };

    console.log('  📋 Shop headers:', headers.join(', '));
    const cols = {
      name:        findCol(['naam', 'name', 'wijn']),
      producer:    findCol(['producent', 'producer', 'domaine']),
      country:     findCol(['land', 'country']),
      region:      findCol(['regio', 'region']),
      price:       findCol(['prijs', 'price']),
      available:   findCol(['beschikbaar', 'available', 'aantal', 'voorraad']),
      unit:        findCol(['eenheid', 'unit']),
      image:       findCol(['afbeelding', 'image', 'foto', 'photo']),
      productpage: findCol(['productpagina', 'productpage', 'product pagina']),
      description: findCol(['omschrijving', 'description', 'notities', 'notes']),
    };

    console.log('  🔍 Productpagina kolom index:', cols.productpage);
    let count = 0;
    const productUrls = [];

    for (let i = 1; i < rows.length; i++) {
      const row = parseCSVRow(rows[i]);
      const get = (col) => col >= 0 ? (row[col] || '').trim() : '';

      if (get(cols.productpage).toLowerCase() !== 'ja') continue;

      const name = get(cols.name);
      if (!name) continue;

      const slug = slugify(name);
      const producer = get(cols.producer);
      const country = get(cols.country);
      const region = get(cols.region);
      const price = get(cols.price).replace(/€/g, '').trim();
      const image = get(cols.image);
      const unit = get(cols.unit) || 'fles';
      const description = get(cols.description);
      const available = get(cols.available);
      const isComingSoon = available.toLowerCase().replace(/\s/g,'') === 'comingsoon';
      const isSoldOut = !isComingSoon && (parseInt(available) || 0) <= 0;
      const pageUrl = `https://wijn-parade.nl/products/${slug}`;

      const schema = JSON.stringify({
        "@context": "https://schema.org",
        "@type": "Product",
        "name": name,
        "description": description,
        "image": image || 'https://wijn-parade.nl/logo.svg',
        "brand": { "@type": "Brand", "name": producer },
        "offers": {
          "@type": "Offer",
          "price": price.replace(/[^0-9,.]/g,'').replace(',','.'),
          "priceCurrency": "EUR",
          "availability": isSoldOut ? "https://schema.org/SoldOut" : "https://schema.org/InStock"
        }
      });

      const html = `<!DOCTYPE html>
<html lang="nl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0">
  <meta name="theme-color" content="#1e3a8a">
  <title>${name} | de_wijnparade shop</title>
  <meta name="description" content="${producer ? producer + ' — ' : ''}${name}${region ? ', ' + region : ''}${country ? ', ' + country : ''}. Bestel via de_wijnparade.">
  <meta property="og:title" content="${name} | de_wijnparade">
  <meta property="og:description" content="${producer ? producer + ' — ' : ''}${name}${region ? ', ' + region : ''}.">
  ${image ? `<meta property="og:image" content="${image.startsWith('http') ? image : 'https://wijn-parade.nl' + image}">` : ''}
  <meta property="og:url" content="${pageUrl}">
  <link rel="canonical" href="${pageUrl}">
  <script type="application/ld+json">${schema}</script>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="/styles.css">
  <link rel="manifest" href="/manifest.json">
  <link rel="icon" type="image/x-icon" href="/favicon.ico">
  <style>
    .product-hero { display: grid; grid-template-columns: 1fr 1fr; gap: 2rem; padding: 2rem 0; }
    .product-img { width: 100%; border-radius: 12px; object-fit: cover; max-height: 480px; }
    .product-img-placeholder { width: 100%; border-radius: 12px; background: var(--gray-100); height: 300px; display: flex; align-items: center; justify-content: center; font-size: 4rem; }
    .product-info { display: flex; flex-direction: column; gap: 1rem; }
    .product-producer { font-size: 0.9rem; color: var(--gray-600); font-weight: 500; }
    .product-title { font-size: 1.75rem; font-weight: 700; color: var(--navy); line-height: 1.2; }
    .product-meta { display: flex; gap: 0.5rem; flex-wrap: wrap; }
    .product-tag { font-size: 0.8rem; padding: 0.25rem 0.6rem; background: var(--gray-100); border-radius: 50px; color: var(--gray-700); }
    .product-price { font-size: 1.5rem; font-weight: 700; color: var(--navy); }
    .product-price-unit { font-size: 0.85rem; font-weight: 400; color: var(--gray-600); }
    .product-desc { font-size: 0.95rem; line-height: 1.7; color: var(--gray-900); }
    .product-btn { display: inline-flex; align-items: center; gap: 0.5rem; padding: 0.85rem 1.75rem; background: var(--navy); color: white; border: none; border-radius: 10px; font-family: inherit; font-size: 1rem; font-weight: 600; cursor: pointer; text-decoration: none; transition: background 0.2s; width: fit-content; }
    .product-btn:hover { background: #1e40af; }
    .product-btn:disabled, .product-btn.sold-out { background: var(--gray-300); cursor: not-allowed; color: var(--gray-600); }
    .sold-out-badge { background: #fee2e2; color: #991b1b; padding: 0.4rem 0.85rem; border-radius: 6px; font-size: 0.85rem; font-weight: 500; }
    .coming-soon-badge { background: #ede9fe; color: #6d28d9; padding: 0.4rem 0.85rem; border-radius: 6px; font-size: 0.85rem; font-weight: 500; }

    /* Order modal - same as shop */
    .modal-overlay { display: none; position: fixed; inset: 0; background: rgba(0,0,0,0.5); z-index: 1000; align-items: center; justify-content: center; padding: 1rem; }
    .modal-overlay.active { display: flex; }
    .modal { background: white; border-radius: 16px; padding: 2rem; width: 100%; max-width: 480px; max-height: 90vh; overflow-y: auto; position: relative; }
    .modal-close { position: absolute; top: 1rem; right: 1rem; background: none; border: none; font-size: 1.5rem; cursor: pointer; color: var(--gray-500); }
    .modal-wine-name { font-size: 1.2rem; font-weight: 700; color: var(--navy); margin-bottom: 0.25rem; }
    .modal-wine-detail { font-size: 0.85rem; color: var(--gray-600); margin-bottom: 0.5rem; }
    .modal-wine-price { font-size: 1rem; font-weight: 600; color: var(--navy); margin-bottom: 1.5rem; }
    .form-group { margin-bottom: 1rem; }
    .form-group label { display: block; font-size: 0.875rem; font-weight: 500; margin-bottom: 0.35rem; color: var(--gray-900); }
    .form-group input, .form-group select, .form-group textarea { width: 100%; padding: 0.6rem 0.75rem; border: 1px solid var(--gray-200); border-radius: 8px; font-family: inherit; font-size: 0.9rem; box-sizing: border-box; }
    .form-group input:focus, .form-group select:focus { outline: none; border-color: var(--navy); }
    .form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; }
    .submit-btn { width: 100%; padding: 0.85rem; background: var(--navy); color: white; border: none; border-radius: 8px; font-family: inherit; font-size: 1rem; font-weight: 600; cursor: pointer; }
    .submit-btn:hover { background: #1e40af; }
    .success-message { text-align: center; padding: 2rem 0; }
    .delivery-note { font-size: 0.78rem; color: var(--gray-600); margin-top: 0.35rem; font-style: italic; }
    #orderDelivery { width: 100%; padding: 0.6rem 0.75rem; border: 1px solid var(--gray-200); border-radius: 8px; font-family: inherit; font-size: 0.9rem; }

    @media (max-width: 640px) {
      .product-hero { grid-template-columns: 1fr; }
      .form-row { grid-template-columns: 1fr; }
    }
  </style>
</head>
<script async src="https://www.googletagmanager.com/gtag/js?id=G-57CJ2STYT6"></script>
<script>window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','G-57CJ2STYT6');</script>
<body>
  <header class="header">
    <div class="container">
      <div class="header-inner">
        <a href="/shop" class="header-logo">
          <span class="header-logo-name">de_wijnparade</span>
        </a>
        ${shopBtn()}${igFollowBtn()}
      </div>
    </div>
  </header>
  ${breadcrumb([{ name: 'Home', path: '/' }, { name: 'Shop', path: '/shop' }, { name }])}

  <main class="main">
    <div class="container">
      <div class="product-hero">
        <div>
          ${image ? `<img src="${image.startsWith('http') ? image : 'https://wijn-parade.nl' + image}" alt="${name}" class="product-img">` : `<div class="product-img-placeholder">🍷</div>`}
        </div>
        <div class="product-info">
          ${producer ? `<div class="product-producer">${producer}</div>` : ''}
          <h1 class="product-title">${name}</h1>
          <div class="product-meta">
            ${country ? `<span class="product-tag">${country}</span>` : ''}
            ${region ? `<span class="product-tag">${region}</span>` : ''}
          </div>
          ${price ? `<div class="product-price">€${price} <span class="product-price-unit">per ${unit}</span></div>` : ''}
          ${description ? `<div class="product-desc">${description}</div>` : ''}
          ${isComingSoon ? `<span class="coming-soon-badge">Coming soon</span>` :
            isSoldOut ? `<span class="sold-out-badge">Uitverkocht</span>` :
            `<button class="product-btn" onclick="openOrderModal()">Aanvragen</button>`}
        </div>
      </div>
    </div>
  </main>

  <!-- Order Modal -->
  <div class="modal-overlay" id="orderModal">
    <div class="modal">
      <button class="modal-close" onclick="document.getElementById('orderModal').classList.remove('active')">&times;</button>
      <div class="modal-wine-name">${name}</div>
      <div class="modal-wine-detail">${[producer, region, country].filter(Boolean).join(' · ')}</div>
      ${price ? `<div class="modal-wine-price">€${price} per ${unit}</div>` : ''}
      <div id="orderForm">
        <form name="wijnbestelling" method="POST" data-netlify="true" action="/" onsubmit="handleSubmit(event)">
          <input type="hidden" name="form-name" value="wijnbestelling">
          <input type="hidden" name="wijn" value="${name}">
          <input type="hidden" name="subject" id="formSubject">
          <div class="form-group">
            <label for="orderQty">Aantal ${unit}s *</label>
            <input type="number" id="orderQty" name="aantal" min="1" value="1" required>
          </div>
          <div class="form-group" id="deliveryGroup">
            <label for="orderDelivery">Ophalen of bezorgen *</label>
            <select id="orderDelivery" name="levering" required>
              <option value="Ophalen in Naarden (gratis)">Ophalen in Naarden — gratis</option>
              <option value="Bezorgen (+€10)">Bezorgen — +€10</option>
            </select>
            <div class="delivery-note">Ophalen heeft voorrang als een wijn meerdere keren is aangevraagd.</div>
          </div>
          <div class="form-row">
            <div class="form-group">
              <label for="orderName">Naam *</label>
              <input type="text" id="orderName" name="naam" required placeholder="Je naam">
            </div>
            <div class="form-group">
              <label for="orderEmail">E-mail *</label>
              <input type="email" id="orderEmail" name="email" required placeholder="je@email.nl">
            </div>
          </div>
          <div class="form-group">
            <label for="orderPhone">Telefoon</label>
            <input type="tel" id="orderPhone" name="telefoon" placeholder="06-...">
          </div>
          <div class="form-group">
            <label for="orderNotes">Opmerkingen</label>
            <textarea id="orderNotes" name="opmerkingen" rows="2" placeholder="Optioneel"></textarea>
          </div>
          <button type="submit" class="submit-btn">Aanvragen</button>
        </form>
      </div>
      <div id="orderSuccess" class="success-message" style="display:none;">
        <div style="font-size:2rem;margin-bottom:1rem;">✅</div>
        <h3>Aanvraag ontvangen!</h3>
        <p>We nemen zo snel mogelijk contact met je op.</p>
      </div>
    </div>
  </div>

  ${igFollowCard()}
  <footer class="footer">
    <div class="container">
      ${footerLinksHtml()}
      <p>&copy; 2025 de_wijnparade | <a href="https://www.instagram.com/de_wijnparade/" target="_blank">@de_wijnparade</a></p>
    </div>
  </footer>

  <script>
    function openOrderModal() {
      document.getElementById('orderModal').classList.add('active');
    }
    async function handleSubmit(e) {
      e.preventDefault();
      const form = e.target;
      const emailVal = document.getElementById('orderEmail').value || '';
      const storageKey = 'wpOrderNum_' + emailVal;
      const orderNum = (parseInt(localStorage.getItem(storageKey) || '0') + 1);
      localStorage.setItem(storageKey, orderNum);
      const orderNumStr = String(orderNum).padStart(3, '0');
      const subjectEl = document.getElementById('formSubject');
      if (subjectEl) subjectEl.value = 'Wijnparade aanvraag ' + emailVal + ' #' + orderNumStr + ': ${name}';
      const formData = new FormData(form);
      try {
        await fetch('/', { method: 'POST', headers: {'Content-Type':'application/x-www-form-urlencoded'}, body: new URLSearchParams(formData).toString() });
        document.getElementById('orderForm').style.display = 'none';
        document.getElementById('orderSuccess').style.display = 'block';
      } catch(err) {
        alert('Er ging iets mis. Probeer het opnieuw.');
      }
    }
    window.addEventListener('click', e => { if (e.target === document.getElementById('orderModal')) document.getElementById('orderModal').classList.remove('active'); });
  </script>
</body>
</html>`;

      fs.writeFileSync(path.join(productsDir, `${slug}.html`), html);
      productUrls.push(pageUrl);
      count++;
    }

    console.log(`  🛍️  products: ${count} productpagina's gegenereerd`);
    
    // Add to sitemap if it exists
    const sitemapPath2 = path.join(__dirname, 'sitemap.xml');
    if (fs.existsSync(sitemapPath2) && productUrls.length > 0) {
      let sitemap = fs.readFileSync(sitemapPath2, 'utf8');
      // Productgegevens komen uit een Google Sheet, geen lokaal bronbestand: geen lastmod.
      const newUrls = productUrls.map(url => `  <url><loc>${url}</loc><priority>0.9</priority></url>`).join('\n');
      sitemap = sitemap.replace('</urlset>', newUrls + '\n</urlset>');
      fs.writeFileSync(sitemapPath2, sitemap);
    }

  } catch(err) {
    console.log('  ⚠️  products: kon Google Sheet niet ophalen:', err.message);
  }
})();

// ============================================================
// ENGELSE VERSIE (/en/...)
//   Alleen voor regio's en locaties waarvoor in het CMS een Engelse tekst
//   (description_en) is ingevuld. NL- en EN-pagina's verwijzen naar elkaar
//   met hreflang, zodat Google weet dat het vertalingen zijn.
// ============================================================
{
  const EN_TYPE = { wijnbar: 'wine bar', wijnwinkel: 'wine shop', wijnhuis: 'winery', restaurant: 'restaurant' };
  const EN_TYPE_PLURAL = { wijnbar: 'Wine bars', wijnwinkel: 'Wine shops', wijnhuis: 'Wineries', restaurant: 'Restaurants' };
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const enUrls = [];

  // Regio's met Engelse tekst (opnieuw inlezen: REGIONS bevat de _en-velden niet)
  const enRegions = [];
  for (const file of fs.existsSync(regionsContentPath) ? fs.readdirSync(regionsContentPath).filter(f => f.endsWith('.md')) : []) {
    const d = parseFrontmatter(fs.readFileSync(path.join(regionsContentPath, file), 'utf8')) || {};
    const region = REGIONS.find(r => r.id === file.replace('.md', ''));
    if (!region || !d.description_en) continue;
    const isCity = CITY_REGIONS.has(region.id);
    const slug = String(d.slug_en || region.id).trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-');
    enRegions.push({
      ...region,
      nameEn: d.name_en || region.name,
      countryEn: d.country_en || region.country,
      descriptionEn: d.description_en,
      shortDescriptionEn: d.short_description_en || '',
      seoTitleEn: d.seo_title_en || '',
      metaDescriptionEn: d.meta_description_en || '',
      h1En: d.h1_en || '',
      introEn: d.intro_en || '',
      picksEn: [1, 2, 3, 4, 5].map(n => d[`aanrader_${n}_en`]).filter(Boolean),
      faqEn: d.faq_en || '',
      isCity,
      enPath: `/en/${isCity ? 'wine-tips' : 'wine-travel'}/${slug}`,
    });
    regionEnPathById[region.id] = `/en/${isCity ? 'wine-tips' : 'wine-travel'}/${slug}`;
  }
  const regionOf = l => enRegions.filter(r => inBounds(l, r)).sort((a, b) => boxSize(a) - boxSize(b))[0];
  const enLocs = allLocations.filter(l => l.name && l._id && l.description_en &&
    fs.existsSync(path.join(staticLocationsDir, `${l._id}.html`)));
  const enLocPath = l => `/en/locations/${l._id}`;

  // --- Homepage: uitgelichte wijnreisgidsen en recente artikelen ---
  const homeArticlesDir = path.join(CONTENT_DIR, 'articles');
  const homeArticles = (fs.existsSync(homeArticlesDir) ? fs.readdirSync(homeArticlesDir).filter(f => f.endsWith('.md')) : [])
    .map(f => ({ ...(parseFrontmatter(fs.readFileSync(path.join(homeArticlesDir, f), 'utf8')) || {}), _id: f.replace('.md', '') }))
    .filter(a => a.title && String(a.draft) !== 'true')
    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  const recentArticlesNl = homeArticles.slice(0, 4);
  const recentArticlesEn = homeArticles.filter(a => a.title_en && a.description_en).slice(0, 4);
  const featuredRegionsNl = regionsIndex.slice().sort((a, b) => b.locationCount - a.locationCount).slice(0, 4);
  const featuredRegionsEn = featuredRegionsNl.map(r => {
    const er = enRegions.find(e => e.id === r.id);
    return er ? { ...r, nameEn: er.nameEn, shortDescriptionEn: er.shortDescriptionEn, enPath: er.enPath } : null;
  }).filter(Boolean);
  const homeArticleCards = (list, lang) => `<div class="region-locs">${list.map(a => {
    const en = lang === 'en';
    const t = en ? a.title_en : a.title, d = en ? (a.description_en || '') : (a.description || '');
    const slugEn = String(a.slug_en || a._id).trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-');
    const href = en ? `/en/articles/${slugEn}` : `/artikelen/${a._id}`;
    return `<div class="region-loc-card">${a.image ? `<img src="${a.image}" alt="${escHtml(t)}" class="region-loc-img" loading="lazy">` : ''}
          <div class="region-loc-body"><h3 class="region-loc-name"><a href="${href}" style="color:inherit">${escHtml(t)}</a></h3>
          ${d ? `<div class="region-loc-desc">${escHtml(d)}</div>` : ''}
          <a href="${href}" class="region-loc-link">${en ? 'Read article →' : 'Lees artikel →'}</a></div></div>`;
  }).join('')}</div>`;
  const homeRegionCards = (list, lang) => `<div class="region-locs">${list.map(r => {
    const en = lang === 'en';
    const name = en ? r.nameEn : r.name, d = en ? (r.shortDescriptionEn || '') : (r.shortDescription || '');
    const href = en ? r.enPath : r.url;
    return `<div class="region-loc-card no-img">
          <div class="region-loc-body"><h3 class="region-loc-name"><a href="${href}" style="color:inherit">${escHtml(name)}</a></h3>
          ${d ? `<div class="region-loc-desc">${escHtml(d)}</div>` : ''}
          <a href="${href}" class="region-loc-link">${en ? 'View guide →' : 'Bekijk gids →'}</a></div></div>`;
  }).join('')}</div>`;
  const homeSectionsHtml = lang => {
    const en = lang === 'en';
    return `<!-- HOME-SECTIES -->
            <section class="region-section"><h2 class="region-section-title"><a href="${en ? '/en/wine-travel' : '/wijnreizen'}">${en ? 'Featured wine travel guides' : 'Uitgelichte wijnreisgidsen'}</a></h2>${homeRegionCards(en ? featuredRegionsEn : featuredRegionsNl, lang)}</section>
            <section class="region-section"><h2 class="region-section-title"><a href="${en ? '/en/articles' : '/artikelen'}">${en ? 'Recent articles' : 'Recente artikelen'}</a></h2>${homeArticleCards(en ? recentArticlesEn : recentArticlesNl, lang)}</section>
            <!-- /HOME-SECTIES -->`;
  };
  {
    const fp = path.join(__dirname, 'index.html');
    const page = fs.readFileSync(fp, 'utf8');
    fs.writeFileSync(fp, page.replace(/<!-- HOME-SECTIES -->[\s\S]*?<!-- \/HOME-SECTIES -->/, homeSectionsHtml('nl')));
  }

  const altLinks = (nlPath, enPath) =>
    `<link rel="alternate" hreflang="nl" href="${SITE_URL}${nlPath}">\n  <link rel="alternate" hreflang="en" href="${SITE_URL}${enPath}">\n  <link rel="alternate" hreflang="x-default" href="${SITE_URL}${nlPath}">`;

  // Taalkeuze: dropdown met vlaggetjes bovenin de header
  const FLAG = {
    nl: '<svg class="flag" viewBox="0 0 9 6" aria-hidden="true"><rect width="9" height="6" fill="#21468B"/><rect width="9" height="4" fill="#fff"/><rect width="9" height="2" fill="#AE1C28"/></svg>',
    en: '<svg class="flag" viewBox="0 0 60 30" aria-hidden="true"><clipPath id="uk-t"><path d="M30,15h30v15zv15h-30zh-30v-15zv-15h30z"/></clipPath><rect width="60" height="30" fill="#012169"/><path d="M0,0L60,30M60,0L0,30" stroke="#fff" stroke-width="6"/><path d="M0,0L60,30M60,0L0,30" clip-path="url(#uk-t)" stroke="#C8102E" stroke-width="4"/><path d="M30,0v30M0,15h60" stroke="#fff" stroke-width="10"/><path d="M30,0v30M0,15h60" stroke="#C8102E" stroke-width="6"/></svg>',
  };
  const LANG_NAME = { nl: 'Nederlands', en: 'English' };
  const langLink = (lang, cur, href, inner) => lang === cur
    ? `<a href="${href}" hreflang="${lang}" lang="${lang}" aria-current="page" class="is-current">${inner}</a>`
    : `<a href="${href}" hreflang="${lang}" lang="${lang}">${inner}</a>`;
  const langMenu = (cur, nlPath, enPath) =>
    `<details class="lang-menu"><summary aria-label="${cur === 'nl' ? 'Taal kiezen' : 'Choose language'}">${FLAG[cur]}<span>${cur.toUpperCase()}</span></summary>` +
    `<div class="lang-menu-list">${['nl', 'en'].map(lang => langLink(lang, cur, lang === 'nl' ? nlPath : enPath,
      `${FLAG[lang]}<span>${LANG_NAME[lang]}</span>`)).join('')}</div></details>` +
    `<script>document.addEventListener('click',function(e){document.querySelectorAll('details.lang-menu[open]').forEach(function(d){if(!d.contains(e.target))d.removeAttribute('open')})})</script>`;

  const enPage = ({ title, description, enPath, nlPath, body, crumbs = null, extraHead = '', extraBody = '' }) => `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0">
  <meta name="theme-color" content="#1e3a8a">
  <title>${escHtml(title)}</title>
  <meta name="description" content="${escHtml(description)}">
  <meta property="og:title" content="${escHtml(title)}">
  <meta property="og:description" content="${escHtml(description)}">
  <meta property="og:url" content="${SITE_URL}${enPath}">
  <meta property="og:locale" content="en_GB">
  <link rel="canonical" href="${SITE_URL}${enPath}">
  ${altLinks(nlPath, enPath)}
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700&display=swap" media="print" onload="this.media='all'">
  <link rel="stylesheet" href="/styles.css">
  <link rel="icon" type="image/x-icon" href="/favicon.ico">
  <style>
    .en-h1{font-size:1.6rem;color:var(--navy);margin:.5rem 0 .25rem;line-height:1.3}
    .en-sub{color:var(--gray-600);margin-bottom:1.5rem}
    .en-section{margin:2rem 0}
    .en-section h2{font-size:1.1rem;color:var(--navy);padding-bottom:.5rem;border-bottom:2px solid var(--gray-200);margin-bottom:1rem}
  </style>
  ${extraHead}
</head>
<body>
  <header class="header"><div class="container"><div class="header-inner">
    <a href="/en/" class="header-logo">
      <span class="header-logo-name">de_wijnparade</span>
    </a>
    <nav class="header-nav">
      <a href="/en/wine-map">Wine map</a>
      <a href="/en/wine-travel">Travel guides</a>
      <a href="/en/all-locations">All locations</a>
    </nav>
    ${igFollowBtn('en')}
    ${langMenu('en', nlPath, enPath)}
  </div></div></header>
  ${crumbs ? breadcrumb(crumbs, 'en') : ''}
  ${body}
  ${igFollowCard('en')}
  <footer class="footer"><div class="container">
    ${footerLinksHtml('en')}
    <p>&copy; 2025 de_wijnparade | <a href="https://www.instagram.com/de_wijnparade/" target="_blank" rel="noopener">@de_wijnparade</a></p>
  </div></footer>
  ${extraBody}
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());
    gtag('config', 'G-57CJ2STYT6');
    (function() {
      var loaded = false, events = ['scroll', 'pointerdown', 'keydown', 'touchstart'];
      function loadGA() {
        if (loaded) return; loaded = true;
        var s = document.createElement('script'); s.async = true;
        s.src = 'https://www.googletagmanager.com/gtag/js?id=G-57CJ2STYT6';
        document.head.appendChild(s);
      }
      events.forEach(function(e) { window.addEventListener(e, loadGA, { once: true, passive: true }); });
      window.addEventListener('load', function() { setTimeout(loadGA, 6000); });
    })();
  </script>
</body>
</html>`;

  // Ook gebruikt door de wijn-spijspagina's verderop
  globalThis.EN_HELPERS = { enPage, langMenu, altLinks };

  // Statische NL-pagina omzetten naar Engels: elke vervanging moet precies passen,
  // zodat een gewijzigde NL-pagina de build laat stoppen in plaats van half-Engels te worden.
  const swap = (html, pairs, file) => {
    for (const [from, to] of pairs) {
      if (from instanceof RegExp ? !from.test(html) : !html.includes(from)) throw new Error(`EN-versie van ${file}: tekst niet gevonden: ${from}`);
      html = from instanceof RegExp ? html.replace(from, to) : html.split(from).join(to);
    }
    return html;
  };
  const igToEn = [
    [shopBtn('nl') + igFollowBtn('nl'), igFollowBtn('en')],
    ['<span class="ig-promo-top">Volg ons op</span>', '<span class="ig-promo-top">Follow us on</span>'],
  ];
  const footerLinksToEn = [footerLinksHtml('nl'), footerLinksHtml('en')];
  const regionTitleEn = r => r.isCity ? `${r.nameEn} wine tips` : `${r.nameEn} wine travel guide`;
  const enLocHref = l => l.description_en ? enLocPath(l) : `/locations/${l._id}`;
  const EN_LABEL = { wijnbar: 'Wine bar', wijnwinkel: 'Wine shop', wijnhuis: 'Winery', restaurant: 'Restaurant' };
  const HOME_EN = { name: 'Home', path: '/en/' };
  const GUIDES_EN = { name: 'Travel guides', path: '/en/wine-travel' };

  // --- Engelse regiopagina's (zelfde template als NL) ---
  const enTypePairs = [];   // [nlPath, enPath] van de typepagina's, voor hreflang op de NL-kant
  for (const r of enRegions) {
    const locs = allLocations.filter(l => inBounds(l, r));
    const title = r.seoTitleEn || (r.isCity
      ? `${r.nameEn} wine tips: the best wine bars, wine shops and restaurants`
      : `${r.nameEn} wine travel guide: wineries, wine bars and restaurants`);
    const metaDesc = r.metaDescriptionEn || regionMetaDesc('en', r.shortDescriptionEn, r.isCity, r.nameEn, locs.map(l => l.title || l.name));
    // Typepagina's: dezelfde types als op de NL-gids
    const types = typePageUrls.filter(u => u.region === r.id).map(u => u.type);
    const slug = r.enPath.split('/').pop();
    const enTypePath = t => `/en/${TYPE_PAGES[t].en}/${slug}`;
    const nlTypePath = t => `/${TYPE_PAGES[t].nl}/${r.id}`;
    const siblings = types.map(t => ({ type: t, path: enTypePath(t) }));
    const enLocDesc = l => l.description_en || l.description || '';
    const enReadMore = l => l.description_en ? 'Read more →' : 'Read more (in Dutch) →';
    const introHtmlEn = r.introEn ? mdToHtml(r.introEn) : '';
    const picksHtmlEn = regionPicks(r.picksEn, 'en', allLocations, enLocHref);
    const faqEn = regionFaq(r.faqEn, 'en');
    const artMetaEn = r.wijnbarsArtikel && articlesMetaById.get(r.wijnbarsArtikel);
    const html = renderRegionPage({ bgImage: r.bgImage,
      lang: 'en', name: r.nameEn, description: r.descriptionEn, h1: r.h1En || regionTitleEn(r), title, metaDesc,
      pageUrl: SITE_URL + r.enPath, logoHref: '/en/wine-travel',
      locs, locHref: enLocHref, locDesc: enLocDesc, readMore: enReadMore,
      typeLinks: Object.fromEntries(siblings.map(s => [s.type, s.path])),
      introHtml: introHtmlEn, beforeSections: picksHtmlEn, faqHtml: faqEn.html, faqSchema: faqEn.schema,
      headExtra: altLinks(regionPath(r.id), r.enPath), headerExtra: langMenu('en', regionPath(r.id), r.enPath),
      afterHeader: breadcrumb([HOME_EN, GUIDES_EN, { name: r.nameEn }], 'en') });
    const file = path.join(__dirname, r.enPath.slice(1) + '.html');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, html);
    enUrls.push(r.enPath);
    setLastmodUrl(SITE_URL + r.enPath, regionLastmod[r.id]);

    for (const t of types) {
      const items = locs.filter(l => l.type === t);
      const tx = typePageTexts('en', t, r.nameEn, items);
      const p = enTypePath(t);
      const wbLinkEn = t === 'wijnbar' && artMetaEn && artMetaEn.hasEn ? wijnbarsArticleLink(artMetaEn, 'en', r.wijnbarsLinkEn) : null;
      const typeHtml = renderRegionPage({ bgImage: r.bgImage,
        lang: 'en', name: r.nameEn, description: tx.intro, h1: TYPE_PAGES[t].enH1(r.nameEn), title: TYPE_PAGES[t].enTitle(r.nameEn),
        metaDesc: tx.meta, pageUrl: SITE_URL + p, logoHref: '/en/wine-travel',
        canonical: wbLinkEn ? `${SITE_URL}/en/articles/${artMetaEn.slugEn}` : undefined,
        beforeSections: wbLinkEn ? `<p class="region-article-link"><a href="/en/articles/${artMetaEn.slugEn}">${escSimple(wbLinkEn.prefix)}: ${escSimple(wbLinkEn.short)} →</a></p>` : '',
        locs: items, locHref: enLocHref, locDesc: enLocDesc, readMore: enReadMore,
        afterSections: typePageMore('en', t, r.nameEn, r.enPath, `Full guide: ${regionTitleEn(r)}`, siblings),
        headExtra: altLinks(nlTypePath(t), p), headerExtra: langMenu('en', nlTypePath(t), p),
        afterHeader: breadcrumb([HOME_EN, GUIDES_EN, { name: r.nameEn, path: r.enPath }, { name: REGION_TEXT.en.plural[t] }], 'en') });
      const tf = path.join(__dirname, p.slice(1) + '.html');
      fs.mkdirSync(path.dirname(tf), { recursive: true });
      fs.writeFileSync(tf, typeHtml);
      enUrls.push(p);
      setLastmodUrl(SITE_URL + p, gitDate(`content/regions/${r.id}.md`, ...items.map(l => `content/locations/${l._id}.md`)));
      enTypePairs.push([nlTypePath(t), p]);
    }
  }

  // --- Engelse locatiepagina's (zelfde template als NL) ---
  fs.mkdirSync(path.join(__dirname, 'en', 'locations'), { recursive: true });
  const geoLocsEn = allLocations.filter(l => l.name && hasGeo(l));
  for (const l of enLocs) {
    const name = l.title || l.name;
    const city = cityFromAddress(l.address);
    const type = EN_TYPE[l.type] || '';
    const r = regionOf(l);
    const enPath = enLocPath(l);
    const nlPath = `/locations/${l._id}`;
    const description = String(l.description_en);
    const image = l.image ? `${SITE_URL}${l.image}` : `${SITE_URL}/profile-photo.jpg`;
    const pageUrl = `${SITE_URL}${enPath}`;
    const schema = {
      '@context': 'https://schema.org', '@type': SCHEMA_TYPE[l.type] || 'LocalBusiness', name, description, image, url: l.website || pageUrl, mainEntityOfPage: pageUrl,
      address: { '@type': 'PostalAddress', streetAddress: l.address || '', ...(cityFromAddress(l.address) ? { addressLocality: cityFromAddress(l.address) } : {}) },
      ...(l.lat && l.lng ? { geo: { '@type': 'GeoCoordinates', latitude: l.lat, longitude: l.lng } } : {}),
      ...(locAwards(l).length ? { award: locAwards(l).map(a => awardText(a, 'en')) } : {})
    };
    // "More in <regio>": dichtstbijzijnde locaties, net als op de NL-pagina
    const pool = (r ? geoLocsEn.filter(x => inBounds(x, r)) : geoLocsEn).filter(x => x._id !== l._id);
    const nearby = hasGeo(l) ? pool.sort((a, b) => dist2(l, a) - dist2(l, b)).slice(0, 6) : [];
    const more = `<!-- interne-links -->
  <section class="more-links"><div class="container">
    <h2 style="font-size:1.2rem;color:var(--navy);margin:2rem 0 1rem">${r ? `More in ${escHtml(r.nameEn)}` : 'More nearby'}</h2>
    ${nearby.length ? `<ul style="list-style:none;padding:0;display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:.5rem 1.5rem;margin:0 0 1rem">
      ${nearby.map(x => `<li><a href="${enLocHref(x)}" style="color:var(--navy)">${escHtml(x.title || x.name)}</a> <span style="color:var(--gray-600);font-size:.85em">${escHtml(EN_LABEL[x.type] || '')}</span></li>`).join('\n      ')}
    </ul>` : ''}
    <p style="margin:0 0 2rem">
      ${r ? `<a href="${r.enPath}" style="color:var(--navy);font-weight:600">${escHtml(regionTitleEn(r))}: all tips →</a> &nbsp;·&nbsp; ` : ''}<a href="/en/wine-travel" style="color:var(--navy)">All wine travel guides</a> &nbsp;·&nbsp; <a href="/en/all-locations" style="color:var(--navy)">All locations</a>
    </p>
  </div></section>
  `;
    const h1En = l.h1_en ? String(l.h1_en).trim() : '';
    const html = renderLocationPage({
      lang: 'en', loc: l, name, description, metaDesc: l.meta_description_en ? String(l.meta_description_en).replace(/\s+/g, ' ').trim() : metaFromText(description),
      typeLabel: EN_LABEL[l.type] || '', city, seoTitle: l.seo_title_en ? `${String(l.seo_title_en).trim()} | de_wijnparade` : `${name}${type ? ` – ${type}${city ? ` in ${city}` : ''}` : ''} | de_wijnparade`,
      h1: h1En, image, pageUrl, schema, logoHref: '/en/wine-map',
      headExtra: altLinks(nlPath, enPath), headerExtra: langMenu('en', nlPath, enPath),
      afterHeader: breadcrumb(r ? [HOME_EN, GUIDES_EN, { name: r.nameEn, path: r.enPath }, { name }]
                                : [HOME_EN, { name: 'All locations', path: '/en/all-locations' }, { name }], 'en'),
      beforeCard: more });
    fs.writeFileSync(path.join(__dirname, 'en', 'locations', `${l._id}.html`), html);
    enUrls.push(enPath);
    setLastmodUrl(SITE_URL + enPath, lastmodByUrl[`${SITE_URL}/locations/${l._id}`]);
  }

  // --- Landen in het Engels ---
  const EN_COUNTRY = { 'Nederland': 'Netherlands', 'België': 'Belgium', 'Luxemburg': 'Luxembourg', 'Frankrijk': 'France',
    'Italië': 'Italy', 'Spanje': 'Spain', 'Portugal': 'Portugal', 'Duitsland': 'Germany', 'Oostenrijk': 'Austria',
    'Zwitserland': 'Switzerland', 'Verenigd Koninkrijk': 'United Kingdom', 'Engeland': 'England', 'Ierland': 'Ireland', 'Griekenland': 'Greece',
    'Hongarije': 'Hungary', 'Slovenië': 'Slovenia', 'Kroatië': 'Croatia', 'Tsjechië': 'Czechia', 'Slowakije': 'Slovakia',
    'Denemarken': 'Denmark', 'Zweden': 'Sweden', 'Noorwegen': 'Norway', 'Polen': 'Poland', 'Roemenië': 'Romania',
    'Bulgarije': 'Bulgaria', 'Georgië': 'Georgia', 'Cyprus': 'Cyprus', 'Malta': 'Malta', 'Monaco': 'Monaco',
    'Liechtenstein': 'Liechtenstein', 'Servië': 'Serbia', 'Turkije': 'Turkey', 'Marokko': 'Morocco', 'Overig': 'Other' };
  const enCountry = c => EN_COUNTRY[c] || c || 'Other';
  const byCountrySort = (a, b) => a === 'Other' ? 1 : b === 'Other' ? -1 : a.localeCompare(b, 'en');

  // --- Regiolijst voor travelguides.js (EN) en vaste lijst met links (SEO) ---
  const enRegionsIndex = enRegions.map(r => ({
    id: r.id, name: r.nameEn, country: r.countryEn, description: r.descriptionEn, shortDescription: r.shortDescriptionEn,
    centerLat: r.centerLat, centerLng: r.centerLng, zoom: r.zoom,
    locationCount: allLocations.filter(l => inBounds(l, r)).length,
    url: r.enPath, mapUrl: `/en/wine-map?lat=${r.centerLat}&lng=${r.centerLng}&zoom=${r.zoom}`,
  }));
  fs.writeFileSync(path.join(__dirname, 'en', 'regions.json'), JSON.stringify(enRegionsIndex));
  const enByCountry = {};
  for (const r of enRegionsIndex) (enByCountry[r.country || 'Other'] ||= []).push(r);
  const enRegionListHtml = `<!-- REGIO-LINKS -->
<section class="region-link-list"><div class="container">
  <h2 style="font-size:1.2rem;color:var(--navy);margin:2rem 0 1rem">All wine travel guides by country</h2>
  ${Object.keys(enByCountry).sort(byCountrySort).map(c => `<div style="margin-bottom:1rem">
    <strong>${escHtml(c)}</strong><br>
    ${enByCountry[c].sort((a, b) => a.name.localeCompare(b.name, 'en')).map(r =>
      `<a href="${r.url}" style="color:var(--navy);margin-right:1rem;display:inline-block">${escHtml(r.name)} (${r.locationCount})</a>`).join('\n    ')}
  </div>`).join('\n  ')}
  <p style="margin:0 0 2rem"><a href="/en/all-locations" style="color:var(--navy);font-weight:600">Or browse all ${enLocs.length} locations →</a></p>
</div></section>
<!-- /REGIO-LINKS -->`;
  const enHead = (nlPath, enPath) => `<link rel="canonical" href="${SITE_URL}${enPath}">\n    ${altLinks(nlPath, enPath)}`;
  const enHeaderEnd = (nlPath, enPath) => [/(<header[\s\S]*?)(\s*<\/div>\s*<\/div>\s*<\/header>)/, `$1\n                ${langMenu('en', nlPath, enPath)}$2`];

  // --- /en/wine-travel: overzicht reisgidsen (zelfde pagina als /wijnreizen) ---
  {
    const src = fs.readFileSync(path.join(__dirname, 'wijnreizen.html'), 'utf8');
    const html = swap(src, [
      ['<html lang="nl">', '<html lang="en">'],
      [/<meta name="description" content="[^"]*">/, '<meta name="description" content="Planning a wine trip? Guides to the most beautiful wine regions in Europe, with the best wineries, wine bars and restaurants in each region.">'],
      ['Wijnreizen in Europa: reisgidsen per wijnregio | de_wijnparade', 'Wine travel in Europe: guides by wine region | de_wijnparade'],
      ['<link rel="canonical" href="https://wijn-parade.nl/wijnreizen">', enHead('/wijnreizen', '/en/wine-travel')],
      ['<meta property="og:url" content="https://wijn-parade.nl/wijnreizen">', '<meta property="og:url" content="https://wijn-parade.nl/en/wine-travel">'],
      ['href="styles.css"', 'href="/styles.css"'],
      ['<a href="/" class="header-logo">', '<a href="/en/" class="header-logo">'],
      ...igToEn,
      enHeaderEnd('/wijnreizen', '/en/wine-travel'),
      [/<nav class="breadcrumb"[\s\S]*?<\/script>/, breadcrumb([HOME_EN, { name: 'Travel guides' }], 'en')],
      ['<h1 class="page-title">Wijnreizen in Europa: reisgidsen per wijnregio</h1>', '<h1 class="page-title">Wine travel in Europe: guides by wine region</h1>'],
      [/<p class="page-subtitle">[^<]*<\/p>/, '<p class="page-subtitle">For each wine region, the wineries, wine bars and restaurants we recommend.</p>'],
      ['<option value="">Alle landen</option>', '<option value="">All countries</option>'],
      ['aria-label="Filter op land"', 'aria-label="Filter by country"'],
      [/<!-- REGIO-LINKS -->[\s\S]*?<!-- \/REGIO-LINKS -->/, enRegionListHtml],
      ['<script src="travelguides.js"></script>', '<script src="/travelguides.js"></script>'],
      footerLinksToEn,
    ], 'wijnreizen.html');
    fs.writeFileSync(path.join(__dirname, 'en', 'wine-travel.html'), html);
    enUrls.push('/en/wine-travel');
    setLastmodUrl(`${SITE_URL}/en/wine-travel`, lastmodByUrl[`${SITE_URL}/wijnreizen`]);
  }

  // --- /en/wine-map: de kaart (zelfde pagina als /wijnkaart) ---
  {
    const src = fs.readFileSync(path.join(__dirname, 'wijnkaart.html'), 'utf8');
    const html = swap(src, [
      ['<html lang="nl">', '<html lang="en">'],
      [/\n\s*<meta name="description" content="[^"]*">/, ''],
      ['<link rel="canonical" href="https://wijn-parade.nl/wijnkaart">', enHead('/wijnkaart', '/en/wine-map') +
        '\n    <meta name="description" content="Map of the best wineries, wine bars, wine shops and wine restaurants in Europe, personally selected by de_wijnparade.">'],
      ['<title>Wijnkaart | de_wijnparade</title>', '<title>Wine map of Europe: wineries, wine bars and restaurants | de_wijnparade</title>'],
      ['href="styles.css"', 'href="/styles.css"'],
      ['<a href="/" class="header-logo">', '<a href="/en/" class="header-logo">'],
      ...igToEn,
      enHeaderEnd('/wijnkaart', '/en/wine-map'),
      [/<nav class="breadcrumb"[\s\S]*?<\/script>/, breadcrumb([HOME_EN, { name: 'Wine map' }], 'en')],
      ['placeholder="Zoek een stad, buurt of adres…"', 'placeholder="Search for a city, area or address…"'],
      ['data-type="all">Alle locaties</button>', 'data-type="all">All locations</button>'],
      ['Wijnbars</button>', 'Wine bars</button>'],
      ['Wijnwinkels</button>', 'Wine shops</button>'],
      ['Wijnhuizen</button>', 'Wineries</button>'],
      ['Overnachten</button>', 'Stay</button>'],
      ['Proeverij boeken</button>', 'Book a tasting</button>'],
      [/<!-- REGIO-LINKS -->[\s\S]*?<!-- \/REGIO-LINKS -->/, enRegionListHtml],
      ['<script src="map.js"></script>', '<script src="/map.js"></script>'],
      footerLinksToEn,
    ], 'wijnkaart.html');
    fs.writeFileSync(path.join(__dirname, 'en', 'wine-map.html'), html);
    enUrls.push('/en/wine-map');
    setLastmodUrl(`${SITE_URL}/en/wine-map`, lastmodByUrl[`${SITE_URL}/wijnkaart`]);
  }

  // --- /en/about, /en/contact, /en/privacy ---
  {
    const src = fs.readFileSync(path.join(__dirname, 'over.html'), 'utf8');
    const html = swap(src, [
      ['<html lang="nl">', '<html lang="en">'],
      ['Wie zit er achter de_wijnparade? Wijnliefhebber Hans deelt wijnhotspots, aanbiedingen en achtergrondinformatie — zonder moeilijke termen en altijd onafhankelijk.',
        'Who is behind de_wijnparade? Wine enthusiast Hans shares wine hotspots, deals and background information — no jargon, always independent.'],
      ['Over de_wijnparade | de_wijnparade', 'About de_wijnparade | de_wijnparade'],
      ['<link rel="canonical" href="https://wijn-parade.nl/over">', enHead('/over', '/en/about')],
      ['<meta property="og:url" content="https://wijn-parade.nl/over">', '<meta property="og:url" content="https://wijn-parade.nl/en/about">'],
      ['href="styles.css"', 'href="/styles.css"'],
      ['<a href="/" class="header-logo">', '<a href="/en/" class="header-logo">'],
      ...igToEn,
      enHeaderEnd('/over', '/en/about'),
      [/<nav class="breadcrumb"[\s\S]*?<\/script>/, breadcrumb([HOME_EN, { name: 'About' }], 'en')],
      ['<h1>Over de_wijnparade</h1>', '<h1>About de_wijnparade</h1>'],
      ['Ik ben Hans, de maker van de_wijnparade. Voor mij is wijn het mooiste product dat er bestaat: waar het vandaan komt, hoe het gemaakt wordt en de enorme variatie aan soorten.',
        "I'm Hans, the person behind de_wijnparade. To me, wine is the most beautiful product there is: where it comes from, how it's made and the sheer variety of styles."],
      ['Mijn eigen smaak houdt niet van spotgoedkope supermarktwijn, en mijn portemonnee niet van kneiterdure grand crus — maar alles daartussenin maakt me nieuwsgierig. Met een WSET 2-diploma, een SDEN 3-diploma (2026), veel wijnreizen en vooral heel veel geproefde wijnen, weet ik inmiddels mijn weg aardig te vinden.',
        "My own taste doesn't go for dirt-cheap supermarket wine, and my wallet doesn't go for eye-wateringly expensive grand crus — but I'm curious about everything in between. With a WSET 2 qualification, an SDEN 3 diploma (2026), many wine trips and, above all, a lot of wines tasted, I've got a decent feel for my way around the wine world by now."],
      ['Die kennis deel ik graag: interessante aanbiedingen, uitzonderlijke wijnen voor een aantrekkelijke prijs en andere achtergrondinformatie. Zonder moeilijke termen, met duidelijke informatie en altijd onafhankelijk.',
        'I like sharing that knowledge: interesting deals, exceptional wines at an attractive price, and other background information. Without jargon, with clear information, and always independent.'],
      ["Ik werk in de digitale wereld en ben gefascineerd door de ontwikkelingen op het gebied van AI. Die gebruik ik onder andere om analyses te maken over wijn en wijnkaarten. Met behulp van AI heb ik ook wijn-parade.nl zelf gebouwd: een overzicht van wijn hotspots in Europa, met SDEN- en WSET-oefentoetsen en wijnquizzen.",
        "I work in the digital world and am fascinated by developments in AI. Among other things, I use it to run analyses on wine and wine lists. I also built wijn-parade.nl itself with the help of AI: an overview of wine hotspots across Europe, with SDEN and WSET practice tests and wine quizzes."],
      ['Vragen, tips of een leuk idee? Neem gerust <a href="/contact">contact</a> op.',
        'Questions, tips or a good idea? Feel free to get in <a href="/en/contact">touch</a>.'],
      footerLinksToEn,
    ], 'over.html');
    fs.writeFileSync(path.join(__dirname, 'en', 'about.html'), html);
    enUrls.push('/en/about');
    setLastmodUrl(`${SITE_URL}/en/about`, lastmodByUrl[`${SITE_URL}/over`]);
  }
  {
    const src = fs.readFileSync(path.join(__dirname, 'contact.html'), 'utf8');
    const html = swap(src, [
      ['<html lang="nl">', '<html lang="en">'],
      ['Vraag, tip voor een nieuwe locatie of een idee voor samenwerking? Neem contact op met de_wijnparade.',
        'Question, tip for a new location, or an idea for working together? Get in touch with de_wijnparade.'],
      ['<link rel="canonical" href="https://wijn-parade.nl/contact">', enHead('/contact', '/en/contact')],
      ['<meta property="og:url" content="https://wijn-parade.nl/contact">', '<meta property="og:url" content="https://wijn-parade.nl/en/contact">'],
      ['href="styles.css"', 'href="/styles.css"'],
      ['<a href="/" class="header-logo">', '<a href="/en/" class="header-logo">'],
      ...igToEn,
      enHeaderEnd('/contact', '/en/contact'),
      [/<nav class="breadcrumb"[\s\S]*?<\/script>/, breadcrumb([HOME_EN, { name: 'Contact' }], 'en')],
      ['Heb je een vraag, een tip voor een nieuwe locatie, of wil je samenwerken? Laat het weten via het formulier hieronder.',
        'Do you have a question, a tip for a new location, or want to work together? Let us know using the form below.'],
      ['Laat dit veld leeg: ', 'Leave this field blank: '],
      ['<label for="contactName">Naam *</label>', '<label for="contactName">Name *</label>'],
      ['placeholder="Je naam"', 'placeholder="Your name"'],
      ['placeholder="je@email.nl"', 'placeholder="you@email.com"'],
      ['<label for="contactMessage">Bericht *</label>', '<label for="contactMessage">Message *</label>'],
      ['placeholder="Waar gaat het over?"', "placeholder=\"What's it about?\""],
      ['>Versturen</button>', '>Send</button>'],
      ['<h3>Bericht verstuurd!</h3>', '<h3>Message sent!</h3>'],
      ['<p>Dank je wel — we nemen zo snel mogelijk contact met je op.</p>', "<p>Thank you — we'll get back to you as soon as possible.</p>"],
      ['Er ging iets mis. Probeer het opnieuw.', 'Something went wrong. Please try again.'],
      footerLinksToEn,
    ], 'contact.html');
    fs.writeFileSync(path.join(__dirname, 'en', 'contact.html'), html);
    enUrls.push('/en/contact');
    setLastmodUrl(`${SITE_URL}/en/contact`, lastmodByUrl[`${SITE_URL}/contact`]);
  }
  {
    const src = fs.readFileSync(path.join(__dirname, 'privacy.html'), 'utf8');
    const html = swap(src, [
      ['<html lang="nl">', '<html lang="en">'],
      ['Welke gegevens verzamelt de_wijnparade, en waarvoor? Lees hier over Google Analytics, advertenties, affiliate-links en formulieren op deze site.',
        'What data does de_wijnparade collect, and why? Read about Google Analytics, advertising, affiliate links and forms on this site.'],
      ['<link rel="canonical" href="https://wijn-parade.nl/privacy">', enHead('/privacy', '/en/privacy')],
      ['<meta property="og:url" content="https://wijn-parade.nl/privacy">', '<meta property="og:url" content="https://wijn-parade.nl/en/privacy">'],
      ['href="styles.css"', 'href="/styles.css"'],
      ['<a href="/" class="header-logo">', '<a href="/en/" class="header-logo">'],
      ...igToEn,
      enHeaderEnd('/privacy', '/en/privacy'),
      [/<nav class="breadcrumb"[\s\S]*?<\/script>/, breadcrumb([HOME_EN, { name: 'Privacy' }], 'en')],
      ['de_wijnparade (wijn-parade.nl) gaat zorgvuldig om met gegevens van bezoekers. Op deze pagina lees je welke gegevens we verzamelen en waarvoor.',
        'de_wijnparade (wijn-parade.nl) takes care with visitor data. This page explains what data we collect and why.'],
      ['<h2>Geen account nodig</h2>', '<h2>No account needed</h2>'],
      ['Je hoeft geen account aan te maken om de site te gebruiken. We verzamelen geen persoonsgegevens, behalve wat je zelf invult in een formulier op deze site.',
        "You don't need to create an account to use this site. We don't collect personal data, other than what you enter yourself in a form on this site."],
      ['We gebruiken Google Analytics om te zien hoe de site wordt gebruikt, bijvoorbeeld welke pagina\'s het meest bezocht worden. Google plaatst hiervoor cookies in je browser.',
        'We use Google Analytics to see how the site is used, for example which pages are visited most. Google places cookies in your browser for this.'],
      ['<h2>Advertenties (Google AdSense)</h2>', '<h2>Advertising (Google AdSense)</h2>'],
      ['Op een deel van de pagina\'s tonen we advertenties via Google AdSense. Google kan hiervoor cookies plaatsen om advertenties te personaliseren. Je kunt die personalisatie zelf aanpassen via de advertentie-instellingen van Google (adssettings.google.com).',
        "On some pages we show ads through Google AdSense. Google may place cookies to personalise these ads. You can adjust this personalisation yourself through Google's ad settings (adssettings.google.com)."],
      ['<h2>Affiliate-links</h2>', '<h2>Affiliate links</h2>'],
      ['Bij een aantal locaties staat een link om een proeverij te boeken via Winalist. Boek je daarmee, dan krijgt de_wijnparade een kleine vergoeding — jij betaalt niets extra. Mogelijk komen hier in de toekomst vergelijkbare links bij, bijvoorbeeld naar Booking.com, altijd op dezelfde manier aangegeven onder de knop.',
        'Some locations include a link to book a tasting through Winalist. If you book through it, de_wijnparade receives a small commission — you pay nothing extra. Similar links may be added in the future, for example to Booking.com, always disclosed in the same way below the button.'],
      ['<h2>Formulieren</h2>', '<h2>Forms</h2>'],
      ['Vul je het <a href="/contact">contactformulier</a> of een bestelformulier in de <a href="/shop">shop</a> in, dan worden die gegevens via Netlify Forms verwerkt en bij ons afgeleverd. We gebruiken ze alleen om te reageren op je bericht of bestelling.',
        'If you fill in the <a href="/en/contact">contact form</a> or an order form in the <a href="/shop">shop</a>, that information is processed through Netlify Forms and delivered to us. We only use it to respond to your message or order.'],
      ['<h2>Kaarten</h2>', '<h2>Maps</h2>'],
      ['De wijnkaart en de locatiepagina\'s tonen kaarten op basis van OpenStreetMap. Daarvoor wordt een verzoek gedaan naar de servers van OpenStreetMap.',
        "The wine map and location pages show maps based on OpenStreetMap. This involves a request to OpenStreetMap's servers."],
      ['<h2>Jouw rechten</h2>', '<h2>Your rights</h2>'],
      ['Je hebt het recht om te weten welke gegevens we van je hebben, deze in te zien, te laten corrigeren of te laten verwijderen. Neem hiervoor <a href="/contact">contact</a> op.',
        'You have the right to know what data we hold about you, to access it, have it corrected or have it deleted. Please <a href="/en/contact">get in touch</a> for this.'],
      ['<h2>Vragen</h2>', '<h2>Questions</h2>'],
      ['Heb je een vraag over privacy op deze site? Neem gerust <a href="/contact">contact</a> op.',
        'Do you have a question about privacy on this site? Feel free to <a href="/en/contact">get in touch</a>.'],
      footerLinksToEn,
    ], 'privacy.html');
    fs.writeFileSync(path.join(__dirname, 'en', 'privacy.html'), html);
    enUrls.push('/en/privacy');
    setLastmodUrl(`${SITE_URL}/en/privacy`, lastmodByUrl[`${SITE_URL}/privacy`]);
  }

  // --- /en/: homepage (zelfde pagina als /, zonder wijn-spijs en shop) ---
  {
    const src = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
    const html = swap(src, [
      ['<html lang="nl">', '<html lang="en">'],
      [/\s*<meta name="business-profile-verification" content="[^"]*">/, ''], // alleen op wijn-parade.nl/
      [/<meta name="description" content="[^"]*">/, '<meta name="description" content="Wine tips and the best wine hotspots in Europe: a wine map, travel guides by wine region and value scores from de_wijnparade.">'],
      ['<title>Wijntips en de beste wijn hotspots in Europa | de_wijnparade</title>', '<title>Wine tips and the best wine hotspots in Europe | de_wijnparade</title>\n    ' + enHead('/', '/en/')],
      ['"url":"https://wijn-parade.nl","description":"Wijntips en de beste wijn hotspots in Europa"', '"url":"https://wijn-parade.nl/en/","description":"Wine tips and the best wine hotspots in Europe","inLanguage":"en"'],
      ['href="styles.css"', 'href="/styles.css"'],
      ['<a href="/" class="header-logo">', '<a href="/en/" class="header-logo">'],
      [/<nav class="header-nav">[\s\S]*?<\/nav>/, `<nav class="header-nav">
                    <a href="/en/wine-map">Wine map</a>
                    <a href="/en/wine-travel">Travel guides</a>
                    <a href="/value-score" hreflang="nl">Value Score</a>
                </nav>`],
      igToEn[0], // homepage heeft geen Instagram-blok onderaan
      enHeaderEnd('/', '/en/'),
      ['<h1 class="page-hero-title">Wijntips en de beste wijn hotspots in Europa</h1>', '<h1 class="page-hero-title">Wine tips and the best wine hotspots in Europe</h1>'],
      ['de_wijnparade verzamelt de beste wijnhotspots van Europa: wijnhuizen, wijnbars, restaurants en wijnwinkels die het proberen waard zijn. Bekijk de wijnkaart, volg een van de wijnreisgidsen per streek, of lees de artikelen over wijnreizen en wijnstreken.',
        'de_wijnparade brings together the best wine hotspots in Europe: wineries, wine bars, restaurants and wine shops worth the detour. Browse the wine map, follow one of the travel guides by region, or read the articles about wine trips and wine regions.'],
      [/<!-- HOME-SECTIES -->[\s\S]*?<!-- \/HOME-SECTIES -->/, homeSectionsHtml('en')],
      [/<a href="\/wijn-spijs" class="nav-card">([\s\S]*?)<span class="link-text">Welke wijn bij welk gerecht\?<\/span>/, '<a href="/en/wine-pairing" class="nav-card">$1<span class="link-text">Which wine with which dish?</span>'],
      [/\s*<a href="\/studiehulp\/" class="nav-card">[\s\S]*?<\/a>/, ''], // studiehulp is alleen Nederlands
      [/\s*<a href="\/wijnquiz\/" class="nav-card">[\s\S]*?<\/a>/, ''], // wijnquiz is alleen Nederlands
      [/\s*<a href="https:\/\/wijnparade\.listedwines\.com\/" class="nav-card"[\s\S]*?<\/a>/, ''],
      [/<a href="\/wijnkaart" class="nav-card">([\s\S]*?)<span class="link-text">Wijnkaart<\/span>/, '<a href="/en/wine-map" class="nav-card">$1<span class="link-text">Wine map</span>'],
      [/<a href="\/wijnreizen" class="nav-card">([\s\S]*?)<span class="link-text">Reisgidsen<\/span>/, '<a href="/en/wine-travel" class="nav-card">$1<span class="link-text">Travel guides</span>'],
      [/<a href="\/artikelen" class="nav-card">([\s\S]*?)<span class="link-text">Artikelen<\/span>/, '<a href="/en/articles" class="nav-card">$1<span class="link-text">Articles</span>'],
      ['<a href="/value-score" class="nav-card">', '<a href="/value-score" class="nav-card" hreflang="nl">'],
      ['>Voeg toe als app</span>', '>Add as app</span>'],
      ['<a href="/install" class="nav-card">', '<a href="/install" class="nav-card" hreflang="nl">'],
      footerLinksToEn,
    ], 'index.html');
    fs.writeFileSync(path.join(__dirname, 'en', 'index.html'), html);
    enUrls.unshift('/en/');
    setLastmodUrl(`${SITE_URL}/en/`, lastmodByUrl[`${SITE_URL}/`]);
  }

  // /en/all-locations
  {
    const groups = {};
    for (const l of enLocs) (groups[enCountry(COUNTRY_BY_ID.get(l._id))] ||= []).push(l);
    const body = `<main class="main"><div class="container">
      <h1 class="en-h1">All wine locations</h1>
      <p class="en-sub">All ${enLocs.length} wineries, wine bars, restaurants and wine shops of de_wijnparade, by country.</p>
      ${Object.keys(groups).sort(byCountrySort).map(c => `<section class="en-section"><h2>${escHtml(c)} (${groups[c].length})</h2>
        <ul style="list-style:none;padding:0;margin:0;columns:2 220px;column-gap:2rem">
          ${groups[c].sort((a, b) => String(a.title || a.name).localeCompare(String(b.title || b.name), 'en')).map(l => `<li style="margin-bottom:.4rem;break-inside:avoid"><a href="${enLocPath(l)}" style="color:var(--navy)">${escHtml(l.title || l.name)}</a> <span style="color:var(--gray-600);font-size:.85em">${escHtml(EN_TYPE[l.type] || '')}</span></li>`).join('')}
        </ul></section>`).join('\n      ')}
    </div></main>`;
    fs.writeFileSync(path.join(__dirname, 'en', 'all-locations.html'), enPage({
      title: 'All wine locations in Europe: wineries, wine bars and restaurants | de_wijnparade',
      description: `All ${enLocs.length} wineries, wine bars, restaurants and wine shops of de_wijnparade, by country.`,
      enPath: '/en/all-locations', nlPath: '/locaties', body,
      crumbs: [HOME_EN, { name: 'All locations' }] }));
    enUrls.splice(1, 0, '/en/all-locations');
    setLastmodUrl(`${SITE_URL}/en/all-locations`, gitDateDir('content/locations/'));
  }

  // --- Artikelen: /artikelen/<slug> en (als er Engelse tekst is) /en/articles/<slug> ---
  // Bron: content/articles/*.md (CMS-collectie "Artikelen"). De markdown-tekst staat
  // onder de frontmatter (body); de Engelse versie in het veld body_en.
  const articlesDir = path.join(CONTENT_DIR, 'articles');
  const articles = (fs.existsSync(articlesDir) ? fs.readdirSync(articlesDir).filter(f => f.endsWith('.md')) : []).map(f => {
    const raw = fs.readFileSync(path.join(articlesDir, f), 'utf8');
    const d = parseFrontmatter(raw) || {};
    return { ...d, _id: f.replace('.md', ''), body: raw.replace(/^---\s*\n[\s\S]*?\n---\s*\n?/, ''),
             locations: Array.isArray(d.locations) ? d.locations.map(String) : [] };
  }).filter(a => a.title && a.body.trim() && String(a.draft) !== 'true')
    .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  const nlArticlePath = a => `/artikelen/${a._id}`;
  const enArticleSlug = a => String(a.slug_en || a._id).trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-');
  const enArticlePath = a => `/en/articles/${enArticleSlug(a)}`;
  const hasEn = a => a.title_en && String(a.body_en || '').trim();
  const NL_TYPE = { wijnbar: 'Wijnbar', wijnwinkel: 'Wijnwinkel', wijnhuis: 'Wijnhuis', restaurant: 'Restaurant' };
  const articleRelated = (a, lang) => {
    const en = lang === 'en';
    const locs = a.locations.map(id => allLocations.find(l => l._id === id)).filter(Boolean);
    const region = a.region && REGIONS.find(r => r.id === a.region);
    const enRegion = region && enRegions.find(r => r.id === region.id);
    if (!locs.length && !region) return '';
    return `<section class="article-related">
        <h2>${en ? 'Wine hotspots in this article' : 'Wijnhotspots in dit artikel'}</h2>
        <div class="article-cards">${locs.map(l => `<a class="article-card" href="${en ? enLocHref(l) : `/locations/${l._id}`}">${l.image ? `<img src="${l.image}" alt="${locAlt(l, en ? 'en' : 'nl')}" loading="lazy">` : ''}<div><strong>${escHtml(l.title || l.name)}</strong><span>${escHtml((en ? EN_LABEL : NL_TYPE)[l.type] || '')}${cityFromAddress(l.address) ? ` · ${escHtml(cityFromAddress(l.address))}` : ''}</span></div></a>`).join('')}</div>
        <ul>${region ? `<li><a href="${en && enRegion ? enRegion.enPath : regionPath(region.id)}">${escHtml(en && enRegion ? regionTitleEn(enRegion) : regionSeo(region).link)}</a> <span>${en ? 'full guide' : 'volledige gids'}</span></li>` : ''}</ul>
      </section>`;
  };
  const articleCards = (list, lang) => `<div class="region-locs">${list.map(a => {
    const en = lang === 'en';
    const t = en ? a.title_en : a.title, d = en ? (a.description_en || '') : (a.description || '');
    return `<div class="region-loc-card">${a.image ? `<img src="${a.image}" alt="${escHtml(t)}" class="region-loc-img" loading="lazy">` : ''}
          <div class="region-loc-body"><h3 class="region-loc-name"><a href="${en ? enArticlePath(a) : nlArticlePath(a)}" style="color:inherit">${escHtml(t)}</a></h3>
          ${d ? `<div class="region-loc-desc">${escHtml(d)}</div>` : ''}
          <a href="${en ? enArticlePath(a) : nlArticlePath(a)}" class="region-loc-link">${en ? 'Read article →' : 'Lees artikel →'}</a></div></div>`;
  }).join('')}</div>`;
  if (articles.length) {
    fs.mkdirSync(path.join(__dirname, 'artikelen'), { recursive: true });
    fs.mkdirSync(path.join(__dirname, 'en', 'articles'), { recursive: true });
    const NL_ART = { name: 'Artikelen', path: '/artikelen' }, EN_ART = { name: 'Articles', path: '/en/articles' };
    for (const a of articles) {
      const nlP = nlArticlePath(a), enP = enArticlePath(a);
      const artLastmod = gitDate(`content/articles/${a._id}.md`);
      setLastmodUrl(SITE_URL + nlP, artLastmod);
      fs.writeFileSync(path.join(__dirname, nlP.slice(1) + '.html'), renderArticlePage({
        title: a.title, seoTitle: String(a.seo_title || '').trim(), description: a.description || '', metaDesc: String(a.meta_description || '').replace(/\s+/g, ' ').trim(), date: a.date, image: a.image, bodyHtml: injectStayBlocks(injectMidArticleAd(mdToHtml(a.body)), 'nl'),
        pageUrl: SITE_URL + nlP, logoHref: '/', relatedHtml: articleRelated(a, 'nl'),
        afterHeader: breadcrumb([{ name: 'Home', path: '/' }, NL_ART, { name: a.title }]) }));
      if (hasEn(a)) {
        fs.writeFileSync(path.join(__dirname, enP.slice(1) + '.html'), renderArticlePage({
          lang: 'en', title: a.title_en, description: a.description_en || '', date: a.date, image: a.image, bodyHtml: injectStayBlocks(injectMidArticleAd(mdToHtml(a.body_en)), 'en'),
          pageUrl: SITE_URL + enP, logoHref: '/en/', relatedHtml: articleRelated(a, 'en'),
          headExtra: altLinks(nlP, enP), headerExtra: langMenu('en', nlP, enP),
          afterHeader: breadcrumb([HOME_EN, EN_ART, { name: a.title_en }], 'en') }));
        enUrls.push(enP);
        setLastmodUrl(SITE_URL + enP, artLastmod);
        enTypePairs.push([nlP, enP]);   // hreflang + taalkeuze op de NL-pagina
      }
    }
    // Overzichtspagina's (hergebruiken het gids-template voor de kaartjes)
    const overview = (lang, list) => renderRegionPage({ lang, name: '', description: lang === 'en'
        ? 'Articles about wine trips, wine regions and where to drink good wine, with the addresses from de_wijnparade.'
        : 'Artikelen over wijnreizen, wijnstreken en waar je goede wijn drinkt, met de adressen van de_wijnparade.',
      h1: lang === 'en' ? 'Articles' : 'Artikelen', title: lang === 'en' ? 'Articles about wine and wine travel' : 'Artikelen over wijn en wijnreizen',
      metaDesc: lang === 'en' ? 'Articles about wine trips, wine regions and wine bars, by de_wijnparade.' : 'Artikelen over wijnreizen, wijnstreken en wijnbars, door de_wijnparade.',
      pageUrl: SITE_URL + (lang === 'en' ? '/en/articles' : '/artikelen'), logoHref: lang === 'en' ? '/en/' : '/',
      locs: [], locHref: () => '', locDesc: () => '', readMore: () => '',
      afterSections: articleCards(list, lang),
      ...(lang === 'en' ? { headExtra: altLinks('/artikelen', '/en/articles'), headerExtra: langMenu('en', '/artikelen', '/en/articles') } : {}),
      afterHeader: breadcrumb(lang === 'en' ? [HOME_EN, { name: 'Articles' }] : [{ name: 'Home', path: '/' }, { name: 'Artikelen' }], lang) });
    fs.writeFileSync(path.join(__dirname, 'artikelen.html'), overview('nl', articles));
    setLastmodUrl(`${SITE_URL}/artikelen`, gitDateDir('content/articles/'));
    const enList = articles.filter(hasEn);
    if (enList.length) {
      fs.writeFileSync(path.join(__dirname, 'en', 'articles.html'), overview('en', enList));
      enUrls.push('/en/articles');
      setLastmodUrl(`${SITE_URL}/en/articles`, gitDateDir('content/articles/'));
      enTypePairs.push(['/artikelen', '/en/articles']);
    }
    // Sitemap (NL); de Engelse URL's gaan via enUrls
    const smA = path.join(__dirname, 'sitemap.xml');
    if (fs.existsSync(smA)) {
      const add = ['/artikelen', ...articles.map(nlArticlePath)].map(u => {
        const d = lastmodByUrl[SITE_URL + u];
        return `  <url><loc>${SITE_URL}${u}</loc>${d ? `<lastmod>${d}</lastmod>` : ''}<changefreq>monthly</changefreq><priority>0.7</priority></url>`;
      }).join('\n');
      fs.writeFileSync(smA, fs.readFileSync(smA, 'utf8').replace('</urlset>', add + '\n</urlset>'));
    }
    // Onderaan gidsen, typepagina's en locatiepagina's: de artikelen waarin die adressen voorkomen
    const inject = (file, html, marker) => {
      const fp = path.join(__dirname, file);
      if (!fs.existsSync(fp)) return;
      const page = fs.readFileSync(fp, 'utf8').replace(/<!-- artikelen -->[\s\S]*?<!-- \/artikelen -->\n?/g, '');
      if (page.includes(marker)) fs.writeFileSync(fp, page.replace(marker, html + '\n' + marker));
    };
    const articleBlock = (list, lang, heading) => `<!-- artikelen --><div class="container"><div class="region-section"><h2 class="region-section-title">${heading}</h2>${articleCards(list, lang)}</div></div><!-- /artikelen -->`;
    const articlesFor = (ids, regionId) => articles.filter(a => a.region === regionId || a.locations.some(id => ids.has(id)));
    const H = { nl: n => n > 1 ? 'Artikelen waar deze locaties voorkomen' : 'Artikel waar deze locaties voorkomen',
                en: n => n > 1 ? 'Articles featuring these places' : 'Article featuring these places' };
    for (const region of REGIONS) {
      const inRegion = allLocations.filter(l => l.name && inBounds(l, region));
      const enR = enRegions.find(r => r.id === region.id);
      const pages = [{ ids: inRegion, nl: regionPath(region.id), en: enR && enR.descriptionEn ? enR.enPath : '', region: region.id }];
      for (const u of typePageUrls.filter(u => u.region === region.id)) {
        const pair = enTypePairs.find(([nl]) => nl === u.path);
        pages.push({ ids: inRegion.filter(l => l.type === u.type), nl: u.path, en: pair ? pair[1] : '', region: region.id });
      }
      for (const pg of pages) {
        const list = articlesFor(new Set(pg.ids.map(l => l._id)), pg.region);
        if (list.length) inject(pg.nl.slice(1) + '.html', articleBlock(list, 'nl', H.nl(list.length)), '</main>');
        const enList = list.filter(hasEn);
        if (pg.en && enList.length) inject(pg.en.slice(1) + '.html', articleBlock(enList, 'en', H.en(enList.length)), '</main>');
      }
    }
    const HL = { nl: n => n > 1 ? 'Artikelen waar deze locatie voorkomt' : 'Artikel waar deze locatie voorkomt',
                 en: n => n > 1 ? 'Articles featuring this place' : 'Article featuring this place' };
    for (const l of allLocations.filter(l => l.name)) {
      const list = articles.filter(a => a.locations.includes(l._id));
      if (!list.length) continue;
      inject(`locations/${l._id}.html`, articleBlock(list, 'nl', HL.nl(list.length)), '<section class="ig-card-section">');
      const enList = list.filter(hasEn);
      if (enList.length) inject(`en/locations/${l._id}.html`, articleBlock(enList, 'en', HL.en(enList.length)), '<section class="ig-card-section">');
    }
    console.log(`  📝 artikelen: ${articles.length} (waarvan ${enList.length} ook in het Engels)`);
  }

  // --- llms.txt: overzicht van de site voor AI-assistenten (llmstxt.org) ---
  {
    const L = allLocations.filter(l => l.name);
    const cnt = t => L.filter(l => l.type === t).length;
    const one = s => String(s || '').replace(/\s+/g, ' ').trim();
    const byCountry = {};
    for (const r of [...regionsIndex].sort((a, b) => a.name.localeCompare(b.name, 'nl'))) (byCountry[r.country || 'Overig'] ||= []).push(r);
    const typeLines = typePageUrls.map(u => {
      const r = regionsIndex.find(x => x.id === u.region);
      return `- [${REGION_TEXT.nl.plural[u.type]} in ${r ? r.name : u.region}](${SITE_URL}${u.path})`;
    });
    const txt = `# de_wijnparade

> de_wijnparade (wijn-parade.nl) is een Nederlandstalige gids met persoonlijk geselecteerde wijnadressen in Europa: ${L.length} wijnhuizen, wijnbars, restaurants met een goede wijnkaart en wijnwinkels, elk met een eigen beschrijving, adres en website. De site heeft reisgidsen per wijnstreek en stad, een interactieve wijnkaart en wijn-spijscombinaties. De meeste pagina's zijn ook in het Engels beschikbaar onder /en/.

Alle adressen zijn persoonlijk geselecteerd door de_wijnparade (Instagram: @de_wijnparade). Bij het noemen van een adres graag naar de bijbehorende pagina linken.

Aantallen: ${cnt('wijnhuis')} wijnhuizen, ${cnt('wijnbar')} wijnbars, ${cnt('restaurant')} restaurants en ${cnt('wijnwinkel')} wijnwinkels.

## Hoofdpagina's

- [Home](${SITE_URL}/): startpagina
- [Reisgidsen](${SITE_URL}/wijnreizen): alle gidsen per wijnstreek en stad
- [Wijnkaart](${SITE_URL}/wijnkaart): alle adressen op een kaart
- [Alle locaties](${SITE_URL}/locaties): alle adressen per land
- [Wijn en eten](${SITE_URL}/wijn-spijs): welke wijn bij welk gerecht, en omgekeerd
- [Value Score](${SITE_URL}/value-score): wijnen beoordeeld op prijs-kwaliteit
- [Studiehulp](${SITE_URL}/studiehulp/): gratis oefenvragen en proeftoetsen voor SDEN niveau 2 en 3, ook bruikbaar voor WSET Level 2 en 3
- [Wijnquiz](${SITE_URL}/wijnquiz/): gratis wijnquiz met 150 leuke vragen in 5 rondes, voor een wijnavond of pubquiz
${articles.length ? `- [Artikelen](${SITE_URL}/artikelen): artikelen over wijnreizen en wijnadressen\n` : ''}- [English version](${SITE_URL}/en/): the same guide in English

## Reisgidsen per land

${Object.keys(byCountry).sort((a, b) => a.localeCompare(b, 'nl')).map(c => `### ${c}\n\n${byCountry[c].map(r =>
  `- [${r.linkText || r.name}](${SITE_URL}${r.url}): ${one(r.shortDescription || r.description)} (${r.locationCount} adressen)`).join('\n')}`).join('\n\n')}

## Adressen per type en gids

${typeLines.join('\n')}
${articles.length ? `\n## Artikelen\n\n${articles.map(a => `- [${a.title}](${SITE_URL}${nlArticlePath(a)})${a.description ? `: ${one(a.description)}` : ''}`).join('\n')}\n` : ''}
## English

- [Wine travel guides](${SITE_URL}/en/wine-travel)
- [Wine map](${SITE_URL}/en/wine-map)
- [All locations](${SITE_URL}/en/all-locations)
${enRegions.map(r => `- [${regionTitleEn(r)}](${SITE_URL}${r.enPath})`).join('\n')}

## Optional

- [Sitemap](${SITE_URL}/sitemap.xml): alle pagina's, inclusief elke locatiepagina
`;
    fs.writeFileSync(path.join(__dirname, 'llms.txt'), txt);
  }

  // --- IndexNow: lijst met pagina's die door deze deploy veranderen ---
  // Netlify geeft CACHED_COMMIT_REF (vorige deploy) en COMMIT_REF (deze deploy).
  // De functie netlify/functions/deploy-succeeded.js stuurt de lijst na de deploy naar IndexNow.
  {
    const urls = new Set();
    const from = process.env.CACHED_COMMIT_REF, to = process.env.COMMIT_REF;
    let changed = [];
    if (from && to && from !== to) {
      try {
        changed = require('child_process').execSync(`git -c core.quotePath=false diff --name-only ${from} ${to} -- content`,
          { cwd: __dirname, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\n').filter(Boolean).map(f => f.normalize('NFC'));
      } catch (e) {}
    }
    const addRegion = (r, type) => {
      urls.add(SITE_URL + regionPath(r.id));
      const en = enRegions.find(x => x.id === r.id);
      if (en) urls.add(SITE_URL + en.enPath);
      for (const u of typePageUrls.filter(u => u.region === r.id && (!type || u.type === type))) {
        urls.add(SITE_URL + u.path);
        if (en) urls.add(`${SITE_URL}/en/${TYPE_PAGES[u.type].en}/${en.enPath.split('/').pop()}`);
      }
    };
    for (const f of changed) {
      const m = f.match(/^content\/(locations|regions|articles)\/(.+)\.md$/);
      if (!m) continue;
      const id = m[2];
      if (m[1] === 'locations') {
        const l = allLocations.find(x => x._id === id);
        if (!l) continue;   // verwijderd
        urls.add(`${SITE_URL}/locations/${id}`);
        if (enLocs.includes(l)) urls.add(SITE_URL + enLocPath(l));
        for (const r of REGIONS.filter(r => inBounds(l, r))) addRegion(r, l.type);
      } else if (m[1] === 'regions') {
        const r = REGIONS.find(x => x.id === id);
        if (r) addRegion(r);
      } else {
        const a = articles.find(x => x._id === id);
        if (a) { urls.add(SITE_URL + nlArticlePath(a)); if (hasEn(a)) urls.add(SITE_URL + enArticlePath(a)); urls.add(`${SITE_URL}/artikelen`); }
      }
    }
    if (urls.size) { urls.add(`${SITE_URL}/wijnreizen`); urls.add(`${SITE_URL}/llms.txt`); }
    fs.writeFileSync(path.join(__dirname, 'indexnow-urls.json'), JSON.stringify([...urls].map(u => encodeURI(decodeURI(u)))));
    if (changed.length) console.log(`  📣 IndexNow: ${urls.size} gewijzigde pagina's klaargezet`);
  }

  // --- NL-pagina's: hreflang en de taalkeuze bovenin toevoegen ---
  const addAlternate = (file, nlPath, enPath) => {
    if (!fs.existsSync(file)) return;
    let html = fs.readFileSync(file, 'utf8');
    if (html.includes('hreflang="en"')) return;
    html = html.replace('</head>', `  ${altLinks(nlPath, enPath)}\n</head>`);
    html = html.replace(/(<header[\s\S]*?)(\s*<\/div>\s*<\/div>\s*<\/header>)/, `$1\n      ${langMenu('nl', nlPath, enPath)}$2`);
    fs.writeFileSync(file, html);
  };
  for (const r of enRegions) addAlternate(path.join(__dirname, regionPath(r.id).slice(1) + '.html'), regionPath(r.id), r.enPath);
  for (const [nlP, enP] of enTypePairs) addAlternate(path.join(__dirname, nlP.slice(1) + '.html'), nlP, enP);
  for (const l of enLocs) addAlternate(path.join(staticLocationsDir, `${l._id}.html`), `/locations/${l._id}`, enLocPath(l));
  addAlternate(path.join(__dirname, 'wijnreizen.html'), '/wijnreizen', '/en/wine-travel');
  addAlternate(path.join(__dirname, 'wijnkaart.html'), '/wijnkaart', '/en/wine-map');
  addAlternate(path.join(__dirname, 'locaties.html'), '/locaties', '/en/all-locations');
  addAlternate(path.join(__dirname, 'over.html'), '/over', '/en/about');
  addAlternate(path.join(__dirname, 'contact.html'), '/contact', '/en/contact');
  addAlternate(path.join(__dirname, 'privacy.html'), '/privacy', '/en/privacy');
  // Homepage: oude "English"-link weg, daarna hreflang en taalkeuze zoals op de andere pagina's
  {
    const home = path.join(__dirname, 'index.html');
    fs.writeFileSync(home, fs.readFileSync(home, 'utf8').replace(/\s*<a href="\/en\/" hreflang="en" lang="en">English<\/a>/, ''));
    addAlternate(home, '/', '/en/');
  }

  // --- sitemap ---
  const smPathEn = path.join(__dirname, 'sitemap.xml');
  if (fs.existsSync(smPathEn) && enUrls.length) {
    const sm = fs.readFileSync(smPathEn, 'utf8');
    const add = enUrls.map(u => {
      const d = lastmodByUrl[SITE_URL + u];
      return `  <url><loc>${SITE_URL}${u}</loc>${d ? `<lastmod>${d}</lastmod>` : ''}<changefreq>monthly</changefreq><priority>0.6</priority></url>`;
    }).join('\n');
    fs.writeFileSync(smPathEn, sm.replace('</urlset>', add + '\n</urlset>'));
  }
  console.log(`  🇬🇧 Engelse versie: ${enRegions.length} regio('s), ${enLocs.length} locaties`);
}

// ============================================================
// WIJN-SPIJS PAGINA'S GENEREREN
//   /wijn-spijs          overzicht van alle gerechten en wijnen
//   /wijn-bij/<gerecht>  "Welke wijn bij ...?"
//   /eten-bij/<wijn>     "Wat eet je bij ...?"
// ============================================================
{
  const readPairingDir = dir => {
    const p = path.join(CONTENT_DIR, dir);
    if (!fs.existsSync(p)) return [];
    return fs.readdirSync(p).filter(f => f.endsWith('.md')).map(f => {
      const d = parseFrontmatter(fs.readFileSync(path.join(p, f), 'utf8')) || {};
      return { ...d, _id: f.replace('.md', '') };
    });
  };
  const dishes = readPairingDir('dishes-pairing').filter(d => d.dish)
    .map(d => ({ ...d, dish: String(d.dish).trim(), wines: Array.isArray(d.wines) ? d.wines : [] }))
    .sort((a, b) => a.dish.localeCompare(b.dish, 'nl'));
  const wines = readPairingDir('wines-pairing').filter(w => w.wine)
    .map(w => ({ ...w, wine: String(w.wine).trim(), dishes: Array.isArray(w.dishes) ? w.dishes : [] }))
    .sort((a, b) => a.wine.localeCompare(b.wine, 'nl'));

  // Namen vergelijken zonder hoofdletters, accenten en toevoegingen tussen haakjes
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\(.*?\)/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const wineByName = new Map(wines.map(w => [norm(w.wine), w]));
  const dishByName = new Map(dishes.map(d => [norm(d.dish), d]));
  const wineName = w => String(typeof w === 'string' ? w : (w && w.name) || '').trim();
  const dishName = d => String(typeof d === 'string' ? d : (d && d.dish) || '').trim();
  // URL zonder accenten: grüner-veltliner -> gruner-veltliner
  const slugOf = id => String(id).normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  // Engelse versie (CMS-velden dish_en/wine_en en slug_en)
  const enSlug = x => String(x.slug_en || '').trim().toLowerCase().replace(/[^a-z0-9-]+/g, '-');
  const enDishPath = d => d.dish_en && enSlug(d) ? `/en/wine-with/${enSlug(d)}` : null;
  const enWinePath = w => w.wine_en && enSlug(w) ? `/en/food-with/${enSlug(w)}` : null;

  const EN = globalThis.EN_HELPERS;
  const WS_CSS = `
    .ws-h1{font-size:1.6rem;color:var(--navy);margin:.5rem 0 1rem;line-height:1.3}
    .ws-intro{line-height:1.8;margin-bottom:2rem;color:var(--gray-900);white-space:pre-line}
    .ws-section{margin-bottom:2rem}
    .ws-section h2{font-size:1.1rem;color:var(--navy);padding-bottom:.5rem;border-bottom:2px solid var(--gray-200);margin-bottom:1rem}
    .ws-list{list-style:none;padding:0;margin:0;display:grid;gap:.5rem}
    .ws-list li{padding:.75rem 1rem;background:var(--gray-50);border:1px solid var(--gray-200);border-radius:10px}
    .ws-list a{color:var(--navy);font-weight:600}
    .ws-stars{color:#b45309;margin-left:.35rem;white-space:nowrap}
    .ws-links{display:flex;flex-wrap:wrap;gap:.5rem}
    .ws-links a{display:inline-block;padding:.35rem .75rem;border:1px solid var(--gray-200);border-radius:999px;color:var(--navy);text-decoration:none;font-size:.9rem}
    .ws-links a:hover{border-color:var(--navy)}
    .ws-faq-item{margin-bottom:1.25rem}
    .ws-faq-item h3{font-size:1rem;color:var(--navy);margin:0 0 0.35rem}
    .ws-faq-item p{margin:0 0 0.6rem;font-size:0.9rem;line-height:1.6;color:var(--gray-900)}
  `;
  const pairingPage = ({ title, description, canonical, h1, body, crumbs, alt = null }) => `<!DOCTYPE html>
<html lang="nl">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=5.0">
  <meta name="theme-color" content="#1e3a8a">
  <title>${escHtml(title)}</title>
  <meta name="description" content="${escHtml(description)}">
  <meta property="og:title" content="${escHtml(title)}">
  <meta property="og:description" content="${escHtml(description)}">
  <meta property="og:url" content="${canonical}">
  <meta property="og:image" content="${SITE_URL}/profile-photo.jpg">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:image" content="${SITE_URL}/profile-photo.jpg">
  <link rel="canonical" href="${canonical}">
  ${alt ? EN.altLinks(alt.nlPath, alt.enPath) : ''}
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700&display=swap" media="print" onload="this.media='all'">
  <link rel="stylesheet" href="/styles.css">
  <link rel="icon" type="image/x-icon" href="/favicon.ico">
  <style>${WS_CSS}</style>
</head>
<body>
  <header class="header"><div class="container"><div class="header-inner">
    <a href="/" class="header-logo">
      <span class="header-logo-name">de_wijnparade</span>
    </a>
    <nav class="header-nav">
      <a href="/wijnkaart">Wijnkaart</a>
      <a href="/wijnreizen">Reisgidsen</a>
      <a href="/wijn-spijs">Wijn &amp; spijs</a>
      <a href="/studiehulp/">Studiehulp</a>
    </nav>
    ${shopBtn()}${igFollowBtn()}
    ${alt ? EN.langMenu('nl', alt.nlPath, alt.enPath) : ''}
  </div></div></header>
  ${breadcrumb(crumbs)}
  <main class="main"><div class="container">
    ${h1}
    ${body}
  </div></main>
  ${igFollowCard()}
  <footer class="footer"><div class="container">
    ${footerLinksHtml()}
    <p>&copy; 2025 de_wijnparade | <a href="https://www.instagram.com/de_wijnparade/" target="_blank" rel="noopener">@de_wijnparade</a></p>
  </div></footer>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());
    gtag('config', 'G-57CJ2STYT6');
    (function() {
      var loaded = false, events = ['scroll', 'pointerdown', 'keydown', 'touchstart'];
      function loadGA() {
        if (loaded) return; loaded = true;
        var s = document.createElement('script'); s.async = true;
        s.src = 'https://www.googletagmanager.com/gtag/js?id=G-57CJ2STYT6';
        document.head.appendChild(s);
      }
      events.forEach(function(e) { window.addEventListener(e, loadGA, { once: true, passive: true }); });
      window.addEventListener('load', function() { setTimeout(loadGA, 6000); });
    })();
  </script>
</body>
</html>`;

  const STAR_GROUPS = [
    { stars: 3, heading: 'Topcombinaties' },
    { stars: 2, heading: 'Goede combinaties' },
    { stars: 1, heading: 'Ook mogelijk' },
    { stars: 0, heading: 'Andere suggesties' },
  ];
  const wineLink = name => {
    const w = wineByName.get(norm(name));
    return w ? `<a href="/eten-bij/${slugOf(w._id)}">${escHtml(name)}</a>` : `<strong>${escHtml(name)}</strong>`;
  };
  const dishLink = name => {
    const d = dishByName.get(norm(name));
    return d ? `<a href="/wijn-bij/${slugOf(d._id)}">${escHtml(name)}</a>` : `<strong>${escHtml(name)}</strong>`;
  };
  const crumbs = current => [{ name: 'Home', path: '/' }, { name: 'Wijn & spijs', path: '/wijn-spijs' }, { name: current }];
  const pairingUrls = [];

  // Adressen waar je dit gerecht met een goed glas eet (CMS-veld "locations" bij het gerecht)
  const dishLocs = d => {
    const locs = (Array.isArray(d.locations) ? d.locations : []).map(id => allLocations.find(l => l._id === String(id))).filter(Boolean);
    if (!locs.length) return '';
    return `<section class="ws-section"><h2>Wijnhotspots om ${escHtml(/mcdonald/i.test(d.dish) ? 'een Big Mac' : String(d.dish).trim().toLowerCase().replace(' / ', ' of '))} te eten met de juiste wijn</h2><ul class="ws-list">
        ${locs.map(l => `<li><a href="/locations/${l._id}">${escHtml(l.title || l.name)}</a> <span style="color:var(--gray-600);font-size:.85em">${escHtml(typeLabelsReg[l.type] || '')}${cityFromAddress(l.address) ? ` · ${escHtml(cityFromAddress(l.address))}` : ''}</span></li>`).join('\n        ')}
      </ul></section>`;
  };

  // --- /wijn-bij/<gerecht> ---
  const dishDir = path.join(__dirname, 'wijn-bij');
  if (!fs.existsSync(dishDir)) fs.mkdirSync(dishDir);
  for (const d of dishes) {
    const list = d.wines.map(w => ({ name: wineName(w), stars: parseInt(w && w.stars) || 0 })).filter(w => w.name);
    if (!list.length) continue;
    const top = list.filter(w => w.stars >= 3).map(w => w.name);
    const lead = (top.length ? top : list.map(w => w.name)).slice(0, 3);
    const leadText = lead.length > 1 ? `${lead.slice(0, -1).join(', ')} en ${lead[lead.length - 1]}` : lead[0];
    const intro = d.intro && String(d.intro).trim()
      ? String(d.intro).trim()
      : `Op zoek naar de perfecte wijn bij ${d.dish}? Dit zijn de wijnen die het best passen, van topcombinatie tot prima alternatief. Twijfel je? Kies dan voor ${leadText}.`;
    const sections = STAR_GROUPS.map(g => {
      const items = list.filter(w => w.stars === g.stars);
      if (!items.length) return '';
      return `<section class="ws-section"><h2>${g.heading}</h2><ul class="ws-list">
        ${items.map(w => `<li>${wineLink(w.name)}${w.stars ? `<span class="ws-stars" aria-label="${w.stars} van 3 sterren">${'★'.repeat(w.stars)}</span>` : ''}</li>`).join('\n        ')}
      </ul></section>`;
    }).join('\n    ');
    const others = dishes.filter(o => o._id !== d._id);
    const canonical = `${SITE_URL}/wijn-bij/${slugOf(d._id)}`;
    const customFaq = parseFaqMd(d.faq);
    const faqHtml = customFaq.length ? `<section class="ws-section"><h2>Veelgestelde vragen</h2>
      ${customFaq.map(item => `<div class="ws-faq-item"><h3>${escHtml(item.q)}</h3>${mdToHtml(item.a)}</div>`).join('')}
    </section>` : '';
    const faq = {
      '@context': 'https://schema.org', '@type': 'FAQPage',
      mainEntity: [{ '@type': 'Question', name: `Welke wijn past bij ${d.dish}?`,
        acceptedAnswer: { '@type': 'Answer', text: `${leadText} passen het best bij ${d.dish}. Ook goed: ${list.filter(w => !lead.includes(w.name)).map(w => w.name).slice(0, 4).join(', ') || 'zie de lijst op deze pagina'}.` } },
        ...customFaq.map(item => ({ '@type': 'Question', name: item.q,
          acceptedAnswer: { '@type': 'Answer', text: stripTagsForSchema(mdToHtml(item.a)) } }))]
    };
    const seoTitleBase = d.seo_title ? String(d.seo_title).trim() : `Welke wijn bij ${d.dish}? Wijntips`;
    const title = /de_wijnparade/i.test(seoTitleBase) ? seoTitleBase : `${seoTitleBase} | de_wijnparade`;
    const description = d.meta_description ? String(d.meta_description).trim()
      : `Welke wijn drink je bij ${d.dish}? Onze topkeuzes: ${leadText}. Plus goede alternatieven, met sterren per combinatie.`.substring(0, 160);
    const html = pairingPage({
      alt: enDishPath(d) && { nlPath: `/wijn-bij/${slugOf(d._id)}`, enPath: enDishPath(d) },
      title,
      description,
      canonical,
      crumbs: crumbs(d.dish),
      h1: `<h1 class="ws-h1">Welke wijn bij ${escHtml(d.dish)}?</h1>`,
      body: `<p class="ws-intro">${escHtml(intro)}</p>
    ${sections}
    ${faqHtml}
    ${dishLocs(d)}
    <section class="ws-section"><h2>Meer wijn-spijscombinaties</h2><div class="ws-links">
      ${others.map(o => `<a href="/wijn-bij/${slugOf(o._id)}">Wijn bij ${escHtml(o.dish)}</a>`).join('\n      ')}
    </div></section>
    <script type="application/ld+json">${JSON.stringify(faq).replace(/</g, '\\u003c')}</script>`
    });
    fs.writeFileSync(path.join(dishDir, `${slugOf(d._id)}.html`), html);
    pairingUrls.push(canonical);
    const dishLastmod = gitDate(`content/dishes-pairing/${d._id}.md`);
    setLastmodUrl(canonical, dishLastmod);
    if (enDishPath(d)) setLastmodUrl(SITE_URL + enDishPath(d), dishLastmod);
  }

  // --- /eten-bij/<wijn> ---
  const wineDir = path.join(__dirname, 'eten-bij');
  if (!fs.existsSync(wineDir)) fs.mkdirSync(wineDir);
  for (const w of wines) {
    const own = w.dishes.map(dishName).filter(Boolean);
    // Gerechten waarbij deze wijn in de gerechtenlijst staat (omgekeerde koppeling)
    const reverse = dishes.filter(d => d.wines.some(x => norm(wineName(x)) === norm(w.wine)))
      .map(d => ({ dish: d.dish, stars: parseInt((d.wines.find(x => norm(wineName(x)) === norm(w.wine)) || {}).stars) || 0 }))
      .filter(r => !own.some(o => norm(o) === norm(r.dish)))
      .sort((a, b) => b.stars - a.stars);
    if (!own.length && !reverse.length) continue;
    const lead = (own.length ? own : reverse.map(r => r.dish)).slice(0, 3);
    const leadText = lead.length > 1 ? `${lead.slice(0, -1).join(', ')} en ${lead[lead.length - 1]}` : lead[0];
    const intro = w.intro && String(w.intro).trim()
      ? String(w.intro).trim()
      : `Wat eet je bij ${w.wine}? Deze gerechten passen er goed bij, zoals ${leadText}. Handig voor als je al een fles ${w.wine} in huis hebt en nog moet bedenken wat je gaat koken.`;
    const otherWines = wines.filter(o => o._id !== w._id);
    const canonical = `${SITE_URL}/eten-bij/${slugOf(w._id)}`;
    const html = pairingPage({
      alt: enWinePath(w) && { nlPath: `/eten-bij/${slugOf(w._id)}`, enPath: enWinePath(w) },
      title: `Wat eet je bij ${w.wine}? Gerechten bij ${w.wine} | de_wijnparade`,
      description: `Welk eten past bij ${w.wine}? Bijvoorbeeld ${leadText}. Bekijk alle gerechten die goed combineren met ${w.wine}.`.substring(0, 160),
      canonical,
      crumbs: crumbs(w.wine),
      h1: `<h1 class="ws-h1">Wat eet je bij ${escHtml(w.wine)}?</h1>`,
      body: `<p class="ws-intro">${escHtml(intro)}</p>
    ${own.length ? `<section class="ws-section"><h2>Gerechten bij ${escHtml(w.wine)}</h2><ul class="ws-list">
      ${own.map(n => `<li>${dishLink(n)}</li>`).join('\n      ')}
    </ul></section>` : ''}
    ${reverse.length ? `<section class="ws-section"><h2>${own.length ? 'Ook een aanrader bij' : `Gerechten bij ${escHtml(w.wine)}`}</h2><ul class="ws-list">
      ${reverse.map(r => `<li>${dishLink(r.dish)}${r.stars ? `<span class="ws-stars" aria-label="${r.stars} van 3 sterren">${'★'.repeat(r.stars)}</span>` : ''}</li>`).join('\n      ')}
    </ul></section>` : ''}
    <section class="ws-section"><h2>Andere wijnen</h2><div class="ws-links">
      ${otherWines.map(o => `<a href="/eten-bij/${slugOf(o._id)}">Eten bij ${escHtml(o.wine)}</a>`).join('\n      ')}
    </div></section>`
    });
    fs.writeFileSync(path.join(wineDir, `${slugOf(w._id)}.html`), html);
    pairingUrls.push(canonical);
    const reverseDishIds = dishes.filter(d => d.wines.some(x => norm(wineName(x)) === norm(w.wine))).map(d => d._id);
    const wineLastmod = gitDate(`content/wines-pairing/${w._id}.md`, ...reverseDishIds.map(id => `content/dishes-pairing/${id}.md`));
    setLastmodUrl(canonical, wineLastmod);
    if (enWinePath(w)) setLastmodUrl(SITE_URL + enWinePath(w), wineLastmod);
  }

  // --- /wijn-spijs overzicht ---
  const overviewUrl = `${SITE_URL}/wijn-spijs`;
  const overview = pairingPage({
    alt: { nlPath: '/wijn-spijs', enPath: '/en/wine-pairing' },
    title: 'Wijn-spijscombinaties: welke wijn bij welk gerecht? | de_wijnparade',
    description: `Welke wijn drink je bij asperges, kaas of wild? En wat eet je bij een Riesling of Barolo? Wijn-spijstips voor ${dishes.length} gerechten en ${wines.length} wijnen.`.substring(0, 160),
    canonical: overviewUrl,
    crumbs: [{ name: 'Home', path: '/' }, { name: 'Wijn & spijs' }],
    h1: `<h1 class="ws-h1">Welke wijn bij welk gerecht?</h1>`,
    body: `<p class="ws-intro">De juiste wijn maakt een gerecht nog beter, en andersom. Kies hieronder je gerecht en ontdek welke wijnen er het best bij passen. Heb je al een fles in huis? Kies dan je wijn en zie welke gerechten erbij passen.</p>
    <section class="ws-section"><h2>Welke wijn bij…</h2><div class="ws-links">
      ${dishes.filter(d => d.wines.length).map(d => `<a href="/wijn-bij/${slugOf(d._id)}">${escHtml(d.dish)}</a>`).join('\n      ')}
    </div></section>
    <section class="ws-section"><h2>Wat eet je bij…</h2><div class="ws-links">
      ${wines.map(w => `<a href="/eten-bij/${slugOf(w._id)}">${escHtml(w.wine)}</a>`).join('\n      ')}
    </div></section>`
  });
  fs.writeFileSync(path.join(__dirname, 'wijn-spijs.html'), overview);
  pairingUrls.unshift(overviewUrl);
  setLastmodUrl(overviewUrl, (() => {
    const a = gitDateDir('content/dishes-pairing/'), b = gitDateDir('content/wines-pairing/');
    return [a, b].filter(Boolean).sort().pop() || null;
  })());


  // ============================================================
  // ENGELSE WIJN-SPIJSPAGINA'S
  //   /en/wine-pairing          overzicht
  //   /en/wine-with/<gerecht>   "What wine goes with ...?"
  //   /en/food-with/<wijn>      "What to eat with ...?"
  // ============================================================
  {
    const enDishes = dishes.filter(d => enDishPath(d));
    const enWines = wines.filter(w => enWinePath(w));
    const ucFirst = t => t.charAt(0).toUpperCase() + t.slice(1);
    const andList = a => a.length > 1 ? `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}` : (a[0] || '');
    const missing = new Set();
    // Naam in een lijst: eigen Engelse vertaling, anders die van de gekoppelde pagina, anders de Nederlandse naam (met waarschuwing)
    const wineEn = item => {
      const name = wineName(item);
      const file = wineByName.get(norm(name));
      const en = (item && item.name_en) || (file && file.wine_en);
      if (!en && /[a-z]/i.test(name) && /\b(wit|rood|droog|zoet|zonder|mousserende?)\b/i.test(name)) missing.add(`wijn "${name}"`);
      return { en: String(en || name).trim(), file };
    };
    const dishEn = item => {
      const name = dishName(item);
      const file = dishByName.get(norm(name));
      const en = (item && item.dish_en) || (file && file.dish_en && ucFirst(String(file.dish_en)));
      if (!en) missing.add(`gerecht "${name}"`);
      return { en: String(en || name).trim(), file };
    };
    const wineLinkEn = item => {
      const { en, file } = wineEn(item);
      return file && enWinePath(file) ? `<a href="${enWinePath(file)}">${escHtml(en)}</a>` : `<strong>${escHtml(en)}</strong>`;
    };
    const dishLinkEn = (label, file) => file && enDishPath(file)
      ? `<a href="${enDishPath(file)}">${escHtml(label)}</a>` : `<strong>${escHtml(label)}</strong>`;
    const STAR_GROUPS_EN = ['Other suggestions', 'Also works', 'Good pairings', 'Top pairings'];
    const crumbsEn = current => [{ name: 'Home', path: '/en/' }, { name: 'Food & wine', path: '/en/wine-pairing' }, { name: current }];
    const pageEn = ({ title, description, enPath, nlPath, crumbs, h1, body }) => EN.enPage({
      title, description, enPath, nlPath, crumbs,
      extraHead: `<style>${WS_CSS}</style>`,
      body: `<main class="main"><div class="container">
    <h1 class="ws-h1">${escHtml(h1)}</h1>
    ${body}
  </div></main>`,
    });
    const enUrlsWs = [];

    for (const d of enDishes) {
      const list = d.wines.map(w => ({ item: w, en: wineEn(w).en, stars: parseInt(w && w.stars) || 0 })).filter(w => wineName(w.item));
      if (!list.length) continue;
      const dish = String(d.dish_en).trim();
      const top = list.filter(w => w.stars >= 3).map(w => w.en);
      const lead = (top.length ? top : list.map(w => w.en)).slice(0, 3);
      const intro = String(d.intro_en || '').trim() ||
        `Looking for the perfect wine with ${dish}? These are the wines that work best, from top pairing to good alternative. In doubt? Go for ${andList(lead)}.`;
      const sections = [3, 2, 1, 0].map(n => {
        const items = list.filter(w => w.stars === n);
        if (!items.length) return '';
        return `<section class="ws-section"><h2>${STAR_GROUPS_EN[n]}</h2><ul class="ws-list">
        ${items.map(w => `<li>${wineLinkEn(w.item)}${w.stars ? `<span class="ws-stars" aria-label="${w.stars} out of 3 stars">${'★'.repeat(w.stars)}</span>` : ''}</li>`).join('\n        ')}
      </ul></section>`;
      }).join('\n    ');
      const locs = (Array.isArray(d.locations) ? d.locations : []).map(id => allLocations.find(l => l._id === String(id))).filter(Boolean);
      const locSection = locs.length ? `<section class="ws-section"><h2>Wine hotspots to eat ${escHtml(dish)} with the right wine</h2><ul class="ws-list">
        ${locs.map(l => `<li><a href="${l.description_en ? `/en/locations/${l._id}` : `/locations/${l._id}`}">${escHtml(l.title || l.name)}</a>${cityFromAddress(l.address) ? ` <span style="color:var(--gray-600);font-size:.85em">${escHtml(cityFromAddress(l.address))}</span>` : ''}</li>`).join('\n        ')}
      </ul></section>` : '';
      const customFaqEn = parseFaqMd(d.faq_en);
      const faqHtmlEn = customFaqEn.length ? `<section class="ws-section"><h2>Frequently asked questions</h2>
      ${customFaqEn.map(item => `<div class="ws-faq-item"><h3>${escHtml(item.q)}</h3>${mdToHtml(item.a)}</div>`).join('')}
    </section>` : '';
      const faq = { '@context': 'https://schema.org', '@type': 'FAQPage',
        mainEntity: [{ '@type': 'Question', name: `What wine goes with ${dish}?`,
          acceptedAnswer: { '@type': 'Answer', text: `${andList(lead)} go best with ${dish}.${list.length > lead.length ? ` Also good: ${list.filter(w => !lead.includes(w.en)).map(w => w.en).slice(0, 4).join(', ')}.` : ''}` } },
          ...customFaqEn.map(item => ({ '@type': 'Question', name: item.q,
            acceptedAnswer: { '@type': 'Answer', text: stripTagsForSchema(mdToHtml(item.a)) } }))] };
      const seoTitleBaseEn = d.seo_title_en ? String(d.seo_title_en).trim() : `What wine goes with ${dish}? Wine pairing tips`;
      const titleEn = /de_wijnparade/i.test(seoTitleBaseEn) ? seoTitleBaseEn : `${seoTitleBaseEn} | de_wijnparade`;
      const descriptionEn = d.meta_description_en ? String(d.meta_description_en).trim()
        : `Which wine to drink with ${dish}? Our top picks: ${andList(lead)}. Plus good alternatives, with stars for each pairing.`.substring(0, 160);
      pageEnWrite(enDishPath(d), pageEn({
        title: titleEn,
        description: descriptionEn,
        enPath: enDishPath(d), nlPath: `/wijn-bij/${slugOf(d._id)}`, crumbs: crumbsEn(ucFirst(dish)),
        h1: `What wine goes with ${dish}?`,
        body: `<p class="ws-intro">${escHtml(intro)}</p>
    ${sections}
    ${faqHtmlEn}
    ${locSection}
    <section class="ws-section"><h2>More food and wine pairings</h2><div class="ws-links">
      ${enDishes.filter(o => o !== d).map(o => `<a href="${enDishPath(o)}">Wine with ${escHtml(String(o.dish_en).trim())}</a>`).join('\n      ')}
    </div></section>
    <script type="application/ld+json">${JSON.stringify(faq).replace(/</g, '\\u003c')}</script>`,
      }));
    }

    for (const w of enWines) {
      const wine = String(w.wine_en).trim();
      const own = w.dishes.map(x => ({ name: dishName(x), ...dishEn(x) })).filter(x => x.name);
      const reverse = dishes.filter(d => d.wines.some(x => norm(wineName(x)) === norm(w.wine)))
        .filter(d => !own.some(o => norm(o.name) === norm(d.dish)))
        .map(d => ({ file: d, en: d.dish_en ? ucFirst(String(d.dish_en).trim()) : d.dish,
          stars: parseInt((d.wines.find(x => norm(wineName(x)) === norm(w.wine)) || {}).stars) || 0 }))
        .sort((a, b) => b.stars - a.stars);
      if (!own.length && !reverse.length) continue;
      const lead = (own.length ? own : reverse).map(x => /^(Asian|Mexican|BBQ|Brussels)\b/.test(x.en) ? x.en : x.en.charAt(0).toLowerCase() + x.en.slice(1)).slice(0, 3);
      const intro = String(w.intro_en || '').trim() ||
        `What to eat with ${wine}? These dishes go well with it, such as ${andList(lead)}. Handy if you already have a bottle of ${wine} at home and still need to decide what to cook.`;
      pageEnWrite(enWinePath(w), pageEn({
        title: `What to eat with ${wine}? Food pairings for ${wine} | de_wijnparade`,
        description: `Which food goes with ${wine}? For example ${andList(lead)}. See all the dishes that pair well with ${wine}.`.substring(0, 160),
        enPath: enWinePath(w), nlPath: `/eten-bij/${slugOf(w._id)}`, crumbs: crumbsEn(wine),
        h1: `What to eat with ${wine}?`,
        body: `<p class="ws-intro">${escHtml(intro)}</p>
    ${own.length ? `<section class="ws-section"><h2>Dishes with ${escHtml(wine)}</h2><ul class="ws-list">
      ${own.map(x => `<li>${dishLinkEn(x.en, x.file)}</li>`).join('\n      ')}
    </ul></section>` : ''}
    ${reverse.length ? `<section class="ws-section"><h2>${own.length ? 'Also recommended with' : `Dishes with ${escHtml(wine)}`}</h2><ul class="ws-list">
      ${reverse.map(r => `<li>${dishLinkEn(r.en, r.file)}${r.stars ? `<span class="ws-stars" aria-label="${r.stars} out of 3 stars">${'★'.repeat(r.stars)}</span>` : ''}</li>`).join('\n      ')}
    </ul></section>` : ''}
    <section class="ws-section"><h2>Other wines</h2><div class="ws-links">
      ${enWines.filter(o => o !== w).map(o => `<a href="${enWinePath(o)}">Food with ${escHtml(String(o.wine_en).trim())}</a>`).join('\n      ')}
    </div></section>`,
      }));
    }

    pageEnWrite('/en/wine-pairing', pageEn({
      title: 'Food and wine pairing: which wine with which dish? | de_wijnparade',
      description: `Which wine to drink with asparagus, cheese or game? And what to eat with a Riesling or Barolo? Pairing tips for ${enDishes.length} dishes and ${enWines.length} wines.`.substring(0, 160),
      enPath: '/en/wine-pairing', nlPath: '/wijn-spijs', crumbs: [{ name: 'Home', path: '/en/' }, { name: 'Food & wine' }],
      h1: 'Which wine with which dish?',
      body: `<p class="ws-intro">The right wine makes a dish even better, and the other way round. Choose your dish below and find out which wines go best with it. Already have a bottle at home? Then choose your wine and see which dishes go with it.</p>
    <section class="ws-section"><h2>Which wine with…</h2><div class="ws-links">
      ${enDishes.filter(d => d.wines.length).map(d => `<a href="${enDishPath(d)}">${escHtml(ucFirst(String(d.dish_en).trim()))}</a>`).join('\n      ')}
    </div></section>
    <section class="ws-section"><h2>What to eat with…</h2><div class="ws-links">
      ${enWines.map(w => `<a href="${enWinePath(w)}">${escHtml(String(w.wine_en).trim())}</a>`).join('\n      ')}
    </div></section>`,
    }));

    function pageEnWrite(enPath, html) {
      const file = path.join(__dirname, `${enPath.replace(/^\//, '')}.html`);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, html);
      enUrlsWs.push(`${SITE_URL}${enPath}`);
    }
    setLastmodUrl(`${SITE_URL}/en/wine-pairing`, lastmodByUrl[overviewUrl]);
    pairingUrls.push(...enUrlsWs);
    if (missing.size) console.warn(`  ⚠️  wijn-spijs EN: geen Engelse naam voor ${[...missing].join(', ')}`);
    console.log(`  🍷 wijn-spijs EN: ${enUrlsWs.length} Engelse pagina's`);
  }

  const smPathWs = path.join(__dirname, 'sitemap.xml');
  if (fs.existsSync(smPathWs)) {
    let sm = fs.readFileSync(smPathWs, 'utf8');
    const add = pairingUrls.filter(u => !sm.includes(`<loc>${u}</loc>`))
      .map(u => { const d = lastmodByUrl[u]; return `  <url><loc>${u}</loc>${d ? `<lastmod>${d}</lastmod>` : ''}<changefreq>monthly</changefreq><priority>0.7</priority></url>`; }).join('\n');
    if (add) fs.writeFileSync(smPathWs, sm.replace('</urlset>', add + '\n</urlset>'));
  }
  console.log(`  🍷 wijn-spijs: ${pairingUrls.length} pagina's gegenereerd (overzicht, gerechten en wijnen)`);

  // --- _redirects: oude adressen permanent doorsturen (Netlify leest dit bestand naast netlify.toml) ---
  const redirectLines = [];
  const addRedirect = (from, to) => {
    for (const f of new Set([from, encodeURI(from)])) {
      if (f.includes(' ')) continue; // ongeldig in _redirects (witruimte scheidt de kolommen)
      redirectLines.push(`${f} ${to} 301`, `${f}.html ${to} 301`);
    }
  };
  for (const r of regionsIndex) addRedirect(`/regio/${r.id}`, r.url);
  // Typepagina's die TYPE_PAGE_MAX_SHARE heeft laten vervallen: oude URL naar de gids
  for (const { id, type } of droppedTypePages) {
    addRedirect(`/${TYPE_PAGES[type].nl}/${id}`, regionPath(id));
    const enPath = regionEnPathById[id];
    if (enPath) addRedirect(`/en/${TYPE_PAGES[type].en}/${enPath.split('/').pop()}`, enPath);
  }
  for (const d of dishes) if (slugOf(d._id) !== d._id) addRedirect(`/wijn-bij/${d._id}`, `/wijn-bij/${slugOf(d._id)}`);
  for (const w of wines) if (slugOf(w._id) !== w._id) addRedirect(`/eten-bij/${w._id}`, `/eten-bij/${slugOf(w._id)}`);
  // Hernoemde locaties (o.a. adressen zonder accenten): oud adres -> nieuw adres, NL en EN
  const locRenames = fs.existsSync(path.join(__dirname, 'location-redirects.json'))
    ? JSON.parse(fs.readFileSync(path.join(__dirname, 'location-redirects.json'), 'utf8')) : {};
  for (const [oldId, newId] of Object.entries(locRenames)) {
    const loc = allLocations.find(l => l._id === newId);
    if (!loc) { console.warn(`  ⚠️  location-redirects.json: locatie "${newId}" bestaat niet`); continue; }
    const hasEn = fs.existsSync(path.join(__dirname, 'en', 'locations', `${newId}.html`));
    for (const id of new Set([oldId.normalize('NFC'), oldId.normalize('NFD')])) {
      addRedirect(`/locations/${id}`, `/locations/${newId}`);
      addRedirect(`/en/locations/${id}`, hasEn ? `/en/locations/${newId}` : `/locations/${newId}`);
    }
  }
  fs.writeFileSync(path.join(__dirname, '_redirects'),
    '# Automatisch gegenereerd door build-indexes.js — niet met de hand aanpassen\n' + redirectLines.join('\n') + '\n');
  console.log(`  ↪️  _redirects: ${redirectLines.length} doorverwijzingen`);
}

// ============================================================
// HOMEPAGE: styles.css inline zetten (scheelt een render-blocking verzoek)
// ============================================================
try {
  const indexPath = path.join(__dirname, 'index.html');
  const cssLink = '<link rel="stylesheet" href="styles.css">';
  let indexHtml = fs.readFileSync(indexPath, 'utf8');
  if (indexHtml.includes(cssLink)) {
    const css = fs.readFileSync(path.join(__dirname, 'styles.css'), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\s+/g, ' ')
      .replace(/\s*([{};:,>])\s*/g, '$1')
      .trim();
    indexHtml = indexHtml.replace(cssLink, () => `<style>${css}</style>`);
    fs.writeFileSync(indexPath, indexHtml);
    console.log(`  🎨 styles.css inline gezet in index.html (${css.length} tekens)`);
  }
} catch (e) {
  console.log('  ⚠️  kon styles.css niet inline zetten:', e.message);
}

// ============================================================
// TITELS: maximaal 70 tekens (Bing en Google kappen langere titels af)
// Volgorde: met " | de_wijnparade" → zonder → kortere varianten → afkappen op een heel woord.
// ============================================================
try {
  const MAX = 70;
  const fitTitle = t => {
    const S = ' | de_wijnparade';
    const base = t.endsWith(S) ? t.slice(0, -S.length) : t;
    const tries = [base + S, base,
      base.replace(': tips voor ', ': '),
      base.replace(' wine travel guide: ', ' wine guide: ').replace(': wineries, wine bars and restaurants', ': wineries and wine bars'),
      base.replace(': tips voor ', ': ').replace(': wijnhuizen, wijnbars en restaurants', ': wijnhuizen en wijnbars'),
      base.includes(':') ? base.split(':')[0] : '',
      / – [^|]* in /.test(base) ? base.replace(/ in [^–|]+$/, '') : ''];
    for (const x of tries) if (x && x.length <= MAX) return x;
    const cut = base.slice(0, MAX - 1);
    return cut.slice(0, cut.lastIndexOf(' ')) + '…';
  };
  const unesc = s => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
  const esc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');
  let changed = 0;
  const walk = dir => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) { if (!['node_modules', 'admin', '.git', 'netlify', 'uploads', 'content'].includes(e.name)) walk(p); continue; }
      if (!e.name.endsWith('.html')) continue;
      const html = fs.readFileSync(p, 'utf8');
      const m = html.match(/<title>([\s\S]*?)<\/title>/);
      if (!m) continue;
      const old = unesc(m[1].trim());
      const neu = fitTitle(old);
      if (neu === old) continue;
      let out = html.replace(m[0], `<title>${esc(neu)}</title>`);
      out = out.replace(/(<meta property="og:title" content=")[^"]*(")/, `$1${esc(neu)}$2`);
      fs.writeFileSync(p, out);
      changed++;
    }
  };
  walk(__dirname);
  console.log(`  ✂️  titels ingekort tot max. ${MAX} tekens: ${changed} pagina's`);
} catch (e) {
  console.log('  ⚠️  kon titels niet inkorten:', e.message);
}
