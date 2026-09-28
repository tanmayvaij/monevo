from datetime import datetime
from sqlalchemy.orm import sessionmaker
from api.models import Transaction, Account, User
from api.database import SessionLocal

def add_expenses():
    db = SessionLocal()
    
    # 1. Get user and Tejas account
    user = db.query(User).first()
    tejas = db.query(Account).filter(Account.name.like('%Tejas%')).first()
    
    if not user or not tejas:
        print("User or Tejas account not found.")
        return
        
    # 2. Find Tejas's initial balance to offset
    tejas_initial = db.query(Transaction).filter(
        ((Transaction.to_account_id == tejas.id) | (Transaction.account_id == tejas.id)),
        Transaction.description == 'Starting balance for Tejas Vaij'
    ).first()
    
    if not tejas_initial:
        print("Could not find Tejas's starting balance!")
        return
        
    print(f"Tejas's current starting balance: {tejas_initial.amount}")
    
    # 3. Create the 3 expenses
    # Benne Bae
    exp1 = Transaction(
        amount=100.0,
        type='expense',
        category='Food',
        description='Ice cream at Benne Bae',
        date=datetime(2026, 9, 19, 18, 0, 0),
        user_id=user.id,
        account_id=tejas.id
    )
    
    # Pepsi
    exp2 = Transaction(
        amount=20.0,
        type='expense',
        category='Food',
        description='Pepsi',
        date=datetime(2026, 9, 19, 19, 0, 0),
        user_id=user.id,
        account_id=tejas.id
    )
    
    # Naturals
    exp3 = Transaction(
        amount=85.0,
        type='expense',
        category='Food',
        description='Naturals ice cream at Bhel Chowk',
        date=datetime(2026, 9, 19, 20, 0, 0),
        user_id=user.id,
        account_id=tejas.id
    )
    
    db.add_all([exp1, exp2, exp3])
    
    # 4. Offset the initial balance to keep the dashboard total fixed (Option A)
    # The expenses total 205. They are from Tejas's account, so they decrease Tejas's debt by 205.
    # To offset this, we must INCREASE Tejas's initial debt by 205.
    if tejas_initial.to_account_id == tejas.id:
        tejas_initial.amount += 205.0
    else:
        # If it was a negative balance (he owed nothing, we owed him)
        tejas_initial.amount -= 205.0
        
    db.commit()
    db.close()
    
    print("Expenses added and Tejas's balance offset successfully!")

if __name__ == "__main__":
    add_expenses()
