import os
from dotenv import load_dotenv
load_dotenv()
from api import models, database

db = next(database.get_db())

inv_accounts = [a.id for a in db.query(models.Account).filter(models.Account.type == 'investment').all()]
txs = db.query(models.Transaction).filter((models.Transaction.account_id.in_(inv_accounts)) | (models.Transaction.to_account_id.in_(inv_accounts))).all()
for t in txs:
    account_type = db.query(models.Account).get(t.account_id).type if t.account_id else 'None'
    to_account_type = db.query(models.Account).get(t.to_account_id).type if t.to_account_id else 'None'
    print(f"ID: {t.id} | Date: {t.date} | Type: {t.type} | Amount: {t.amount} | Acc_ID: {t.account_id} ({account_type}) | To_Acc_ID: {t.to_account_id} ({to_account_type})")
