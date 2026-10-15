import requests
import json

response = requests.get("http://127.0.0.1:8000/api/summary")
data = response.json()
print(f"Net Worth: {data.get('net_worth')}")
print(f"Liquid Balance: {data.get('liquid_balance')}")
print(f"Total Invested: {data.get('total_invested')}")
print(f"Total Owed to Me: {data.get('total_owed_to_me')}")
print(f"Total I Owe: {data.get('total_i_owe')}")
print(f"Credit Debt: {data.get('credit_debt')}")
print(f"Loan Debt: {data.get('loan_debt')}")

print("\nAccounts:")
for acc in data.get('accounts', []):
    print(f"{acc['name']} ({acc['type']}): {acc['balance']}")
