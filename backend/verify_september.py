from api.models import Transaction
from api.database import SessionLocal
from datetime import datetime

def verify():
    db = SessionLocal()
    
    # Get September transactions
    start = datetime(2026, 9, 1)
    end = datetime(2026, 9, 30, 23, 59, 59)
    txs = db.query(Transaction).filter(
        Transaction.date >= start,
        Transaction.date <= end
    ).order_by(Transaction.date).all()
    
    income_txs = [t for t in txs if t.type == 'income' or (t.type == 'transfer' and t.category == 'Split Clear')]
    expense_txs = [t for t in txs if t.type == 'expense']
    invest_txs = [t for t in txs if t.type == 'investment']
    
    total_income = sum(t.amount for t in income_txs)
    total_expense = sum(t.amount for t in expense_txs)
    total_invested = sum(t.amount for t in invest_txs)
    
    print(f"Income: {total_income}")
    for t in income_txs:
        print(f"  + {t.amount} | {t.date.strftime('%Y-%m-%d')} | {t.description} | {t.category}")
        
    print(f"\\nExpenses: {total_expense}")
    for t in expense_txs:
        print(f"  - {t.amount} | {t.date.strftime('%Y-%m-%d')} | {t.description} | {t.category}")
        
    print(f"\\nInvestments: {total_invested}")
    for t in invest_txs:
        print(f"  ~ {t.amount} | {t.date.strftime('%Y-%m-%d')} | {t.description}")
        
    net_savings = total_income - total_expense - total_invested
    savings_rate = (net_savings / total_income * 100) if total_income > 0 else 0
    
    print(f"\\nNet Savings: {net_savings}")
    print(f"Savings Rate: {savings_rate}%")
    
    db.close()

if __name__ == "__main__":
    verify()
