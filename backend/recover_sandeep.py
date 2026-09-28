from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from api.models import Base, Transaction, Account
from api.database import SessionLocal

def recover():
    db = SessionLocal()
    
    yolkshire_tx = db.query(Transaction).filter(Transaction.description == 'Yolkshire Breakfast').first()
    sandeep = db.query(Account).filter(Account.name.like('%Sandeep%')).first()
    
    if not yolkshire_tx or not sandeep:
        print("Could not find Yolkshire or Sandeep")
        return
        
    date = yolkshire_tx.date
    user_id = yolkshire_tx.user_id
    icici_acc_id = yolkshire_tx.account_id
    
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
    
    db.add(split2)
    db.commit()
    db.close()
    
    print("Sandeep split recovered!")

if __name__ == "__main__":
    recover()
