/* =========================================================
   QuillAI — application entry point
   Router, event delegation, actions, and wiring.
   ========================================================= */

import * as api from './api.js';
import { getState, update, subscribe, setPalette, MAX_FILE_SIZE } from './store.js';
import { renderView, icon } from './views.js';
import { DinoGame } from './dino.js';

const viewEl = document.getElementById('view');
const modelDotEl = document.getElementById('model-dot');
const modelTextEl = document.getElementById('model-text');
const modelHintEl = document.getElementById('model-hint');
const themeToggleEl = document.getElementById('theme-toggle');
const themeIconEl = document.getElementById('theme-icon');
const fileInputEl = document.getElementById('file-input');
const sidebarToggleEl = document.getElementById('sidebar-toggle');
const appShellEl = document.querySelector('.app-shell');
const toastRegionEl = document.getElementById('toast-region');

let dinoGame = null;

/* ---------- State bootstrap ---------- */

function readInitialPalette() {
  const palette = document.documentElement.getAttribute('data-palette') || 'day';
  setPalette(palette);
  update({ palette: getState().palette, theme: getState().theme });
}

/* ---------- Rendering ---------- */

function render() {
  const state = getState();
  viewEl.innerHTML = renderView(state);
  updateNav();
  updateModelChip();
  updateThemeButton();
}

function updateNav() {
  const route = getState().route.name;
  const historyNav = document.querySelector('.nav-item[data-nav="history"]');
  const settingsNav = document.querySelector('.nav-item[data-nav="settings"]');
  if (historyNav) {
    historyNav.classList.toggle('is-active', route === 'history' || route === 'summary');
  }
  if (settingsNav) {
    settingsNav.classList.toggle('is-active', route === 'settings');
  }
}

function updateModelChip() {
  const model = getState().model;
  modelDotEl.className = `status-dot status-dot--${model.status}`;
  modelTextEl.textContent = 'Qwen2.5:3B';
  if (model.status === 'ok') modelHintEl.textContent = '· локально';
  else if (model.status === 'down') modelHintEl.textContent = '· недоступна';
  else modelHintEl.textContent = '· проверка…';
}

function updateThemeButton() {
  const dark = getState().theme === 'dark';
  themeToggleEl.setAttribute('aria-label', dark ? 'Светлая тема' : 'Тёмная тема');
  themeToggleEl.setAttribute('title', dark ? 'Светлая тема' : 'Тёмная тема');
  themeIconEl.innerHTML = dark ? icon('sun') : icon('moon');
}

/* ---------- Router ---------- */

function parseRoute() {
  const hash = window.location.hash || '#/';
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean);
  if (parts[0] === 'history') return { name: 'history' };
  if (parts[0] === 'settings') return { name: 'settings' };
  if (parts[0] === 'summary' && parts[1]) {
    const id = Number(parts[1]);
    if (Number.isInteger(id)) return { name: 'summary', id };
  }
  return { name: 'home' };
}

function routeTo(name, id) {
  const targetHash = name === 'home'
    ? '#/'
    : name === 'history'
      ? '#/history'
      : name === 'settings'
        ? '#/settings'
        : `#/summary/${id}`;

  if (window.location.hash === targetHash) {
    navigate({ name, id });
  } else {
    window.location.hash = targetHash; // hashchange listener navigates
  }
  closeDrawer();
}

function navigate(route) {
  const patch = { route, error: null };
  if (route.name === 'summary') patch.summary = null;
  update(patch);

  const state = getState();
  if (state.busy) return;
  if (route.name === 'history') loadHistory();
  if (route.name === 'summary') openSummary(route.id);
}

/* ---------- Data actions ---------- */

async function loadHistory() {
  try {
    const list = await api.listSummaries();
    update({ summaries: list, historyLoaded: true });
  } catch (error) {
    console.error('[QuillAI] Не удалось загрузить историю:', error);
    update({ historyLoaded: true });
  }
}

async function openSummary(id) {
  update({ summary: null });
  try {
    const record = await api.getSummary(id);
    update({ summary: record, route: { name: 'summary', id }, error: null });
  } catch (error) {
    handleApiError(error, 'notfound');
  }
}

