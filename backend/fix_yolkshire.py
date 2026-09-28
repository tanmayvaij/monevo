from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from api.models import Base, Transaction, Account
from api.database import SessionLocal

def fix():
    db = SessionLocal()
    
    # 1. Find the Yolkshire transaction
    yolkshire_tx = db.query(Transaction).filter(Transaction.description == 'Yolkshire Breakfast').first()
    if not yolkshire_tx:
        print("Could not find Yolkshire transaction")
        return
        
    date = yolkshire_tx.date
    user_id = yolkshire_tx.user_id
    
    # Find ICICI Bank (assuming it's account_id of yolkshire_tx, but wait, yolkshire_tx is expense so from_account? It's account_id)
    icici_acc_id = yolkshire_tx.account_id
    
    # 2. Find Friends
    parth = db.query(Account).filter(Account.name.like('%Parth%')).first()
    sandeep = db.query(Account).filter(Account.name.like('%Sandeep%')).first()
    tejas = db.query(Account).filter(Account.name.like('%Tejas%')).first()
    
    if not parth or not sandeep or not tejas:
        print("Could not find one of the friends")
        return
        
    # 3. Reduce opening balances
    # Parth
    parth_open = db.query(Transaction).filter(Transaction.account_id == parth.id, Transaction.category == 'Initial Balance').first()
    if parth_open:
        parth_open.amount -= 928.0
        
    # Sandeep
    sandeep_open = db.query(Transaction).filter(Transaction.account_id == sandeep.id, Transaction.category == 'Initial Balance').first()
    if sandeep_open:
        sandeep_open.amount -= 334.0
        
    # Tejas
    tejas_open = db.query(Transaction).filter(Transaction.account_id == tejas.id, Transaction.category == 'Initial Balance').first()
    if tejas_open:
        tejas_open.amount -= 263.0
        
    # 4. Update Yolkshire amount
    yolkshire_tx.amount = 364.0
    
    # 5. Create new Split Shared transactions
    # Note: Split Shared transfers are type='transfer', account_id=bank, to_account_id=friend
    split1 = Transaction(
        amount=928.0,
        type='transfer',
        category='Split Shared',
        description="Yolkshire Breakfast (Parth's Share)",
        date=date,
        user_id=user_id,
        account_id=icici_acc_id,
        to_account_id=parth.id
    )
    
    split2 = Transaction(
        amount=334.0,
        type='transfer',
        category='Split Shared',
        description="Yolkshire Breakfast (Sandeep's Share)",
        date=date,
        user_id=user_id,
        account_id=icici_acc_id,
        to_account_id=sandeep.id
    )
    
    split3 = Transaction(
        amount=263.0,
        type='transfer',
        category='Split Shared',
        description="Yolkshire Breakfast (Tejas's Share)",
        date=date,
        user_id=user_id,
        account_id=icici_acc_id,
        to_account_id=tejas.id
    )
    
    db.add_all([split1, split2, split3])
    db.commit()
    db.close()
    
    print("Yolkshire fix complete!")

if __name__ == "__main__":
    fix()
