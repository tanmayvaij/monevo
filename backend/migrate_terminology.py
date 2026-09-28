from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from api.models import Base, Transaction

from api.database import SessionLocal

def migrate():
    db = SessionLocal()
    
    # Update Loan Given
    db.query(Transaction).filter(Transaction.category == 'Loan Given').update({'category': 'Settlement (Paid)'})
    
    # Update Loan Repayment & Loan Repaid
    db.query(Transaction).filter(Transaction.category.in_(['Loan Repayment', 'Loan Repaid'])).update({'category': 'Settlement (Received)'})
    
    # Also update type 'loan_given' and 'loan_repaid' in Transaction table for legacy txs
    # Wait, if we change type, it might break routes.py which checks t.type == 'loan_given'
    # routes.py uses 'loan_given' and 'loan_repaid' for legacy_total_lent. Let's leave t.type alone for now, just change t.category.
    
    db.commit()
    db.close()
    print("Migration complete.")

if __name__ == "__main__":
    migrate()
