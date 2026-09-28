import uuid
from sqlalchemy.orm import sessionmaker
from api.models import Base, Transaction, Account
from api.database import SessionLocal

def fix_wendys():
    db = SessionLocal()
    
    # 1. Find Wendy's transaction
    wendys_tx = db.query(Transaction).filter(Transaction.description == "Wendy's Burger Elpro Mall").first()
    if not wendys_tx:
        print("Could not find Wendy's transaction!")
        return
        
    print(f"Found Wendy's TX: {wendys_tx.amount}, Date: {wendys_tx.date}")
    
    # 2. Find Tejas account
    tejas = db.query(Account).filter(Account.name.like('%Tejas%')).first()
    if not tejas:
        print("Could not find Tejas account!")
        return
        
    print(f"Found Tejas Account ID: {tejas.id}")
    
    # 3. Find Tejas's Initial Balance transaction to offset the new split
    tejas_initial = db.query(Transaction).filter(
        Transaction.to_account_id == tejas.id,
        Transaction.description.like('%Initial Balance%')
    ).first()
    
    if not tejas_initial:
        # Fallback to any manual repayment or initial log to offset
        tejas_initial = db.query(Transaction).filter(
            (Transaction.to_account_id == tejas.id) | (Transaction.account_id == tejas.id)
        ).order_by(Transaction.date.asc()).first()
        
    print(f"Found Tejas Initial Offset TX: {tejas_initial.description} | {tejas_initial.amount}")
    
    # Do the math
    user_share = 177.50
    tejas_share = 177.50
    
    group_id = str(uuid.uuid4())
    
    # Update Wendy's
    wendys_tx.amount = user_share
    wendys_tx.split_group_id = group_id
    
    # Create Tejas split
    tejas_split = Transaction(
        amount=tejas_share,
        type='transfer',
        category='Split Shared',
        description="Wendy's Burger Elpro Mall (Tejas's Share)",
        date=wendys_tx.date,
        user_id=wendys_tx.user_id,
        account_id=wendys_tx.account_id,
        to_account_id=tejas.id,
        split_group_id=group_id
    )
    db.add(tejas_split)
    
    # Offset Tejas balance
    # If the initial transaction was a transfer TO Tejas (increasing his debt), we reduce it.
    if tejas_initial.to_account_id == tejas.id:
        tejas_initial.amount -= tejas_share
    else:
        # If it was a transfer FROM Tejas (decreasing his debt), we increase it to counteract.
        tejas_initial.amount += tejas_share
        
    db.commit()
    db.close()
    
    print("Wendy's transaction successfully split and balanced!")

if __name__ == "__main__":
    fix_wendys()
