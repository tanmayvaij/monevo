import os
from dotenv import load_dotenv
load_dotenv()
from api import models, database
import datetime

db = next(database.get_db())

# Update all opening_balance transactions to 2026-08-01 00:00:00
target_date = datetime.datetime(2026, 8, 1, 0, 0, 0)
opening_txs = db.query(models.Transaction).filter(models.Transaction.type == 'opening_balance').all()

for tx in opening_txs:
    print(f"Updating ID: {tx.id} from {tx.date} to {target_date}")
    tx.date = target_date

db.commit()
print("Database updated successfully.")
