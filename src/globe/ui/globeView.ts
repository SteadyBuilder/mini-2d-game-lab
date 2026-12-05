import {
  filterCountries,
  formatCoordinates,
  getContinentMeta,
} from '../data/countryRepository';
import { ContinentFilter, CountryInfo, ScreenProjection } from '../types';
import { buildGlobeUiMarkup } from './globeMarkup';

export interface GlobeViewCallbacks {
  onSelectFromUi: (country: CountryInfo) => void;
  onClearSelection: () => void;
  onFocusSelected: (country: CountryInfo) => void;
  onPickRandom: () => void;
  onContinentChange: (filter: ContinentFilter) => void;
  onToggleAutoRotate: () => void;
  onResetView: () => void;
  onOpenMiniGames: () => void;
}

export interface GlobeViewHandle {
  stageEl: HTMLElement;
  setSelectedCountry: (country: CountryInfo | null) => void;
  setHoverTooltip: (country: CountryInfo | null, screenPos: ScreenProjection | null) => void;
  updateSelectedPinPosition: (pos: ScreenProjection | null) => void;
  setAutoRotateActive: (enabled: boolean) => void;
  dispose: () => void;
}

function buildCountryRowButton(country: CountryInfo, className: string): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = className;

  const left = document.createElement('div');
  left.className = 'globe-row-left';

  const flag = document.createElement('span');
  flag.className = 'globe-row-flag';
  flag.textContent = country.flag;

  const names = document.createElement('div');
  names.className = 'globe-row-names';

  const ko = document.createElement('span');
  ko.className = 'globe-row-ko';
  ko.textContent = country.nameKo;

  const en = document.createElement('span');
  en.className = 'globe-row-en';
  en.textContent = country.nameEn;

  names.append(ko, en);
  left.append(flag, names);

  const cap = document.createElement('span');
  cap.className = 'globe-row-cap';
  cap.textContent = country.capitalKo;

  btn.append(left, cap);
  return btn;
}

