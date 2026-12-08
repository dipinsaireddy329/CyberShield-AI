from fastapi import APIRouter, Depends, Query
from backend.database.db import get_db
from backend.routes.auth import get_current_user

router = APIRouter(prefix="/api", tags=["Prediction History"])

def init_history():
    with get_db() as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS predictions (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL,
                model TEXT NOT NULL,
                source TEXT NOT NULL,
                prediction TEXT NOT NULL,
                confidence REAL NOT NULL,
                actual_label TEXT,
                is_threat INTEGER NOT NULL,
                created_at TEXT NOT NULL DEFAULT
                    (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
                FOREIGN KEY(user_id) REFERENCES users(id)
            )
        """)

        conn.execute("""
            CREATE INDEX IF NOT EXISTS idx_prediction_user
            ON predictions(user_id, id)
        """)

def record_predictions(user_id, model, source, results):
    with get_db() as conn:
        conn.executemany("""
            INSERT INTO predictions
            (user_id, model, source, prediction,
             confidence, actual_label, is_threat)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        """, [
            (
                user_id,
                model,
                source,
                r["prediction"],
                r["confidence"],
                r.get("actual_label"),
                int(r["is_threat"])
            )
            for r in results
        ])

@router.get("/history")
def history(
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    user=Depends(get_current_user)
):
    with get_db() as conn:
        summary = conn.execute("""
            SELECT COUNT(*) AS total,
                   COALESCE(SUM(is_threat), 0) AS threats
            FROM predictions
            WHERE user_id = ?
        """, (user["id"],)).fetchone()

        rows = conn.execute("""
            SELECT id, model, source, prediction,
                   confidence, actual_label,
                   is_threat, created_at
            FROM predictions
            WHERE user_id = ?
            ORDER BY id DESC
            LIMIT ? OFFSET ?
        """, (user["id"], limit, offset)).fetchall()

    return {
        "total": summary["total"],
        "threats": summary["threats"],
        "normal": summary["total"] - summary["threats"],
        "records": [dict(row) for row in rows]
    }
