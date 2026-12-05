import './styles/app.css';
import { PROJECTS } from './projects';
import { ProjectMeta } from './types';
import { getProjectIconName, iconSvg } from './ui/icons';
import { sound } from './utils/audio';
import type { CountryInfo, GlobeAppHandle } from './globe/types';

type AppViewMode = 'globe' | 'hub' | 'game';
type PhaserRunnerModule = typeof import('./phaserRunner');

const CATEGORY_LABELS: Record<ProjectMeta['category'], string> = {
  arcade: '아케이드',
  physics: '물리',
  rhythm: '리듬',
  puzzle: '퍼즐',
  sandbox: '샌드박스',
};

const DIFFICULTY_LABELS: Record<ProjectMeta['difficulty'], string> = {
  Easy: '쉬움',
  Medium: '보통',
  Hard: '어려움',
  Sandbox: '자유',
};

let activeMode: AppViewMode = 'globe';
let currentProject: ProjectMeta | null = null;
let globeApp: GlobeAppHandle | null = null;
let globeLoadingPromise: Promise<GlobeAppHandle | null> | null = null;
let phaserRunner: PhaserRunnerModule | null = null;

// ================= UI Elements =================
const globeRoot = document.getElementById('globe-root') as HTMLElement;
const hubOverlay = document.getElementById('hub-overlay') as HTMLElement;
const gameNavbar = document.getElementById('game-navbar') as HTMLElement;
const gameBottomHint = document.getElementById('game-bottom-hint') as HTMLElement;
const projectsGrid = document.getElementById('projects-grid') as HTMLElement;
const searchInput = document.getElementById('project-search') as HTMLInputElement;
const categoryFilters = document.getElementById('category-filters') as HTMLElement;

const navGameIcon = document.getElementById('nav-game-icon') as HTMLElement;
const navGameName = document.getElementById('nav-game-name') as HTMLElement;
const navGameBadge = document.getElementById('nav-game-badge') as HTMLElement;
const hintBadge = document.getElementById('hint-badge') as HTMLElement;
const hintText = document.getElementById('hint-text') as HTMLElement;
const playableCount = document.getElementById('playable-count') as HTMLElement;

let selectedCategory = 'all';
let searchQuery = '';

function hydrateShellIcons(): void {
  const setIcon = (id: string, html: string) => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = html;
  };
  setIcon('nav-back-icon', iconSvg('arrowLeft', 16));
  setIcon('btn-restart', iconSvg('rotateCcw', 16));
  setIcon('btn-fullscreen', iconSvg('maximize', 16));
  setIcon('hub-brand-icon', iconSvg('gamepad', 18));
  setIcon('hub-globe-icon', iconSvg('globe', 16));
  setIcon('hub-btn-fullscreen', iconSvg('maximize', 16));
  setIcon('hub-search-icon', iconSvg('search', 16));
}

// ================= 3D Globe Lazy Loader & Switching =================
async function ensureGlobeApp(initialCountryIso2?: string): Promise<GlobeAppHandle | null> {
  if (globeApp) return globeApp;
  if (!globeRoot) return null;
  if (globeLoadingPromise) return globeLoadingPromise;

  globeLoadingPromise = import('./globe')
    .then(({ mountGlobeApp }) => {
      globeApp = mountGlobeApp({
        container: globeRoot,
        initialCountryIso2,
        onOpenMiniGames: () => showMiniGameHub(),
        onCountryChange: (country: CountryInfo | null) => {
          if (activeMode !== 'globe') return;
          if (country) {
            history.replaceState(null, '', `#country=${country.iso2}`);
          } else if (window.location.hash.startsWith('#country=')) {
            history.replaceState(null, '', window.location.pathname);
          }
        },
      });
      return globeApp;
    })
    .catch((err) => {
      console.error('Failed to mount 3D Globe:', err);
      globeLoadingPromise = null;
      return null;
    });

  return globeLoadingPromise;
}

