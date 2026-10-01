from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from api import models
import json

engine = create_engine('sqlite:///backend/monevo.db')
Session = sessionmaker(bind=engine)
db = Session()

txs = db.query(models.Transaction).filter(models.Transaction.type.in_(['investment', 'initial_investment', 'opening_balance'])).all()
for t in txs:
    account_type = db.query(models.Account).get(t.account_id).type if t.account_id else 'None'
    to_account_type = db.query(models.Account).get(t.to_account_id).type if t.to_account_id else 'None'
    print(f"ID: {t.id} | Date: {t.date} | Type: {t.type} | Amount: {t.amount} | Acc_ID: {t.account_id} ({account_type}) | To_Acc_ID: {t.to_account_id} ({to_account_type})")
