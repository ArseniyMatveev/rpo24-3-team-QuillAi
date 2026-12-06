/* =========================================================
   QuillAI — application entry point
   Router, event delegation, actions, and wiring.
   ========================================================= */

import * as api from './api.js';
import { getState, update, subscribe, setPalette, MAX_FILE_SIZE } from './store.js';
import { renderView, icon } from './views.js';
import { DinoGame } from './dino.js';

const viewEl = document.getElementById('view');
const mainEl = document.getElementById('main');
const sidebarEl = document.getElementById('sidebar');
const liveRegionEl = document.getElementById('live-region');
const modelChipEl = document.getElementById('model-chip');
const modelDotEl = document.getElementById('model-dot');
const modelTextEl = document.getElementById('model-text');
const modelHintEl = document.getElementById('model-hint');
const themeToggleEl = document.getElementById('theme-toggle');
const themeIconEl = document.getElementById('theme-icon');
const fileInputEl = document.getElementById('file-input');
const sidebarToggleEl = document.getElementById('sidebar-toggle');
const appShellEl = document.querySelector('.app-shell');
const toastRegionEl = document.getElementById('toast-region');

const PALETTE_PAIRS = {
  day: 'night',
  night: 'day',
  sand: 'graphite',
  graphite: 'sand',
};

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'summary',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

let dinoGame = null;
let lastRouteKey = '';
let previousViewState = { busy: false, error: null, summary: null };
let lastDrawerTrigger = null;
let summaryRequestToken = 0;
let historyRequestToken = 0;
let announceTimer = 0;

/* ---------- State bootstrap ---------- */

function readInitialPalette() {
  const palette = document.documentElement.getAttribute('data-palette') || 'day';
  setPalette(palette);
  update({ palette: getState().palette, theme: getState().theme });
}

/* ---------- Rendering ---------- */

function routeKey(route) {
  return route.name === 'summary' ? `summary:${route.id}` : route.name;
}

function captureFocus() {
  const active = document.activeElement;
  if (!active || !viewEl.contains(active)) return null;

  const data = active.dataset || {};
  if (data.action) {
    return {
      action: data.action,
      id: data.id,
      format: data.format,
      palette: data.palette,
    };
  }
  if (active.tagName === 'SUMMARY') {
    const menu = active.closest('details.dl-menu');
    if (menu) return { menuId: menu.dataset.id, menuOpen: menu.open };
  }
  if (active.matches('.page__title, .state__title, .processing__title, .boot-state__title')) {
    return { title: true };
  }
  if (active.id) return { id: active.id };
  return null;
}

function restoreFocus(descriptor) {
  if (!descriptor) return;

  if (descriptor.title) {
    focusViewTitle(viewEl.querySelector('h1'));
    return;
  }

  let target = null;
  if (descriptor.menuId) {
    const menu = viewEl.querySelector(`details.dl-menu[data-id="${CSS.escape(descriptor.menuId)}"]`);
    if (menu) {
      if (descriptor.menuOpen) menu.open = true;
      target = menu.querySelector('summary');
    }
  } else if (descriptor.action) {
    target = Array.from(viewEl.querySelectorAll('[data-action]')).find((el) => (
      el.dataset.action === descriptor.action
      && el.dataset.id === descriptor.id
      && el.dataset.format === descriptor.format
      && el.dataset.palette === descriptor.palette
    ));
  } else if (descriptor.id) {
    target = viewEl.querySelector(`#${CSS.escape(descriptor.id)}`);
  }

  if (target && !target.disabled) target.focus({ preventScroll: true });
}

function focusViewTitle(title) {
  if (title) {
    title.setAttribute('tabindex', '-1');
    title.focus({ preventScroll: true });
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  } else if (mainEl) {
    mainEl.focus({ preventScroll: true });
  }
}

function announce(text) {
  if (!liveRegionEl || !text) return;
  window.clearTimeout(announceTimer);
  liveRegionEl.textContent = '';
  announceTimer = window.setTimeout(() => {
    liveRegionEl.textContent = text;
  }, 40);
}

function render() {
  const state = getState();
  const focusDescriptor = captureFocus();
  const nextRouteKey = routeKey(state.route);
  const routeChanged = nextRouteKey !== lastRouteKey;
  const busyStarted = state.busy && !previousViewState.busy;
  const errorStarted = Boolean(state.error) && !previousViewState.error;
  const summaryLoaded = Boolean(state.summary) && !previousViewState.summary;

  viewEl.innerHTML = renderView(state);
  updateNav();
  updateModelChip();
  updateThemeButton();

  const title = viewEl.querySelector('h1');
  if (routeChanged || busyStarted || errorStarted || summaryLoaded) {
    focusViewTitle(title);
    if (routeChanged && title) announce(title.textContent.trim());
  } else {
    restoreFocus(focusDescriptor);
  }

  lastRouteKey = nextRouteKey;
  previousViewState = { busy: state.busy, error: state.error, summary: state.summary };
}

