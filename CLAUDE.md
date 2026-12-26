# wijnparade: werkafspraken voor Claude

Statische site over wijnadressen in Europa, met Netlify en Decap CMS. Communiceer in het **Nederlands**.

- **wijn-parade.nl:** Nederlands, merk "de_wijnparade", Instagram @de_wijnparade. De Engelse vertaling staat op `wijn-parade.nl/en/`, op hetzelfde domein (winehotspotter.com, de eerdere losse Engelse site, is per november 2026 stopgezet).

## Werkwijze met de eigenaar

- Werk op de branch die de sessie opgeeft en maak per wijziging een pull request met een Nederlandse beschrijving.
- **Voeg nooit zelf samen.** De eigenaar voegt samen en meldt dat met "pXX doorgevoerd". Zet daarna de werkbranch gelijk met main (fast-forward).
- **Inhoud** (nieuwe locaties, teksten, artikelen): laat eerst de NL- en EN-tekst en screenshots zien, en commit pas na "akkoord".
- Komt er een merge-conflict door een CMS-wijziging op main, dan voeg je main samen en neem je de wijziging van de eigenaar over. Nooit force-pushen.
- Afbeeldingen die midden in een beurt binnenkomen worden niet opgeslagen. Vraag de eigenaar ze opnieuw te sturen als los bericht.

## Inhoudsregels

- Geen prijzen in teksten.
- Geen recensies of externe bronnen noemen ("volgens Gault&Millau"), tenzij het echt bijzonder is: een Michelinster, de Michelin Sommelier Award, World's Best Vineyards.
- Neem ook geen oordelen van anderen over, ook niet parafraserend zonder bron te noemen (bijv. "gasten zijn wisselend over de service" na reviews). Alleen eigen waarneming of harde feiten (geschiedenis, druiven, aantallen, onderscheidingen).
- Onderscheidingen alleen uit de bron zelf of van de eigen site van de locatie. Zie de skill `onderscheidingen`.
- Verzin niets. Bij tegenstrijdige bronnen laat je het weg en meld je het.
- Foto's: gebruik foto's van de eigenaar of foto's die al op de site staan. Neem geen foto's over van andere websites. Zet ze om met ImageMagick: `convert in -resize '1200x>' -quality 82 uploads/<slug>.webp`.
- Nieuwe locaties: volg de skill `nieuwe-locatie`. De slug is ASCII zonder accenten.

## Techniek

- **Build:** `bash build.sh` draait `geocode-missing.js`, dan `build-quiz-from-sheet.js` (haalt de wijnquizvragen uit de Google Sheet "Wijnquiz – 150 vragen ter controle", tabblad "Wijnquiz", en zet ze in `const QZ` in `studiehulp/index.html`; alleen rijen met Live = ja, weetjes alleen met Weetje live = ja; lukt het niet, dan blijft de bestaande quiz staan), dan `build-wijnquiz.js` (maakt `wijnquiz/index.html` uit `studiehulp/index.html`; de quizvragen staan daar in `const QZ`), dan `build-own-experience.js` (haalt de sheet "Wijnparade locaties — eigen ervaring" op en zet rijen met Zelf geweest = ja in `own-experience.json`; lukt het niet, dan blijft het bestaande bestand staan), dan `build-indexes.js` (alle NL- en /en/-pagina's, incl. het blok "Eigen ervaring" op locatiepagina's waarvoor dat bestand gegevens heeft), dan `build-en-site.js` (Engelse site in `dist-en/`) en tot slot `inject-follow-bar.js` (zet de Instagram-volgbalk `/follow-bar.js` in elke pagina behalve de studiehulp en de wijnquiz).
- **Na een lokale build** wijzigt de build bestanden die in git staan. Zet die terug en ruim op:
  `git checkout -q studiehulp/index.html index.html wijnkaart.html wijnreizen.html install.html shop.html value-score.html content/locations/_index.json content/regions/_index.json && git clean -fdq && rm -rf dist-en`
  Draai nooit twee keer achter elkaar een build zonder eerst terug te zetten. Dan krijg je "EN-versie van index.html: tekst niet gevonden".