async function startSummarize() {
  const state = getState();
  if (!state.file || state.busy) return;
  update({ busy: true, error: null });

  // Mini-game runs strictly while the request is in flight.
  const dinoContainer = document.getElementById('dino-container');
  if (dinoContainer && !dinoGame) dinoGame = new DinoGame(dinoContainer);
  if (dinoGame) dinoGame.start();

  try {
    const record = await api.summarize(state.file);
    if (dinoGame) dinoGame.stop();
    update({
      busy: false,
      summary: record,
      route: { name: 'summary', id: record.id },
      error: null,
    });
    if (window.location.hash !== `#/summary/${record.id}`) {
      window.history.replaceState(null, '', `#/summary/${record.id}`);
    }
    loadHistory();
  } catch (error) {
    if (dinoGame) dinoGame.stop();
    handleApiError(error, 'summarize');
  }
}

async function checkModelAction() {
  update({ model: { status: 'unknown', text: 'Qwen2.5:3B' } });
  try {
    await api.checkModel();
    update({ model: { status: 'ok', text: 'Qwen2.5:3B' } });
  } catch (error) {
    console.warn('[QuillAI] Модель недоступна:', error);
    update({ model: { status: 'down', text: 'Qwen2.5:3B' } });
  }
}

async function downloadAction(id, format) {
  try {
    await api.downloadSummary(id, format);
  } catch (error) {
    console.error('[QuillAI] Ошибка скачивания:', error);
    if (error instanceof api.ApiError) toast(error.message, 'error');
    else toast('Не удалось скачать файл. Попробуйте ещё раз.', 'error');
  }
}

/* ---------- File handling & validation ---------- */

function handleFiles(fileList) {
  const file = fileList && fileList[0];
  if (!file) return;

  const name = file.name.toLowerCase();
  const allowed = name.endsWith('.pdf') || name.endsWith('.docx') || name.endsWith('.txt');

  if (!allowed) {
    showError('validation', 'Неподдерживаемый формат файла', 'Выберите документ в формате PDF, DOCX или TXT.', 'Поддерживаются PDF, DOCX и TXT.');
    return;
  }
  if (file.size === 0) {
    showError('validation', 'Файл пустой', 'Выберите документ с содержимым.', '');
    return;
  }
  if (file.size > MAX_FILE_SIZE) {
    showError('validation', 'Файл слишком большой', 'Выберите документ до 20 МБ.', '');
    return;
  }

  update({ file, error: null, route: { name: 'home' } });
}

function removeFile() {
  update({ file: null, error: null });
}

function resetToNew() {
  update({ file: null, error: null, summary: null, busy: false });
  routeTo('home');
}

/* ---------- Error mapping ---------- */

function showError(kind, title, message, hint) {
  update({ error: { kind, title, message, hint }, busy: false });
  console.debug('[QuillAI] показана ошибка:', { kind, title, message, hint });
}

function handleApiError(error, fallbackKind) {
  if (error instanceof api.ApiError) {
    console.error('[QuillAI]', error.status, error.detail);
    let kind = fallbackKind || 'summarize';
    if (error.status === 503) kind = 'model';
    else if (error.status === 404) kind = 'notfound';
    else if (error.status === 413 || error.status === 400 || error.status === 422) kind = 'summarize';
    showError(kind, kindTitle(kind), error.message, kindHint(kind));
  } else {
    console.error('[QuillAI]', error);
    showError(fallbackKind || 'summarize', 'Что-то пошло не так', 'Не удалось выполнить действие. Попробуйте ещё раз.', '');
  }
}

function kindTitle(kind) {
  switch (kind) {
    case 'model': return 'Локальная модель недоступна';
    case 'notfound': return 'Конспект не найден';
    case 'validation': return 'Не удалось загрузить файл';
    default: return 'Не удалось создать конспект';
  }
}

function kindHint(kind) {
  switch (kind) {
    case 'model': return 'Запустите Ollama (ollama run qwen2.5:3b) и попробуйте снова.';
    case 'validation': return 'Поддерживаются PDF, DOCX и TXT, размером до 20 МБ.';
    default: return '';
  }
}

/* ---------- Toast ---------- */

function toast(message, kind) {
  const el = document.createElement('div');
  el.className = `toast toast--${kind}`;
  const text = document.createElement('span');
  text.className = 'toast__text';
  text.textContent = message;
  el.appendChild(text);
  toastRegionEl.appendChild(el);
  setTimeout(() => el.remove(), 5000);
}

/* ---------- Sidebar (desktop collapse + mobile drawer) ---------- */

function isMobileNav() {
  return window.matchMedia('(max-width: 900px)').matches;
}

