/* =========================================================
   QuillAI — views
   Pure render functions that turn state into HTML strings.
   ========================================================= */

import { escapeHtml, formatDate, fileKind, fileExtension, renderMarkdown, extractSections } from './format.js';

const ICONS = {
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  file: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"/><path d="M14 3v5h5M9 13h6M9 17h6"/></svg>',
  upload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 17V5m0 0 4 4m-4-4-4 4"/><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/></svg>',
  download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v12m0 0 4-4m-4 4-4-4"/><path d="M4 17v1a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-1"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m8.5 12.5 2.4 2.4 4.6-4.8"/></svg>',
  alert: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3.5 2.5 20h19Z"/><path d="M12 9v5M12 17h.01"/></svg>',
  arrowRight: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14m0 0-6-6m6 6-6 6"/></svg>',
  arrowLeft: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5m0 0 6-6m-6 6 6 6"/></svg>',
  chevronDown: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>',
  eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12Z"/><circle cx="12" cy="12" r="2.6"/></svg>',
  refresh: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.5-4L3 10m0 0h5m-5 0V5M4 13a8 8 0 0 0 14.5 4L21 14m0 0h-5m5 0v5"/></svg>',
  lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7.5a4 4 0 0 1 8 0V10"/></svg>',
  calendar: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/></svg>',
  doc: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3h8l4 4v13a1 1 0 0 1-1 1H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z"/><path d="M14 3v5h5"/></svg>',
  sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4m11.4-11.4 1.4-1.4"/></svg>',
  moon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5Z"/></svg>',
  close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>',
};

export function icon(name) {
  return ICONS[name] || ICONS.file;
}

export function bootView() {
  return `
    <div class="boot-state" role="status">
      <span class="spinner spinner--lg" aria-hidden="true"></span>
      <p>Загружаем QuillAI…</p>
    </div>`;
}

function loadingState(text) {
  return `
    <div class="boot-state" role="status">
      <span class="spinner spinner--lg" aria-hidden="true"></span>
      <p>${escapeHtml(text)}</p>
    </div>`;
}

/* ---------- Shared pieces ---------- */

function fileBadge(filename) {
  const kind = fileKind(filename);
  const cls = kind === 'file' ? 'txt' : kind;
  return `<span class="file-badge file-badge--${cls}" aria-hidden="true">${icon('file')}</span>`;
}

function statusPill() {
  return '<span class="status-pill">Готов</span>';
}

function downloadMenu(id) {
  return `
    <details class="dl-menu">
      <summary class="btn btn--secondary btn--sm">${icon('download')} Скачать ${icon('chevronDown').replace('<svg ', '<svg class="dl-menu__caret" ')}</summary>
      <div class="dl-menu__list" role="menu">
        <button type="button" class="dl-menu__item" role="menuitem" data-action="download" data-id="${id}" data-format="txt">${icon('download')} TXT <span>.txt</span></button>
        <button type="button" class="dl-menu__item" role="menuitem" data-action="download" data-id="${id}" data-format="docx">${icon('download')} DOCX <span>.docx</span></button>
        <button type="button" class="dl-menu__item" role="menuitem" data-action="download" data-id="${id}" data-format="pdf">${icon('download')} PDF <span>.pdf</span></button>
      </div>
    </details>`;
}

function docRow(item) {
  return `
    <div class="doc-list__row" role="row">
      <div class="doc-cell doc-cell--doc" role="cell">
        ${fileBadge(item.filename)}
        <span class="doc-name" title="${escapeHtml(item.filename)}">${escapeHtml(item.filename)}</span>
      </div>
      <div class="doc-cell doc-cell--date" role="cell">${formatDate(item.created_at)}</div>
      <div class="doc-cell" role="cell">${statusPill()}</div>
      <div class="doc-cell doc-cell--actions" role="cell">
        ${downloadMenu(item.id)}
        <button type="button" class="btn btn--secondary btn--sm" data-action="open-summary" data-id="${item.id}">${icon('eye')} Просмотр</button>
      </div>
    </div>`;
}

