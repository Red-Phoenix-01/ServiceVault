import os
import requests
import pytest

BASE_URL = os.environ.get("EXPO_PUBLIC_BACKEND_URL") or os.environ.get("EXPO_BACKEND_URL")


@pytest.fixture(scope="session")
def api():
    assert BASE_URL, "Public backend URL is not configured"
    return requests.Session()


def test_seeded_logins(api):
    for email in ("tech@servicevault.com", "senior@servicevault.com", "manager@servicevault.com"):
        response = api.post(f"{BASE_URL}/api/auth/login", json={"email": email, "password": "ServiceVault123!"})
        assert response.status_code == 200
        assert response.json()["user"]["email"] == email


def test_extract_exact_scenario(api):
    response = api.post(f"{BASE_URL}/api/diagnosis/extract", json={
        "description": "LG Split AC starts normally but after around 10 minutes cooling decreases, compressor stops, and outdoor unit becomes very hot.",
        "equipment_type": "Split AC", "brand": "LG", "model": "LS-Q18",
    })
    assert response.status_code == 200
    data = response.json()
    ids = {item["id"] for item in data["symptoms"]}
    assert {"reduced-cooling", "compressor-stops", "outdoor-overheating"}.issubset(ids)
    assert "observations" in data["note"].lower()


def test_rank_is_overlapping_and_has_evidence(api):
    response = api.post(f"{BASE_URL}/api/diagnosis/rank", json={"equipment_type": "Split AC", "brand": "LG", "model": "LS-Q18", "symptoms": ["reduced-cooling", "compressor-stops", "outdoor-overheating", "delayed-cooling"]})
    assert response.status_code == 200
    data = response.json()
    assert data["recommended"]["cause_id"] == "condenser-airflow"
    assert data["recommended"]["score"] >= 70
    assert len(data["alternatives"]) >= 2
    assert data["recommended"]["cases"] and data["recommended"]["solutions"]


def test_case_persistence_and_pending_review(api):
    payload = {"equipment_type": "Split AC", "brand": "LG", "model": "TEST_LS-Q18", "description": "TEST case", "symptoms": ["reduced-cooling"], "cause_id": "condenser-airflow", "actual_diagnosis": "TEST condenser airflow restriction", "repair_performed": "TEST cleaned condenser", "outcome": "resolved", "resolution_minutes": 5, "check_results": [{"check_id": "condenser-cleanliness", "checked": "True", "result": "TEST clear"}], "user_email": "tech@servicevault.com"}
    response = api.post(f"{BASE_URL}/api/cases", json=payload)
    assert response.status_code == 200
    data = response.json()
    assert data["knowledge_added"] is True
    assert data["case"]["knowledge_status"] == "pending_review"


def test_knowledge_reviews_analytics_and_errors(api):
    for path, expected in (("/api/knowledge", "solutions"), ("/api/reviews", "items"), ("/api/analytics", "common_problems")):
        response = api.get(f"{BASE_URL}{path}")
        assert response.status_code == 200 and expected in response.json()
    assert api.post(f"{BASE_URL}/api/auth/login", json={"email": "bad@example.com", "password": "bad"}).status_code == 401
    assert api.post(f"{BASE_URL}/api/reviews/not-found", json={"action": "verify"}).status_code == 404