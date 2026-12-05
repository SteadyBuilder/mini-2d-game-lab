export type IconName =
  | 'globe'
  | 'search'
  | 'gamepad'
  | 'crosshair'
  | 'shuffle'
  | 'list'
  | 'rotateCw'
  | 'rotateCcw'
  | 'x'
  | 'arrowLeft'
  | 'volume2'
  | 'volumeX'
  | 'maximize'
  | 'play'
  | 'zap'
  | 'gauge'
  | 'footprints'
  | 'target'
  | 'layers'
  | 'scissors'
  | 'anchor'
  | 'aperture'
  | 'disc'
  | 'music'
  | 'circles'
  | 'eye'
  | 'shield'
  | 'orbit'
  | 'grid';

const ICON_PATHS: Record<IconName, string> = {
  globe:
    '<circle cx="12" cy="12" r="9"/><path d="M3.6 9h16.8M3.6 15h16.8"/><path d="M12 3a13.5 13.5 0 0 0 0 18a13.5 13.5 0 0 0 0-18"/>',
  search:
    '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  gamepad:
    '<rect x="3" y="6" width="18" height="12" rx="4"/><path d="M8 10v4M6 12h4M15.5 11h.01M17.5 13h.01"/>',
  crosshair:
    '<circle cx="12" cy="12" r="7"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>',
  shuffle:
    '<path d="M16 3h5v5M4 20 21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>',
  list:
    '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  rotateCw:
    '<path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/>',
  rotateCcw:
    '<path d="M3 12a9 9 0 1 0 2.64-6.36"/><path d="M3 3v6h6"/>',
  x:
    '<path d="M18 6 6 18M6 6l12 12"/>',
  arrowLeft:
    '<path d="M19 12H5M12 19l-7-7 7-7"/>',
  volume2:
    '<path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"/>',
  volumeX:
    '<path d="M11 5 6 9H3v6h3l5 4V5Z"/><path d="m22 9-6 6M16 9l6 6"/>',
  maximize:
    '<path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/>',
  play:
    '<polygon points="7 5 19 12 7 19 7 5"/>',
  zap:
    '<polygon points="13 2 4 14 12 14 11 22 20 10 12 10 13 2"/>',
  gauge:
    '<path d="M12 14l4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>',
  footprints:
    '<path d="M13 4a2 2 0 1 0 0-0.01M9 20l2-5 3 2v4M7 11l3-3 4 2 3-2"/>',
  target:
    '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
  layers:
    '<polygon points="12 3 3 8 12 13 21 8 12 3"/><path d="m3 12 9 5 9-5M3 16l9 5 9-5"/>',
  scissors:
    '<circle cx="6" cy="6" r="2.5"/><circle cx="6" cy="18" r="2.5"/><path d="M20 4 8.2 15.8M14.5 14.5 20 20M8.2 8.2 12 12"/>',
  anchor:
    '<circle cx="12" cy="5" r="2.5"/><path d="M12 7.5V21M5 12H3a9 9 0 0 0 18 0h-2"/>',
  aperture:
    '<circle cx="12" cy="12" r="9"/><path d="m14.3 8 5.7 9.9M9.7 8h11.5M7.4 12l5.7-9.9M9.7 16 4 6.1M14.3 16H2.8M16.6 12l-5.7 9.9"/>',
  disc:
    '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/>',
  music:
    '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  circles:
    '<circle cx="9" cy="14" r="5"/><circle cx="16" cy="9" r="4"/>',
  eye:
    '<path d="M2 12s3.8-6.5 10-6.5S22 12 22 12s-3.8 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="2.5"/>',
  shield:
    '<path d="M12 3 5 6v6c0 4.5 3 7.5 7 9 4-1.5 7-4.5 7-9V6l-7-3Z"/>',
  orbit:
    '<circle cx="12" cy="12" r="3"/><ellipse cx="12" cy="12" rx="9" ry="4" transform="rotate(-30 12 12)"/>',
  grid:
    '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
};

export function iconSvg(name: IconName, size = 16): string {
  return (
    `<svg class="ui-icon" width="${size}" height="${size}" viewBox="0 0 24 24" ` +
    `fill="none" stroke="currentColor" stroke-width="1.5" ` +
    `stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">` +
    `${ICON_PATHS[name]}</svg>`
  );
}

const PROJECT_ICON_MAP: Record<string, IconName> = {
  sandbox: 'zap',
  'neon-car-sandbox': 'gauge',
  'chrono-runner': 'footprints',
  'cyber-dagger': 'target',
  'neon-stack': 'layers',
  'blade-slicer': 'scissors',
  'gravity-hook': 'anchor',
  'color-shift': 'aperture',
  'pinball-neon': 'disc',
  'beat-pulse': 'music',
  'magnetic-merge': 'circles',
  'dungeon-topdown': 'eye',
  'neon-dodger': 'shield',
  'gravity-orbit': 'orbit',
  'neon-breaker': 'grid',
};

export function getProjectIconName(projectId: string): IconName {
  return PROJECT_ICON_MAP[projectId] ?? 'gamepad';
}
