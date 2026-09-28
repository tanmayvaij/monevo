from api.models import Transaction, Account
from api.database import SessionLocal

def check_balance():
    db = SessionLocal()
    
    tejas = db.query(Account).filter(Account.name.like('%Tejas%')).first()
    if not tejas:
        print("Tejas not found")
        return
        
    txs = db.query(Transaction).filter(
        (Transaction.account_id == tejas.id) | (Transaction.to_account_id == tejas.id)
    ).order_by(Transaction.date.asc()).all()
    
    balance = 0
    for tx in txs:
        # If Tejas is to_account, money goes to Tejas, so Tejas owes user -> balance +
        # If Tejas is account, money comes from Tejas, so user owes Tejas -> balance -
        amount_change = 0
        if tx.to_account_id == tejas.id:
            amount_change = tx.amount
        if tx.account_id == tejas.id:
            amount_change = -tx.amount
            
        balance += amount_change
        print(f"[{tx.date.strftime('%Y-%m-%d %H:%M')}] {tx.description} | Type: {tx.type} | Amount: {tx.amount} | Change: {amount_change} | Running Balance: {balance}")
        
    print(f"\\nFINAL BALANCE: {balance}")
    db.close()

if __name__ == "__main__":
    check_balance()
