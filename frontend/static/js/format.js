/* =========================================================
   QuillAI — formatting helpers
   Date/size/file-kind formatting and a safe Markdown renderer.
   ========================================================= */

export function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 Б';
  const units = ['Б', 'КБ', 'МБ', 'ГБ'];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** index;
  const digits = index === 0 || value >= 100 ? 0 : value >= 10 ? 1 : 2;
  return `${value.toFixed(digits)} ${units[index]}`;
}

export function formatDate(iso) {
  if (!iso) return '';
  // Backend stores naive UTC timestamps (datetime.utcnow().isoformat());
  // mark them as UTC so they render in the user's local timezone.
  const value = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(iso) && !/([zZ]|[+-]\d{2}:?\d{2})$/.test(iso)
    ? `${iso}Z`
    : iso;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  try {
    return new Intl.DateTimeFormat('ru-RU', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch (_error) {
    return date.toLocaleString();
  }
}

export function fileKind(filename) {
  const name = String(filename || '').toLowerCase();
  if (name.endsWith('.pdf')) return 'pdf';
  if (name.endsWith('.docx')) return 'docx';
  if (name.endsWith('.txt')) return 'txt';
  return 'file';
}

export function fileExtension(filename) {
  const name = String(filename || '');
  const index = name.lastIndexOf('.');
  return index >= 0 ? name.slice(index + 1).toUpperCase() : '';
}

/* Inline formatting applied to already-escaped text. */
function inlineFormat(escaped) {
  return escaped
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>')
    .replace(/`([^`]+)`/g, '<code>$1</code>');
}

const HEADING_RE = /^(#{1,6})\s+(.+)$/;
const BULLET_RE = /^\s*[-*+•]\s+(.+)$/;
const ORDERED_RE = /^\s*(\d+)[.)]\s+(.+)$/;

/* Render model output (plain text, possibly Markdown-like) into safe HTML. */
export function renderMarkdown(text) {
  if (!text) return '';
  const lines = String(text).replace(/\r\n?/g, '\n').split('\n');

  const html = [];
  let listType = null;
  let paragraph = [];

  function flushParagraph() {
    if (paragraph.length) {
      html.push(`<p>${paragraph.join('<br>')}</p>`);
      paragraph = [];
    }
  }

  function openList(type) {
    if (listType !== type) {
      if (listType) closeList();
      html.push(type === 'ul' ? '<ul>' : '<ol>');
      listType = type;
    }
  }

  function closeList() {
    if (listType) {
      html.push(`</${listType}>`);
      listType = null;
    }
  }

  for (const raw of lines) {
    const line = raw.trim();

    if (!line) {
      flushParagraph();
      closeList();
      continue;
    }

    const heading = line.match(HEADING_RE);
    if (heading) {
      flushParagraph();
      closeList();
      // Summary content sits under the card's own <h2>, so model headings
      // start one level lower to keep the document outline correct.
      const level = Math.min(heading[1].length + 1, 6);
      html.push(`<h${level}>${inlineFormat(escapeHtml(heading[2]))}</h${level}>`);
      continue;
    }

    const bullet = line.match(BULLET_RE);
    if (bullet) {
      flushParagraph();
      openList('ul');
      html.push(`<li>${inlineFormat(escapeHtml(bullet[1]))}</li>`);
      continue;
    }

    const ordered = line.match(ORDERED_RE);
    if (ordered) {
      flushParagraph();
      openList('ol');
      html.push(`<li>${inlineFormat(escapeHtml(ordered[2]))}</li>`);
      continue;
    }

    paragraph.push(inlineFormat(escapeHtml(line)));
  }

  flushParagraph();
  closeList();
  return html.join('\n');
}

/* A short plain-text preview for list cards. */
export function preview(text, max = 140) {
  const plain = String(text || '').replace(/\s+/g, ' ').trim();
  return plain.length > max ? `${plain.slice(0, max).trimEnd()}…` : plain;
}

/* Extract chapter/section titles (Markdown headings) from a summary. */
export function extractSections(text) {
  if (!text) return [];
  return String(text)
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => /^#{1,6}\s+/.test(line))
    .map((line) => line.replace(/^#{1,6}\s+/, '').replace(/[*_`]/g, '').trim())
    .filter(Boolean);
}

/* Split a summary into a lead paragraph and bullet "key points" (best effort). */
export function splitSummary(text) {
  const source = String(text || '').replace(/\r\n?/g, '\n');
  const lines = source.split('\n');
  const bullets = [];
  const rest = [];

  for (const raw of lines) {
    const line = raw.trim();
    const bullet = line.match(/^\s*[-*+•]\s+(.+)$/);
    if (bullet) bullets.push(bullet[1]);
    else rest.push(raw);
  }

  return {
    body: rest.join('\n').trim(),
    bullets,
  };
}
