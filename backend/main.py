from pathlib import Path
import mimetypes
from urllib.parse import quote

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles

from backend import extract, llm, storage
from fastapi import Response
from backend import exporters

app = FastAPI(title="QuillAI — конспектирование документов")

FRONTEND_PATH = Path(__file__).resolve().parent.parent / "frontend"
TEMPLATE_PATH = FRONTEND_PATH / "templates" / "index.html"
STATIC_PATH = FRONTEND_PATH / "static"

MAX_FILE_SIZE = 20 * 1024 * 1024  # 20 МБ
MAX_TEXT_LENGTH = 12_000


@app.on_event("startup")
def _startup():
    storage.init_db()


@app.get("/", response_class=HTMLResponse)
def index():
    with open(TEMPLATE_PATH, encoding="utf-8") as f:
        return f.read()


@app.post("/api/summarize")
async def summarize_file(file: UploadFile = File(...)):
    filename = file.filename or ""
    suffix = Path(filename).suffix.lower()

    if suffix not in extract.ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Неподдерживаемый формат: {suffix}. Разрешены: {', '.join(sorted(extract.ALLOWED_EXTENSIONS))}",
        )

    data = await file.read()
    if len(data) > MAX_FILE_SIZE:
        raise HTTPException(status_code=413, detail="Файл больше 20 МБ.")
    if not data:
        raise HTTPException(status_code=400, detail="Файл пустой.")

    try:
        text = extract.extract_text(filename, data)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=422, detail=f"Не удалось извлечь текст: {e}")

    if not text.strip():
        raise HTTPException(status_code=422, detail="В файле не найден текст.")

    truncated = len(text) > MAX_TEXT_LENGTH
    text = text[:MAX_TEXT_LENGTH]

    try:
        summary = llm.summarize(text)
    except llm.ModelError as e:
        raise HTTPException(status_code=503, detail=str(e))

    original_mime = (
        mimetypes.guess_type(filename)[0]
        or file.content_type
        or "application/octet-stream"
    )
    record = storage.save(
        filename,
        summary,
        original=data,
        original_mime=original_mime,
        truncated=truncated,
    )
    return record


@app.get("/api/summaries")
def list_summaries():
    return storage.list_all()


@app.get("/api/summaries/{summary_id}")
def get_summary(summary_id: int):
    record = storage.get(summary_id)
    if not record:
        raise HTTPException(status_code=404, detail="Конспект не найден.")
    return record


@app.get("/api/summaries/{summary_id}/original")
def get_original(summary_id: int):
    record = storage.get_original(summary_id)
    if not record:
        raise HTTPException(status_code=404, detail="Оригинал документа не сохранён.")

    mime = (
        record.get("original_mime")
        or mimetypes.guess_type(record["filename"])[0]
        or "application/octet-stream"
    )
    filename = Path(record["filename"]).name
    disposition = f"inline; filename*=UTF-8''{quote(filename)}"

    return Response(
        content=record["original_blob"],
        media_type=mime,
        headers={
            "Content-Disposition": disposition,
            "X-Content-Type-Options": "nosniff",
        },
    )


@app.get("/api/model-check")
def model_check():
    try:
        answer = llm.ask_model("Ответь одним словом: ты работаешь?")
    except llm.ModelError as e:
        raise HTTPException(status_code=503, detail=str(e))
    return {"model_answer": answer}


@app.get("/api/summaries/{summary_id}/download")
def download_summary(summary_id: int, format: str = "txt"):
    record = storage.get(summary_id)
    if not record:
        raise HTTPException(status_code=404, detail="Конспект не найден.")

    fmt = format.lower()
    if fmt not in exporters.EXPORTERS:
        raise HTTPException(
            status_code=400,
            detail=f"Неподдерживаемый формат: {fmt}. Разрешены: txt, docx, pdf.",
        )

    data, media_type, filename = exporters.EXPORTERS[fmt](record["summary"])
    return Response(
        content=data,
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


app.mount("/static", StaticFiles(directory=STATIC_PATH), name="static")