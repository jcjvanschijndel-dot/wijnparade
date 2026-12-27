// Wine locations data - loaded from local content index
let wineLocations = [];
let map;
let markers = [];
let activeFilter = 'all';
let infoWindow;
let clusterer = null;
// Engelse kaart (/en/wine-map): Engelse teksten en links naar de Engelse locatiepagina's
const EN = document.documentElement.lang === 'en';

// Clusters: blauwe cirkels met het aantal locaties, in de huisstijl
const clusterRenderer = {
    render({ count, position }) {
        const size = count < 10 ? 40 : count < 50 ? 48 : 56;
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
            <circle cx="${size / 2}" cy="${size / 2}" r="${size / 2 - 3}" fill="#1e3a8a" fill-opacity="0.92" stroke="white" stroke-width="3"/>
            <text x="50%" y="50%" text-anchor="middle" dominant-baseline="central" fill="white"
                  font-family="Inter, Arial, sans-serif" font-size="${size < 48 ? 14 : 16}" font-weight="700">${count}</text>
        </svg>`;
        return new google.maps.Marker({
            position,
            icon: {
                url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(svg),
                scaledSize: new google.maps.Size(size, size),
                anchor: new google.maps.Point(size / 2, size / 2)
            },
            title: `${count} ${EN ? 'locations' : 'locaties'}`,
            zIndex: 1000 + count
        });
    }
};

function initMap() {
    const urlParams = new URLSearchParams(window.location.search);
    const paramLat = parseFloat(urlParams.get('lat'));
    const paramLng = parseFloat(urlParams.get('lng'));
    const paramZoom = parseInt(urlParams.get('zoom')) || 10;
    const hasParams = !isNaN(paramLat) && !isNaN(paramLng);

    map = new google.maps.Map(document.getElementById('map'), {
        center: hasParams ? { lat: paramLat, lng: paramLng } : { lat: 52.0, lng: 5.0 },
        zoom: hasParams ? paramZoom : 7,
        styles: [
            {
                featureType: 'poi',
                elementType: 'labels',
                stylers: [{ visibility: 'off' }]
            }
        ]
    });

    infoWindow = new google.maps.InfoWindow();
    map.addListener('click', hideSheet);

    // Clustering (werkt alleen als de clusterbibliotheek is geladen; anders losse markers)
    if (window.markerClusterer) {
        clusterer = new markerClusterer.MarkerClusterer({
            map,
            markers: [],
            renderer: clusterRenderer,
            algorithm: new markerClusterer.SuperClusterAlgorithm({ radius: 70, maxZoom: 14 })
        });
    }

    initSearch();
    loadLocationsFromCMS(hasParams);
}

function initSearch() {
    const input = document.getElementById('mapSearch');
    if (!input || !google.maps.places) return;

    const autocomplete = new google.maps.places.Autocomplete(input, {
        fields: ['geometry', 'name']
    });

    autocomplete.addListener('place_changed', () => {
        const place = autocomplete.getPlace();
        if (!place.geometry || !place.geometry.location) return;

        if (place.geometry.viewport) {
            map.fitBounds(place.geometry.viewport);
        } else {
            map.setCenter(place.geometry.location);
            map.setZoom(14);
        }
        setTimeout(() => { input.value = ''; }, 300);
    });
}

async function loadLocationsFromCMS(skipFit = false) {
    try {
        const response = await fetch('/content/locations/_index.json');
        
        if (!response.ok) {
            console.log('No locations index found');
            return;
        }
        
        const locations = await response.json();
        
        if (!locations || locations.length === 0) {
            console.log('No locations found');
            return;
        }

        for (const parsed of locations) {
            if (parsed.lat && parsed.lng) {
                wineLocations.push({
                    id: parsed._id,
                    name: parsed.title || parsed.name,
                    type: parsed.type || 'wijnbar',
                    address: parsed.address,
                    lat: parseFloat(parsed.lat),
                    lng: parseFloat(parsed.lng),
                    description: parsed.description,
                    image: parsed.image || 'https://images.unsplash.com/photo-1510812431401-41d2bd2722f3?w=400&h=300&fit=crop',
                    website: parsed.website,
                    hasEn: !!parsed.description_en,
                    stay: !!parsed.stay_type,
                    taste: !!(parsed.winalist_url && /^https:\/\/(www\.)?winalist\.com\//.test(parsed.winalist_url))
                });
            }
        }
        
        console.log(`Loaded ${wineLocations.length} locations`);
        spreadSharedPositions(wineLocations);
        
        if (wineLocations.length > 0) {
            addMarkers(wineLocations);
            if (!skipFit) fitMapToMarkers();
            openFocusedLocation();
        }
        
    } catch (error) {
        console.error('Error loading locations:', error);
    }
}

// Locaties met precies dezelfde coördinaten (bijvoorbeeld twee zaken op één adres)
// krijgen een iconpositie een paar meter uit elkaar, in een kleine cirkel rond het adres.
// Zo liggen de iconen niet over elkaar en zijn ze allebei aan te klikken.
// De opgeslagen coördinaten (lat/lng) blijven ongewijzigd.
const SHARED_OFFSET_METERS = 25;

function spreadSharedPositions(locations) {
    const groups = new Map();
    locations.forEach(l => {
        const key = `${l.lat},${l.lng}`;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(l);
    });
    groups.forEach(group => {
        if (group.length < 2) return;
        group.sort((a, b) => a.id.localeCompare(b.id));
        group.forEach((l, i) => {
            const angle = Math.PI + (2 * Math.PI * i) / group.length; // eerste links, tweede rechts
            const dLat = (SHARED_OFFSET_METERS * Math.sin(angle)) / 111320;
            const dLng = (SHARED_OFFSET_METERS * Math.cos(angle)) / (111320 * Math.cos(l.lat * Math.PI / 180));
            l.markerLat = l.lat + dLat;
            l.markerLng = l.lng + dLng;
        });
    });
}

function markerPosition(location) {
    return location.markerLat !== undefined
        ? { lat: location.markerLat, lng: location.markerLng }
        : { lat: location.lat, lng: location.lng };
}

function addMarkers(locations) {
    if (clusterer) clusterer.clearMarkers();
    markers.forEach(marker => marker.setMap(null));
    markers = [];

    locations.forEach(location => {
        if (activeFilter === 'stay' ? !location.stay
            : activeFilter === 'taste' ? !location.taste
            : (activeFilter !== 'all' && location.type !== activeFilter)) return;

        const marker = new google.maps.Marker({
            position: markerPosition(location),
            map: clusterer ? null : map,
            title: location.name,
            icon: getMarkerIcon(location.type)
        });

        marker.addListener('click', () => {
            if (isMobile()) { showSheet(location); return; }
            infoWindow.setOptions({ pixelOffset: null });
            infoWindow.setContent(createInfoWindowContent(location));
            infoWindow.open(map, marker);
        });

        markers.push(marker);
    });

    if (clusterer) clusterer.addMarkers(markers);
}

function getMarkerIcon(type) {
    const icons = { 'wijnbar': '🍾', 'wijnwinkel': '🏪', 'wijnhuis': '🏰', 'restaurant': '🍽️' };
    const emoji = icons[type] || '📍';
    
    return {
        url: `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(`
            <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40">
                <circle cx="20" cy="20" r="18" fill="#1e3a8a" stroke="white" stroke-width="3"/>
                <text x="20" y="20" text-anchor="middle" dominant-baseline="central" font-size="20">${emoji}</text>
            </svg>
        `)}`,
        scaledSize: new google.maps.Size(40, 40),
        anchor: new google.maps.Point(20, 20)
    };
}

function createInfoWindowContent(location) {
    const imgSrc = location.image || 'https://images.unsplash.com/photo-1510812431401-41d2bd2722f3?w=400&h=300&fit=crop';
    return `
        <div style="max-width: 280px; padding: 0; overflow: hidden;">
            <img src="${imgSrc}" alt="${location.name}" style="width: 100%; height: 140px; object-fit: cover; display: block;" onerror="this.src='https://images.unsplash.com/photo-1510812431401-41d2bd2722f3?w=400&h=300&fit=crop'">
            <div style="padding: 0.75rem;">
                <h3 style="font-size: 1rem; font-weight: 600; color: #1e3a8a; margin-bottom: 0.25rem;">${location.name}</h3>
                <p style="font-size: 0.8rem; color: #6b7280; margin-bottom: 0.25rem;">${getTypeLabel(location.type)}</p>
                <p style="font-size: 0.8rem; color: #4b5563; margin-bottom: 0.75rem;">📍 ${location.address}</p>
                <a href="${locationUrl(location)}" style="display: inline-block; padding: 0.4rem 0.8rem; background: #1e3a8a; color: white; text-decoration: none; border-radius: 6px; font-size: 0.85rem; font-weight: 500;">${EN ? 'Read more →' : 'Lees verder →'}</a>
            </div>
        </div>
    `;
}

function locationUrl(location) {
    return `${EN && location.hasEn ? '/en' : ''}/locations/${location.id}`;
}

// Mobiel: in plaats van de Google-popup (waarin de knop wegvalt) een kaartje onderin het scherm
const isMobile = () => window.matchMedia('(max-width: 768px)').matches;

function showSheet(location) {
    infoWindow.close();
    let sheet = document.getElementById('locSheet');
    if (!sheet) {
        sheet = document.createElement('a');
        sheet.id = 'locSheet';
        sheet.className = 'loc-sheet';
        sheet.innerHTML = '<img alt=""><div><div class="loc-sheet-name"></div><div class="loc-sheet-type"></div>' +
            '<div class="loc-sheet-addr"></div><span class="loc-sheet-btn"></span></div>' +
            `<button type="button" class="loc-sheet-close" aria-label="${EN ? 'Close' : 'Sluiten'}">×</button>`;
        sheet.querySelector('.loc-sheet-close').addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); hideSheet(); });
        sheet.querySelector('img').addEventListener('error', e => { e.target.style.visibility = 'hidden'; });
        document.body.appendChild(sheet);
    }
    sheet.href = locationUrl(location);
    const img = sheet.querySelector('img');
    img.style.visibility = location.image ? 'visible' : 'hidden';
    img.src = location.image || '';
    img.alt = location.name;
    sheet.querySelector('.loc-sheet-name').textContent = location.name;
    sheet.querySelector('.loc-sheet-type').textContent = getTypeLabel(location.type);
    sheet.querySelector('.loc-sheet-addr').textContent = location.address || '';
    sheet.querySelector('.loc-sheet-btn').textContent = EN ? 'Read more →' : 'Lees verder →';
    sheet.classList.add('open');
}

function hideSheet() {
    const sheet = document.getElementById('locSheet');
    if (sheet) sheet.classList.remove('open');
}

function getTypeLabel(type) {
    const labels = EN
        ? { 'wijnbar': '🍾 Wine bar', 'wijnwinkel': '🏪 Wine shop', 'wijnhuis': '🏰 Winery', 'restaurant': '🍽️ Restaurant' }
        : { 'wijnbar': '🍾 Wijnbar', 'wijnwinkel': '🏪 Wijnwinkel', 'wijnhuis': '🏰 Wijnhuis', 'restaurant': '🍽️ Restaurant' };
    return labels[type] || type;
}

// Komt de bezoeker via het adres op een locatiepagina (?id=...), open dan meteen de popup van die locatie
function openFocusedLocation() {
    const id = new URLSearchParams(window.location.search).get('id');
    const location = id && wineLocations.find(l => l.id === id || l.id.normalize('NFC') === id.normalize('NFC'));
    if (!location) return;
    if (isMobile()) { showSheet(location); return; }
    infoWindow.setContent(createInfoWindowContent(location));
    infoWindow.setPosition(markerPosition(location));
    infoWindow.setOptions({ pixelOffset: new google.maps.Size(0, -20) });
    infoWindow.open(map);
}

function fitMapToMarkers() {
    if (markers.length === 0) return;
    const bounds = new google.maps.LatLngBounds();
    markers.forEach(marker => bounds.extend(marker.getPosition()));
    map.fitBounds(bounds);
}

document.addEventListener('DOMContentLoaded', function() {
    document.querySelectorAll('.filter-btn').forEach(button => {
        button.addEventListener('click', function() {
            document.querySelectorAll('.filter-btn').forEach(btn => btn.classList.remove('active'));
            this.classList.add('active');
            activeFilter = this.dataset.type;
            hideSheet();
            if (wineLocations.length > 0) {
                addMarkers(wineLocations);
                if (activeFilter === 'all') fitMapToMarkers();
            }
        });
    });
});
