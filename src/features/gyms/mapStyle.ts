// Welke kaartstijl (achtergrondkaart) we gebruiken.
// Standaard: OpenFreeMap (op OpenStreetMap-data), zonder account of sleutel.
// Een andere stijl, bijvoorbeeld een donkere van MapTiler, zet je in .env:
//   EXPO_PUBLIC_MAP_STYLE_URL=https://api.maptiler.com/maps/dataviz-dark/style.json?key=JOUW_SLEUTEL
export const MAP_STYLE_URL =
  process.env.EXPO_PUBLIC_MAP_STYLE_URL || 'https://tiles.openfreemap.org/styles/positron';

// Startbeeld: heel Nederland.
export const NETHERLANDS_CENTER: [number, number] = [5.3, 52.1]; // [lengtegraad, breedtegraad]
export const NETHERLANDS_ZOOM = 6.3;
