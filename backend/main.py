from typing import Literal
from fastapi import Depends
from backend.routes.auth import get_current_user

from pathlib import Path
import json
import math
import joblib
import pandas as pd

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

BASE_DIR = Path(__file__).resolve().parent.parent
MODEL_DIR = BASE_DIR / "models"

app = FastAPI(
    title="CyberShield AI",
    description="Cyber Threat Detection Using Machine Learning",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"]
)

MODELS = {}

for name in ["rf", "gb", "ada", "xgb", "stack"]:
    MODELS[name] = joblib.load(
        MODEL_DIR / f"{name}.joblib"
    )

METRICS = json.loads(
    (MODEL_DIR / "metrics.json").read_text()
)

class PredictionRequest(BaseModel):
    model: str = "stack"
    features: dict
    source: Literal["manual", "simulation"] = "manual"

@app.get("/")
def home():
    return {
        "application": "CyberShield AI",
        "status": "running",
        "models_loaded": len(MODELS)
    }

@app.get("/api/health")
def health():
    return {
        "status": "healthy",
        "models": list(MODELS.keys())
    }

@app.get("/api/metrics", dependencies=[Depends(get_current_user)])
def metrics():
    return METRICS

@app.get("/api/features", dependencies=[Depends(get_current_user)])
def features():
    return {
        "features": MODELS["stack"]["features"],
        "classes": MODELS["stack"]["classes"]
    }

@app.post("/api/predict", dependencies=[Depends(get_current_user)])
def predict(request: PredictionRequest, user=Depends(get_current_user)):

    if request.model not in MODELS:
        raise HTTPException(400, "Invalid model")

    bundle = MODELS[request.model]
    required = bundle["features"]

    missing = [
        f for f in required
        if f not in request.features
    ]

    if missing:
        raise HTTPException(
            422, f"Missing features: {missing}"
        )

    try:
        row = {}

        for feature in required:
            value = request.features[feature]

            if feature == "Port Number":
                if value is None or isinstance(value, (dict, list, bool)):
                    raise ValueError("Invalid Port Number")
                row[feature] = str(value)
            else:
                number = float(value)
                if not math.isfinite(number):
                    raise ValueError(f"Invalid {feature}")
                row[feature] = number

        df = pd.DataFrame([row], columns=required)

        model = bundle["model"]
        classes = bundle["classes"]

        result = int(model.predict(df)[0])
        probabilities = model.predict_proba(df)[0]

        label = classes[result]

        record_predictions(
            user["id"], request.model, request.source,
            [{
                "prediction": label,
                "confidence": round(float(max(probabilities)) * 100, 2),
                "is_threat": label != "Normal"
            }]
        )

        return {
            "model": request.model,
            "prediction": label,
            "confidence": round(
                float(max(probabilities)) * 100, 2
            ),
            "is_threat": label != "Normal",
            "probabilities": {
                name: round(float(prob) * 100, 2)
                for name, prob in zip(classes, probabilities)
            }
        }

    except (ValueError, TypeError) as exc:
        raise HTTPException(422, str(exc))


from backend.database.db import init_db
from backend.routes.auth import router as auth_router

init_db()
app.include_router(auth_router)


from functools import lru_cache
from sklearn.model_selection import train_test_split
from train import load, FEATURES, CLASSES

@lru_cache(maxsize=1)
def get_test_samples():
    df = load(BASE_DIR / "data/train.csv")
    _, test = train_test_split(
        df,
        test_size=0.30,
        stratify=df["Label"],
        random_state=42
    )
    return test

@app.get("/api/sample", dependencies=[Depends(get_current_user)])
def sample_record(label: str = "Random"):

    df = get_test_samples()

    if label != "Random":
        if label not in CLASSES:
            raise HTTPException(400, "Invalid category")
        df = df[df["Label"] == label]

    row = df.sample(n=1).iloc[0]

    return {
        "actual_label": row["Label"],
        "features": json.loads(row[FEATURES].to_json()),
        "source": "UNR-IDD held-out test dataset"
    }

from backend.routes.batch import create_batch_router

app.include_router(create_batch_router(MODELS))


from backend.routes.history import (
    router as history_router,
    init_history,
    record_predictions
)

init_history()
app.include_router(history_router)

from backend.routes.explain import create_explain_router

app.include_router(create_explain_router(MODELS))

from backend.routes.admin import router as admin_router

app.include_router(admin_router)
