from fastapi import APIRouter, Depends, HTTPException, Query

from backend.database.db import get_db
from backend.routes.auth import get_current_user

router = APIRouter(prefix="/api/admin", tags=["Administration"])


def require_admin(user=Depends(get_current_user)):
    if user["role"] != "admin":
        raise HTTPException(403, "Administrator access required")
    return user


@router.get("/overview")
def overview(user=Depends(require_admin)):

    with get_db() as conn:

        users = conn.execute(
            "SELECT COUNT(*) FROM users"
        ).fetchone()[0]

        admins = conn.execute(
            "SELECT COUNT(*) FROM users WHERE role = 'admin'"
        ).fetchone()[0]

        predictions = conn.execute("""
            SELECT COUNT(*) AS total,
                   COALESCE(SUM(is_threat), 0) AS threats
            FROM predictions
        """).fetchone()

        distribution = conn.execute("""
            SELECT prediction, COUNT(*) AS count
            FROM predictions
            GROUP BY prediction
            ORDER BY count DESC
        """).fetchall()

        recent = conn.execute("""
            SELECT p.id, u.name, p.model, p.source,
                   p.prediction, p.confidence,
                   p.is_threat, p.created_at
            FROM predictions p
            JOIN users u ON p.user_id = u.id
            ORDER BY p.id DESC
            LIMIT 20
        """).fetchall()

    return {
        "users": users,
        "admins": admins,
        "predictions": predictions["total"],
        "threats": predictions["threats"],
        "normal": predictions["total"] - predictions["threats"],
        "distribution": [dict(row) for row in distribution],
        "recent": [dict(row) for row in recent]
    }


@router.get("/users")
def list_users(
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    user=Depends(require_admin)
):

    with get_db() as conn:

        total = conn.execute(
            "SELECT COUNT(*) FROM users"
        ).fetchone()[0]

        rows = conn.execute("""
            SELECT id, name, email, role, created_at
            FROM users
            ORDER BY id DESC
            LIMIT ? OFFSET ?
        """, (limit, offset)).fetchall()

    return {
        "total": total,
        "users": [dict(row) for row in rows]
    }
