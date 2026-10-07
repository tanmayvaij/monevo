from sqlalchemy import create_engine, text
import os
from dotenv import load_dotenv

load_dotenv()
DATABASE_URL = os.getenv("DATABASE_URL")
engine = create_engine(DATABASE_URL, pool_pre_ping=True)

with engine.connect() as conn:
    # Find Motilal account ID
    accs = conn.execute(text("SELECT id, name FROM accounts WHERE name LIKE '%Motilal%'")).mappings().all()
    if not accs:
        print("Not found")
    else:
        acc_id = accs[0]['id']
        txs = conn.execute(text(f"SELECT * FROM transactions WHERE account_id={acc_id} OR to_account_id={acc_id}")).mappings().all()
        for t in txs:
            print(t)
