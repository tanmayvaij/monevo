import uuid
from sqlalchemy import create_engine, text
from sqlalchemy.orm import sessionmaker
from api.models import Base, Transaction
from api.database import SessionLocal, engine

def migrate():
    # 1. Add column via SQLAlchemy engine
    with engine.begin() as conn:
        try:
            conn.execute(text("ALTER TABLE transactions ADD COLUMN split_group_id VARCHAR"))
            print("Added split_group_id column.")
        except Exception as e:
            print(f"Column might already exist: {e}")

    # 2. Group the Yolkshire transactions
    db = SessionLocal()
    group_id = str(uuid.uuid4())
    
    txs = db.query(Transaction).filter(Transaction.description.like('Yolkshire Breakfast%')).all()
    count = 0
    for tx in txs:
        tx.split_group_id = group_id
        count += 1
        
    db.commit()
    db.close()
    
    print(f"Updated {count} Yolkshire transactions with group ID {group_id}")

if __name__ == "__main__":
    migrate()
