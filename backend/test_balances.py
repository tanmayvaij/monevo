from sqlalchemy import create_engine, text
import os
from dotenv import load_dotenv

load_dotenv()
DATABASE_URL = os.getenv("DATABASE_URL")
engine = create_engine(DATABASE_URL, pool_pre_ping=True)

with engine.connect() as conn:
    accounts = conn.execute(text("SELECT id, name, type, balance FROM accounts")).mappings().all()
    for acc in accounts:
        print(acc)
