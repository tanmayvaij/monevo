from sqlalchemy import create_engine, text
import os
from dotenv import load_dotenv

load_dotenv()
DATABASE_URL = os.getenv("DATABASE_URL")
engine = create_engine(DATABASE_URL, pool_pre_ping=True)

with engine.connect() as conn:
    txs = conn.execute(text("SELECT id, amount, type, category, date, description FROM transactions WHERE category='Internal Transfer' AND type='transfer'")).mappings().all()
    print("Internal Transfers:")
    for t in txs:
        print(t)