function setCurrent(el, current) {
  if (!el) return;
  if (current) el.setAttribute('aria-current', 'page');
  else el.removeAttribute('aria-current');
}

function updateNav() {
  const route = getState().route.name;
  const homeNav = document.querySelector('.brand[data-nav="home"]');
  const historyNav = document.querySelector('.nav-item[data-nav="history"]');
  const settingsNav = document.querySelector('.nav-item[data-nav="settings"]');

  setCurrent(homeNav, route === 'home');
  if (historyNav) {
    historyNav.classList.toggle('is-active', route === 'history' || route === 'summary');
    setCurrent(historyNav, route === 'history' || route === 'summary');
  }
  if (settingsNav) {
    settingsNav.classList.toggle('is-active', route === 'settings');
    setCurrent(settingsNav, route === 'settings');
  }
}

function updateModelChip() {
  const state = getState();
  const model = state.model;
  if (modelDotEl) modelDotEl.className = `status-dot status-dot--${model.status}`;
  if (modelTextEl) modelTextEl.textContent = 'Qwen2.5:3B';
  if (modelChipEl) modelChipEl.setAttribute('aria-busy', String(Boolean(state.modelChecking)));

  if (modelHintEl) {
    if (state.modelChecking) modelHintEl.textContent = '· проверка…';
    else if (model.status === 'ok') modelHintEl.textContent = '· локально';
    else if (model.status === 'down') modelHintEl.textContent = '· недоступна';
    else modelHintEl.textContent = '· проверка…';
  }
}

function updateThemeButton() {
  if (!themeToggleEl || !themeIconEl) return;
  const dark = getState().theme === 'dark';
  const label = dark ? 'Переключить на светлое оформление' : 'Переключить на тёмное оформление';
  themeToggleEl.setAttribute('aria-label', label);
  themeToggleEl.setAttribute('title', label);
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
    window.location.hash = targetHash;
  }
  closeDrawer();
}

function navigate(route) {
  if (route.name !== 'summary') summaryRequestToken += 1;

  const patch = { route, error: null };
  if (route.name === 'summary') patch.summary = null;
  update(patch);

  const state = getState();
  if (state.busy) return;
  if (route.name === 'history') loadHistory();
  if (route.name === 'summary') openSummary(route.id);
}

/* ---------- Data actions ---------- */

async function loadHistory({ force = false } = {}) {
  if (getState().historyLoading && !force) return;

  const token = ++historyRequestToken;
  update({ historyLoading: true, historyLoaded: false, historyError: null });

  try {
    const list = await api.listSummaries();
    if (token !== historyRequestToken) return;
    update({
      summaries: list,
      historyLoaded: true,
      historyLoading: false,
      historyError: null,
    });
  } catch (error) {
    if (token !== historyRequestToken) return;
    console.error('[QuillAI] Не удалось загрузить историю:', error);
    const message = error instanceof api.ApiError
      ? error.message
      : 'Не удалось загрузить историю. Проверьте, что приложение запущено.';
    update({
      historyLoaded: true,
      historyLoading: false,
      historyError: message,
    });
  }
}

async function openSummary(id) {
  update({ summary: null });
  const token = ++summaryRequestToken;

  try {
    const record = await api.getSummary(id);
    if (token !== summaryRequestToken) return;
    update({ summary: record, route: { name: 'summary', id }, error: null });
  } catch (error) {
    if (token !== summaryRequestToken) return;
    handleApiError(error, 'notfound');
  }
}

async function startSummarize() {
  const state = getState();
  if (state.busy) return;

  if (!state.file) {
    showError(
      'validation',
      'Файл не выбран',
      'Сначала выберите документ, который нужно законспектировать.',
      'Поддерживаются PDF, DOCX и TXT, размером до 20 МБ.',
    );
    return;
  }

  update({ busy: true, error: null });
  announce('Обрабатываем документ. Это может занять до 60 секунд.');

  const dinoContainer = document.getElementById('dino-container');
  if (dinoContainer && !dinoGame) dinoGame = new DinoGame(dinoContainer);
  if (dinoGame) dinoGame.start();

  try {
    const record = await api.summarize(state.file);
    if (dinoGame) dinoGame.stop();
    update({
      busy: false,
      file: null,
      summary: record,
      route: { name: 'summary', id: record.id },
      error: null,
    });
    if (window.location.hash !== `#/summary/${record.id}`) {
      window.history.replaceState(null, '', `#/summary/${record.id}`);
    }
    announce('Конспект готов — откройте результат.');
    loadHistory({ force: true });
  } catch (error) {
    if (dinoGame) dinoGame.stop();
    handleApiError(error, 'summarize');
  }
}

