import { ALL_COUNTRIES, CONTINENTS, getContinentCount } from '../data/countryRepository';

export function buildGlobeUiMarkup(): string {
  const continentPillsHtml = CONTINENTS.map(
    (c) =>
      `<button type="button" class="globe-continent-pill ${c.id === 'all' ? 'active' : ''}" data-continent="${c.id}">` +
      `${c.labelKo} (${getContinentCount(c.id)})</button>`
  ).join('');

  return `
    <header class="globe-topbar">
      <div class="globe-brand-pill" aria-label="세계 지구본">
        <div class="globe-brand-mark">🌍</div>
        <div class="globe-brand-copy">
          <h1 class="globe-brand-title">세계 지구본</h1>
          <span class="globe-brand-sub">${ALL_COUNTRIES.length}개국 · 나라 &amp; 수도</span>
        </div>
      </div>

      <div class="globe-topbar-center">
        <div class="globe-search-wrap">
          <span class="globe-search-icon" aria-hidden="true">🔍</span>
          <input
            type="text"
            id="globe-search-input"
            class="globe-search-input"
            placeholder="나라 또는 수도 검색 (예: 한국, 서울, France)"
            autocomplete="off"
            aria-label="나라 또는 수도 검색"
          />
          <button type="button" id="globe-search-clear" class="globe-search-clear" aria-label="검색어 지우기">✕</button>
        </div>
        <div id="globe-search-results" class="globe-search-results" role="listbox"></div>
      </div>

      <div class="globe-topbar-actions">
        <button type="button" id="globe-open-hub" class="globe-hub-btn" title="기존 15종 미니게임 허브 열기">
          <span>🎮</span>
          <span class="globe-hub-btn-text">미니게임</span>
        </button>
      </div>
    </header>

    <nav class="globe-continent-bar" aria-label="대륙 필터">
      <div class="globe-continent-pills" id="globe-continent-pills">
        ${continentPillsHtml}
      </div>
    </nav>

    <aside id="globe-directory" class="globe-directory" aria-label="국가 및 수도 목록">
      <div class="globe-directory-header">
        <span class="globe-directory-title" id="globe-directory-title">전체 국가 목록</span>
        <span class="globe-directory-count" id="globe-directory-count">${ALL_COUNTRIES.length}개국</span>
      </div>
      <div class="globe-directory-list" id="globe-directory-list"></div>
    </aside>

    <section id="globe-info-card" class="globe-info-card" aria-live="polite">
      <div class="globe-card-header">
        <div class="globe-card-identity">
          <div id="globe-card-flag" class="globe-card-flag">🇰🇷</div>
          <div class="globe-card-titles">
            <h2 id="globe-card-name-ko" class="globe-card-name-ko">대한민국</h2>
            <div id="globe-card-name-en" class="globe-card-name-en">South Korea</div>
          </div>
        </div>
        <button type="button" id="globe-card-close" class="globe-card-close" aria-label="정보 카드 닫기">✕</button>
      </div>

      <div class="globe-capital-box">
        <div class="globe-capital-label">CAPITAL · 수도</div>
        <div id="globe-card-capital-ko" class="globe-capital-ko">서울</div>
        <div id="globe-card-capital-en" class="globe-capital-en">Seoul</div>
      </div>

      <div class="globe-meta-row">
        <span class="globe-meta-tag">
          <span id="globe-card-dot" class="globe-meta-dot"></span>
          <span id="globe-card-continent">아시아</span>
          <span id="globe-card-iso" style="opacity:0.65">· KR</span>
        </span>
        <span id="globe-card-coords" class="globe-meta-coords">37.57° N, 126.98° E</span>
      </div>

      <div class="globe-card-actions">
        <button type="button" id="globe-btn-focus" class="globe-card-btn">🎯 수도로 이동</button>
        <button type="button" id="globe-btn-random-card" class="globe-card-btn">🎲 랜덤 나라</button>
      </div>
    </section>

    <div id="globe-guide-pill" class="globe-guide-pill">
      지구본의 나라나 황금 수도 핀을 클릭해 정보를 확인해 보세요
    </div>

    <div class="globe-controls-dock" aria-label="지구본 제어">
      <button type="button" id="globe-btn-spin" class="globe-dock-btn active" title="자동 회전 켜기/끄기">⟳</button>
      <button type="button" id="globe-btn-random" class="globe-dock-btn" title="랜덤 나라 탐험">🎲</button>
      <button type="button" id="globe-btn-list" class="globe-dock-btn" title="나라·수도 전체 목록">☰</button>
      <button type="button" id="globe-btn-reset" class="globe-dock-btn" title="시점 초기화">⌂</button>
    </div>

    <div id="globe-pin-label" class="globe-pin-label"></div>
    <div id="globe-hover-tooltip" class="globe-hover-tooltip"></div>
  `;
}
