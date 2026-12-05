import { PROJECTS } from './projects';
import { ProjectMeta } from './types';
import { sound } from './utils/audio';
import type { CountryInfo, GlobeAppHandle } from './globe/types';

type AppViewMode = 'globe' | 'hub' | 'game';
type PhaserRunnerModule = typeof import('./phaserRunner');

let activeMode: AppViewMode = 'globe';
let currentProject: ProjectMeta | null = null;
let globeApp: GlobeAppHandle | null = null;
let globeLoadingPromise: Promise<GlobeAppHandle | null> | null = null;
let phaserRunner: PhaserRunnerModule | null = null;
let bgParticlesRunning = false;

// ================= Background Canvas Animation (Hub only) =================
let bgRafId: number | null = null;
let bgInitialized = false;

function startBackgroundParticles(): void {
  if (bgParticlesRunning) return;
  const canvas = document.getElementById('bg-canvas') as HTMLCanvasElement | null;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  bgParticlesRunning = true;
  let width = (canvas.width = window.innerWidth);
  let height = (canvas.height = window.innerHeight);

  if (!bgInitialized) {
    bgInitialized = true;
    window.addEventListener('resize', () => {
      width = canvas.width = window.innerWidth;
      height = canvas.height = window.innerHeight;
    });
  }

  const colors = ['#00f0ff', '#ff007f', '#00ff88', '#ffe600', '#a855f7'];
  const particles = Array.from({ length: 40 }, () => ({
    x: Math.random() * width,
    y: Math.random() * height,
    r: Math.random() * 2 + 0.8,
    vx: (Math.random() - 0.5) * 0.35,
    vy: (Math.random() - 0.5) * 0.35,
    alpha: Math.random() * 0.5 + 0.2,
    color: colors[Math.floor(Math.random() * colors.length)],
  }));

  const render = () => {
    if (!bgParticlesRunning) {
      bgRafId = null;
      return;
    }
    ctx.clearRect(0, 0, width, height);
    for (const p of particles) {
      p.x += p.vx;
      p.y += p.vy;
      if (p.x < 0) p.x = width;
      if (p.x > width) p.x = 0;
      if (p.y < 0) p.y = height;
      if (p.y > height) p.y = 0;

      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    bgRafId = requestAnimationFrame(render);
  };

  render();
}

function stopBackgroundParticles(): void {
  bgParticlesRunning = false;
  if (bgRafId !== null) {
    cancelAnimationFrame(bgRafId);
    bgRafId = null;
  }
}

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
  stopBackgroundParticles();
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
  startBackgroundParticles();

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
    playableCount.textContent = `${PROJECTS.filter((p) => p.status === 'ready').length} Playable Games`;
  }

  if (filtered.length === 0) {
    projectsGrid.innerHTML = `
      <div style="grid-column: 1 / -1; text-align: center; padding: 50px 20px; color: #64748b;">
        <div style="font-size: 36px; margin-bottom: 10px;">🔍</div>
        <div style="font-size: 15px; font-weight: 600; color: #94a3b8;">일치하는 모바일 미니게임이 없습니다.</div>
        <div style="font-size: 13px; margin-top: 4px;">다른 검색어나 카테고리 탭을 선택해 보세요.</div>
      </div>
    `;
    return;
  }

  filtered.forEach((proj) => {
    const card = document.createElement('div');
    card.className = 'project-card';
    card.style.setProperty('--card-accent', proj.accentColor);
    card.style.setProperty('--card-glow', proj.accentGlow);

    const isReady = proj.status === 'ready';

    card.innerHTML = `
      <div class="card-banner">
        <div class="card-banner-pattern"></div>
        <div class="card-banner-glow" style="background: ${proj.accentColor};"></div>
        <div class="card-top-badges">
          <span class="card-badge" style="background: ${proj.badgeColor || proj.accentColor}25; color: ${proj.badgeColor || proj.accentColor}; border: 1px solid ${proj.badgeColor || proj.accentColor}50;">
            ${proj.badge || proj.category.toUpperCase()}
          </span>
          <span class="card-difficulty">DIFF: ${proj.difficulty}</span>
        </div>
        <div class="card-icon">${proj.icon}</div>
      </div>

      <div class="card-body">
        <h3 class="card-title">${proj.title}</h3>
        <div class="card-subtitle">${proj.subtitle}</div>
        <p class="card-desc">${proj.description}</p>

        <div class="card-tags">
          ${proj.tags.map((tag) => `<span class="tag-pill">#${tag}</span>`).join('')}
        </div>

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
          <button class="btn-launch ${!isReady ? 'disabled' : ''}">
            <span>${isReady ? '플레이 시작 🚀' : '준비 중 (WIP) ⏳'}</span>
          </button>
        </div>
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
  stopBackgroundParticles();

  if (!phaserRunner) {
    phaserRunner = await import('./phaserRunner');
  }
  phaserRunner.startPhaserScene(project.sceneKey);

  if (navGameIcon) navGameIcon.textContent = project.icon;
  if (navGameName) navGameName.textContent = project.title.split(':')[0].trim();
  if (navGameBadge) {
    navGameBadge.textContent = project.category.toUpperCase();
    navGameBadge.style.color = project.accentColor;
    navGameBadge.style.background = `${project.accentColor}25`;
  }

  if (hintBadge && hintText && gameBottomHint) {
    hintBadge.textContent = project.title.split(':')[0].trim();
    hintBadge.style.background = project.accentColor;
    hintBadge.style.color = '#000';
    hintText.textContent = project.controls.map((c) => `${c.key}: ${c.action}`).join('  |  ');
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
  document.querySelectorAll('.btn-sound-toggle').forEach((btn) => {
    btn.textContent = isMuted ? '🔇' : '🔊';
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

  // Route based on initial URL hash (default: 3D World Globe)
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