async function checkModelAction() {
  if (getState().modelChecking) return;

  update({
    modelChecking: true,
    model: { status: 'unknown', text: 'Qwen2.5:3B' },
  });

  try {
    await api.checkModel();
    update({ modelChecking: false, model: { status: 'ok', text: 'Qwen2.5:3B' } });
    announce('Модель доступна.');
  } catch (error) {
    console.warn('[QuillAI] Модель недоступна:', error);
    update({ modelChecking: false, model: { status: 'down', text: 'Qwen2.5:3B' } });
    announce('Модель недоступна.');
  }
}

async function downloadAction(id, format) {
  try {
    const filename = await api.downloadSummary(id, format);
    toast(`Файл ${filename} скачан.`, 'success');
  } catch (error) {
    console.error('[QuillAI] Ошибка скачивания:', error);
    if (error instanceof api.ApiError) toast(error.message, 'error');
    else toast('Не удалось скачать файл. Попробуйте ещё раз.', 'error');
  }
}

async function copySummaryAction(id) {
  try {
    let record = getState().summaries.find((item) => item.id === id);
    if (!record && getState().summary && getState().summary.id === id) {
      record = getState().summary;
    }
    if (!record) record = await api.getSummary(id);
    await copyText(record.summary);
    toast('Конспект скопирован в буфер обмена.', 'success');
  } catch (error) {
    console.error('[QuillAI] Не удалось скопировать конспект:', error);
    toast('Не удалось скопировать конспект. Выделите текст вручную.', 'error');
  }
}

async function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch (_error) {
      /* fall through to the legacy path */
    }
  }

  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.top = '-1000px';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();
  const copied = document.execCommand('copy');
  area.remove();
  if (!copied) throw new Error('copy-command-failed');
}

/* ---------- File handling & validation ---------- */

function handleFiles(fileList) {
  const file = fileList && fileList[0];
  if (!file) return;

  const name = file.name.toLowerCase();
  const allowed = name.endsWith('.pdf') || name.endsWith('.docx') || name.endsWith('.txt');

  if (!allowed) {
    const ext = file.name.includes('.')
      ? file.name.slice(file.name.lastIndexOf('.') + 1).toUpperCase()
      : 'неизвестный';
    showError(
      'validation',
      'Файл не удалось загрузить',
      `Формат ${ext} не поддерживается. Выберите документ PDF, DOCX или TXT.`,
      'Поддерживаются PDF, DOCX и TXT, размером до 20 МБ.',
    );
    return;
  }
  if (file.size === 0) {
    showError('validation', 'Файл не удалось загрузить', 'Файл пустой. Выберите документ с содержимым.', '');
    return;
  }
  if (file.size > MAX_FILE_SIZE) {
    showError('validation', 'Файл не удалось загрузить', 'Файл больше 20 МБ. Выберите документ до 20 МБ.', '');
    return;
  }

  update({ file, error: null, route: { name: 'home' } });
  if (window.location.hash && window.location.hash !== '#/') {
    window.history.replaceState(null, '', '#/');
  }
  announce('Файл выбран. Проверьте файл и нажмите «Обработать документ».');
  window.requestAnimationFrame(() => focusAction('start-summarize'));
}

function removeFile() {
  update({ file: null, error: null });
  announce('Файл убран.');
  window.requestAnimationFrame(() => {
    const input = document.getElementById('dropzone-input');
    if (input) input.focus();
  });
}

function resetToNew() {
  update({ file: null, error: null, summary: null, busy: false });
  routeTo('home');
}

/* ---------- Error mapping ---------- */

function showError(kind, title, message, hint) {
  update({ error: { kind, title, message, hint }, busy: false });
  announce(title);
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
    case 'validation': return 'Файл не удалось загрузить';
    default: return 'Файл не удалось обработать';
  }
}

function kindHint(kind) {
  switch (kind) {
    case 'model': return 'Запустите Ollama (ollama run qwen2.5:3b) и попробуйте снова.';
    case 'validation': return 'Поддерживаются PDF, DOCX и TXT, размером до 20 МБ.';
    case 'notfound': return 'Вернитесь к истории конспектов или создайте новый.';
    default: return 'Проверьте файл и попробуйте снова.';
  }
}

/* ---------- Toast ---------- */

function toast(message, kind) {
  const el = document.createElement('div');
  el.className = `toast toast--${kind}`;
  el.setAttribute('role', kind === 'error' ? 'alert' : 'status');

  const text = document.createElement('span');
  text.className = 'toast__text';
  text.textContent = message;
  el.appendChild(text);
  toastRegionEl.appendChild(el);
  window.setTimeout(() => el.remove(), 5000);
}

