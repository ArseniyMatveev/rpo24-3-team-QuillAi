import httpx

from backend.prompts import SYSTEM_PROMPT, USER_TEMPLATE

MODEL = "qwen2.5:3b"
OLLAMA_URL = "http://localhost:11434/api/chat"


class ModelError(Exception):
    """Ошибка при обращении к локальной модели."""


def ask_model(
    prompt: str,
    system: str | None = None,
    *,
    max_tokens: int = 512,
    temperature: float = 0.1,
) -> str:
    messages = []
    if system:
        messages.append({"role": "system", "content": system})
    messages.append({"role": "user", "content": prompt})

    try:
        response = httpx.post(
            OLLAMA_URL,
            json={
                "model": MODEL,
                "stream": False,
                "messages": messages,
                "options": {
                    "temperature": temperature,
                    "top_p": 0.8,
                    "top_k": 20,
                    "repeat_penalty": 1.05,
                    "num_predict": max_tokens,
                },
            },
            timeout=120,
        )
        response.raise_for_status()
    except httpx.ConnectError as e:
        raise ModelError("Локальная модель недоступна. Запущена ли Ollama?") from e
    except httpx.TimeoutException as e:
        raise ModelError("Модель не успела ответить за 120 секунд.") from e
    except httpx.HTTPStatusError as e:
        raise ModelError(f"Модель вернула ошибку: {e.response.status_code}") from e

    content = response.json().get("message", {}).get("content", "").strip()
    if not content:
        raise ModelError("Модель вернула пустой ответ.")
    return content


def _target_range(source_len: int) -> tuple[int, int]:
    est_words = max(1, source_len // 6)
    min_w = max(40, min(200, int(est_words * 0.25)))
    max_w = max(70, min(250, int(est_words * 0.40)))
    if max_w <= min_w + 20:
        max_w = min_w + 30
    return min_w, max_w


def _clean(raw: str) -> str:
    text = raw.strip()
    if text.startswith("```"):
        text = text.strip("`")
        text = text.split("\n", 1)[1] if "\n" in text else text
    for junk in (
        "Вот конспект:", "Вот краткий конспект:", "Конспект:",
        "Конечно, вот конспект:", "Краткий конспект текста:",
        "Краткое содержание:", "Итак,", "Данный текст",
    ):
        if text.lower().startswith(junk.lower()):
            text = text[len(junk):].lstrip()
    return text.strip()


def summarize(text: str) -> str:
    text = text[:20_000]
    source_len = len(text.strip())

    if source_len == 0:
        return "В тексте нет содержимого для конспекта."

    if source_len < 300:
        return _clean(
            ask_model(
                f"Сожми в одно короткое предложение:\n\n<TEXT>\n{text}\n</TEXT>",
                system="Сожми текст в одно предложение. Только факты, без вступлений.",
                max_tokens=120,
            )
        )

    min_w, max_w = _target_range(source_len)

    raw = ask_model(
        USER_TEMPLATE.format(text=text, min_words=min_w, max_words=max_w),
        system=SYSTEM_PROMPT.format(min_words=min_w, max_words=max_w),
        max_tokens=int(max_w * 5),
    )

    return _clean(raw) or "В тексте недостаточно содержания для конспекта."