from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from jose import JWTError, jwt
from . import schemas, models, auth, database
from datetime import timedelta, datetime, timezone
from firebase_admin import auth as firebase_auth
from pydantic import BaseModel

class FirebaseTokenRequest(BaseModel):
    token: str

router = APIRouter()

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")

def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(database.get_db)):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, auth.SECRET_KEY, algorithms=[auth.ALGORITHM])
        email: str = payload.get("sub")
        token_type: str = payload.get("type")
        if email is None or token_type != "access":
            raise credentials_exception
    except JWTError:
        raise credentials_exception
    user = db.query(models.User).filter(models.User.email == email).first()
    if user is None:
        raise credentials_exception
    return user

@router.post("/auth/login", response_model=schemas.Token)
def login_with_password(request: schemas.LoginRequest, db: Session = Depends(database.get_db)):
    identifier = request.username.strip().lower()
    user = db.query(models.User).filter(
        (models.User.username == identifier) | (models.User.email == identifier)
    ).first()
    if not user or not user.hashed_password or not auth.verify_password(request.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    access_token = auth.create_access_token(data={"sub": user.email})
    refresh_token = auth.create_refresh_token(data={"sub": user.email})
    return {"access_token": access_token, "token_type": "bearer", "refresh_token": refresh_token}


@router.post("/auth/firebase", response_model=schemas.Token)
def firebase_login(request: FirebaseTokenRequest, db: Session = Depends(database.get_db)):
    try:
        decoded_token = firebase_auth.verify_id_token(request.token)
        email = decoded_token.get("email")
        if not email:
            raise HTTPException(status_code=400, detail="Firebase token does not contain an email")
            
        user = db.query(models.User).filter(models.User.email == email).first()
        if not user:
            # Create user if it doesn't exist
            name = decoded_token.get("name", "")
            user = models.User(email=email, full_name=name)
            db.add(user)
            db.commit()
            db.refresh(user)
            
        access_token = auth.create_access_token(data={"sub": user.email})
        refresh_token = auth.create_refresh_token(data={"sub": user.email})
        return {"access_token": access_token, "token_type": "bearer", "refresh_token": refresh_token}
    except Exception as e:
        raise HTTPException(status_code=401, detail=f"Invalid Firebase token: {str(e)}")



@router.post("/auth/refresh", response_model=schemas.Token)
def refresh_token(request: schemas.RefreshTokenRequest, db: Session = Depends(database.get_db)):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(request.refresh_token, auth.SECRET_KEY, algorithms=[auth.ALGORITHM])
        email: str = payload.get("sub")
        token_type: str = payload.get("type")
        if email is None or token_type != "refresh":
            raise credentials_exception
    except JWTError:
        raise credentials_exception
        
    user = db.query(models.User).filter(models.User.email == email).first()
    if user is None:
        raise credentials_exception
        
    access_token = auth.create_access_token(data={"sub": user.email})
    new_refresh_token = auth.create_refresh_token(data={"sub": user.email})
    return {"access_token": access_token, "token_type": "bearer", "refresh_token": new_refresh_token}

@router.get("/users/me", response_model=schemas.UserResponse)
def read_users_me(current_user: models.User = Depends(get_current_user)):
    return current_user

@router.patch("/users/me/preferences", response_model=schemas.UserResponse)
def update_user_preferences(prefs: schemas.UserPreferencesUpdate, db: Session = Depends(database.get_db), current_user: models.User = Depends(get_current_user)):
    if prefs.currency is not None:
        current_user.currency = prefs.currency
    if prefs.email_notifications_enabled is not None:
        current_user.email_notifications_enabled = prefs.email_notifications_enabled
    db.commit()
    db.refresh(current_user)
    return current_user

def _verify_account_ownership(db: Session, account_id: int | None, user_id: int, label: str = "Account"):
    if account_id is None:
        return
    exists = db.query(models.Account.id).filter(
        models.Account.id == account_id,
        models.Account.user_id == user_id
    ).first()
    if not exists:
        raise HTTPException(status_code=404, detail=f"{label} not found")


def _naive_dt(dt: datetime) -> datetime:
    return dt.replace(tzinfo=None) if dt.tzinfo is not None else dt


@router.post("/accounts", response_model=schemas.AccountResponse)
def create_account(account: schemas.AccountCreate, db: Session = Depends(database.get_db), current_user: models.User = Depends(get_current_user)):
    _verify_account_ownership(db, account.salary_account_id, current_user.id, "Salary account")
    db_account = models.Account(**account.model_dump(), user_id=current_user.id)
    db.add(db_account)
    db.commit()
    db.refresh(db_account)
    return db_account

@router.get("/accounts", response_model=list[schemas.AccountResponse])
def get_accounts(db: Session = Depends(database.get_db), current_user: models.User = Depends(get_current_user)):
    return db.query(models.Account).filter(models.Account.user_id == current_user.id).all()

@router.put("/accounts/{account_id}", response_model=schemas.AccountResponse)
def update_account(account_id: int, account_update: schemas.AccountUpdate, db: Session = Depends(database.get_db), current_user: models.User = Depends(get_current_user)):
    account = db.query(models.Account).filter(models.Account.id == account_id, models.Account.user_id == current_user.id).first()
    if not account:
        raise HTTPException(status_code=404, detail="Account not found")
    
    update_data = account_update.model_dump(exclude_unset=True)
    
    if 'balance' in update_data:
        target_balance = update_data.pop('balance')
        balance_date = update_data.pop('balance_date', None)
            
        # Calculate current balance
        transactions = db.query(models.Transaction).filter(models.Transaction.user_id == current_user.id).all()
        acc_txs = [t for t in transactions if t.account_id == account.id]
        to_acc_txs = [t for t in transactions if t.to_account_id == account.id]
        
        acc_inflows = sum(t.amount for t in acc_txs if t.type in ['income', 'investment_withdrawn', 'loan_repaid', 'initial_investment', 'initial_loan_given', 'opening_balance', 'reimbursement_received', 'initial_receivable']) + \
                      sum(t.amount for t in to_acc_txs if t.type in ['transfer', 'investment'])
        acc_outflows = sum(t.amount for t in acc_txs if t.type in ['expense', 'investment', 'loan_given', 'transfer', 'reimbursable_expense'])
        
        current_balance = acc_inflows - acc_outflows
        difference = target_balance - current_balance
        
        initial_tx = db.query(models.Transaction).filter(
            ((models.Transaction.account_id == account.id) & models.Transaction.type.in_(['opening_balance', 'initial_investment', 'initial_loan_given', 'initial_receivable'])) |
            ((models.Transaction.to_account_id == account.id) & (models.Transaction.type == 'transfer'))
        ).order_by(models.Transaction.date).first()

        if initial_tx:
            if abs(difference) > 0.001:
                initial_tx.amount += difference
            if balance_date:
                initial_tx.date = balance_date
                
            if 'from_account_id' in update_data:
                from_acc_id = update_data.pop('from_account_id')
                if from_acc_id:
                    initial_tx.type = 'transfer'
                    initial_tx.account_id = from_acc_id
                    initial_tx.to_account_id = account.id
                else:
                    initial_tx.type = 'opening_balance'
                    initial_tx.account_id = account.id
                    initial_tx.to_account_id = None
            else:
                update_data.pop('from_account_id', None)
        else:
            update_data.pop('from_account_id', None)
            
    for key, value in update_data.items():
        setattr(account, key, value)
        
    db.commit()
    db.refresh(account)
    return account

@router.delete("/accounts/{account_id}")
def delete_account(account_id: int, db: Session = Depends(database.get_db), current_user: models.User = Depends(get_current_user)):
    account = db.query(models.Account).filter(models.Account.id == account_id, models.Account.user_id == current_user.id).first()
    if not account:
        raise HTTPException(status_code=404, detail="Account not found")
        
    # Clear salary_account_id references from other accounts
    db.query(models.Account).filter(
        models.Account.salary_account_id == account_id,
        models.Account.user_id == current_user.id
    ).update({"salary_account_id": None}, synchronize_session=False)

    # Delete associated transactions (both outgoing and incoming)
    db.query(models.Transaction).filter(
        (models.Transaction.account_id == account_id) |
        (models.Transaction.to_account_id == account_id)
    ).delete(synchronize_session=False)
    
    # Delete associated recurring transactions
    db.query(models.RecurringTransaction).filter(
        (models.RecurringTransaction.account_id == account_id) | 
        (models.RecurringTransaction.to_account_id == account_id)
    ).delete()
    
    db.delete(account)
    db.commit()
    return {"message": "Account deleted successfully"}


@router.post("/transactions", response_model=schemas.TransactionResponse)
def create_transaction(transaction: schemas.TransactionCreate, db: Session = Depends(database.get_db), current_user: models.User = Depends(get_current_user)):
    _verify_account_ownership(db, transaction.account_id, current_user.id, "Account")
    _verify_account_ownership(db, transaction.to_account_id, current_user.id, "Destination account")
    db_transaction = models.Transaction(**transaction.model_dump(), user_id=current_user.id)
    db.add(db_transaction)
    db.commit()
    db.refresh(db_transaction)
    return db_transaction

@router.get("/transactions", response_model=list[schemas.TransactionResponse])
def get_transactions(skip: int = 0, limit: int = 10000, db: Session = Depends(database.get_db), current_user: models.User = Depends(get_current_user)):
    transactions = db.query(models.Transaction).filter(models.Transaction.user_id == current_user.id).order_by(models.Transaction.date.desc()).offset(skip).limit(limit).all()
    return transactions

@router.put("/transactions/{transaction_id}", response_model=schemas.TransactionResponse)
def update_transaction(transaction_id: int, transaction_update: schemas.TransactionUpdate, db: Session = Depends(database.get_db), current_user: models.User = Depends(get_current_user)):
    transaction = db.query(models.Transaction).filter(models.Transaction.id == transaction_id, models.Transaction.user_id == current_user.id).first()
    if not transaction:
        raise HTTPException(status_code=404, detail="Transaction not found")
    
    new_date = transaction_update.date if transaction_update.date else transaction.date
    new_acc = transaction_update.account_id if transaction_update.account_id is not None else transaction.account_id
    new_to_acc = transaction_update.to_account_id if transaction_update.to_account_id is not None else transaction.to_account_id
    new_type = transaction_update.type if transaction_update.type is not None else transaction.type

    update_data = transaction_update.model_dump(exclude_unset=True)
    if "account_id" in update_data:
        _verify_account_ownership(db, update_data["account_id"], current_user.id, "Account")
    if "to_account_id" in update_data:
        _verify_account_ownership(db, update_data["to_account_id"], current_user.id, "Destination account")
    for key, value in update_data.items():
        setattr(transaction, key, value)
        
    db.commit()
    db.refresh(transaction)
    return transaction

@router.delete("/transactions/{transaction_id}")
def delete_transaction(transaction_id: int, db: Session = Depends(database.get_db), current_user: models.User = Depends(get_current_user)):
    transaction = db.query(models.Transaction).filter(models.Transaction.id == transaction_id, models.Transaction.user_id == current_user.id).first()
    if not transaction:
        raise HTTPException(status_code=404, detail="Transaction not found")
    if transaction.split_group_id:
        db.query(models.Transaction).filter(
            models.Transaction.split_group_id == transaction.split_group_id,
            models.Transaction.user_id == current_user.id
        ).delete()
    else:
        db.delete(transaction)
    db.commit()
    return {"message": "Transaction deleted successfully"}

@router.post("/transfers")
def create_transfer(transfer: schemas.TransferCreate, db: Session = Depends(database.get_db), current_user: models.User = Depends(get_current_user)):
    from_acc = db.query(models.Account).filter(models.Account.id == transfer.from_account_id, models.Account.user_id == current_user.id).first()
    to_acc = db.query(models.Account).filter(models.Account.id == transfer.to_account_id, models.Account.user_id == current_user.id).first()
    
    if not from_acc or not to_acc:
        raise HTTPException(status_code=404, detail="One or both accounts not found")
        
    date_to_use = transfer.date if transfer.date else datetime.now(timezone.utc)
    
    tx = models.Transaction(
        amount=transfer.amount,
        type="transfer",
        category=transfer.category or "Internal Transfer",
        description=transfer.description or f"Transfer from {from_acc.name} to {to_acc.name}",
        date=date_to_use,
        user_id=current_user.id,
        account_id=from_acc.id,
        to_account_id=to_acc.id,
        split_group_id=transfer.split_group_id
    )
    
    db.add(tx)
    db.commit()
    return {"message": "Transfer successful"}

@router.get("/recurring", response_model=list[schemas.RecurringTransactionResponse])
def get_recurring_transactions(db: Session = Depends(database.get_db), current_user: models.User = Depends(get_current_user)):
    return db.query(models.RecurringTransaction).filter(models.RecurringTransaction.user_id == current_user.id).all()

@router.post("/recurring", response_model=schemas.RecurringTransactionResponse)
def create_recurring_transaction(recurring: schemas.RecurringTransactionCreate, db: Session = Depends(database.get_db), current_user: models.User = Depends(get_current_user)):
    _verify_account_ownership(db, recurring.account_id, current_user.id, "Account")
    _verify_account_ownership(db, recurring.to_account_id, current_user.id, "Destination account")
    db_recurring = models.RecurringTransaction(**recurring.dict(), user_id=current_user.id)
    db.add(db_recurring)
    db.commit()
    db.refresh(db_recurring)
    return db_recurring

@router.delete("/recurring/{recurring_id}")
def delete_recurring_transaction(recurring_id: int, db: Session = Depends(database.get_db), current_user: models.User = Depends(get_current_user)):
    recurring = db.query(models.RecurringTransaction).filter(models.RecurringTransaction.id == recurring_id, models.RecurringTransaction.user_id == current_user.id).first()
    if not recurring:
        raise HTTPException(status_code=404, detail="Recurring transaction not found")
    db.delete(recurring)
    db.commit()
    return {"message": "Recurring transaction deleted successfully"}

@router.get("/finance/summary")
def get_finance_summary(db: Session = Depends(database.get_db), current_user: models.User = Depends(get_current_user)):
    transactions = db.query(models.Transaction).filter(models.Transaction.user_id == current_user.id).all()
    
    total_income = sum(t.amount for t in transactions if t.type == 'income')
    total_expense = sum(t.amount for t in transactions if t.type == 'expense')
    
    accounts = db.query(models.Account).filter(models.Account.user_id == current_user.id).all()
    liquid_acc_ids = {a.id for a in accounts if a.type in ['savings', 'cash']}
    
    # Calculate Balance & Networth History
    balance_history_map = {}
    networth_history_map = {}
    invested_history_map = {}
    owed_to_me_history_map = {}
    owed_by_me_history_map = {}
    
    current_run_balance = 0
    current_run_networth = 0
    
    acc_balances = {a.id: 0 for a in accounts}
    acc_types = {a.id: a.type for a in accounts}
    legacy_invested = 0
    legacy_lent = 0
    
    sorted_txs = sorted(transactions, key=lambda x: (_naive_dt(x.date), x.id))
    
    for t in sorted_txs:
        amount_change = 0
        affects_liquid = False
        
        if t.type in ['income', 'opening_balance', 'initial_investment', 'initial_loan_given', 'initial_receivable']:
            if t.account_id in acc_balances:
                acc_balances[t.account_id] += t.amount
            if t.account_id in liquid_acc_ids:
                amount_change += t.amount
                affects_liquid = True
                
        elif t.type in ['expense']:
            if t.account_id in acc_balances:
                acc_balances[t.account_id] -= t.amount
            if t.account_id in liquid_acc_ids:
                amount_change -= t.amount
                affects_liquid = True
                
        elif t.type in ['transfer', 'investment', 'loan_given', 'reimbursable_expense']:
            if t.account_id in acc_balances:
                acc_balances[t.account_id] -= t.amount
            if t.account_id in liquid_acc_ids:
                amount_change -= t.amount
                affects_liquid = True
                
            if t.to_account_id is not None:
                if t.to_account_id in acc_balances:
                    acc_balances[t.to_account_id] += t.amount
                if t.to_account_id in liquid_acc_ids:
                    amount_change += t.amount
                    affects_liquid = True
            else:
                if t.type == 'investment':
                    legacy_invested += t.amount
                elif t.type in ['loan_given', 'reimbursable_expense']:
                    legacy_lent += t.amount
                    
        elif t.type in ['investment_withdrawn', 'loan_repaid', 'reimbursement_received']:
            if t.account_id in acc_balances:
                acc_balances[t.account_id] += t.amount
            if t.account_id in liquid_acc_ids:
                amount_change += t.amount
                affects_liquid = True
                
            if t.to_account_id is not None:
                if t.to_account_id in acc_balances:
                    acc_balances[t.to_account_id] -= t.amount
                if t.to_account_id in liquid_acc_ids:
                    amount_change -= t.amount
                    affects_liquid = True
            else:
                if t.type == 'investment_withdrawn':
                    legacy_invested -= t.amount
                elif t.type in ['loan_repaid', 'reimbursement_received']:
                    legacy_lent -= t.amount
                
        nw_change = 0
        if t.type in ['income', 'opening_balance', 'initial_investment', 'initial_loan_given', 'initial_receivable']:
            nw_change += t.amount
        elif t.type in ['expense']:
            nw_change -= t.amount
            
        current_run_balance += amount_change
        current_run_networth += nw_change
        
        day_str = t.date.strftime('%Y-%m-%d')
        balance_history_map[day_str] = current_run_balance
        networth_history_map[day_str] = current_run_networth
        
        invested_history_map[day_str] = sum(bal for aid, bal in acc_balances.items() if acc_types.get(aid) == 'investment') + legacy_invested
        owed_to_me_history_map[day_str] = sum(bal for aid, bal in acc_balances.items() if acc_types.get(aid) in ['borrower', 'company'] and bal > 0) + legacy_lent
        owed_by_me_history_map[day_str] = sum(abs(bal) for aid, bal in acc_balances.items() if acc_types.get(aid) in ['borrower', 'company'] and bal < 0) + sum(abs(bal) for aid, bal in acc_balances.items() if acc_types.get(aid) in ['credit', 'loan'] and bal < 0)
            
    balance_history = []
    if balance_history_map or networth_history_map:
        dates = list(balance_history_map.keys()) + list(networth_history_map.keys())
        first_date_str = min(dates)
        first_date = datetime.strptime(first_date_str, '%Y-%m-%d').date()
        today = datetime.now(timezone.utc).date()
        
        current_date = first_date
        last_balance = 0
        last_networth = 0
        last_invested = 0
        last_owed_to_me = 0
        last_owed_by_me = 0
        while current_date <= today:
            date_str = current_date.strftime('%Y-%m-%d')
            if date_str in balance_history_map:
                last_balance = balance_history_map[date_str]
            if date_str in networth_history_map:
                last_networth = networth_history_map[date_str]
                last_invested = invested_history_map.get(date_str, 0)
                last_owed_to_me = owed_to_me_history_map.get(date_str, 0)
                last_owed_by_me = owed_by_me_history_map.get(date_str, 0)
            balance_history.append({
                "date": date_str, 
                "balance": last_balance, 
                "networth": last_networth,
                "invested": last_invested,
                "owed_to_me": last_owed_to_me,
                "owed_by_me": last_owed_by_me
            })
            current_date += timedelta(days=1)

    # Calculate Per-Account Balances First
    account_balances = []
    
    for acc in accounts:
        acc_txs = [t for t in transactions if t.account_id == acc.id]
        to_acc_txs = [t for t in transactions if t.to_account_id == acc.id]
        
        inflow_types = ['income', 'investment_withdrawn', 'loan_repaid', 'initial_investment', 'initial_loan_given', 'reimbursement_received', 'initial_receivable']
        outflow_types = ['expense', 'investment', 'loan_given', 'transfer', 'reimbursable_expense']
        
        if acc.type in ['loan', 'credit']:
            outflow_types.append('opening_balance')
        else:
            inflow_types.append('opening_balance')
            
        acc_inflows = sum(t.amount for t in acc_txs if t.type in inflow_types) + \
                      sum(t.amount for t in to_acc_txs if t.type in ['transfer', 'investment', 'loan_given', 'initial_loan_given', 'reimbursable_expense', 'initial_receivable'])
        acc_outflows = sum(t.amount for t in acc_txs if t.type in outflow_types) + \
                       sum(t.amount for t in to_acc_txs if t.type in ['loan_repaid', 'reimbursement_received', 'investment_withdrawn'])
        
        account_balances.append({
            "id": acc.id,
            "name": acc.name,
            "type": acc.type,
            "asset_class": acc.asset_class,
            "asset_subclass": acc.asset_subclass,
            "credit_limit": acc.credit_limit,
            "billing_date": acc.billing_date,
            "due_date": acc.due_date,
            "salary_amount": acc.salary_amount,
            "salary_account_id": acc.salary_account_id,
            "interest_rate": acc.interest_rate,
            "compounding_frequency": acc.compounding_frequency,
            "maturity_date": acc.maturity_date,
            "balance": acc_inflows - acc_outflows,
            "total_income_given": sum(t.amount for t in to_acc_txs if t.type == 'income')
        })
        
    liquid_balance = sum(acc['balance'] for acc in account_balances if acc['type'] in ['savings', 'cash'])
    credit_debt = sum(acc['balance'] for acc in account_balances if acc['type'] == 'credit' or (acc['type'] == 'loan' and acc.get('asset_class') == 'Credit Card'))
    loan_debt = sum(acc['balance'] for acc in account_balances if acc['type'] == 'loan' and acc.get('asset_class') != 'Credit Card')
    
    invested_accounts_balance = sum(acc['balance'] for acc in account_balances if acc['type'] == 'investment')
    legacy_invested = sum(t.amount for t in transactions if t.type == 'investment' and t.to_account_id is None) - sum(t.amount for t in transactions if t.type == 'investment_withdrawn' and t.to_account_id is None)
    total_invested = invested_accounts_balance + legacy_invested
    
    legacy_total_lent = sum(t.amount for t in transactions if t.type in ['loan_given', 'initial_loan_given', 'reimbursable_expense', 'initial_receivable']) - sum(t.amount for t in transactions if t.type in ['loan_repaid', 'reimbursement_received'])
    active_owed_to_me = sum(acc['balance'] for acc in account_balances if (acc['type'] == 'borrower' or acc['type'] == 'company') and acc['balance'] > 0)
    active_i_owe = sum(abs(acc['balance']) for acc in account_balances if (acc['type'] == 'borrower' or acc['type'] == 'company') and acc['balance'] < 0)
    
    total_owed_to_me = legacy_total_lent + active_owed_to_me
    total_i_owe = active_i_owe
    
    total_lent = total_owed_to_me - total_i_owe
    
    net_worth = liquid_balance + total_invested + total_lent + credit_debt + loan_debt
    
    monthly_data = {}
    daily_data = {}
    inv_acc_ids = {a.id for a in accounts if a.type == 'investment'}

    for t in transactions:
        if t.category == 'Initial Balance' and t.type != 'initial_investment':
            continue
            
        month = t.date.strftime('%Y-%m')
        day = t.date.strftime('%Y-%m-%d')
        
        if month not in monthly_data:
            monthly_data[month] = {"month": month, "income": 0, "expense": 0, "investment": 0}
        if day not in daily_data:
            daily_data[day] = {"day": day, "income": 0, "expense": 0, "investment": 0}
            
        if t.type == 'income':
            monthly_data[month]["income"] += t.amount
            daily_data[day]["income"] += t.amount
        elif t.type == 'expense':
            monthly_data[month]["expense"] += t.amount
            daily_data[day]["expense"] += t.amount
        elif (t.type == 'transfer' and t.to_account_id in inv_acc_ids) or t.type in ['investment', 'initial_investment']:
            monthly_data[month]["investment"] += t.amount
            daily_data[day]["investment"] += t.amount

    for data in monthly_data.values():
        data["savings"] = data["income"] - data["expense"]

    monthly_list = sorted(monthly_data.values(), key=lambda x: x["month"])
    daily_list = sorted(daily_data.values(), key=lambda x: x["day"])
    
    return {
        "total_income": total_income,
        "total_expense": total_expense,
        "liquid_balance": liquid_balance,
        "net_worth": net_worth,
        "total_invested": total_invested,
        "total_lent": total_lent,
        "total_owed_to_me": total_owed_to_me,
        "total_i_owe": total_i_owe,
        "credit_debt": credit_debt,
        "accounts": account_balances,
        "monthly": monthly_list,
        "daily": daily_list,
        "balance_history": balance_history
    }

