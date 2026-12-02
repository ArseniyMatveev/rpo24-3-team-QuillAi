import io

import fitz  # pymupdf
from docx import Document


ALLOWED_EXTENSIONS = {".txt", ".docx", ".pdf"}


def _extract_txt(data: bytes) -> str:
    return data.decode("utf-8", errors="replace")


def _extract_docx(data: bytes) -> str:
    doc = Document(io.BytesIO(data))
    parts = []
    for para in doc.paragraphs:
        text = para.text.strip()
        if not text:
            continue
        if para.style and para.style.name.startswith("Heading"):
            level = para.style.name.replace("Heading", "").strip() or "1"
            parts.append("#" * int(level) + " " + text)
        else:
            parts.append(text)
    return "\n\n".join(parts)


def _extract_pdf(data: bytes) -> str:
    doc = fitz.open(stream=data, filetype="pdf")
    pages = []
    for page in doc:
        pages.append(page.get_text("text"))
    doc.close()
    return "\n\n".join(p.strip() for p in pages if p.strip())


def extract_text(filename: str, data: bytes) -> str:
    name = filename.lower()

    if name.endswith(".txt"):
        return _extract_txt(data)
    if name.endswith(".docx"):
        return _extract_docx(data)
    if name.endswith(".pdf"):
        return _extract_pdf(data)

    raise ValueError(f"Неподдерживаемый формат файла: {filename}")