import copy
import pytest
from fastapi.testclient import TestClient
from src.app import app, activities

client = TestClient(app)


@pytest.fixture(autouse=True)
def reset_activities():
    # preserve initial state and restore after each test
    original = copy.deepcopy(activities)
    yield
    activities.clear()
    activities.update(original)


def test_get_activities():
    r = client.get("/activities")
    assert r.status_code == 200
    data = r.json()
    assert isinstance(data, dict)
    assert "Basketball" in data


def test_signup_and_immediate_reflection():
    activity = "Basketball"
    email = "newstudent@mergington.edu"

    assert email not in activities[activity]["participants"]

    r = client.post(f"/activities/{activity}/signup?email={email}")
    assert r.status_code == 200
    assert "Signed up" in r.json()["message"]

    # Immediately fetch activities and expect the new participant to be present
    r2 = client.get("/activities")
    assert r2.status_code == 200
    assert email in r2.json()[activity]["participants"]


def test_signup_duplicate_returns_400():
    activity = "Basketball"
    email = "alex@mergington.edu"  # already signed up

    r = client.post(f"/activities/{activity}/signup?email={email}")
    assert r.status_code == 400


def test_delete_participant():
    activity = "Drama Club"
    email = "isabella@mergington.edu"

    assert email in activities[activity]["participants"]

    r = client.delete(f"/activities/{activity}/participants?email={email}")
    assert r.status_code == 200
    assert "Removed" in r.json()["message"]

    r2 = client.get("/activities")
    assert email not in r2.json()[activity]["participants"]


def test_delete_nonexistent_returns_404():
    activity = "Drama Club"
    email = "noone@nowhere.edu"

    r = client.delete(f"/activities/{activity}/participants?email={email}")
    assert r.status_code == 404


def test_signup_nonexistent_activity_returns_404():
    r = client.post(
        "/activities/ThisActivityDoesNotExist/signup?email=test@x.com")
    assert r.status_code == 404