/* ---------- Sidebar (desktop collapse + mobile drawer) ---------- */

function isMobileNav() {
  return window.matchMedia('(max-width: 900px)').matches;
}

function isDrawerOpen() {
  return isMobileNav() && appShellEl.classList.contains('sidebar-open');
}

function focusableIn(el) {
  return Array.from(el.querySelectorAll(FOCUSABLE_SELECTOR)).filter((node) => {
    if (node.hidden || node.getAttribute('aria-hidden') === 'true') return false;
    return node.offsetWidth > 0 || node.offsetHeight > 0 || node === document.activeElement;
  });
}

function syncSidebarAria() {
  if (!sidebarToggleEl) return;

  const expanded = isMobileNav()
    ? appShellEl.classList.contains('sidebar-open')
    : !appShellEl.classList.contains('sidebar-collapsed');

  sidebarToggleEl.setAttribute('aria-expanded', String(expanded));

  if (sidebarEl) {
    const hidden = !expanded;
    sidebarEl.toggleAttribute('inert', hidden);
    if (hidden) sidebarEl.setAttribute('aria-hidden', 'true');
    else sidebarEl.removeAttribute('aria-hidden');
  }
}

function openDrawer() {
  lastDrawerTrigger = document.activeElement;
  appShellEl.classList.add('sidebar-open');
  syncSidebarAria();
  window.requestAnimationFrame(() => {
    const target = sidebarEl.querySelector('.sidebar__close')
      || sidebarEl.querySelector('a[href], button:not([disabled])');
    if (target) target.focus({ preventScroll: true });
  });
}

function toggleSidebar() {
  if (isMobileNav()) {
    if (isDrawerOpen()) closeDrawer();
    else openDrawer();
    return;
  }

  appShellEl.classList.toggle('sidebar-collapsed');
  syncSidebarAria();
}

function closeSidebar() {
  if (isMobileNav()) {
    closeDrawer();
    return;
  }

  const active = document.activeElement;
  if (sidebarEl && active && sidebarEl.contains(active)) {
    (lastDrawerTrigger || sidebarToggleEl).focus({ preventScroll: true });
  }
  appShellEl.classList.add('sidebar-collapsed');
  syncSidebarAria();
}

function closeDrawer() {
  const wasOpen = isDrawerOpen();
  if (wasOpen) {
    const target = lastDrawerTrigger && document.contains(lastDrawerTrigger)
      ? lastDrawerTrigger
      : sidebarToggleEl;
    if (target) target.focus({ preventScroll: true });
  }

  appShellEl.classList.remove('sidebar-open');
  syncSidebarAria();
}

function trapDrawerFocus(event) {
  if (event.key !== 'Tab' || !isDrawerOpen()) return;

  const items = focusableIn(sidebarEl);
  if (!items.length) return;

  const first = items[0];
  const last = items[items.length - 1];

  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

function closeDownloadMenus(except) {
  document.querySelectorAll('.dl-menu[open]').forEach((menu) => {
    if (!except || !menu.contains(except)) menu.removeAttribute('open');
  });
}

function closeOpenDownloadMenu() {
  const menu = document.querySelector('.dl-menu[open]');
  if (!menu) return false;
  menu.removeAttribute('open');
  const summary = menu.querySelector('summary');
  if (summary) summary.focus({ preventScroll: true });
  return true;
}

function focusAction(action) {
  const target = viewEl.querySelector(`[data-action="${CSS.escape(action)}"]`);
  if (target && !target.disabled) target.focus({ preventScroll: true });
}

/* ---------- Theme ---------- */

function applyPalette(palette) {
  setPalette(palette);
  update({ palette: getState().palette, theme: getState().theme });
}

function toggleTheme() {
  const current = getState().palette || 'day';
  applyPalette(PALETTE_PAIRS[current] || 'night');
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
        if (menu) {
          menu.removeAttribute('open');
          const summary = menu.querySelector('summary');
          if (summary) summary.focus({ preventScroll: true });
        }
      }
      break;
    case 'copy-summary':
      if (id) copySummaryAction(Number(id));
      break;
    case 'retry-history':
      loadHistory({ force: true });
      window.requestAnimationFrame(() => focusViewTitle(viewEl.querySelector('h1')));
      break;
    case 'check-model':
      checkModelAction();
      break;
    case 'toggle-theme':
      toggleTheme();
      break;
    case 'set-palette':
      if (el && el.dataset.palette) applyPalette(el.dataset.palette);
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
  if (event.key === 'Tab') {
    trapDrawerFocus(event);
    return;
  }

  if (event.key === 'Escape') {
    if (isDrawerOpen()) {
      event.preventDefault();
      closeDrawer();
      return;
    }
    if (closeOpenDownloadMenu()) event.preventDefault();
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