from api.database import engine
from sqlalchemy import text

with engine.connect() as conn:
    try:
        conn.execute(text("ALTER TABLE accounts ADD COLUMN asset_class VARCHAR;"))
        conn.execute(text("ALTER TABLE accounts ADD COLUMN asset_subclass VARCHAR;"))
        conn.commit()
        print("Columns added successfully")
    except Exception as e:
        print("Error or already exists:", e)
