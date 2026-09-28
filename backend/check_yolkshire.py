from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from api.models import Base, Transaction, Account
from api.database import SessionLocal

def check():
    db = SessionLocal()
    
    txs = db.query(Transaction).filter(Transaction.description.like('Yolkshire Breakfast%')).all()
    
    for tx in txs:
        print(f"[{tx.id}] {tx.description} | {tx.amount} | {tx.category}")
        
    db.close()

if __name__ == "__main__":
    check()
