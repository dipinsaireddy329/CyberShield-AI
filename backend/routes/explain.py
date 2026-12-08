from functools import lru_cache
from pathlib import Path
import math

import pandas as pd
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sklearn.model_selection import train_test_split

from backend.routes.auth import get_current_user
from train import load, FEATURES

BASE_DIR = Path(__file__).resolve().parents[2]


class ExplainRequest(BaseModel):
    model: str = "stack"
    features: dict


@lru_cache(maxsize=1)
def reference_values():

    df = load(BASE_DIR / "data/train.csv")

    training, _ = train_test_split(
        df,
        test_size=0.30,
        stratify=df["Label"],
        random_state=42
    )

    reference = {}

    for feature in FEATURES:

        if feature == "Port Number":
            reference[feature] = str(
                training[feature].mode().iloc[0]
            )
        else:
            reference[feature] = float(
                training[feature].median()
            )

    return reference


def create_explain_router(models):

    router = APIRouter(
        prefix="/api",
        tags=["Explainable AI"]
    )

    @router.post(
        "/explain",
        dependencies=[Depends(get_current_user)]
    )
    def explain(request: ExplainRequest):

        if request.model not in models:
            raise HTTPException(400, "Invalid model")

        bundle = models[request.model]
        classifier = bundle["model"]
        features = bundle["features"]
        classes = bundle["classes"]

        missing = [
            f for f in features
            if f not in request.features
        ]

        if missing:
            raise HTTPException(
                422, f"Missing features: {missing}"
            )

        row = {}

        try:
            for feature in features:

                value = request.features[feature]

                if feature == "Port Number":
                    if value is None or isinstance(
                        value, (dict, list, bool)
                    ):
                        raise ValueError("Invalid Port Number")

                    row[feature] = str(value)

                else:
                    value = float(value)

                    if not math.isfinite(value):
                        raise ValueError(f"Invalid {feature}")

                    row[feature] = value

        except (ValueError, TypeError) as exc:
            raise HTTPException(422, str(exc))

        original = pd.DataFrame([row], columns=features)

        prediction = int(classifier.predict(original)[0])

        confidence = float(
            classifier.predict_proba(original)[0][prediction]
        )

        reference = reference_values()
        modified_rows = []

        for feature in features:

            modified = row.copy()
            modified[feature] = reference[feature]
            modified_rows.append(modified)

        modified_df = pd.DataFrame(
            modified_rows, columns=features
        )

        probabilities = classifier.predict_proba(modified_df)

        contributions = []

        for index, feature in enumerate(features):

            impact = (
                confidence - float(
                    probabilities[index][prediction]
                )
            ) * 100

            contributions.append({
                "feature": feature,
                "value": row[feature],
                "reference": reference[feature],
                "impact": round(impact, 4)
            })

        contributions.sort(
            key=lambda x: abs(x["impact"]),
            reverse=True
        )

        return {
            "model": request.model,
            "prediction": classes[prediction],
            "confidence": round(confidence * 100, 2),
            "method": "Single-feature reference perturbation",
            "contributions": contributions
        }

    return router
