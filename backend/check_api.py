import asyncio
import httpx
from api.database import engine
from sqlalchemy.orm import Session
from api.models import User
from api.auth import create_access_token

def get_token():
    with Session(engine) as session:
        user = session.query(User).first()
        return create_access_token(data={"sub": user.email})

async def print_fd():
    token = get_token()
    async with httpx.AsyncClient(base_url="http://localhost:8000") as client:
        headers = {"Authorization": f"Bearer {token}"}
        res = await client.get("/api/accounts", headers=headers)
        accounts = res.json()
        fd = next((a for a in accounts if a.get("asset_subclass") == "FD"), None)
        print("FD Account from GET /accounts:", fd)

if __name__ == "__main__":
    asyncio.run(print_fd())
