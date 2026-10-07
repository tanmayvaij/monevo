from sqlalchemy import create_engine
import os
from dotenv import load_dotenv

load_dotenv()
DATABASE_URL = os.getenv("DATABASE_URL")
engine = create_engine(DATABASE_URL)
with engine.connect() as conn:
    result = conn.execute("SELECT amount, type, account_id, to_account_id FROM transactions WHERE type IN ('investment', 'initial_investment')")
    print("Investments:", result.fetchall())
    
    result2 = conn.execute("SELECT id, name, type FROM accounts")
    print("Accounts:", result2.fetchall())
