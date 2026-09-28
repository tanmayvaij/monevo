from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from api.models import Base, Transaction
from api.database import SessionLocal

def migrate():
    db = SessionLocal()
    
    # Update Settlement (Paid) -> Split Shared
    db.query(Transaction).filter(Transaction.category == 'Settlement (Paid)').update({'category': 'Split Shared'})
    
    # Update Settlement (Received) -> Split Clear
    db.query(Transaction).filter(Transaction.category == 'Settlement (Received)').update({'category': 'Split Clear'})
    
    db.commit()
    db.close()
    print("Migration complete.")

if __name__ == "__main__":
    migrate()
