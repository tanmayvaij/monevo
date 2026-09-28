import uuid
from sqlalchemy.orm import sessionmaker
from api.models import Base, Transaction, Account
from api.database import SessionLocal

def fix_eatsure():
    db = SessionLocal()
    
    # 1. Find EatSure transaction
    eatsure_tx = db.query(Transaction).filter(Transaction.description.like("%EatSure Faasos Roll%"), Transaction.amount == 242.0).first()
    if not eatsure_tx:
        print("Could not find EatSure Faasos Roll transaction!")
        return
        
    print(f"Found EatSure TX: {eatsure_tx.amount}, Date: {eatsure_tx.date}")
    
    # 2. Find Tejas account
    tejas = db.query(Account).filter(Account.name.like('%Tejas%')).first()
    if not tejas:
        print("Could not find Tejas account!")
        return
        
    # 3. Find Tejas's Initial Balance transaction to offset the new split
    tejas_initial = db.query(Transaction).filter(
        ((Transaction.to_account_id == tejas.id) | (Transaction.account_id == tejas.id)),
        Transaction.description == 'Starting balance for Tejas Vaij'
    ).first()
    
    if not tejas_initial:
        print("Could not find Tejas Initial Offset TX!")
        return
        
    print(f"Found Tejas Initial Offset TX, current amount: {tejas_initial.amount}")
    
    # Do the math
    user_share = 121.0
    tejas_share = 121.0
    
    group_id = str(uuid.uuid4())
    
    # Update EatSure
    eatsure_tx.amount = user_share
    eatsure_tx.split_group_id = group_id
    
    # Create Tejas split
    tejas_split = Transaction(
        amount=tejas_share,
        type='transfer',
        category='Split Shared',
        description="EatSure Faasos Roll (Tejas's Share)",
        date=eatsure_tx.date,
        user_id=eatsure_tx.user_id,
        account_id=eatsure_tx.account_id,
        to_account_id=tejas.id,
        split_group_id=group_id
    )
    db.add(tejas_split)
    
    # Offset Tejas balance by exactly 121.0 to cancel out the +121 inflow.
    tejas_initial.amount -= tejas_share
        
    db.commit()
    db.close()
    
    print("EatSure transaction successfully split and balanced!")

if __name__ == "__main__":
    fix_eatsure()
