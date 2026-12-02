import sqlite3
from datetime import datetime
from pathlib import Path


DB_PATH = Path(__file__).resolve().parent.parent / "quillai.db"


def _connect():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    with _connect() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS summaries (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                filename TEXT NOT NULL,
                summary TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
            """
        )


def save(filename: str, summary: str) -> dict:
    created_at = datetime.utcnow().isoformat()
    with _connect() as conn:
        cur = conn.execute(
            "INSERT INTO summaries (filename, summary, created_at) VALUES (?, ?, ?)",
            (filename, summary, created_at),
        )
        new_id = cur.lastrowid
    return get(new_id)


def get(summary_id: int) -> dict | None:
    with _connect() as conn:
        row = conn.execute(
            "SELECT id, filename, summary, created_at FROM summaries WHERE id = ?",
            (summary_id,),
        ).fetchone()
    return dict(row) if row else None


def list_all() -> list[dict]:
    with _connect() as conn:
        rows = conn.execute(
            "SELECT id, filename, summary, created_at FROM summaries ORDER BY id DESC"
        ).fetchall()
    return [dict(r) for r in rows]