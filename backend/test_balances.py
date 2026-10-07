from sqlalchemy import create_engine, text
import os
from dotenv import load_dotenv

load_dotenv()
DATABASE_URL = os.getenv("DATABASE_URL")
engine = create_engine(DATABASE_URL, pool_pre_ping=True)

with engine.connect() as conn:
    # Use user 1 (or the one with the most transactions)
    txs = conn.execute(text("SELECT * FROM transactions")).mappings().all()
    accounts = conn.execute(text("SELECT * FROM accounts")).mappings().all()

    account_balances = []
    
    for acc in accounts:
        acc_txs = [t for t in txs if t['account_id'] == acc['id']]
        to_acc_txs = [t for t in txs if t['to_account_id'] == acc['id']]
        
        inflow_types = ['income', 'investment_withdrawn', 'loan_repaid', 'initial_investment', 'initial_loan_given', 'reimbursement_received', 'initial_receivable']
        outflow_types = ['expense', 'investment', 'loan_given', 'transfer', 'reimbursable_expense']
        
        if acc['type'] in ['loan', 'credit']:
            outflow_types.append('opening_balance')
        else:
            inflow_types.append('opening_balance')
            
        acc_inflows = sum(t['amount'] for t in acc_txs if t['type'] in inflow_types) + \
                      sum(t['amount'] for t in to_acc_txs if t['type'] in ['transfer', 'investment'])
        acc_outflows = sum(t['amount'] for t in acc_txs if t['type'] in outflow_types) + \
                       sum(t['amount'] for t in to_acc_txs if t['type'] in ['loan_repaid', 'reimbursement_received', 'investment_withdrawn'])
        
        balance = acc_inflows - acc_outflows
        account_balances.append({
            "id": acc['id'],
            "name": acc['name'],
            "type": acc['type'],
            "balance": balance,
        })
        
    liquid_balance = sum(acc['balance'] for acc in account_balances if acc['type'] in ['savings', 'cash'])
    invested_accounts_balance = sum(acc['balance'] for acc in account_balances if acc['type'] == 'investment')
    legacy_invested = sum(t['amount'] for t in txs if t['type'] == 'investment' and t['to_account_id'] is None) - sum(t['amount'] for t in txs if t['type'] == 'investment_withdrawn' and t['to_account_id'] is None)
    total_invested = invested_accounts_balance + legacy_invested

    print(f"Liquid Balance: {liquid_balance}")
    print(f"Invested Accounts Balance: {invested_accounts_balance}")
    print(f"Legacy Invested: {legacy_invested}")
    print(f"Total Invested: {total_invested}")
    print("Account Balances:")
    for a in account_balances:
        print(f"  {a['name']} ({a['type']}): {a['balance']}")
