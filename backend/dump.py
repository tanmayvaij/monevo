from sqlalchemy import create_engine, text
import os
from dotenv import load_dotenv

load_dotenv()
DATABASE_URL = os.getenv("DATABASE_URL")
engine = create_engine(DATABASE_URL, pool_pre_ping=True)
with engine.connect() as conn:
    print("--- TRANSACTIONS ---")
    txs = conn.execute(text("SELECT id, amount, type, account_id, to_account_id, category FROM transactions")).fetchall()
    for t in txs:
        print(t)
    print("\n--- ACCOUNTS ---")
    accs = conn.execute(text("SELECT id, name, type, balance FROM accounts")).fetchall()
    for a in accs:
        print(a)
