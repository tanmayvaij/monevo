from api.models import Transaction, Account
from api.database import SessionLocal

def fix_balance():
    db = SessionLocal()
    
    tejas = db.query(Account).filter(Account.name.like('%Tejas%')).first()
    if not tejas:
        print("Tejas not found")
        return
        
    tejas_initial = db.query(Transaction).filter(
        ((Transaction.to_account_id == tejas.id) | (Transaction.account_id == tejas.id)),
        Transaction.description == 'Starting balance for Tejas Vaij'
    ).first()
    
    if tejas_initial:
        tejas_initial.amount = 804.45
        db.commit()
        print("Set starting balance to 804.45. Tejas's total balance should now be exactly 1239.45!")
    else:
        print("Initial balance transaction not found!")
        
    db.close()

if __name__ == "__main__":
    fix_balance()