async function showGlobeView(initialCountryIso2?: string): Promise<void> {
  if (currentProject && phaserRunner) {
    phaserRunner.stopPhaserScene(currentProject.sceneKey);
    currentProject = null;
  }

  activeMode = 'globe';
  hubOverlay.classList.add('hidden');
  gameNavbar.classList.remove('active');
  if (gameBottomHint) gameBottomHint.style.opacity = '0';
  globeRoot.classList.remove('hidden');

  const app = await ensureGlobeApp(initialCountryIso2);
  if (app) {
    app.resume();
    if (initialCountryIso2) {
      app.focusCountryByIso2(initialCountryIso2);
    }
  }

  if (!initialCountryIso2 && window.location.hash) {
    history.replaceState(null, '', window.location.pathname);
  }
}

function showMiniGameHub(): void {
  if (currentProject && phaserRunner) {
    phaserRunner.stopPhaserScene(currentProject.sceneKey);
    currentProject = null;
  }

  activeMode = 'hub';
  globeApp?.pause();
  globeRoot.classList.add('hidden');
  hubOverlay.classList.remove('hidden');
  gameNavbar.classList.remove('active');
  if (gameBottomHint) gameBottomHint.style.opacity = '0';

  history.replaceState(null, '', '#hub');
}

// ================= Hub Card Rendering =================
function renderProjectCards(): void {
  if (!projectsGrid) return;
  projectsGrid.innerHTML = '';

  const filtered = PROJECTS.filter((proj) => {
    const matchesCategory = selectedCategory === 'all' || proj.category === selectedCategory;
    const query = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !query ||
      proj.title.toLowerCase().includes(query) ||
      proj.subtitle.toLowerCase().includes(query) ||
      proj.description.toLowerCase().includes(query) ||
      proj.tags.some((t) => t.toLowerCase().includes(query));
    return matchesCategory && matchesSearch;
  });

  if (playableCount) {
    const total = PROJECTS.filter((p) => p.status === 'ready').length;
    playableCount.textContent =
      filtered.length === total ? `${total}개 게임` : `${filtered.length} / ${total}개 게임`;
  }

  if (filtered.length === 0) {
    projectsGrid.innerHTML =
      '<div class="hub-empty">일치하는 미니게임이 없습니다. 다른 검색어나 카테고리를 선택해 보세요.</div>';
    return;
  }

  filtered.forEach((proj) => {
    const card = document.createElement('article');
    card.className = 'project-card';
    const isReady = proj.status === 'ready';
    const iconName = getProjectIconName(proj.id);

    card.innerHTML = `
      <div class="card-meta-row">
        <div class="card-meta-left">
          <span class="card-icon-box">${iconSvg(iconName, 16)}</span>
          <span>${CATEGORY_LABELS[proj.category]}</span>
        </div>
        <span class="card-difficulty">${DIFFICULTY_LABELS[proj.difficulty]}</span>
      </div>

      <div class="card-heading">
        <h2 class="card-title">${proj.title}</h2>
        <div class="card-subtitle">${proj.subtitle}</div>
      </div>

      <p class="card-desc">${proj.description}</p>

      <div class="card-controls">
        ${proj.controls
          .map(
            (c) => `
          <div class="control-row">
            <span class="control-key">${c.key}</span>
            <span class="control-action">${c.action}</span>
          </div>
        `
          )
          .join('')}
      </div>

      <div class="card-footer">
        <button type="button" class="btn-launch ${!isReady ? 'disabled' : ''}">
          ${iconSvg('play', 14)}
          <span>${isReady ? '플레이' : '준비 중'}</span>
        </button>
      </div>
    `;

    if (isReady) {
      card.addEventListener('click', () => {
        sound.playTap();
        void launchProject(proj);
      });
    }

    projectsGrid.appendChild(card);
  });
}

