/* =========================================================
   QuillAI — application state
   A tiny observable store. Views read from it, actions update it.
   ========================================================= */

export const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20 МБ
export const ALLOWED_EXTENSIONS = ['pdf', 'docx', 'txt'];

/* Four appearance variants. Each maps to a light/dark color scheme. */
export const PALETTES = {
  day: { scheme: 'light' },
  night: { scheme: 'dark' },
  sand: { scheme: 'light' },
  graphite: { scheme: 'dark' },
};

const THEME_COLORS = {
  day: '#ffffff',
  night: '#0c1320',
  sand: '#faf5ea',
  graphite: '#161917',
};

const state = {
  route: { name: 'boot' },
  summaries: [],
  summary: null,
  file: null,
  busy: false,
  error: null,
  theme: 'light',
  palette: 'day',
  model: { status: 'unknown', text: 'Qwen2.5:3B' },
  modelChecking: false,
  historyLoaded: false,
  historyLoading: false,
  historyError: null,
  lastFileAttempt: null,
};

const listeners = new Set();

export function getState() {
  return state;
}

export function update(partial) {
  Object.assign(state, partial);
  for (const listener of listeners) listener(state);
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/* Apply an appearance variant: sets data-palette + a matching data-theme,
   and persists the choice. */
export function setPalette(palette) {
  const key = PALETTES[palette] ? palette : 'day';
  const scheme = PALETTES[key].scheme;

  state.palette = key;
  state.theme = scheme;

  const root = document.documentElement;
  root.setAttribute('data-palette', key);
  root.setAttribute('data-theme', scheme);

  const meta = document.getElementById('theme-color-meta');
  if (meta) meta.setAttribute('content', THEME_COLORS[key]);

  try {
    localStorage.setItem('quillai-palette', key);
    localStorage.setItem('quillai-theme', scheme);
  } catch (_error) {
    /* storage may be unavailable; the palette still applies for this session */
  }
}
