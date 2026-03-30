"""
SQLite persistence layer for audit data.
Database file: backend/data/audits.db
"""
import os
import json
import sqlite3
from datetime import datetime, timezone
from contextlib import contextmanager

DB_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "data")
DB_PATH = os.path.join(DB_DIR, "audits.db")


def _ensure_dir():
    os.makedirs(DB_DIR, exist_ok=True)


@contextmanager
def get_db():
    """Context manager that yields a sqlite3 connection with row_factory set."""
    _ensure_dir()
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def init_db():
    """Create the audits table if it doesn't exist."""
    with get_db() as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS audits (
                id TEXT PRIMARY KEY,
                patient_name TEXT NOT NULL,
                patient_id TEXT NOT NULL,
                note_type TEXT NOT NULL,
                clinical_note_content TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'pending',
                compliance_score REAL DEFAULT 0,
                human_coding TEXT NOT NULL,
                ai_suggestions TEXT DEFAULT '[]',
                discrepancies TEXT DEFAULT '[]',
                overall_recommendation TEXT DEFAULT '',
                estimated_revenue_impact TEXT,
                processed_at TEXT,
                submitted_at TEXT NOT NULL
            )
        """)


# ─── CRUD Operations ────────────────────────────────────────────────────────

def insert_audit(record: dict) -> None:
    """Insert a new audit record."""
    with get_db() as conn:
        conn.execute("""
            INSERT INTO audits (
                id, patient_name, patient_id, note_type, clinical_note_content,
                status, compliance_score, human_coding, ai_suggestions,
                discrepancies, overall_recommendation, estimated_revenue_impact,
                processed_at, submitted_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            record["id"],
            record["patientName"],
            record["patientId"],
            record["noteType"],
            record["clinicalNoteContent"],
            record["status"],
            record["complianceScore"],
            json.dumps(record["humanCoding"]),
            json.dumps(record["aiSuggestions"]),
            json.dumps(record["discrepancies"]),
            record["overallRecommendation"],
            record["estimatedRevenueImpact"],
            record["processedAt"],
            record["submittedAt"],
        ))


def get_audit(audit_id: str) -> dict | None:
    """Fetch a single audit by ID, returns None if not found."""
    with get_db() as conn:
        row = conn.execute("SELECT * FROM audits WHERE id = ?", (audit_id,)).fetchone()
        if not row:
            return None
        return _row_to_dict(row)


def list_audits() -> list[dict]:
    """List all audits ordered by submission date (newest first)."""
    with get_db() as conn:
        rows = conn.execute(
            "SELECT * FROM audits ORDER BY submitted_at DESC"
        ).fetchall()
        return [_row_to_dict(row) for row in rows]


def update_audit(audit_id: str, updates: dict) -> None:
    """Update specific fields of an audit record."""
    with get_db() as conn:
        # Build SET clause dynamically
        field_map = {
            "status": "status",
            "complianceScore": "compliance_score",
            "aiSuggestions": "ai_suggestions",
            "discrepancies": "discrepancies",
            "overallRecommendation": "overall_recommendation",
            "estimatedRevenueImpact": "estimated_revenue_impact",
            "processedAt": "processed_at",
        }
        sets = []
        values = []
        for key, col in field_map.items():
            if key in updates:
                sets.append(f"{col} = ?")
                val = updates[key]
                # JSON-serialize lists/dicts
                if isinstance(val, (list, dict)):
                    val = json.dumps(val)
                values.append(val)

        if not sets:
            return

        values.append(audit_id)
        conn.execute(
            f"UPDATE audits SET {', '.join(sets)} WHERE id = ?",
            values,
        )


def _row_to_dict(row: sqlite3.Row) -> dict:
    """Convert a sqlite3.Row to the dict shape the frontend expects."""
    return {
        "id": row["id"],
        "patientName": row["patient_name"],
        "patientId": row["patient_id"],
        "noteType": row["note_type"],
        "clinicalNoteContent": row["clinical_note_content"],
        "status": row["status"],
        "complianceScore": row["compliance_score"],
        "humanCoding": json.loads(row["human_coding"]),
        "aiSuggestions": json.loads(row["ai_suggestions"]),
        "discrepancies": json.loads(row["discrepancies"]),
        "overallRecommendation": row["overall_recommendation"],
        "estimatedRevenueImpact": row["estimated_revenue_impact"],
        "processedAt": row["processed_at"],
        "submittedAt": row["submitted_at"],
    }