function syncSidebarAria() {
  if (!sidebarToggleEl) return;
  const expanded = isMobileNav()
    ? appShellEl.classList.contains('sidebar-open')
    : !appShellEl.classList.contains('sidebar-collapsed');
  sidebarToggleEl.setAttribute('aria-expanded', String(expanded));
}

/* ☰ — toggle: collapse on desktop, open drawer on mobile. */
function toggleSidebar() {
  if (isMobileNav()) {
    appShellEl.classList.toggle('sidebar-open');
  } else {
    appShellEl.classList.toggle('sidebar-collapsed');
  }
  syncSidebarAria();
}

/* ✕ / backdrop — collapse on desktop, close drawer on mobile. */
function closeSidebar() {
  if (isMobileNav()) {
    appShellEl.classList.remove('sidebar-open');
  } else {
    appShellEl.classList.add('sidebar-collapsed');
  }
  syncSidebarAria();
}

/* Only ever closes the mobile drawer (used on navigation / Escape). */
function closeDrawer() {
  appShellEl.classList.remove('sidebar-open');
  syncSidebarAria();
}

function closeDownloadMenus(except) {
  document.querySelectorAll('.dl-menu[open]').forEach((menu) => {
    if (!except || !menu.contains(except)) menu.removeAttribute('open');
  });
}

/* ---------- Theme ---------- */

function applyPalette(palette) {
  setPalette(palette);
  update({ palette: getState().palette, theme: getState().theme });
}

/* Topbar quick toggle: light palette <-> dark palette. */
function toggleTheme() {
  applyPalette(getState().theme === 'dark' ? 'day' : 'night');
}

/* ---------- Event delegation ---------- */

function handleAction(action, id, format, el) {
  switch (action) {
    case 'select-file':
      fileInputEl.click();
      break;
    case 'remove-file':
      removeFile();
      break;
    case 'start-summarize':
    case 'retry-summarize':
      startSummarize();
      break;
    case 'new-summary':
      resetToNew();
      break;
    case 'go-history':
      routeTo('history');
      break;
    case 'go-settings':
      routeTo('settings');
      break;
    case 'open-summary':
      if (id) routeTo('summary', Number(id));
      break;
    case 'download':
      if (id && format) {
        downloadAction(Number(id), format);
        const menu = el && el.closest('details.dl-menu');
        if (menu) menu.removeAttribute('open');
      }
      break;
    case 'check-model':
      checkModelAction();
      break;
    case 'toggle-theme':
      toggleTheme();
      break;
    case 'set-palette':
      if (el && el.dataset.palette) {
        applyPalette(el.dataset.palette);
      }
      break;
    case 'toggle-sidebar':
      toggleSidebar();
      break;
    case 'close-sidebar':
      closeSidebar();
      break;
    default:
      break;
  }
}

document.addEventListener('click', (event) => {
  closeDownloadMenus(event.target);

  const target = event.target.closest('[data-action]');
  if (!target) return;
  handleAction(target.dataset.action, target.dataset.id, target.dataset.format, target);
});

document.addEventListener('change', (event) => {
  if (event.target.matches('#file-input, .dropzone__input')) {
    handleFiles(event.target.files);
    event.target.value = '';
  }
});

document.addEventListener('dragover', (event) => {
  const zone = event.target.closest('[data-dropzone]');
  if (!zone) return;
  event.preventDefault();
  zone.classList.add('is-dragover');
});

document.addEventListener('dragleave', (event) => {
  const zone = event.target.closest('[data-dropzone]');
  if (!zone) return;
  zone.classList.remove('is-dragover');
});

document.addEventListener('drop', (event) => {
  const zone = event.target.closest('[data-dropzone]');
  if (!zone) return;
  event.preventDefault();
  zone.classList.remove('is-dragover');
  handleFiles(event.dataTransfer && event.dataTransfer.files);
});

window.addEventListener('hashchange', () => {
  closeDrawer();
  closeDownloadMenus();
  navigate(parseRoute());
});

window.addEventListener('resize', () => {
  if (!isMobileNav()) appShellEl.classList.remove('sidebar-open');
  syncSidebarAria();
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    closeDrawer();
    closeDownloadMenus();
  }
});

/* ---------- Boot ---------- */

function init() {
  readInitialPalette();
  update({ route: { name: 'boot' } });
  loadHistory();
  checkModelAction();
  navigate(parseRoute());
  syncSidebarAria();
}

subscribe(render);
init();