function docTable(items, { loading = false } = {}) {
  const head = `
    <div class="doc-list__head" role="row">
      <span role="columnheader">Документ</span>
      <span role="columnheader">Дата создания</span>
      <span role="columnheader">Статус</span>
      <span role="columnheader">Действия</span>
    </div>`;

  if (loading) {
    const skeleton = Array.from({ length: 3 })
      .map(() => '<div class="doc-list__row" aria-hidden="true"><div class="doc-cell"><span class="skeleton-block" style="width:60%;height:16px"></span></div><div class="doc-cell"><span class="skeleton-block" style="width:70%;height:14px"></span></div><div class="doc-cell"><span class="skeleton-block" style="width:50%;height:14px"></span></div><div class="doc-cell"></div></div>')
      .join('');
    return `<div class="doc-list" role="table">${head}${skeleton}</div>`;
  }

  if (!items.length) {
    return `
      <div class="doc-list doc-list--empty">
        <div class="doc-empty">
          <span class="doc-empty__icon">${icon('file')}</span>
          <p class="doc-empty__title">Пока нет конспектов</p>
          <p class="doc-empty__text">Загрузите документ выше — готовый конспект появится здесь.</p>
        </div>
      </div>`;
  }

  return `<div class="doc-list" role="table" aria-label="Список конспектов">${head}${items.map(docRow).join('')}</div>`;
}

function summaryCard(summary) {
  const sections = extractSections(summary.summary);
  const ext = fileExtension(summary.filename);

  return `
    <article class="summary-card" aria-label="Конспект документа">
      <header class="summary-card__head">
        ${fileBadge(summary.filename)}
        <div class="summary-card__titles">
          <div class="summary-card__name" title="${escapeHtml(summary.filename)}">${escapeHtml(summary.filename)}</div>
          <div class="summary-card__meta">Создано: ${formatDate(summary.created_at)}</div>
        </div>
        ${statusPill()}
        <div class="summary-card__downloads">
          <button type="button" class="btn btn--secondary btn--sm" data-action="download" data-id="${summary.id}" data-format="txt">${icon('download')} Скачать TXT</button>
          <button type="button" class="btn btn--secondary btn--sm" data-action="download" data-id="${summary.id}" data-format="docx">${icon('download')} Скачать DOCX</button>
          <button type="button" class="btn btn--secondary btn--sm" data-action="download" data-id="${summary.id}" data-format="pdf">${icon('download')} Скачать PDF</button>
        </div>
      </header>

      <div class="summary-card__body">
        <div class="summary-card__main">
          <div class="summary-section">
            <h3 class="summary-section__title">Краткий конспект</h3>
            <div class="summary-content">${renderMarkdown(summary.summary)}</div>
          </div>
        </div>

        <aside class="summary-card__side">
          ${sections.length ? `
            <div class="summary-section">
              <h3 class="summary-section__title">Основные разделы</h3>
              <ol class="sections">${sections.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}</ol>
            </div>` : ''}

          <div class="summary-section">
            <h3 class="summary-section__title">Информация о документе</h3>
            <div class="doc-info">
              <div class="doc-info__item">
                <span class="doc-info__icon">${icon('calendar')}</span>
                <span><span class="doc-info__label">Дата создания</span><br><span class="doc-info__value">${formatDate(summary.created_at)}</span></span>
              </div>
              <div class="doc-info__item">
                <span class="doc-info__icon">${icon('doc')}</span>
                <span><span class="doc-info__label">Формат</span><br><span class="doc-info__value">${escapeHtml(ext || 'TXT')}</span></span>
              </div>
              <div class="doc-info__item">
                <span class="doc-info__icon">${icon('file')}</span>
                <span><span class="doc-info__label">Источник</span><br><span class="doc-info__value">${escapeHtml(summary.filename)}</span></span>
              </div>
            </div>
          </div>
        </aside>
      </div>
    </article>`;
}

/* ---------- Dropzone + file stage ---------- */

function dropzoneBlock() {
  return `
    <div class="dropzone" id="dropzone" data-dropzone>
      <input type="file" class="dropzone__input" id="dropzone-input"
             accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
             aria-label="Выбрать файл документа" />
      <div class="dropzone__inner">
        <span class="dropzone__icon">${icon('upload')}</span>
        <p class="dropzone__title">Перетащите PDF, DOCX или TXT сюда</p>
        <p class="dropzone__or">или</p>
        <span class="btn btn--primary" aria-hidden="true">Выбрать файл</span>
        <p class="dropzone__note">Максимальный размер: 20 МБ</p>
      </div>
    </div>`;
}

