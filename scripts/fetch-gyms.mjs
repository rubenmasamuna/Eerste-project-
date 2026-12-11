// Haalt alle fitnesscentra in Nederland op uit OpenStreetMap en maakt er een CSV-bestand van.
//
// Gebruik (in de projectmap):
//   node scripts/fetch-gyms.mjs
//
// Resultaat: scripts/out/gyms.csv  (die importeer je in Supabase, zie supabase/scripts/import-gyms.sql)
//
// Handig voor testen of als de server druk is:
//   node scripts/fetch-gyms.mjs --input pad/naar/overpass.json   (zet een al opgeslagen antwoord om)
//
// Data: (c) OpenStreetMap-bijdragers, ODbL-licentie. Vermeld dit in de app bij de kaart.

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const QUERY = `
[out:json][timeout:180];
area["ISO3166-1"="NL"][admin_level=2]->.nl;
nwr["leisure"="fitness_centre"](area.nl);
out center tags;
`;

const ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

const HEADER = ['osm_type', 'osm_id', 'name', 'city', 'street', 'lat', 'lon'];

/** Maakt van het antwoord van Overpass een lijst gyms. Gyms zonder naam of locatie vallen af. */
export function parseElements(elements) {
  const gyms = [];
  for (const el of elements ?? []) {
    const tags = el.tags ?? {};
    const name = (tags.name ?? '').trim();
    if (!name) continue; // zonder naam slaan we over

    // Een punt (node) heeft lat/lon; een gebouw of gebied (way/relation) heeft een "center".
    const lat = el.lat ?? el.center?.lat;
    const lon = el.lon ?? el.center?.lon;
    if (typeof lat !== 'number' || typeof lon !== 'number') continue;
    if (!['node', 'way', 'relation'].includes(el.type)) continue;

    const streetName = (tags['addr:street'] ?? '').trim();
    const houseNumber = (tags['addr:housenumber'] ?? '').trim();
    gyms.push({
      osm_type: el.type,
      osm_id: el.id,
      name,
      city: (tags['addr:city'] ?? '').trim(),
      street: [streetName, houseNumber].filter(Boolean).join(' '),
      lat,
      lon,
    });
  }
  return gyms;
}

function csvCell(value) {
  const text = String(value ?? '');
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(gyms) {
  const lines = [HEADER.join(',')];
  for (const g of gyms) lines.push(HEADER.map((key) => csvCell(g[key])).join(','));
  return lines.join('\n') + '\n';
}

async function fetchFromOverpass() {
  let lastError;
  for (const endpoint of ENDPOINTS) {
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        console.log(`Ophalen via ${new URL(endpoint).host} (poging ${attempt})...`);
        const response = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'User-Agent': 'apex-society-import/1.0',
          },
          body: new URLSearchParams({ data: QUERY }),
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return await response.json();
      } catch (error) {
        lastError = error;
        console.log(`  Mislukt: ${error.message}`);
        await new Promise((resolve) => setTimeout(resolve, 5000));
      }
    }
  }
  throw new Error(`Ophalen is niet gelukt: ${lastError?.message}`);
}

async function main() {
  const args = process.argv.slice(2);
  const inputIndex = args.indexOf('--input');
  const raw =
    inputIndex !== -1
      ? JSON.parse(await readFile(args[inputIndex + 1], 'utf8'))
      : await fetchFromOverpass();

  const gyms = parseElements(raw.elements);
  if (gyms.length === 0) throw new Error('Geen gyms gevonden. Controleer het antwoord van Overpass.');

  const outDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'out');
  await mkdir(outDir, { recursive: true });
  const outFile = path.join(outDir, 'gyms.csv');
  await writeFile(outFile, toCsv(gyms), 'utf8');

  console.log(`Klaar: ${gyms.length} gyms met een naam (van ${raw.elements.length} gevonden).`);
  console.log(`Bestand: ${outFile}`);
}

// Alleen uitvoeren als je het script start, niet als je het importeert (bijvoorbeeld in een test).
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
