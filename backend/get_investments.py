from sqlalchemy import create_engine, text
import os
from dotenv import load_dotenv

load_dotenv()
DATABASE_URL = os.getenv("DATABASE_URL")
engine = create_engine(DATABASE_URL, pool_pre_ping=True)

with engine.connect() as conn:
    txs = conn.execute(text("SELECT id, amount, type, category, account_id, to_account_id, date FROM transactions")).mappings().all()
    accounts = conn.execute(text("SELECT id, name, type FROM accounts WHERE type='investment'")).mappings().all()
    
    total = 0
    print("--- Investment Accounts ---")
    for acc in accounts:
        inflows = sum(t['amount'] for t in txs if t['account_id'] == acc['id'] and t['type'] in ['initial_investment', 'opening_balance']) + \
                  sum(t['amount'] for t in txs if t['to_account_id'] == acc['id'] and t['type'] in ['transfer', 'investment'])
        outflows = sum(t['amount'] for t in txs if t['account_id'] == acc['id'] and t['type'] in ['investment', 'transfer']) + \
                   sum(t['amount'] for t in txs if t['to_account_id'] == acc['id'] and t['type'] in ['investment_withdrawn'])
        
        balance = inflows - outflows
        print(f"{acc['name']}: {balance}")
        total += balance
        
        # Detail transactions for this account
        acc_txs = [t for t in txs if t['account_id'] == acc['id'] or t['to_account_id'] == acc['id']]
        for t in acc_txs:
            if t['type'] in ['initial_investment', 'opening_balance', 'transfer', 'investment']:
                sign = '+' if (t['to_account_id'] == acc['id'] or t['type'] == 'opening_balance') else '-'
                print(f"  {t['date'].strftime('%Y-%m-%d')} | {t['type']} ({t['category']}) | {sign}{t['amount']}")

    print(f"--- TOTAL INVESTED: {total} ---")
