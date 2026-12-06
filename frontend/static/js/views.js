/* =========================================================
   QuillAI — views
   Pure render functions that turn state into HTML strings.
   Тексты соответствуют present.pdf (слайды 7–13, 20).
   ========================================================= */

import { escapeHtml, formatDate, fileKind, fileExtension, formatBytes, renderMarkdown, extractSections } from './format.js';

const ICONS = {
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
  file: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"/><path d="M14 3v5h5M9 13h6M9 17h6"/></svg>',
  upload: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 17V5m0 0 4 4m-4-4-4 4"/><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/></svg>',
  download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v12m0 0 4-4m-4 4-4-4"/><path d="M4 17v1a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-1"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="m8.5 12.5 2.4 2.4 4.6-4.8"/></svg>',
  copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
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
      <h1 class="boot-state__title">${escapeHtml(text)}</h1>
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

function downloadMenu(id, filename) {
  const safeName = escapeHtml(filename);
  return `
    <details class="dl-menu" data-id="${id}">
      <summary class="btn btn--secondary btn--sm" aria-label="Скачать конспект «${safeName}» в выбранном формате">${icon('download')} Скачать конспект ${icon('chevronDown').replace('<svg ', '<svg class="dl-menu__caret" ')}</summary>
      <div class="dl-menu__list" role="group" aria-label="Формат файла для «${safeName}»">
        <button type="button" class="dl-menu__item" data-action="download" data-id="${id}" data-format="txt">${icon('download')} TXT <span>.txt</span></button>
        <button type="button" class="dl-menu__item" data-action="download" data-id="${id}" data-format="docx">${icon('download')} DOCX <span>.docx</span></button>
        <button type="button" class="dl-menu__item" data-action="download" data-id="${id}" data-format="pdf">${icon('download')} PDF <span>.pdf</span></button>
      </div>
    </details>`;
}

function docRow(item) {
  const safeName = escapeHtml(item.filename);
  return `
    <div class="doc-list__row" role="row">
      <div class="doc-cell doc-cell--doc" role="cell">
        ${fileBadge(item.filename)}
        <span class="doc-name" title="${safeName}">${safeName}</span>
      </div>
      <div class="doc-cell doc-cell--date" role="cell">${formatDate(item.created_at)}</div>
      <div class="doc-cell" role="cell">${statusPill()}</div>
      <div class="doc-cell doc-cell--actions" role="cell">
        ${downloadMenu(item.id, item.filename)}
        <button type="button" class="btn btn--secondary btn--sm" data-action="open-summary" data-id="${item.id}" aria-label="Открыть конспект «${safeName}»">${icon('eye')} Открыть конспект</button>
      </div>
    </div>`;
}

function docTable(items, {
  loading = false,
  emptyTitle = 'Пока нет конспектов',
  emptyText = 'Загрузите документ выше — готовый конспект появится здесь.',
} = {}) {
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
    return `<div class="doc-list" role="table" aria-busy="true" aria-label="Загружаем список конспектов">${head}${skeleton}</div>`;
  }

  if (!items.length) {
    return `
      <div class="doc-list doc-list--empty">
        <div class="doc-empty">
          <span class="doc-empty__icon">${icon('file')}</span>
          <p class="doc-empty__title">${escapeHtml(emptyTitle)}</p>
          <p class="doc-empty__text">${escapeHtml(emptyText)}</p>
        </div>
      </div>`;
  }

  return `<div class="doc-list" role="table" aria-label="Список конспектов">${head}${items.map(docRow).join('')}</div>`;
}

const GENERIC_SECTION_TITLES = new Set([
  'краткий конспект',
  'конспект',
  'конспект документа',
  'основные разделы',
  'информация о документе',
  'содержание',
]);

