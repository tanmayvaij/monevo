from fastapi.testclient import TestClient
from main import app
from api import database, models
from api.routes import get_current_user

def override_get_current_user():
    db = next(database.get_db())
    return db.query(models.User).first()

app.dependency_overrides[get_current_user] = override_get_current_user

client = TestClient(app)

response = client.post(
    "/api/tasks",
    json={"title": "Test from Client", "due_date": "2026-08-28T18:30:00.000Z"}
)
print("Status Code:", response.status_code)
print("Response:", response.json())
