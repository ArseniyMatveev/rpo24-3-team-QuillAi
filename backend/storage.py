import sqlite3
from datetime import datetime
from pathlib import Path


DB_PATH = Path(__file__).resolve().parent.parent / "quillai.db"

PUBLIC_COLUMNS = (
    "id, filename, summary, created_at, truncated, original_mime, "
    "(original_blob IS NOT NULL) AS has_original"
)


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
                created_at TEXT NOT NULL,
                truncated INTEGER NOT NULL DEFAULT 0,
                original_blob BLOB,
                original_mime TEXT
            )
            """
        )

        # Lightweight migrations for databases created by earlier versions.
        columns = {
            row["name"]
            for row in conn.execute("PRAGMA table_info(summaries)").fetchall()
        }
        if "truncated" not in columns:
            conn.execute(
                "ALTER TABLE summaries ADD COLUMN truncated INTEGER NOT NULL DEFAULT 0"
            )
        if "original_blob" not in columns:
            conn.execute("ALTER TABLE summaries ADD COLUMN original_blob BLOB")
        if "original_mime" not in columns:
            conn.execute("ALTER TABLE summaries ADD COLUMN original_mime TEXT")


def _public(row: sqlite3.Row) -> dict:
    data = dict(row)
    if "truncated" in data:
        data["truncated"] = bool(data["truncated"])
    if "has_original" in data:
        data["has_original"] = bool(data["has_original"])
    return data


def save(
    filename: str,
    summary: str,
    *,
    original: bytes | None = None,
    original_mime: str | None = None,
    truncated: bool = False,
) -> dict:
    created_at = datetime.utcnow().isoformat()
    with _connect() as conn:
        cur = conn.execute(
            """
            INSERT INTO summaries (
                filename, summary, created_at, truncated, original_blob, original_mime
            ) VALUES (?, ?, ?, ?, ?, ?)
            """,
            (
                filename,
                summary,
                created_at,
                int(truncated),
                original,
                original_mime,
            ),
        )
        new_id = cur.lastrowid
    return get(new_id)


def get(summary_id: int) -> dict | None:
    with _connect() as conn:
        row = conn.execute(
            f"SELECT {PUBLIC_COLUMNS} FROM summaries WHERE id = ?",
            (summary_id,),
        ).fetchone()
    return _public(row) if row else None


def get_original(summary_id: int) -> dict | None:
    with _connect() as conn:
        row = conn.execute(
            """
            SELECT filename, original_mime, original_blob
            FROM summaries
            WHERE id = ?
            """,
            (summary_id,),
        ).fetchone()
    if not row or row["original_blob"] is None:
        return None
    return dict(row)


def list_all() -> list[dict]:
    with _connect() as conn:
        rows = conn.execute(
            f"SELECT {PUBLIC_COLUMNS} FROM summaries ORDER BY id DESC"
        ).fetchall()
    return [_public(r) for r in rows]
