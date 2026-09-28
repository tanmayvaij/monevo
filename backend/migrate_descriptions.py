from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from api.models import Base, Transaction
from api.database import SessionLocal

def migrate():
    db = SessionLocal()
    
    transactions = db.query(Transaction).filter(
        Transaction.description.like('Repayment from %') |
        Transaction.description.like('Settlement from %') |
        Transaction.description.like('Settlement to %')
    ).all()
    
    for tx in transactions:
        if tx.description.startswith('Repayment from '):
            name = tx.description.replace('Repayment from ', '')
            tx.description = f'Split clear by {name}'
        elif tx.description.startswith('Settlement from '):
            name = tx.description.replace('Settlement from ', '')
            tx.description = f'Split clear by {name}'
        elif tx.description.startswith('Settlement to '):
            name = tx.description.replace('Settlement to ', '')
            tx.description = f'Split clear to {name}'
            
    db.commit()
    db.close()
    print("Migration complete.")

if __name__ == "__main__":
    migrate()
