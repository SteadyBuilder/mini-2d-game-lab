export type ContinentId =
  | 'asia'
  | 'europe'
  | 'africa'
  | 'north-america'
  | 'south-america'
  | 'oceania';

export type ContinentFilter = 'all' | ContinentId;

export interface RawCountryRecord {
  iso2: string;
  isoNumeric: string;
  nameKo: string;
  nameEn: string;
  capitalKo: string;
  capitalEn: string;
  continent: ContinentId;
  lat: number;
  lon: number;
  aliases?: string[];
}

export interface CountryInfo extends RawCountryRecord {
  flag: string;
}

export interface ContinentMeta {
  id: ContinentFilter;
  labelKo: string;
  labelEn: string;
  accent: string;
}

export interface BoundingBox2D {
  minLon: number;
  maxLon: number;
  minLat: number;
  maxLat: number;
}

export type LonLatPoint = [number, number];

export interface GeoPolygon {
  outer: LonLatPoint[];
  holes: LonLatPoint[][];
  bbox: BoundingBox2D;
}

export interface CountryGeoFeature {
  isoNumeric: string;
  name: string;
  polygons: GeoPolygon[];
  bbox: BoundingBox2D;
}

export interface ScreenProjection {
  x: number;
  y: number;
  visible: boolean;
}

export interface GlobeSceneCallbacks {
  onSelectCountry: (country: CountryInfo | null) => void;
  onHoverCountry: (country: CountryInfo | null, screenPos: ScreenProjection | null) => void;
  onAutoRotateChange?: (enabled: boolean) => void;
  onRenderTick?: () => void;
}

export interface GlobeEngineHandle {
  selectCountry: (country: CountryInfo | null, flyTo?: boolean) => void;
  flyToCountry: (country: CountryInfo) => void;
  setContinentFilter: (filter: ContinentFilter) => void;
  setAutoRotate: (enabled: boolean) => void;
  isAutoRotating: () => boolean;
  resetView: () => void;
  projectCountryCapital: (country: CountryInfo) => ScreenProjection;
  pause: () => void;
  resume: () => void;
  dispose: () => void;
}

export interface GlobeAppHandle {
  focusCountryByIso2: (iso2: string) => boolean;
  pause: () => void;
  resume: () => void;
  dispose: () => void;
}

export interface GlobeMountOptions {
  container: HTMLElement;
  initialCountryIso2?: string;
  onOpenMiniGames: () => void;
  onCountryChange?: (country: CountryInfo | null) => void;
}
