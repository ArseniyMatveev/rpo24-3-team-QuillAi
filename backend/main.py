from pathlib import Path

from fastapi import FastAPI, File, UploadFile
from fastapi.responses import HTMLResponse

from backend import extract, llm, storage

app = FastAPI(title="QuillAI — конспектирование документов")

TEMPLATE_PATH = Path(__file__).resolve().parent.parent / "frontend" / "templates" / "index.html"

@app.on_event("startup")
def _startup():
    storage.init_db()
@app.get("/", response_class=HTMLResponse)
def index():
    with open(TEMPLATE_PATH, encoding="utf-8") as f:
        return f.read()


@app.post("/api/summarize")
async def summarize_file(file: UploadFile = File(...)):
    data = await file.read()
    text = extract.extract_text(file.filename, data)
    summary = llm.summarize(text)
    return storage.save(file.filename, summary)


@app.get("/api/model-check")
def model_check():
    answer = llm.ask_model("Ответь одним словом: ты работаешь?")
    return {"model_answer": answer}
