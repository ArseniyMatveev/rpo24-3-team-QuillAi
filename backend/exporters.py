import io

from docx import Document
from fpdf import FPDF


def to_txt(summary: str) -> tuple[bytes, str, str]:
    return summary.encode("utf-8"), "text/plain; charset=utf-8", "summary.txt"


def to_docx(summary: str) -> tuple[bytes, str, str]:
    doc = Document()
    doc.add_heading("Конспект QuillAI", level=1)
    for para in summary.split("\n\n"):
        doc.add_paragraph(para)
    buf = io.BytesIO()
    doc.save(buf)
    return (
        buf.getvalue(),
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "summary.docx",
    )


def to_pdf(summary: str) -> tuple[bytes, str, str]:
    pdf = FPDF()
    pdf.add_page()
    pdf.set_font("Helvetica", size=12)
    pdf.multi_cell(0, 8, summary)
    data = pdf.output(dest="S").encode("latin-1")
    return data, "application/pdf", "summary.pdf"


EXPORTERS = {
    "txt": to_txt,
    "docx": to_docx,
    "pdf": to_pdf,
}