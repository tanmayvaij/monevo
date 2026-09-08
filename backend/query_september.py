from api.database import SessionLocal
from api.models import Transaction, Account, User

db = SessionLocal()
user = db.query(User).first()
if not user:
    print("No user found")
    exit()

print(f"User: {user.email}")
txs = db.query(Transaction).filter(Transaction.user_id == user.id).all()
sept_txs = [t for t in txs if t.date.strftime('%Y-%m') == '2026-09']

print(f"\nSeptember 2026 Transactions: {len(sept_txs)}")
for t in sept_txs:
    print(f"- {t.date.strftime('%Y-%m-%d')}: {t.type} | {t.amount} | {t.category} | {t.description}")

income = sum(t.amount for t in sept_txs if t.type == 'income')
expense = sum(t.amount for t in sept_txs if t.type == 'expense')
investment = sum(t.amount for t in sept_txs if t.type in ['investment', 'initial_investment'] or (t.type == 'transfer' and db.query(Account).get(t.to_account_id).type == 'investment'))

print(f"\nIncome: {income}")
print(f"Expense: {expense}")
print(f"Investment: {investment}")
print(f"Savings: {income - expense - investment}")
