import './globe.css';
import { getCountryByIso2, pickRandomCountry } from './data/countryRepository';
import { getWorldTopology } from './geo/worldTopology';
import { createGlobeScene } from './render/globeScene';
import { createGlobeView } from './ui/globeView';
import { ContinentFilter, CountryInfo, GlobeAppHandle, GlobeMountOptions } from './types';

export function mountGlobeApp(options: GlobeMountOptions): GlobeAppHandle {
  const topology = getWorldTopology();

  let selectedCountry: CountryInfo | null = null;
  let activeContinent: ContinentFilter = 'all';
  let engine: ReturnType<typeof createGlobeScene> | null = null;

  const view = createGlobeView(options.container, {
    onSelectFromUi(country) {
      engine?.selectCountry(country, true);
    },
    onClearSelection() {
      engine?.selectCountry(null, false);
    },
    onFocusSelected(country) {
      engine?.flyToCountry(country);
    },
    onPickRandom() {
      const random = pickRandomCountry(activeContinent, selectedCountry?.iso2);
      engine?.selectCountry(random, true);
    },
    onContinentChange(filter) {
      activeContinent = filter;
      engine?.setContinentFilter(filter);
    },
    onToggleAutoRotate() {
      if (!engine) return;
      engine.setAutoRotate(!engine.isAutoRotating());
    },
    onResetView() {
      engine?.resetView();
    },
    onOpenMiniGames() {
      options.onOpenMiniGames();
    },
  });

  engine = createGlobeScene(view.stageEl, topology, {
    onSelectCountry(country) {
      selectedCountry = country;
      view.setSelectedCountry(country);
      options.onCountryChange?.(country);
    },
    onHoverCountry(country, screenPos) {
      view.setHoverTooltip(country, screenPos);
    },
    onAutoRotateChange(enabled) {
      view.setAutoRotateActive(enabled);
    },
    onRenderTick() {
      if (selectedCountry && engine) {
        view.updateSelectedPinPosition(engine.projectCountryCapital(selectedCountry));
      } else {
        view.updateSelectedPinPosition(null);
      }
    },
  });

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && selectedCountry && !options.container.classList.contains('hidden')) {
      engine?.selectCountry(null, false);
    }
  };
  window.addEventListener('keydown', onKeyDown);

  if (options.initialCountryIso2) {
    const initial = getCountryByIso2(options.initialCountryIso2);
    if (initial) {
      engine.selectCountry(initial, true);
    }
  }

  return {
    focusCountryByIso2(iso2: string): boolean {
      const found = getCountryByIso2(iso2);
      if (!found || !engine) return false;
      engine.selectCountry(found, true);
      return true;
    },
    pause() {
      engine?.pause();
    },
    resume() {
      engine?.resume();
    },
    dispose() {
      window.removeEventListener('keydown', onKeyDown);
      engine?.dispose();
      view.dispose();
    },
  };
}
