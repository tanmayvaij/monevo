from api.database import engine
from sqlalchemy import text

def main():
    with engine.begin() as conn:
        try:
            conn.execute(text("ALTER TABLE accounts ADD COLUMN compounding_frequency VARCHAR"))
            print("Added column compounding_frequency")
        except Exception as e:
            print("Error:", e)

if __name__ == "__main__":
    main()
