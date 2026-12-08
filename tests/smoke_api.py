import json
import csv
import io
import uuid
import secrets
from urllib.request import Request, urlopen
from urllib.error import HTTPError

from backend.database.db import get_db

BASE = "http://127.0.0.1:8000"
PASSED = 0

uid = uuid.uuid4().hex[:12]

emails = [
    f"test-{uid}-a@example.com",
    f"test-{uid}-b@example.com"
]

password = secrets.token_urlsafe(24)

def request(path, method="GET", data=None,
            token=None, content_type="application/json"):

    headers = {"Content-Type": content_type}

    if token:
        headers["Authorization"] = f"Bearer {token}"

    if isinstance(data, dict):
        data = json.dumps(data).encode()

    req = Request(
        BASE + path,
        data=data,
        headers=headers,
        method=method
    )

    try:
        with urlopen(req, timeout=120) as response:
            return response.status, json.loads(response.read())

    except HTTPError as exc:
        return exc.code, json.loads(exc.read())


def check(name, condition):

    global PASSED

    if not condition:
        raise AssertionError(f"FAIL: {name}")

    PASSED += 1
    print(f"PASS {PASSED:02d} | {name}", flush=True)


def register_and_login(email):

    status, data = request(
        "/api/auth/register",
        "POST",
        {
            "name": "CyberShield Test User",
            "email": email,
            "password": password
        }
    )

    check("User registration", status == 201)

    status, data = request(
        "/api/auth/login",
        "POST",
        {"email": email, "password": password}
    )

    check("User login", status == 200)
    check("JWT token issued", bool(data.get("access_token")))
    check("Default role is user", data["user"]["role"] == "user")

    return data["access_token"]


try:

    print("\nCYBERSHIELD AI - API INTEGRATION TEST\n")

    status, data = request("/api/health")

    check("Backend health", status == 200)
    check("Five ML models loaded", len(data["models"]) == 5)

    for endpoint in [
        "/api/metrics",
        "/api/features",
        "/api/sample",
        "/api/history",
        "/api/admin/overview",
        "/api/admin/users"
    ]:
        status, _ = request(endpoint)
        check(f"Unauthenticated protection: {endpoint}", status == 401)

    token_a = register_and_login(emails[0])
    token_b = register_and_login(emails[1])

    status, _ = request(
        "/api/auth/login",
        "POST",
        {
            "email": emails[0],
            "password": "InvalidPassword"
        }
    )

    check("Incorrect password rejected", status == 401)

    status, _ = request(
        "/api/admin/overview",
        token=token_a
    )

    check("Normal user denied admin access", status == 403)

    status, _ = request(
        "/api/admin/users",
        token=token_a
    )

    check("Normal user denied user directory", status == 403)

    status, _ = request(
        "/api/history",
        token="invalid-token"
    )

    check("Invalid JWT rejected", status == 401)

    status, metrics = request(
        "/api/metrics",
        token=token_a
    )

    check("Authenticated metrics API", status == 200)

    status, sample = request(
        "/api/sample?label=Normal",
        token=token_a
    )

    check("Real sample loaded", status == 200)
    check("Sample has 20 features", len(sample["features"]) == 20)

    for model in ["rf", "gb", "ada", "xgb", "stack"]:

        status, result = request(
            "/api/predict",
            "POST",
            {
                "model": model,
                "features": sample["features"]
            },
            token=token_a
        )

        check(
            f"Prediction using {model}",
            status == 200
            and result.get("prediction") in metrics["classes"]
        )

    status, _ = request(
        "/api/predict",
        "POST",
        {"model": "stack", "features": {}},
        token=token_a
    )

    check("Missing features rejected", status == 422)

    status, _ = request(
        "/api/predict",
        "POST",
        {
            "model": "invalid",
            "features": sample["features"]
        },
        token=token_a
    )

    check("Invalid model rejected", status == 400)

    status, result = request(
        "/api/predict",
        "POST",
        {
            "model": "stack",
            "source": "simulation",
            "features": sample["features"]
        },
        token=token_a
    )

    check("Simulation prediction", status == 200)

    status, result = request(
        "/api/explain",
        "POST",
        {
            "model": "stack",
            "features": sample["features"]
        },
        token=token_a
    )

    check(
        "Explainable AI returns 20 feature effects",
        status == 200
        and len(result["contributions"]) == 20
    )

    # Create a small CSV using valid dataset values.
    output = io.StringIO()

    writer = csv.DictWriter(
        output,
        fieldnames=list(sample["features"]) + ["Label"]
    )

    writer.writeheader()

    for _ in range(2):
        writer.writerow({
            **sample["features"],
            "Label": sample["actual_label"]
        })

    boundary = "CyberShieldBoundary" + uid

    body = (
        f"--{boundary}\r\n"
        'Content-Disposition: form-data; '
        'name="file"; filename="test.csv"\r\n'
        "Content-Type: text/csv\r\n\r\n"
        + output.getvalue()
        + f"\r\n--{boundary}--\r\n"
    ).encode()

    status, result = request(
        "/api/batch?model=stack",
        "POST",
        body,
        token=token_a,
        content_type=f"multipart/form-data; boundary={boundary}"
    )

    check(
        "CSV batch detection",
        status == 200 and result.get("total") == 2
    )

    status, history = request(
        "/api/history",
        token=token_a
    )

    check(
        "All eight predictions saved",
        status == 200 and history["total"] == 8
    )

    check(
        "Correct prediction sources stored",
        {r["source"] for r in history["records"]}
        == {"manual", "simulation", "batch"}
    )

    status, history = request(
        "/api/history",
        token=token_b
    )

    check(
        "User history isolation",
        status == 200 and history["total"] == 0
    )

    print("\n" + "=" * 50)
    print(f"SUCCESS: ALL {PASSED} CHECKS PASSED")
    print("=" * 50)

finally:

    # Remove only the temporary accounts from this test.
    with get_db() as conn:

        for email in emails:

            user = conn.execute(
                "SELECT id FROM users WHERE email = ?",
                (email,)
            ).fetchone()

            if user:

                conn.execute(
                    "DELETE FROM predictions WHERE user_id = ?",
                    (user["id"],)
                )

                conn.execute(
                    "DELETE FROM users WHERE id = ?",
                    (user["id"],)
                )

    print("Temporary test accounts cleaned up.")