function fileStageBlock(state) {
  const file = state.file;
  const ext = fileExtension(file.name);
  const kind = fileKind(file.name);
  const cls = kind === 'file' ? 'txt' : kind;
  const sizeMb = (file.size / (1024 * 1024)).toFixed(2);

  return `
    <div class="file-stage">
      <div class="file-stage__head">
        <h2 class="file-stage__title">Документ готов к обработке</h2>
        <p class="file-stage__lead">Проверьте файл и запустите создание конспекта.</p>
      </div>

      <div class="file-card">
        <span class="file-card__icon file-badge--${cls}">${icon('file')}</span>
        <div class="file-card__body">
          <p class="file-card__name" title="${escapeHtml(file.name)}">${escapeHtml(file.name)}</p>
          <div class="file-card__meta">
            <span class="file-type-badge">${escapeHtml(ext)}</span>
            <span>${sizeMb} МБ</span>
          </div>
        </div>
        <button type="button" class="icon-button" data-action="remove-file" aria-label="Убрать файл">${icon('close')}</button>
      </div>

      <div class="actions-row">
        <button type="button" class="btn btn--primary btn--lg" data-action="start-summarize">Создать конспект</button>
        <button type="button" class="btn btn--secondary btn--lg" data-action="select-file">Заменить файл</button>
      </div>

      <p class="file-stage__note">Обработка выполняется локальной моделью Qwen2.5:3B и может занять до 60 секунд.</p>
    </div>`;
}

/* ---------- Processing ---------- */

function processingView(state) {
  const name = state.file ? state.file.name : (state.summary ? state.summary.filename : '');
  return `
    <section class="processing" role="status" aria-live="polite">
      <span class="spinner spinner--lg" aria-hidden="true"></span>
      <h1 class="processing__title">Обрабатываем документ…</h1>
      <p class="processing__hint">Извлекаем текст и создаём конспект локальной моделью Qwen2.5:3B.</p>
      <p class="processing__file">${escapeHtml(name)}</p>

      <div class="dino" id="dino-container" hidden aria-hidden="true">
        <div class="dino__head">
          <span class="dino__title">Пока ждём — сыграйте</span>
          <span class="dino__score">0</span>
        </div>
        <canvas class="dino__canvas" width="640" height="170" aria-label="Мини-игра «Динозаврик»"></canvas>
        <p class="dino__hint">Прыжок — пробел, ↑ или тап по полю</p>
      </div>
    </section>`;
}

/* ---------- Home ---------- */

function homeView(state) {
  const latest = state.summaries.length ? state.summaries[0] : null;
  const recent = state.summaries.slice(0, 3);

  return `
    <section class="page page--create">
      <header class="page__head">
        <h1 class="page__title">Создать конспект</h1>
        <p class="page__subtitle">Загрузите документ, и мы создадим краткий и структурированный конспект с помощью локальной модели.</p>
      </header>

      ${state.file ? fileStageBlock(state) : dropzoneBlock()}

      <section class="recent">
        <div class="section-head">
          <h2 class="section-head__title">Последние конспекты</h2>
          <a class="section-head__link" href="#/history">Все конспекты ${icon('arrowRight')}</a>
        </div>
        ${docTable(recent, { loading: !state.historyLoaded })}
      </section>

      ${latest ? summaryCard(latest) : ''}
    </section>`;
}

/* ---------- History ---------- */

function historyView(state) {
  if (!state.historyLoaded) {
    return `
      <section class="page">
        <header class="page__head">
          <h1 class="page__title">Мои конспекты</h1>
          <p class="page__subtitle">Все сохранённые конспекты хранятся локально.</p>
        </header>
        ${docTable([], { loading: true })}
      </section>`;
  }

  if (!state.summaries.length) {
    return `
      <section class="page">
        <header class="page__head">
          <h1 class="page__title">Мои конспекты</h1>
          <p class="page__subtitle">Все сохранённые конспекты хранятся локально.</p>
        </header>
        <div class="state state--inline">
          <span class="state__icon">${icon('file')}</span>
          <h2 class="state__title">Пока нет конспектов</h2>
          <p class="state__text">Создайте первый конспект — загрузите документ, и он появится здесь.</p>
          <div class="state__actions">
            <button type="button" class="btn btn--primary" data-action="new-summary">${icon('plus')} Создать первый конспект</button>
          </div>
        </div>
      </section>`;
  }

  return `
    <section class="page">
      <header class="page__head">
        <h1 class="page__title">Мои конспекты</h1>
        <p class="page__subtitle">${plural(state.summaries.length)} сохранено. Все данные хранятся локально.</p>
      </header>
      ${docTable(state.summaries)}
    </section>`;
}

/* ---------- Summary detail ---------- */

function summaryView(state) {
  const summary = state.summary;
  if (!summary) return loadingState('Загружаем конспект…');

  return `
    <section class="page page--summary">
      <a class="section-head__link" href="#/history">${icon('arrowLeft')} Мои конспекты</a>
      ${summaryCard(summary)}
    </section>`;
}

/* ---------- Settings ---------- */

