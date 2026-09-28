from datetime import datetime
from sqlalchemy.orm import sessionmaker
from api.models import Transaction, Account
from api.database import SessionLocal

def update_date():
    db = SessionLocal()
    
    # Revert the incorrect Wendy's date change
    wendys = db.query(Transaction).filter(Transaction.description == "Wendy's Burger Elpro Mall (Tejas's Share)").first()
    if wendys:
        wendys.date = datetime(2026, 9, 19, 14, 40, 0)
        
    tejas = db.query(Account).filter(Account.name.like('%Tejas%')).first()
    if not tejas:
        print("Could not find Tejas account!")
        return
        
    tejas_initial = db.query(Transaction).filter(
        ((Transaction.to_account_id == tejas.id) | (Transaction.account_id == tejas.id)),
        Transaction.description == 'Starting balance for Tejas Vaij'
    ).first()
    
    if not tejas_initial:
        print("Could not find Tejas's starting balance transaction!")
        return
        
    tejas_initial.date = datetime(2026, 8, 1, 0, 0, 0)
    db.commit()
    db.close()
    
    print("Tejas's opening balance date successfully shifted to Aug 1st!")

if __name__ == "__main__":
    update_date()
