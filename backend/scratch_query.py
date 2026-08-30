import os
from api.database import SessionLocal
from api.models import Account, Transaction

db = SessionLocal()
try:
    accounts = db.query(Account).filter(Account.name == 'ICICI Bank').all()
    for acc in accounts:
        print(f"Account ID: {acc.id}, Name: {acc.name}")
        txs = db.query(Transaction).filter(Transaction.account_id == acc.id, Transaction.category == 'Initial Balance').all()
        for tx in txs:
            print(f"Initial Balance Transaction: Amount = {tx.amount}, Date = {tx.date}")
        if not txs:
            print("No Initial Balance transaction found for this account.")
finally:
    db.close()
