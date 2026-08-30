import os
from api.database import SessionLocal
from api.models import Transaction

db = SessionLocal()
try:
    txs = db.query(Transaction).filter(Transaction.category == 'Initial Balance', Transaction.type == 'income').all()
    for tx in txs:
        tx.type = 'opening_balance'
    db.commit()
    print(f"Successfully migrated {len(txs)} Initial Balance transactions to type 'opening_balance'.")
finally:
    db.close()
