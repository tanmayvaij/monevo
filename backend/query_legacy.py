import os
from dotenv import load_dotenv
load_dotenv()
from api import models, database

db = next(database.get_db())

txs = db.query(models.Transaction).filter(models.Transaction.type.in_(['investment', 'initial_investment', 'investment_withdrawn'])).all()
for t in txs:
    if t.to_account_id is None and t.type in ['investment', 'initial_investment']:
        print(f"LEGACY IN: ID: {t.id} | Date: {t.date} | Type: {t.type} | Amount: {t.amount}")
    elif t.to_account_id is None and t.type == 'investment_withdrawn':
        print(f"LEGACY OUT: ID: {t.id} | Date: {t.date} | Type: {t.type} | Amount: {t.amount}")