export function createGlobeView(
  root: HTMLElement,
  callbacks: GlobeViewCallbacks
): GlobeViewHandle {
  root.innerHTML = '';

  const stageEl = document.createElement('div');
  stageEl.className = 'globe-stage';
  stageEl.id = 'globe-stage';
  root.appendChild(stageEl);

  const uiWrapper = document.createElement('div');
  uiWrapper.innerHTML = buildGlobeUiMarkup();
  while (uiWrapper.firstChild) {
    root.appendChild(uiWrapper.firstChild);
  }

  const q = <T extends HTMLElement>(sel: string) => root.querySelector(sel) as T;
  const searchInput = q<HTMLInputElement>('#globe-search-input');
  const searchKbd = q<HTMLElement>('#globe-search-kbd');
  const searchClear = q<HTMLButtonElement>('#globe-search-clear');
  const searchResults = q<HTMLElement>('#globe-search-results');
  const continentTrackEl = q<HTMLElement>('#globe-continent-pills');
  const directoryEl = q<HTMLElement>('#globe-directory');
  const directoryTitleEl = q<HTMLElement>('#globe-directory-title');
  const directoryCountEl = q<HTMLElement>('#globe-directory-count');
  const directoryListEl = q<HTMLElement>('#globe-directory-list');

  const infoCardEl = q<HTMLElement>('#globe-info-card');
  const cardFlagEl = q<HTMLElement>('#globe-card-flag');
  const cardNameKoEl = q<HTMLElement>('#globe-card-name-ko');
  const cardNameEnEl = q<HTMLElement>('#globe-card-name-en');
  const cardCapitalKoEl = q<HTMLElement>('#globe-card-capital-ko');
  const cardCapitalEnEl = q<HTMLElement>('#globe-card-capital-en');
  const cardContinentEl = q<HTMLElement>('#globe-card-continent');
  const cardIsoEl = q<HTMLElement>('#globe-card-iso');
  const cardCoordsEl = q<HTMLElement>('#globe-card-coords');

  const guidePillEl = q<HTMLElement>('#globe-guide-pill');
  const pinLabelEl = q<HTMLElement>('#globe-pin-label');
  const hoverTooltipEl = q<HTMLElement>('#globe-hover-tooltip');
  const spinBtn = q<HTMLButtonElement>('#globe-btn-spin');
  const listBtn = q<HTMLButtonElement>('#globe-btn-list');

  let activeContinent: ContinentFilter = 'all';
  let currentSelected: CountryInfo | null = null;
  let directoryOpen = false;
  let latestSearchMatches: CountryInfo[] = [];

  function renderDirectory(): void {
    const list = filterCountries('', activeContinent);
    const meta = getContinentMeta(activeContinent);
    directoryTitleEl.textContent =
      activeContinent === 'all' ? '전체 국가' : `${meta.labelKo}`;
    directoryCountEl.textContent = `${list.length}개국`;

    const frag = document.createDocumentFragment();
    for (const country of list) {
      const cls =
        currentSelected?.iso2 === country.iso2
          ? 'globe-directory-item selected'
          : 'globe-directory-item';
      const btn = buildCountryRowButton(country, cls);
      btn.addEventListener('click', () => {
        callbacks.onSelectFromUi(country);
        if (window.innerWidth <= 720) setDirectoryOpen(false);
      });
      frag.appendChild(btn);
    }
    directoryListEl.replaceChildren(frag);
  }

  function renderSearchDropdown(query: string): void {
    const trimmed = query.trim();
    const hasQuery = trimmed.length > 0;
    searchClear.classList.toggle('visible', hasQuery);
    searchKbd.classList.toggle('hidden', hasQuery);

    if (!hasQuery) {
      searchResults.classList.remove('open');
      latestSearchMatches = [];
      return;
    }

    latestSearchMatches = filterCountries(trimmed, 'all').slice(0, 25);
    if (latestSearchMatches.length === 0) {
      searchResults.innerHTML = '<div class="globe-search-empty">일치하는 나라나 수도가 없습니다.</div>';
      searchResults.classList.add('open');
      return;
    }

    const frag = document.createDocumentFragment();
    for (const country of latestSearchMatches) {
      const btn = buildCountryRowButton(country, 'globe-search-item');
      btn.addEventListener('click', () => selectFromSearch(country));
      frag.appendChild(btn);
    }
    searchResults.replaceChildren(frag);
    searchResults.classList.add('open');
  }

  function selectFromSearch(country: CountryInfo): void {
    searchInput.value = '';
    searchClear.classList.remove('visible');
    searchKbd.classList.remove('hidden');
    searchResults.classList.remove('open');
    searchInput.blur();
    callbacks.onSelectFromUi(country);
  }

  function setDirectoryOpen(open: boolean): void {
    directoryOpen = open;
    directoryEl.classList.toggle('open', open);
    listBtn.classList.toggle('active', open);
    if (open) renderDirectory();
  }

  searchInput.addEventListener('input', () => renderSearchDropdown(searchInput.value));
  searchInput.addEventListener('focus', () => {
    searchKbd.classList.add('hidden');
    if (searchInput.value.trim()) renderSearchDropdown(searchInput.value);
  });
  searchInput.addEventListener('blur', () => {
    if (!searchInput.value.trim()) searchKbd.classList.remove('hidden');
  });
  searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && latestSearchMatches.length > 0) {
      e.preventDefault();
      selectFromSearch(latestSearchMatches[0]);
    } else if (e.key === 'Escape') {
      searchResults.classList.remove('open');
      searchInput.blur();
    }
  });

  searchClear.addEventListener('click', () => {
    searchInput.value = '';
    renderSearchDropdown('');
    searchInput.focus();
  });

  const onDocumentClick = (e: MouseEvent) => {
    const target = e.target as Node | null;
    if (target && !searchResults.contains(target) && target !== searchInput) {
      searchResults.classList.remove('open');
    }
  };
  document.addEventListener('click', onDocumentClick);

  const onShortcutKey = (e: KeyboardEvent) => {
    if (root.classList.contains('hidden')) return;
    if (
      e.key === '/' &&
      document.activeElement !== searchInput &&
      !(document.activeElement instanceof HTMLInputElement) &&
      !(document.activeElement instanceof HTMLTextAreaElement)
    ) {
      e.preventDefault();
      searchInput.focus();
    }
  };
  window.addEventListener('keydown', onShortcutKey);

  continentTrackEl.querySelectorAll<HTMLButtonElement>('.globe-continent-tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      const continent = (btn.dataset.continent ?? 'all') as ContinentFilter;
      activeContinent = continent;
      continentTrackEl
        .querySelectorAll('.globe-continent-tab')
        .forEach((p) => p.classList.toggle('active', p === btn));
      callbacks.onContinentChange(continent);
      if (directoryOpen) renderDirectory();
    });
  });

  spinBtn.addEventListener('click', () => callbacks.onToggleAutoRotate());
  q('#globe-btn-random').addEventListener('click', () => callbacks.onPickRandom());
  q('#globe-btn-random-card').addEventListener('click', () => callbacks.onPickRandom());
  listBtn.addEventListener('click', () => setDirectoryOpen(!directoryOpen));
  q('#globe-btn-reset').addEventListener('click', () => callbacks.onResetView());
  q('#globe-card-close').addEventListener('click', () => callbacks.onClearSelection());
  q('#globe-open-hub').addEventListener('click', () => callbacks.onOpenMiniGames());
  q('#globe-btn-focus').addEventListener('click', () => {
    if (currentSelected) callbacks.onFocusSelected(currentSelected);
  });

  renderDirectory();

  return {
    stageEl,
    setSelectedCountry(country: CountryInfo | null) {
      currentSelected = country;
      if (!country) {
        infoCardEl.classList.remove('visible');
        guidePillEl.classList.remove('hidden');
        pinLabelEl.style.display = 'none';
        if (directoryOpen) renderDirectory();
        return;
      }

      const contMeta = getContinentMeta(country.continent);
      cardFlagEl.textContent = country.flag;
      cardNameKoEl.textContent = country.nameKo;
      cardNameEnEl.textContent = country.nameEn;
      cardCapitalKoEl.textContent = country.capitalKo;
      cardCapitalEnEl.textContent = country.capitalEn;
      cardContinentEl.textContent = contMeta.labelKo;
      cardIsoEl.textContent = country.iso2;
      cardCoordsEl.textContent = formatCoordinates(country.lat, country.lon).replace(', ', ' · ');

      pinLabelEl.textContent = '';
      const flagSpan = document.createElement('span');
      flagSpan.textContent = country.flag;
      const nameSpan = document.createElement('span');
      nameSpan.textContent = country.nameKo;
      const sepSpan = document.createElement('span');
      sepSpan.className = 'globe-pin-sep';
      sepSpan.textContent = '/';
      const capSpan = document.createElement('span');
      capSpan.className = 'globe-pin-cap';
      capSpan.textContent = country.capitalKo;
      pinLabelEl.append(flagSpan, nameSpan, sepSpan, capSpan);

      infoCardEl.classList.add('visible');
      guidePillEl.classList.add('hidden');
      if (directoryOpen) renderDirectory();
    },
    setHoverTooltip(country: CountryInfo | null, screenPos: ScreenProjection | null) {
      if (!country || !screenPos || !screenPos.visible || country.iso2 === currentSelected?.iso2) {
        hoverTooltipEl.style.display = 'none';
        return;
      }
      hoverTooltipEl.textContent = `${country.flag} ${country.nameKo} · ${country.capitalKo}`;
      hoverTooltipEl.style.display = 'inline-flex';
      hoverTooltipEl.style.transform = `translate3d(${Math.round(screenPos.x + 14)}px, ${Math.round(screenPos.y - 16)}px, 0)`;
    },
    updateSelectedPinPosition(pos: ScreenProjection | null) {
      if (!currentSelected || !pos || !pos.visible) {
        pinLabelEl.style.display = 'none';
        return;
      }
      pinLabelEl.style.display = 'inline-flex';
      pinLabelEl.style.transform = `translate3d(${Math.round(pos.x)}px, ${Math.round(pos.y - 24)}px, 0) translate(-50%, -100%)`;
    },
    setAutoRotateActive(enabled: boolean) {
      spinBtn.classList.toggle('active', enabled);
    },
    dispose() {
      document.removeEventListener('click', onDocumentClick);
      window.removeEventListener('keydown', onShortcutKey);
      root.innerHTML = '';
    },
  };
}
