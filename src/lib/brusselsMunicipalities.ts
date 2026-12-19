import type { LocaleId } from './locales';

/**
 * Ceramic and the city (programme hub): the venue kinds behind the filter
 * pills, and the Brussels postcodes behind the "search by municipality" menu.
 * Shared by the Studio (cityVenue.ts) and the page (CeramicCity.astro), so a
 * kind cannot exist in one and not the other.
 */
export const CITY_VENUE_KINDS = [
  { value: 'gallery', title: 'Gallery', label: 'city.kind.gallery' },
  { value: 'institution', title: 'Institution', label: 'city.kind.institution' },
  { value: 'artist-run', title: 'Artist-run space', label: 'city.kind.artistRun' },
] as const;

type Names = { fr: string; nl: string; en?: string };

/**
 * The nineteen municipalities of the Brussels-Capital Region by postcode, in
 * French and Dutch (both official) and English where it differs. The City of
 * Brussels has four postcodes - its centre, Laeken, Neder-Over-Heembeek and
 * Haren - and they file under one municipality, as a visitor looking for
 * "Brussels" would expect.
 */
const MUNICIPALITIES: Record<string, { key: string; names: Names }> = {};
const add = (key: string, names: Names, ...codes: string[]) => {
  for (const code of codes) MUNICIPALITIES[code] = { key, names };
};
add('brussels', { fr: 'Bruxelles', nl: 'Brussel', en: 'Brussels' }, '1000', '1020', '1120', '1130');
add('schaerbeek', { fr: 'Schaerbeek', nl: 'Schaarbeek' }, '1030');
add('etterbeek', { fr: 'Etterbeek', nl: 'Etterbeek' }, '1040');
add('ixelles', { fr: 'Ixelles', nl: 'Elsene' }, '1050');
add('saint-gilles', { fr: 'Saint-Gilles', nl: 'Sint-Gillis' }, '1060');
add('anderlecht', { fr: 'Anderlecht', nl: 'Anderlecht' }, '1070');
add('molenbeek', { fr: 'Molenbeek-Saint-Jean', nl: 'Sint-Jans-Molenbeek' }, '1080');
add('koekelberg', { fr: 'Koekelberg', nl: 'Koekelberg' }, '1081');
add('berchem', { fr: 'Berchem-Sainte-Agathe', nl: 'Sint-Agatha-Berchem' }, '1082');
add('ganshoren', { fr: 'Ganshoren', nl: 'Ganshoren' }, '1083');
add('jette', { fr: 'Jette', nl: 'Jette' }, '1090');
add('evere', { fr: 'Evere', nl: 'Evere' }, '1140');
add('woluwe-saint-pierre', { fr: 'Woluwe-Saint-Pierre', nl: 'Sint-Pieters-Woluwe' }, '1150');
add('auderghem', { fr: 'Auderghem', nl: 'Oudergem' }, '1160');
add('watermael-boitsfort', { fr: 'Watermael-Boitsfort', nl: 'Watermaal-Bosvoorde' }, '1170');
add('uccle', { fr: 'Uccle', nl: 'Ukkel' }, '1180');
add('forest', { fr: 'Forest', nl: 'Vorst' }, '1190');
add('woluwe-saint-lambert', { fr: 'Woluwe-Saint-Lambert', nl: 'Sint-Lambrechts-Woluwe' }, '1200');
add('saint-josse', { fr: 'Saint-Josse-ten-Noode', nl: 'Sint-Joost-ten-Node' }, '1210');

/**
 * The municipality a postcode belongs to, named in `lang`. English uses the
 * French name, as English-language guides to Brussels do, except "Brussels"
 * itself. A postcode outside the region files under itself.
 */
export function municipality(postcode: string | null | undefined, lang: LocaleId): { key: string; name: string } | null {
  const code = String(postcode ?? '').trim();
  if (!code) return null;
  const found = MUNICIPALITIES[code];
  if (!found) return { key: code, name: code };
  const { names } = found;
  return { key: found.key, name: lang === 'nl' ? names.nl : lang === 'en' ? (names.en ?? names.fr) : names.fr };
}
