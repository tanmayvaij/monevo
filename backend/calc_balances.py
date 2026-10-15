from sqlalchemy import create_engine, text
import os
from dotenv import load_dotenv

load_dotenv()
DATABASE_URL = os.getenv("DATABASE_URL")
engine = create_engine(DATABASE_URL, pool_pre_ping=True)

with engine.connect() as conn:
    accounts = conn.execute(text("SELECT id, name, type FROM accounts")).mappings().all()
    transactions = conn.execute(text("SELECT id, account_id, to_account_id, amount, type, category FROM transactions")).mappings().all()

    account_balances = []
    for acc in accounts:
        acc_txs = [t for t in transactions if t['account_id'] == acc['id']]
        to_acc_txs = [t for t in transactions if t['to_account_id'] == acc['id']]
        
        inflow_types = ['income', 'investment_withdrawn', 'loan_repaid', 'initial_investment', 'initial_loan_given', 'reimbursement_received', 'initial_receivable']
        outflow_types = ['expense', 'investment', 'loan_given', 'transfer', 'reimbursable_expense']
        
        if acc['type'] in ['loan', 'credit']:
            outflow_types.append('opening_balance')
        else:
            inflow_types.append('opening_balance')
            
        acc_inflows = sum(t['amount'] for t in acc_txs if t['type'] in inflow_types) + \
                      sum(t['amount'] for t in to_acc_txs if t['type'] in ['transfer', 'investment', 'loan_given', 'initial_loan_given', 'reimbursable_expense', 'initial_receivable'])
        acc_outflows = sum(t['amount'] for t in acc_txs if t['type'] in outflow_types) + \
                       sum(t['amount'] for t in to_acc_txs if t['type'] in ['loan_repaid', 'reimbursement_received', 'investment_withdrawn'])
        
        account_balances.append({
            "id": acc['id'],
            "name": acc['name'],
            "type": acc['type'],
            "balance": acc_inflows - acc_outflows
        })
        
    print("\nAccount Balances:")
    for acc in account_balances:
        if acc['name'] == 'IntellAxis AI Private Limited':
            print(f"{acc['name']} ({acc['type']}): {acc['balance']}")
