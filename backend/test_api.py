import asyncio
import httpx
from sqlalchemy.orm import Session
from api.database import engine
from api.models import User
from api.auth import create_access_token

def get_token():
    with Session(engine) as session:
        user = session.query(User).first()
        if not user:
            return None
        return create_access_token(data={"sub": user.email})

async def test_api():
    token = get_token()
    if not token:
        print("No user found")
        return
        
    async with httpx.AsyncClient(base_url="http://localhost:8000") as client:
        headers = {"Authorization": f"Bearer {token}"}
        
        # Get accounts
        res = await client.get("/api/accounts", headers=headers)
        accounts = res.json()
        fd = next((a for a in accounts if a.get("asset_subclass") == "FD"), None)
        
        if not fd:
            print("No FD account found")
            return
            
        print("Current compounding:", fd.get("compounding_frequency"))
        
        # Update
        update_data = {"compounding_frequency": "quarterly"}
        res = await client.put(f"/api/accounts/{fd['id']}", json=update_data, headers=headers)
        print("Status:", res.status_code)
        print("Response:", res.json().get("compounding_frequency"))
        
        # Fetch again
        res = await client.get("/api/accounts", headers=headers)
        accounts = res.json()
        fd = next((a for a in accounts if a["id"] == fd["id"]), None)
        print("After fetch compounding:", fd.get("compounding_frequency"))

if __name__ == "__main__":
    asyncio.run(test_api())