// ================= Phaser Game Launch & Controls =================
async function launchProject(project: ProjectMeta): Promise<void> {
  if (!project.sceneKey) return;
  currentProject = project;
  activeMode = 'game';

  globeApp?.pause();
  globeRoot.classList.add('hidden');

  if (!phaserRunner) {
    phaserRunner = await import('./phaserRunner');
  }
  phaserRunner.startPhaserScene(project.sceneKey);

  if (navGameIcon) navGameIcon.innerHTML = iconSvg(getProjectIconName(project.id), 16);
  if (navGameName) navGameName.textContent = project.title;
  if (navGameBadge) navGameBadge.textContent = CATEGORY_LABELS[project.category];

  if (hintBadge && hintText && gameBottomHint) {
    hintBadge.textContent = project.title;
    hintText.textContent = project.controls.map((c) => `${c.key}: ${c.action}`).join(' · ');
    gameBottomHint.style.opacity = '1';
  }

  hubOverlay.classList.add('hidden');
  gameNavbar.classList.add('active');
  window.location.hash = `project=${project.id}`;
}

function returnToHub(): void {
  sound.playTap();
  showMiniGameHub();
}

function restartCurrentProject(): void {
  sound.playTap();
  if (phaserRunner && currentProject) {
    phaserRunner.restartPhaserScene(currentProject.sceneKey);
  }
}

function toggleAudio(): void {
  const isMuted = sound.toggleMute();
  updateSoundButtonIcons(isMuted);
}

function updateSoundButtonIcons(isMuted: boolean): void {
  const svg = iconSvg(isMuted ? 'volumeX' : 'volume2', 16);
  document.querySelectorAll('.btn-sound-toggle').forEach((btn) => {
    btn.innerHTML = svg;
  });
}

function toggleFullscreen(): void {
  sound.playTap();
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen().catch(() => {});
  } else {
    document.exitFullscreen().catch(() => {});
  }
}

// ================= Initialization & Routing =================
window.addEventListener('load', () => {
  hydrateShellIcons();
  renderProjectCards();
  updateSoundButtonIcons(sound.isMuted);

  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      searchQuery = (e.target as HTMLInputElement).value;
      renderProjectCards();
    });
  }

  if (categoryFilters) {
    categoryFilters.querySelectorAll('.category-pill').forEach((btn) => {
      btn.addEventListener('click', () => {
        sound.playTap();
        categoryFilters.querySelectorAll('.category-pill').forEach((p) => p.classList.remove('active'));
        btn.classList.add('active');
        selectedCategory = btn.getAttribute('data-category') || 'all';
        renderProjectCards();
      });
    });
  }

  document.getElementById('btn-back-to-hub')?.addEventListener('click', returnToHub);
  document.getElementById('btn-restart')?.addEventListener('click', restartCurrentProject);
  document.getElementById('hub-btn-globe')?.addEventListener('click', () => {
    sound.playTap();
    void showGlobeView();
  });

  document.querySelectorAll('.btn-sound-toggle').forEach((btn) => {
    btn.addEventListener('click', toggleAudio);
  });

  document.getElementById('btn-fullscreen')?.addEventListener('click', toggleFullscreen);
  document.getElementById('hub-btn-fullscreen')?.addEventListener('click', toggleFullscreen);

  window.addEventListener('keydown', (e: KeyboardEvent) => {
    if (e.key === 'Escape' && activeMode === 'game' && currentProject) {
      returnToHub();
    }
  });

  const hash = window.location.hash;
  if (hash.startsWith('#project=')) {
    const projId = hash.replace('#project=', '');
    const found = PROJECTS.find((p) => p.id === projId && p.status === 'ready');
    if (found) {
      void launchProject(found);
      return;
    }
  }

  if (hash === '#hub') {
    showMiniGameHub();
    return;
  }

  const countryIso = hash.startsWith('#country=') ? hash.replace('#country=', '') : undefined;
  void showGlobeView(countryIso);
});
