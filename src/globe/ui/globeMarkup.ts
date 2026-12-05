import { iconSvg } from '../../ui/icons';
import { ALL_COUNTRIES, CONTINENTS, getContinentCount } from '../data/countryRepository';

export function buildGlobeUiMarkup(): string {
  const continentTabsHtml = CONTINENTS.map(
    (c) =>
      `<button type="button" class="globe-continent-tab ${c.id === 'all' ? 'active' : ''}" data-continent="${c.id}">` +
      `<span>${c.labelKo}</span>` +
      `<span class="globe-tab-count">${getContinentCount(c.id)}</span>` +
      `</button>`
  ).join('');

  return `
    <header class="globe-topbar">
      <div class="globe-brand" aria-label="세계 지구본">
        <span class="globe-brand-icon">${iconSvg('globe', 18)}</span>
        <div class="globe-brand-copy">
          <h1 class="globe-brand-title">세계 지구본</h1>
          <span class="globe-brand-sub">${ALL_COUNTRIES.length}개국 나라와 수도</span>
        </div>
      </div>

      <div class="globe-search-region">
        <div class="globe-search-field">
          <span class="globe-search-icon">${iconSvg('search', 16)}</span>
          <input
            type="text"
            id="globe-search-input"
            class="globe-search-input"
            placeholder="나라, 수도 검색"
            autocomplete="off"
            aria-label="나라 또는 수도 검색"
          />
          <kbd id="globe-search-kbd" class="globe-kbd" aria-hidden="true">/</kbd>
          <button type="button" id="globe-search-clear" class="globe-search-clear" aria-label="검색어 지우기">
            ${iconSvg('x', 14)}
          </button>
        </div>
        <div id="globe-search-results" class="globe-search-results" role="listbox"></div>
      </div>

      <div class="globe-topbar-actions">
        <button type="button" id="globe-open-hub" class="globe-nav-btn" title="미니게임 허브 열기">
          ${iconSvg('gamepad', 16)}
          <span class="globe-nav-btn-label">미니게임</span>
        </button>
      </div>
    </header>

    <nav class="globe-continent-bar" aria-label="대륙 필터">
      <div class="globe-continent-track" id="globe-continent-pills">
        ${continentTabsHtml}
      </div>
    </nav>

    <aside id="globe-directory" class="globe-directory" aria-label="국가 및 수도 목록">
      <div class="globe-directory-header">
        <span class="globe-directory-title" id="globe-directory-title">전체 국가</span>
        <span class="globe-directory-count" id="globe-directory-count">${ALL_COUNTRIES.length}개국</span>
      </div>
      <div class="globe-directory-list" id="globe-directory-list"></div>
    </aside>

    <section id="globe-info-card" class="globe-info-card" aria-live="polite">
      <div class="globe-card-header">
        <div class="globe-card-identity">
          <span id="globe-card-flag" class="globe-card-flag" aria-hidden="true">🇰🇷</span>
          <div class="globe-card-titles">
            <h2 id="globe-card-name-ko" class="globe-card-name-ko">대한민국</h2>
            <div id="globe-card-name-en" class="globe-card-name-en">South Korea</div>
          </div>
        </div>
        <button type="button" id="globe-card-close" class="globe-icon-btn" aria-label="정보 카드 닫기">
          ${iconSvg('x', 16)}
        </button>
      </div>

      <div class="globe-capital-block">
        <span class="globe-capital-label">수도</span>
        <div class="globe-capital-row">
          <span id="globe-card-capital-ko" class="globe-capital-ko">서울</span>
          <span id="globe-card-capital-en" class="globe-capital-en">Seoul</span>
        </div>
      </div>

      <div class="globe-meta-bar">
        <span class="globe-meta-region">
          <span id="globe-card-continent">아시아</span>
          <span id="globe-card-iso" class="globe-meta-iso">KR</span>
        </span>
        <span id="globe-card-coords" class="globe-meta-coords">37.57° N · 126.98° E</span>
      </div>

      <div class="globe-card-actions">
        <button type="button" id="globe-btn-focus" class="globe-card-btn globe-card-btn-primary">
          ${iconSvg('crosshair', 16)}
          <span>수도로 이동</span>
        </button>
        <button type="button" id="globe-btn-random-card" class="globe-card-btn">
          ${iconSvg('shuffle', 16)}
          <span>랜덤 나라</span>
        </button>
      </div>
    </section>

    <div id="globe-guide-pill" class="globe-guide-bar">
      나라나 수도 핀을 선택하면 정보를 확인할 수 있습니다.
    </div>

    <div class="globe-controls-dock" aria-label="지구본 제어">
      <button type="button" id="globe-btn-spin" class="globe-dock-btn active" title="자동 회전" aria-label="자동 회전">
        ${iconSvg('rotateCw', 16)}
      </button>
      <button type="button" id="globe-btn-random" class="globe-dock-btn" title="랜덤 나라" aria-label="랜덤 나라">
        ${iconSvg('shuffle', 16)}
      </button>
      <button type="button" id="globe-btn-list" class="globe-dock-btn" title="국가 목록" aria-label="국가 목록">
        ${iconSvg('list', 16)}
      </button>
      <button type="button" id="globe-btn-reset" class="globe-dock-btn" title="시점 초기화" aria-label="시점 초기화">
        ${iconSvg('rotateCcw', 16)}
      </button>
    </div>

    <div id="globe-pin-label" class="globe-pin-label"></div>
    <div id="globe-hover-tooltip" class="globe-hover-tooltip"></div>
  `;
}
