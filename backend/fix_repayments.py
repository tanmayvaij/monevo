import os
import sys

# Add backend directory to sys.path
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from api.database import SessionLocal
from api.models import Transaction, Account

def fix_repayments():
    db = SessionLocal()
    try:
        # Find all transfer transactions where the from_account is a borrower
        # and the category is 'Internal Transfer'
        transactions = db.query(Transaction).filter(
            Transaction.type == 'transfer',
            Transaction.category == 'Internal Transfer'
        ).all()
        
        count = 0
        for tx in transactions:
            if tx.account_id:
                from_acc = db.query(Account).filter(Account.id == tx.account_id).first()
                if from_acc and from_acc.type == 'borrower':
                    tx.category = 'Loan Repayment'
                    count += 1
        
        db.commit()
        print(f"Fixed {count} historical repayment transactions.")
    finally:
        db.close()

if __name__ == "__main__":
    fix_repayments()
