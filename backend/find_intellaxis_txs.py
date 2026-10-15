from sqlalchemy import create_engine, text
import os
from dotenv import load_dotenv

load_dotenv()
DATABASE_URL = os.getenv("DATABASE_URL")
engine = create_engine(DATABASE_URL, pool_pre_ping=True)

with engine.connect() as conn:
    print("--- Transactions for IntellAxis AI Private Limited ---")
    txs = conn.execute(text("""
        SELECT t.date, t.amount, t.type, t.category, t.description, t.account_id, t.to_account_id
        FROM transactions t
        JOIN accounts a ON a.id = t.account_id OR a.id = t.to_account_id
        WHERE a.name = 'IntellAxis AI Private Limited'
    """)).mappings().all()
    
    for t in txs:
        print(f"Date: {t['date']}, Amount: {t['amount']}, Type: {t['type']}, Category: {t['category']}, Desc: {t['description']}")