function stripLeadingGenericHeading(text) {
  const lines = String(text || '').replace(/\r\n?/g, '\n').split('\n');
  let index = 0;
  while (index < lines.length && !lines[index].trim()) index += 1;

  const heading = (lines[index] || '').trim().match(/^#{1,6}\s+(.+)$/);
  const title = heading ? heading[1].replace(/[*_`]/g, '').trim() : '';
  if (/^(краткий\s+)?конспект( документа)?$/i.test(title)) lines.splice(index, 1);

  return lines.join('\n').trim();
}

function summaryCard(summary) {
  const summaryText = stripLeadingGenericHeading(summary.summary);
  const sections = extractSections(summaryText)
    .filter((title) => !GENERIC_SECTION_TITLES.has(title.toLowerCase()));
  const ext = fileExtension(summary.filename);
  const hasOriginal = Boolean(summary.has_original);
  const originalHref = `/api/summaries/${summary.id}/original`;
  const safeName = escapeHtml(summary.filename);

  const source = hasOriginal
    ? `<a class="source-link" href="${originalHref}" target="_blank" rel="noopener" aria-label="Открыть оригинал документа «${safeName}» в новой вкладке">${icon('eye')} Открыть оригинал</a>`
    : `<span class="source-note">${icon('lock')} Оригинал не сохранён</span>`;

  return `
    <article class="summary-card" aria-label="Конспект документа «${safeName}»">
      <header class="summary-card__head">
        ${fileBadge(summary.filename)}
        <div class="summary-card__titles">
          <div class="summary-card__meta">Источник: <span title="${safeName}">${safeName}</span></div>
          <div class="summary-card__meta">Создано: ${formatDate(summary.created_at)}</div>
        </div>
        ${statusPill()}
      </header>

      <div class="summary-card__body">
        <div class="summary-card__main">
          <div class="summary-section">
            <h2 class="summary-section__title">Основные положения</h2>
            ${summary.truncated ? '<p class="notice notice--warn">Документ был длинным: в модель переданы первые 20&nbsp;000 символов.</p>' : ''}
            <div class="summary-content">${renderMarkdown(summaryText)}</div>
          </div>
        </div>

        <aside class="summary-card__side">
          ${sections.length ? `
            <div class="summary-section">
              <h2 class="summary-section__title">Разделы документа</h2>
              <ol class="sections">${sections.map((s) => `<li>${escapeHtml(s)}</li>`).join('')}</ol>
            </div>` : ''}

          <div class="summary-section">
            <h2 class="summary-section__title">Информация о документе</h2>
            <div class="doc-info">
              <div class="doc-info__item">
                <span class="doc-info__icon">${icon('calendar')}</span>
                <span class="doc-info__text"><span class="doc-info__label">Дата создания</span><br><span class="doc-info__value">${formatDate(summary.created_at)}</span></span>
              </div>
              <div class="doc-info__item">
                <span class="doc-info__icon">${icon('doc')}</span>
                <span class="doc-info__text"><span class="doc-info__label">Формат</span><br><span class="doc-info__value">${escapeHtml(ext || 'TXT')}</span></span>
              </div>
              <div class="doc-info__item">
                <span class="doc-info__icon">${icon('file')}</span>
                <span class="doc-info__text"><span class="doc-info__label">Источник</span><br><span class="doc-info__value">${safeName}</span></span>
              </div>
            </div>
          </div>
        </aside>
      </div>

      <footer class="summary-card__footer">
        <div class="summary-card__source">${source}</div>
        <div class="summary-card__actions">
          ${downloadMenu(summary.id, summary.filename)}
          <button type="button" class="btn btn--ghost btn--sm" data-action="copy-summary" data-id="${summary.id}" aria-label="Скопировать текст конспекта «${safeName}»">${icon('copy')} Скопировать конспект</button>
        </div>
      </footer>
    </article>`;
}

/* ---------- Dropzone + file stage ---------- */

function dropzoneBlock() {
  return `
    <div class="dropzone" id="dropzone" data-dropzone>
      <input type="file" class="dropzone__input" id="dropzone-input"
             accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
             aria-labelledby="dropzone-label" />
      <div class="dropzone__inner">
        <span class="dropzone__icon">${icon('upload')}</span>
        <p class="dropzone__title" id="dropzone-label">Перетащите PDF, DOCX или TXT сюда</p>
        <p class="dropzone__or">или</p>
        <span class="btn btn--primary" aria-hidden="true">Выбрать файл</span>
        <p class="dropzone__note">Форматы: PDF, DOCX, TXT · до 20 МБ</p>
      </div>
    </div>`;
}

function fileStageBlock(state) {
  const file = state.file;
  const sizeLabel = formatBytes(file.size);

  return `
    <div class="file-stage">
      <div class="file-stage__head">
        <h2 class="file-stage__title">Документ выбран</h2>
        <p class="file-stage__lead">Проверьте файл и настройки перед запуском.</p>
      </div>

      <div class="file-card">
        <span class="file-card__icon file-badge--${fileKind(file.name) === 'file' ? 'txt' : fileKind(file.name)}">${icon('file')}</span>
        <div class="file-card__body">
          <p class="file-card__name" title="${escapeHtml(file.name)}">
            ${escapeHtml(file.name)}<span class="file-card__dot">·</span>${escapeHtml(sizeLabel)}
          </p>
        </div>
        <button type="button" class="icon-button" data-action="remove-file" aria-label="Убрать файл и вернуться к выбору">${icon('close')}</button>
      </div>

      <div class="file-stage__settings">
        <p><span class="settings-label">Формат конспекта:</span> тезисы</p>
        <p><span class="settings-label">Объём:</span> кратко</p>
      </div>

      <div class="actions-row">
        <button type="button" class="btn btn--primary btn--lg" data-action="start-summarize">Обработать документ</button>
        <button type="button" class="btn btn--ghost btn--lg" data-action="select-file">Заменить файл</button>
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
      <h1 class="processing__title">Обрабатываем «${escapeHtml(name)}»</h1>
      <p class="processing__hint">Время зависит от объёма документа. Страница обновит статус автоматически.</p>

      <ol class="processing__steps" aria-label="Этапы обработки">
        <li class="processing__step processing__step--done">Файл загружен</li>
        <li class="processing__step processing__step--current">Сейчас: распознаём текст</li>
        <li class="processing__step">Затем: подготовим конспект</li>
      </ol>

      <div class="dino" id="dino-container" hidden>
        <div class="dino__head">
          <span class="dino__title">Пока ждём — сыграйте</span>
          <span class="dino__score">0</span>
        </div>
        <canvas class="dino__canvas" width="640" height="170" tabindex="0"
                aria-label="Мини-игра «Динозаврик». Нажмите на поле и используйте пробел или стрелку вверх для прыжка."></canvas>
        <p class="dino__hint">Нажмите на поле, затем прыжок — пробел или ↑</p>
      </div>
    </section>`;
}

/* ---------- Home ---------- */

function homeView(state) {
  const recent = state.summaries.slice(0, 3);
  const recentBlock = state.historyError
    ? historyErrorBlock(state, { inline: true })
    : docTable(recent, { loading: !state.historyLoaded });

  return `
    <section class="page page--create">
      <header class="page__head">
        <h1 class="page__title">Конспект вашего документа</h1>
        <p class="page__subtitle">Загрузите PDF, DOCX или TXT — мы создадим краткий и структурированный конспект на локальной модели.</p>
      </header>

      ${state.file ? fileStageBlock(state) : dropzoneBlock()}

      <section class="recent">
        <div class="section-head">
          <h2 class="section-head__title">Последние конспекты</h2>
          <a class="section-head__link" href="#/history">Все конспекты ${icon('arrowRight')}</a>
        </div>
        ${recentBlock}
      </section>
    </section>`;
}

/* ---------- History ---------- */

function historyErrorBlock(state, { inline = false } = {}) {
  const message = state.historyError
    || 'Не удалось загрузить историю. Проверьте, что приложение запущено.';

  if (inline) {
    return `
      <div class="inline-error" role="alert">
        <span class="inline-error__icon">${icon('alert')}</span>
        <div class="inline-error__body">
          <p class="inline-error__title">Не удалось загрузить историю</p>
          <p class="inline-error__text">${escapeHtml(message)}</p>
        </div>
        <button type="button" class="btn btn--secondary btn--sm" data-action="retry-history">${icon('refresh')} Обновить список</button>
      </div>`;
  }

  return `
    <div class="state state--inline" role="alert">
      <span class="state__icon state__icon--danger">${icon('alert')}</span>
      <h2 class="state__title">Не удалось загрузить историю</h2>
      <p class="state__text">${escapeHtml(message)}</p>
      <div class="state__actions">
        <button type="button" class="btn btn--primary" data-action="retry-history">${icon('refresh')} Обновить список</button>
      </div>
    </div>`;
}

function historyView(state) {
  const subtitle = state.historyLoaded && !state.historyError && state.summaries.length
    ? `Всего ${plural(state.summaries.length)}. Все данные хранятся локально.`
    : 'Все сохранённые конспекты хранятся локально.';
  const header = `
    <header class="page__head">
      <h1 class="page__title">Мои конспекты</h1>
      <p class="page__subtitle">${escapeHtml(subtitle)}</p>
    </header>`;

  if (state.historyError) {
    return `<section class="page">${header}${historyErrorBlock(state)}</section>`;
  }

  if (!state.historyLoaded) {
    return `
      <section class="page">
        ${header}
        ${docTable([], { loading: true })}
      </section>`;
  }

  if (!state.summaries.length) {
    return `
      <section class="page">
        ${header}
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
      ${header}
      ${docTable(state.summaries)}
    </section>`;
}

/* ---------- Summary detail ---------- */

function summaryView(state) {
  const summary = state.summary;
  if (!summary) return loadingState('Загружаем конспект…');

  const safeName = escapeHtml(summary.filename);

  return `
    <section class="page page--summary">
      <header class="page__head page__head--summary">
        <a class="section-head__link section-head__link--back" href="#/history">${icon('arrowLeft')} Все конспекты</a>
        <h1 class="page__title">Конспект: ${safeName}</h1>
      </header>
      ${summaryCard(summary)}
    </section>`;
}

/* ---------- Settings ---------- */

function settingsView() {
  const currentPalette = document.documentElement.getAttribute('data-palette') || 'day';
  const palettes = [
    { key: 'day', name: 'Дневной', preview: 'day' },
    { key: 'night', name: 'Ночной', preview: 'night' },
    { key: 'sand', name: 'Песочный', preview: 'sand' },
    { key: 'graphite', name: 'Графитовый', preview: 'graphite' },
  ];
  return `
    <section class="page">
      <header class="page__head">
        <h1 class="page__title">Настройки</h1>
        <p class="page__subtitle">Оформление и подключение к локальной модели.</p>
      </header>

      <div class="settings-group">
        <h2 class="settings-group__title">Внешний вид</h2>
        <p class="theme-intro">Выберите палитру — она применится сразу.</p>
        <div class="theme-grid" role="radiogroup" aria-label="Палитра оформления">
          ${palettes.map((p) => `
            <button type="button"
                    class="theme-card ${p.key === currentPalette ? 'is-active' : ''}"
                    data-action="set-palette" data-palette="${p.key}"
                    role="radio" aria-checked="${p.key === currentPalette}">
              <span class="theme-card__preview theme-card__preview--${p.preview}" aria-hidden="true"></span>
              <span class="theme-card__name">${p.name}</span>
              <span class="theme-card__check" aria-hidden="true">✓</span>
            </button>`).join('')}
        </div>
      </div>

      <div class="settings-group">
        <h2 class="settings-group__title">Модель</h2>
        <div class="setting-row">
          <div>
            <p class="setting-row__label">Qwen2.5:3B</p>
            <p class="setting-row__desc">Локальная модель через Ollama</p>
          </div>
          <button type="button" class="btn btn--secondary btn--sm" data-action="check-model">Проверить</button>
        </div>
        <p class="settings-hint">Если модель недоступна, запустите <code>ollama run qwen2.5:3b</code> в терминале.</p>
      </div>
    </section>`;
}

/* ---------- Error state ---------- */

function errorStateView(state) {
  const e = state.error;
  return `
    <div class="state" role="alert">
      <span class="state__icon state__icon--danger">${icon('alert')}</span>
      <h1 class="state__title" tabindex="-1">${escapeHtml(e.title)}</h1>
      <p class="state__text">${escapeHtml(e.message)}</p>
      ${e.hint ? `<p class="state__hint">${escapeHtml(e.hint)}</p>` : ''}
      <div class="state__actions">
        <button type="button" class="btn btn--primary" data-action="new-summary">${icon('plus')} Выбрать другой файл</button>
        <button type="button" class="btn btn--secondary" data-action="go-history">Все конспекты</button>
      </div>
    </div>`;
}

/* ---------- Plural helper ---------- */

function plural(n) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 === 1 && mod100 !== 11) return `${n} конспект`;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${n} конспекта`;
  return `${n} конспектов`;
}

/* ---------- Main dispatcher ---------- */

export function renderView(state) {
  if (state.route.name === 'boot') return bootView();
  if (state.busy) return processingView(state);
  if (state.error) return errorStateView(state);
  if (state.route.name === 'settings') return settingsView();
  if (state.route.name === 'history') return historyView(state);
  if (state.route.name === 'summary') return summaryView(state);
  return homeView(state);
}