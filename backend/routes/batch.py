from backend.routes.history import record_predictions
import csv
import io
import re
from collections import Counter

import numpy as np
import pandas as pd

from fastapi import APIRouter, UploadFile, File, Depends, HTTPException
from backend.routes.auth import get_current_user

MAX_BYTES = 10 * 1024 * 1024
MAX_ROWS = 50000

def key(value):
    return re.sub(r'[^a-z0-9]', '', str(value).lower())

def create_batch_router(models):

    router = APIRouter(
        prefix="/api",
        tags=["Batch Detection"]
    )

    @router.post(
        "/batch",
        dependencies=[Depends(get_current_user)]
    )
    def batch_predict(
        file: UploadFile = File(...),
        model: str = "stack",
        user=Depends(get_current_user)
    ):
        if model not in models:
            raise HTTPException(400, "Invalid model")

        if not (file.filename or "").lower().endswith(".csv"):
            raise HTTPException(400, "Upload a CSV file")

        content = file.file.read(MAX_BYTES + 1)

        if len(content) > MAX_BYTES:
            raise HTTPException(413, "Maximum file size is 10 MB")

        try:
            reader = csv.reader(
                io.StringIO(content.decode("utf-8-sig")),
                strict=True
            )

            headers = next(reader, [])
            keys = [key(h) for h in headers]

            if len(keys) != len(set(keys)):
                raise ValueError("Duplicate column names")

            rows = []

            for row in reader:
                if not row:
                    continue

                if len(row) != len(headers):
                    raise ValueError("Inconsistent CSV column count")

                rows.append(row)

                if len(rows) > MAX_ROWS:
                    raise ValueError("Maximum 50,000 records allowed")

            df = pd.DataFrame(rows, columns=headers)

        except (ValueError, UnicodeError, csv.Error) as exc:
            raise HTTPException(422, str(exc))

        if df.empty:
            raise HTTPException(422, "CSV contains no records")

        bundle = models[model]
        features = bundle["features"]
        classes = bundle["classes"]

        lookup = {key(c): c for c in df.columns}

        missing = [
            f for f in features
            if key(f) not in lookup
        ]

        if missing:
            raise HTTPException(
                422, f"Missing required columns: {missing}"
            )

        X = df[
            [lookup[key(f)] for f in features]
        ].copy()

        X.columns = features

        try:
            X["Port Number"] = X["Port Number"].str.strip()

            if (X["Port Number"] == "").any():
                raise ValueError("Empty Port Number")

            for column in features:
                if column != "Port Number":
                    X[column] = pd.to_numeric(
                        X[column], errors="raise"
                    )

                    if not np.isfinite(X[column]).all():
                        raise ValueError(
                            f"Invalid values in {column}"
                        )

        except (ValueError, TypeError) as exc:
            raise HTTPException(422, str(exc))

        actual = None

        if "label" in lookup:
            mapping = {key(c): c for c in classes}

            actual = df[lookup["label"]].map(key).map(mapping)

            if actual.isna().any():
                raise HTTPException(
                    422, "CSV contains unsupported actual labels"
                )

            actual = actual.tolist()

        classifier = bundle["model"]
        results = []

        for start in range(0, len(X), 2000):

            chunk = X.iloc[start:start + 2000]

            predictions = classifier.predict(chunk)
            probabilities = classifier.predict_proba(chunk)

            for i, prediction in enumerate(predictions):

                index = start + i
                label = classes[int(prediction)]

                results.append({
                    "row": index + 1,
                    "prediction": label,
                    "confidence": round(
                        float(probabilities[i].max()) * 100, 2
                    ),
                    "is_threat": label != "Normal",
                    "actual_label": actual[index]
                        if actual is not None else None
                })

        record_predictions(
            user["id"], model, "batch", results
        )

        counts = Counter(
            r["prediction"] for r in results
        )

        total = len(results)
        normal = counts.get("Normal", 0)

        accuracy = None

        if actual is not None:
            correct = sum(
                r["prediction"] == r["actual_label"]
                for r in results
            )

            accuracy = round(correct / total * 100, 2)

        return {
            "filename": file.filename,
            "model": model,
            "total": total,
            "normal": normal,
            "threats": total - normal,
            "distribution": {
                c: counts.get(c, 0) for c in classes
            },
            "accuracy": accuracy,
            "results": results
        }

    return router