- **Front matter:** een eigen parser, dus alleen vlakke velden. `awards` moet het laatste veld zijn.
- **Netlify:** één site (wijnparade), publiceert de hoofdmap `.`. De aparte winehotspotter.com-site (die `dist-en` publiceerde) is stopgezet.
- **site-config.json**
  - `en_site`: domein, merk, Instagram, `live`, `analytics_id` (G-T6DRT0Y3PL) en `pinterest_verify`. `live` staat op `false`: de build maakt `dist-en/` nog wel aan (met noindex), maar dat wordt niet gepubliceerd en de `/en/`-pagina's op wijn-parade.nl zelf redirecten niet door naar een ander domein.
  - `nl_site.pinterest_verify`.
- **Engelse site:** zit gewoon onder `/en/` op wijn-parade.nl, als normale pagina's zonder noindex of redirect. Zet `en_site.live` niet terug op `true` tenzij er opnieuw een apart Engels domein komt.
- **Affiliate:** `affiliate.json`. Booking via `link_template` (deeplink met {url} en {sid}); Winalist via `params` (UTM-parameters achter elke `winalist_url`), met een vermelding onder de knop.
- **Coördinaten:** bij nieuwe locaties direct lat/lng invullen. Haal ze op via de eigen functie:
  `curl -s -X POST https://wijn-parade.nl/.netlify/functions/geocode -H 'Content-Type: application/json' -d '{"address":"<adres>"}'`
  Daarvoor moet de sessie op de omgeving "wijnparade" draaien, waarin wijn-parade.nl is toegestaan.
  Lukt het niet, dan vult `geocode-missing.js` ze bij de build in en zet ze in `/geocoded.txt`.
- **Artikelen:** `[[overnachten:id]]` en `[[proeverij:id]]` in een artikel worden vervangen door het overnachtings- of proeverijblok van die locatie.
- **Wijn-spijs:** `content/dishes-pairing` en `content/wines-pairing` hebben de velden `dish_en`/`wine_en`, `slug_en` en `intro_en`, plus `name_en`/`dish_en` in de lijsten.
- **Eigen ervaring:** de sheet "Wijnparade locaties — eigen ervaring" (ID `1-JxuZY8HV0Su-ptF4Oie9mcT_XhBN-mYui0a9odd7AA`, tabblad "Blad1", moet op "Iedereen met de link kan bekijken" staan) heeft per locatie de kolommen Naam, Type, Adres, Link, Zelf geweest (ja/nee), Eigen rating (0-10), Steekwoorden / eigen ervaring en Steekwoorden / eigen ervaring (EN). `build-own-experience.js` zet rijen met Zelf geweest = ja om in `own-experience.json` (niet in git); `build-indexes.js` toont dat als blok "Eigen ervaring van Hans" op de locatiepagina (NL en EN) als er voor die locatie gegevens zijn.
- **Pinterest-pins:** worden lokaal gemaakt met `node build-indexes.js && node build-en-site.js && node make-pins.js`, met uitvoer in `uploads/pins/`. Dat draait niet op Netlify.
- **Netwerk:** veel sites worden geblokkeerd door de proxy. WebSearch werkt, WebFetch vaak niet.

## Nog open (november 2026)

- Booking-affiliatelink (via CJ) instellen in `affiliate.json` zodra de eigenaar is goedgekeurd.
- Winalist: nu `dewijnparade` als UTM-parameter voor alle `winalist_url`'s.
- Winalist-locaties: de selectie van 156 wijnhuizen (minstens 50 reviews, 4,6 of hoger) is in zes groepen toegevoegd (155 nieuwe locaties; Finca Bell-lloc stond er al als Brugarol). Foto's: de hoofdfoto van de Winalist-pagina (og:image, via media.winalist.com); de eigenaar heeft daar toestemming voor van Winalist. De volledige lijst van ruim 1.200 Winalist-wijnhuizen is op dezelfde manier op te halen uit sitemap_pages.xml en de regiopagina's van winalist.com.
- Regiogids Elzas voorstellen (18 locaties, nog geen gids). Terres des Templiers (Banyuls) valt door het kaartvak in de gids Costa Brava in plaats van Languedoc-Roussillon.
- Onderscheidingen van de nieuwe Winalist-locaties: later in één keer opzoeken (skill `onderscheidingen`), niet per groep.
- Au Pont Corbeau (Straatsburg) noemt "Michelin Bib Gourmand" in de beschrijving, maar heeft geen `awards`-veld. Meenemen bij de volgende onderscheidingen-update.
