from pathlib import Path
from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from backend.main import app as api_app

DIST = Path(__file__).resolve().parent.parent / "frontend" / "dist"

app = FastAPI(
    docs_url=None,
    redoc_url=None,
    openapi_url=None
)

@app.get("/")
def website():
    return FileResponse(DIST / "index.html")

@app.get("/shield.svg")
def favicon():
    return FileResponse(DIST / "shield.svg")

app.mount("/assets", StaticFiles(directory=DIST / "assets"))

app.mount("/", api_app)
