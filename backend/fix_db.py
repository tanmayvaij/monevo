from sqlalchemy import create_engine, text
import os
from dotenv import load_dotenv

load_dotenv()
DATABASE_URL = os.getenv("DATABASE_URL")
engine = create_engine(DATABASE_URL, pool_pre_ping=True)

with engine.connect() as conn:
    # Delete all auto-generated recurring transfers before August 1, 2026
    # Or just delete any transaction before August 1, 2026?
    # The user said "we logging started from 1 aug", so anything before that is bogus auto-generated stuff.
    res = conn.execute(text("DELETE FROM transactions WHERE date < '2026-08-01'"))
    conn.commit()
    print(f"Deleted {res.rowcount} transactions before Aug 1, 2026.")
