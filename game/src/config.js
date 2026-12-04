// Starlight Survey: every tuning number, name and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, and the world itself is a much larger star system the camera pans over.

export const VIEW = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The star system the ship explores, in world coordinates. */
export const WORLD = { width: 5200, height: 3800, starX: 2600, starY: 1900 };

/** Mission length in real seconds (12 sols of survey time). */
export const MISSION_SECONDS = 600;

export const SHIP = {
  radius: 14,
  thrust: 260,
  boostMultiplier: 1.9,
  turnSpeed: 3.4,
  maxSpeed: 340,
  damping: 0.25,
  fuelMax: 100,
  thrustBurn: 2.4,
  boostBurn: 5.2,
  hullMax: 100,
  asteroidDamage: 12,
  invulnerableSeconds: 1.2,
};

export const SCAN = { range: 300, mineRange: 90, mineSeconds: 2.0, dockRange: 110, dockSpeed: 55 };
export const STATION = { orbit: 620, radius: 34 };

/** Bodies of the Veridian Reach, in orbit order out from the star. */
export const BODIES = [
  { name: 'Cinder', kind: 'lava world', orbit: 430, size: 30, color: '#e2583e', accent: '#ffb347', resource: 'Titanium', resourceAmount: 12, value: 40, blurb: 'rivers of molten rock under a sulphur sky' },
  { name: 'Thale', kind: 'ocean world', orbit: 560, size: 38, color: '#2e86c1', accent: '#7fd4ff', resource: 'Water Ice', resourceAmount: 10, value: 40, blurb: 'one endless sea, no land at all' },
  { name: 'Vesper', kind: 'desert world', orbit: 700, size: 34, color: '#d9a441', accent: '#f5d76e', resource: 'Helium-3', resourceAmount: 12, value: 45, blurb: 'dunes that sing when the wind rises' },
  { name: 'Brume', kind: 'gas giant', orbit: 880, size: 62, color: '#b08fd6', accent: '#e8d5ff', resource: 'Helium-3', resourceAmount: 16, value: 50, blurb: 'bands of violet cloud a thousand kilometres deep' },
  { name: 'Karg', kind: 'ice world', orbit: 1050, size: 30, color: '#cfe8ef', accent: '#ffffff', resource: 'Water Ice', resourceAmount: 10, value: 45, blurb: 'glaciers over a black, buried ocean' },
  { name: 'Lumen', kind: 'crystal world', orbit: 1220, size: 28, color: '#4fd1c5', accent: '#b8fff4', resource: 'Xenocrystals', resourceAmount: 8, value: 70, blurb: 'crystal forests that hum in the dark' },
  { name: 'Ashen', kind: 'barren rock', orbit: 1400, size: 26, color: '#8d8578', accent: '#c9c2b4', resource: 'Titanium', resourceAmount: 10, value: 45, blurb: 'cratered grey, older than the star is bright' },
  { name: 'Nadir', kind: 'dark world', orbit: 1580, size: 32, color: '#5b4a8a', accent: '#9d7bff', resource: 'Alien Artifact', resourceAmount: 1, value: 120, blurb: 'something not natural sleeps beneath the dust' },
  { name: 'Solace', kind: 'garden world', orbit: 1760, size: 40, color: '#58b368', accent: '#a8e6a1', resource: 'Water Ice', resourceAmount: 12, value: 60, blurb: 'green valleys, the only rain in the Reach' },
];

export const RESOURCE_VALUE = { 'Titanium': 6, 'Water Ice': 5, 'Helium-3': 9, 'Xenocrystals': 22, 'Alien Artifact': 150 };

export const ASTEROIDS = { count: 26, beltInner: 950, beltOuter: 1300, minSize: 10, maxSize: 26 };

export const PALETTE = {
  backdrop: '#05070f',
  panel: 'rgba(10, 16, 32, 0.82)',
  panelEdge: '#2c3e5e',
  text: '#e8eef7',
  muted: '#93a3bd',
  accent: '#ffd166',
  fuel: '#4fc3f7',
  hull: '#7ee081',
  danger: '#ff6b5e',
  ship: '#e8eef7',
  star: '#ffb347',
  log: '#b8c7dd',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best survey score is kept between visits (this browser only). */
export const BEST_KEY = 'starlight-survey.best';
