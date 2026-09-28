from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from api.models import Base, Transaction, Account
from api.database import SessionLocal

def check():
    db = SessionLocal()
    
    friends = db.query(Account).filter(Account.type == 'borrower').all()
    for f in friends:
        print(f"Friend: {f.name} | ID: {f.id}")
        
    print("\n--- Transactions for Friends ---")
    txs = db.query(Transaction).filter(
        (Transaction.category.in_(['Split Shared', 'Split Clear', 'Initial Loan Balance'])) |
        (Transaction.to_account_id.in_([f.id for f in friends])) |
        (Transaction.account_id.in_([f.id for f in friends]))
    ).all()
    
    for tx in txs:
        from_name = db.query(Account).get(tx.account_id).name if tx.account_id else "None"
        to_name = db.query(Account).get(tx.to_account_id).name if tx.to_account_id else "None"
        print(f"[{tx.date}] {tx.description} | Amount: {tx.amount} | Type: {tx.type} | Cat: {tx.category} | From: {from_name} To: {to_name}")
        
    db.close()

if __name__ == "__main__":
    check()
