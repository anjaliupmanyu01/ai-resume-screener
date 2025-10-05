import importlib
from unittest.mock import patch

import pytest


@pytest.fixture(scope="module")
def client():
    with patch("nltk.corpus.stopwords.words", return_value=["and", "the"]):
        app_module = importlib.import_module("app")
    app_module.app.config.update(TESTING=True)
    return app_module.app.test_client()


def test_analyze_returns_expected_keys(client):
    response = client.post(
        "/analyze",
        json={
            "resume": "Experienced Python developer with React skills",
            "jd": "Looking for a Python developer who knows React",
        },
    )

    assert response.status_code == 200
    data = response.get_json()
    assert isinstance(data, dict)
    for key in ["matched_skills", "missing_skills", "score", "feedback", "suggestions"]:
        assert key in data


def test_analyze_missing_fields_returns_400(client):
    response = client.post("/analyze", json={"resume": "", "jd": ""})
    assert response.status_code == 400
    body = response.get_json()
    assert body["error"] == "Both resume and job description required"
