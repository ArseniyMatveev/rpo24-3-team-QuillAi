/* =========================================================
   QuillAI — API client
   All HTTP calls to the FastAPI backend live here.
   ========================================================= */

export class ApiError extends Error {
  constructor(message, status = 0, detail = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.detail = detail;
  }
}

async function readError(response) {
  let detail = null;
  try {
    const body = await response.json();
    detail = body.detail ?? body;
  } catch (_error) {
    detail = await response.text().catch(() => null);
  }
  return detail;
}

async function request(path, options = {}) {
  let response;
  try {
    response = await fetch(path, options);
  } catch (_error) {
    throw new ApiError('Сервер недоступен. Проверьте, что приложение запущено.', 0);
  }

  if (!response.ok) {
    const detail = await readError(response);
    throw new ApiError(humanMessage(response.status, detail), response.status, detail);
  }

  return response;
}

/* Turn a backend status code into a human-readable sentence. */
function humanMessage(status, detail) {
  const raw = typeof detail === 'string' ? detail : '';
  switch (status) {
    case 400:
      if (/формат/i.test(raw)) return 'Неподдерживаемый формат файла. Выберите PDF, DOCX или TXT.';
      if (/пуст/i.test(raw)) return 'Файл пустой. Выберите документ с содержимым.';
      return 'Некорректный запрос. Проверьте файл и попробуйте ещё раз.';
    case 404:
      return 'Конспект не найден. Возможно, он был удалён.';
    case 413:
      return 'Файл слишком большой. Выберите документ до 20 МБ.';
    case 422:
      if (/не найден текст/i.test(raw)) {
        return 'В документе не найден текст. Выберите другой файл.';
      }
      if (/извлечь/i.test(raw)) {
        return 'Не удалось извлечь текст из документа. Проверьте, что файл не повреждён.';
      }
      return 'Не удалось обработать документ. Проверьте файл и попробуйте ещё раз.';
    case 503:
      if (/не успела|60 секунд|таймаут/i.test(raw)) {
        return 'Модель не успела ответить за 60 секунд. Попробуйте ещё раз.';
      }
      if (/пустой ответ/i.test(raw)) {
        return 'Модель вернула пустой ответ. Попробуйте ещё раз.';
      }
      return 'Локальная модель сейчас недоступна. Проверьте, что Ollama запущена.';
    default:
      return 'Не удалось обработать документ. Проверьте файл и попробуйте ещё раз.';
  }
}

export async function summarize(file) {
  const form = new FormData();
  form.append('file', file, file.name);
  const response = await request('/api/summarize', {
    method: 'POST',
    body: form,
  });
  return response.json();
}

export async function listSummaries() {
  const response = await request('/api/summaries');
  return response.json();
}

export async function getSummary(id) {
  const response = await request(`/api/summaries/${id}`);
  return response.json();
}

export async function checkModel() {
  const response = await request('/api/model-check');
  return response.json();
}

/* Download a summary in the given format; returns the suggested filename. */
export async function downloadSummary(id, format) {
  const response = await request(`/api/summaries/${id}/download?format=${format}`);
  const blob = await response.blob();
  const disposition = response.headers.get('Content-Disposition') || '';
  const filename = parseFilename(disposition, `summary.${format}`);

  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}

function parseFilename(disposition, fallback) {
  const match = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(disposition);
  if (match && match[1]) {
    try {
      return decodeURIComponent(match[1]);
    } catch (_error) {
      return match[1];
    }
  }
  return fallback;
}
