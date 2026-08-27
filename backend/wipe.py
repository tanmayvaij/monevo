from api.database import SessionLocal
from api.models import Transaction, Account, User

def wipe_data():
    db = SessionLocal()
    try:
        db.query(Transaction).delete()
        db.query(Account).delete()
        db.query(User).delete()
        db.commit()
        print("Successfully wiped all users, transactions, and accounts.")
    except Exception as e:
        print(f"Error wiping data: {e}")
        db.rollback()
    finally:
        db.close()

if __name__ == "__main__":
    wipe_data()