function modelStatusText(model) {
  if (model.status === 'ok') return 'Доступна · модель отвечает';
  if (model.status === 'down') return 'Недоступна. Проверьте, запущена ли Ollama.';
  return 'Проверяем доступность…';
}

function settingsView(state) {
  const palette = state.palette || 'day';
  const appearances = [
    { id: 'day', label: 'Дневной' },
    { id: 'night', label: 'Ночной' },
    { id: 'sand', label: 'Песочный' },
    { id: 'graphite', label: 'Графитовый' },
  ];
  const cards = appearances.map((item) => `
    <button type="button" class="theme-card ${palette === item.id ? 'is-active' : ''}" data-action="set-palette" data-palette="${item.id}" aria-pressed="${palette === item.id}" aria-label="Оформление: ${item.label}">
      <span class="theme-card__preview theme-card__preview--${item.id}" aria-hidden="true"></span>
      <span class="theme-card__name">${item.label}</span>
      <span class="theme-card__check" aria-hidden="true">✓</span>
    </button>`).join('');

  return `
    <section class="page page--settings">
      <header class="page__head">
        <h1 class="page__title">Настройки</h1>
        <p class="page__subtitle">Оформление и работа локальной модели.</p>
      </header>

      <div class="settings-group">
        <h2 class="settings-group__title">Внешний вид</h2>
        <p class="theme-intro">Выберите фон интерфейса. Настройка сохраняется и применяется ко всем экранам.</p>
        <div class="theme-grid" role="group" aria-label="Варианты оформления">${cards}</div>
      </div>

      <div class="settings-group">
        <h2 class="settings-group__title">Локальная модель</h2>
        <div class="setting-row">
          <div>
            <div class="setting-row__label">Qwen2.5:3B</div>
            <div class="setting-row__desc">${escapeHtml(modelStatusText(state.model))}</div>
          </div>
          <button type="button" class="btn btn--secondary" data-action="check-model">${icon('refresh')} Проверить модель</button>
        </div>
        <p class="settings-hint">Запустите Ollama и загрузите модель: <code>ollama run qwen2.5:3b</code>. Без неё создать конспект не получится.</p>
      </div>

      <div class="settings-group">
        <h2 class="settings-group__title">Приватность</h2>
        <p class="setting-row__desc">Все документы и конспекты обрабатываются и хранятся локально на вашем устройстве. Текст не отправляется во внешние сервисы.</p>
      </div>
    </section>`;
}

/* ---------- Error ---------- */

function errorView(state) {
  const error = state.error || {};
  const kind = error.kind || 'summarize';
  const title = error.title || 'Что-то пошло не так';
  const message = error.message || 'Не удалось выполнить действие. Попробуйте ещё раз.';
  const hint = error.hint || '';

  let actions = '';
  if (kind === 'validation') {
    actions = '<button type="button" class="btn btn--primary" data-action="select-file">Выбрать другой файл</button>';
  } else if (kind === 'notfound') {
    actions = '<button type="button" class="btn btn--primary" data-action="go-history">К моим конспектам</button>';
  } else if (kind === 'model') {
    actions = `
      <button type="button" class="btn btn--secondary" data-action="check-model">${icon('refresh')} Проверить модель</button>
      <button type="button" class="btn btn--primary" data-action="retry-summarize">Попробовать снова</button>
      <button type="button" class="btn btn--ghost" data-action="select-file">Выбрать другой файл</button>`;
  } else {
    actions = `
      <button type="button" class="btn btn--primary" data-action="retry-summarize">Попробовать снова</button>
      <button type="button" class="btn btn--ghost" data-action="select-file">Выбрать другой файл</button>`;
  }

  return `
    <section class="state" role="alert">
      <span class="state__icon state__icon--danger">${icon('alert')}</span>
      <h1 class="state__title">${escapeHtml(title)}</h1>
      <p class="state__text">${escapeHtml(message)}</p>
      ${hint ? `<p class="state__hint">${escapeHtml(hint)}</p>` : ''}
      <div class="state__actions">${actions}</div>
    </section>`;
}

function plural(n) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return `${n} конспект`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} конспекта`;
  return `${n} конспектов`;
}

/* ---------- Dispatcher ---------- */

export function renderView(state) {
  if (state.route.name === 'boot') return bootView();
  if (state.busy) return processingView(state);
  if (state.error) return errorView(state);

  switch (state.route.name) {
    case 'history':
      return historyView(state);
    case 'summary':
      return summaryView(state);
    case 'settings':
      return settingsView(state);
    case 'home':
    default:
      return homeView(state);
  }
}
