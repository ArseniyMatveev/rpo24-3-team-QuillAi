import httpx


MODEL = "qwen2.5:3b"
OLLAMA_URL = "http://localhost:11434/api/chat"


class ModelError(Exception):
    """Ошибка при обращении к локальной модели."""


def ask_model(prompt: str) -> str:
    try:
        response = httpx.post(
            OLLAMA_URL,
            json={
                "model": MODEL,
                "stream": False,
                "messages": [{"role": "user", "content": prompt}],
            },
            timeout=60,
        )
        response.raise_for_status()
    except httpx.ConnectError as e:
        raise ModelError("Локальная модель недоступна. Запущена ли Ollama?") from e
    except httpx.TimeoutException as e:
        raise ModelError("Модель не успела ответить за 60 секунд.") from e
    except httpx.HTTPStatusError as e:
        raise ModelError(f"Модель вернула ошибку: {e.response.status_code}") from e

    content = response.json().get("message", {}).get("content", "").strip()
    if not content:
        raise ModelError("Модель вернула пустой ответ.")
    return content


def summarize(text: str) -> str:
    text = text[:20_000]
    prompt = (
        "Ты — сервис QuillAI. Сделай краткий конспект текста. "
        "Сохрани ключевые смыслы. Не добавляй факты, которых нет в исходном тексте. "
        "Верни только конспект, без пояснений.\n\n"
        f"Текст:\n{text}"
    )
    return ask_model(prompt)