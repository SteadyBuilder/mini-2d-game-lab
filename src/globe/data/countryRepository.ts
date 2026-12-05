import rawCountries from './countries.json';
import {
  ContinentFilter,
  ContinentId,
  ContinentMeta,
  CountryInfo,
  RawCountryRecord,
} from '../types';

export const CONTINENTS: readonly ContinentMeta[] = [
  { id: 'all', labelKo: '전체', labelEn: 'All', accent: '#38bdf8' },
  { id: 'asia', labelKo: '아시아', labelEn: 'Asia', accent: '#f59e0b' },
  { id: 'europe', labelKo: '유럽', labelEn: 'Europe', accent: '#60a5fa' },
  { id: 'africa', labelKo: '아프리카', labelEn: 'Africa', accent: '#34d399' },
  { id: 'north-america', labelKo: '북아메리카', labelEn: 'North America', accent: '#fb7185' },
  { id: 'south-america', labelKo: '남아메리카', labelEn: 'South America', accent: '#a3e635' },
  { id: 'oceania', labelKo: '오세아니아', labelEn: 'Oceania', accent: '#22d3ee' },
] as const;

export const CONTINENT_MAP: ReadonlyMap<ContinentFilter, ContinentMeta> = new Map(
  CONTINENTS.map((c) => [c.id, c])
);

/**
 * Converts a 2-letter ISO 3166-1 alpha-2 code (e.g. "KR") into its flag emoji ("🇰🇷").
 */
export function iso2ToFlag(iso2: string): string {
  const upper = iso2.toUpperCase();
  if (upper.length !== 2) return '🏳️';
  const offset = 0x1f1e6 - 65;
  return String.fromCodePoint(upper.charCodeAt(0) + offset, upper.charCodeAt(1) + offset);
}

const countriesList: CountryInfo[] = (rawCountries as RawCountryRecord[])
  .map((record) => ({
    ...record,
    flag: iso2ToFlag(record.iso2),
  }))
  .sort((a, b) => a.nameKo.localeCompare(b.nameKo, 'ko'));

const byIsoNumeric = new Map<string, CountryInfo>();
const byIso2 = new Map<string, CountryInfo>();
const continentCounts = new Map<ContinentFilter, number>();
continentCounts.set('all', countriesList.length);

for (const country of countriesList) {
  byIsoNumeric.set(country.isoNumeric, country);
  byIso2.set(country.iso2.toUpperCase(), country);
  continentCounts.set(country.continent, (continentCounts.get(country.continent) ?? 0) + 1);
}

export const ALL_COUNTRIES: readonly CountryInfo[] = countriesList;

export function getCountryByIsoNumeric(isoNumeric: string): CountryInfo | null {
  return byIsoNumeric.get(isoNumeric) ?? null;
}

export function getCountryByIso2(iso2: string): CountryInfo | null {
  return byIso2.get(iso2.trim().toUpperCase()) ?? null;
}

export function getContinentMeta(continent: ContinentId | ContinentFilter): ContinentMeta {
  return CONTINENT_MAP.get(continent) ?? CONTINENTS[0];
}

export function getContinentCount(filter: ContinentFilter): number {
  return continentCounts.get(filter) ?? 0;
}

export function filterCountries(query: string, continent: ContinentFilter): CountryInfo[] {
  const normalized = query.trim().toLowerCase();

  return countriesList.filter((country) => {
    if (continent !== 'all' && country.continent !== continent) {
      return false;
    }
    if (!normalized) return true;

    if (
      country.nameKo.toLowerCase().includes(normalized) ||
      country.nameEn.toLowerCase().includes(normalized) ||
      country.capitalKo.toLowerCase().includes(normalized) ||
      country.capitalEn.toLowerCase().includes(normalized) ||
      country.iso2.toLowerCase() === normalized
    ) {
      return true;
    }

    if (country.aliases) {
      return country.aliases.some((alias) => alias.toLowerCase().includes(normalized));
    }

    return false;
  });
}

export function pickRandomCountry(
  continent: ContinentFilter,
  excludeIso2?: string
): CountryInfo {
  const pool = filterCountries('', continent);
  const candidates =
    excludeIso2 && pool.length > 1
      ? pool.filter((c) => c.iso2 !== excludeIso2)
      : pool;
  const index = Math.floor(Math.random() * candidates.length);
  return candidates[index] ?? countriesList[0];
}

export function formatCoordinates(lat: number, lon: number): string {
  const latDir = lat >= 0 ? 'N' : 'S';
  const lonDir = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(2)}° ${latDir}, ${Math.abs(lon).toFixed(2)}° ${lonDir}`;
}
