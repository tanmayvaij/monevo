from pydantic import BaseModel, EmailStr
from datetime import datetime
from typing import Optional

class UserCreate(BaseModel):
    email: EmailStr
    password: str
    full_name: str

class UserResponse(BaseModel):
    id: int
    email: EmailStr
    full_name: str
    currency: Optional[str] = "USD"
    email_notifications_enabled: bool = True

    class Config:
        from_attributes = True

class UserPreferencesUpdate(BaseModel):
    currency: Optional[str] = None
    email_notifications_enabled: Optional[bool] = None

class AccountCreate(BaseModel):
    name: str
    type: str
    asset_class: Optional[str] = None
    asset_subclass: Optional[str] = None

class AccountUpdate(BaseModel):
    name: Optional[str] = None
    type: Optional[str] = None
    asset_class: Optional[str] = None
    asset_subclass: Optional[str] = None
    balance: Optional[float] = None
    balance_date: Optional[datetime] = None

class AccountResponse(AccountCreate):
    id: int
    user_id: int

    class Config:
        from_attributes = True

class TransactionCreate(BaseModel):
    amount: float
    type: str
    category: str
    description: Optional[str] = None
    date: Optional[datetime] = None
    account_id: Optional[int] = None
    to_account_id: Optional[int] = None

class TransactionUpdate(BaseModel):
    amount: Optional[float] = None
    type: Optional[str] = None
    category: Optional[str] = None
    description: Optional[str] = None
    date: Optional[datetime] = None
    account_id: Optional[int] = None
    to_account_id: Optional[int] = None

class TransactionResponse(TransactionCreate):
    id: int
    user_id: int
    date: datetime

    class Config:
        from_attributes = True

class Token(BaseModel):
    access_token: str
    token_type: str

class TransferCreate(BaseModel):
    from_account_id: int
    to_account_id: int
    amount: float
    description: Optional[str] = None
    date: Optional[datetime] = None

class RecurringTransactionCreate(BaseModel):
    amount: float
    type: str
    category: str
    description: Optional[str] = None
    frequency: str
    next_run_date: datetime
    account_id: Optional[int] = None
    to_account_id: Optional[int] = None

class RecurringTransactionResponse(RecurringTransactionCreate):
    id: int
    user_id: int
    start_date: datetime
    is_active: bool

    class Config:
        from_attributes = True

# --- TASKS ---
class TaskBase(BaseModel):
    title: str
    description: Optional[str] = None
    due_date: Optional[datetime] = None
    is_completed: bool = False

class TaskCreate(TaskBase):
    pass

class TaskUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    due_date: Optional[datetime] = None
    is_completed: Optional[bool] = None

class TaskResponse(TaskBase):
    id: int
    user_id: int

    class Config:
        from_attributes = True

class SentEmailBase(BaseModel):
    to_email: EmailStr
    subject: str
    body: str

class SentEmailCreate(SentEmailBase):
    pass

class SentEmailResponse(SentEmailBase):
    id: int
    sent_at: datetime
    resend_id: Optional[str] = None
    user_id: int
    
    class Config:
        from_attributes = True

class LentMoneyBase(BaseModel):
    person_name: str
    amount: float
    date_lent: Optional[datetime] = None
    due_date: Optional[datetime] = None
    status: str = "pending"
    notes: Optional[str] = None

class LentMoneyCreate(LentMoneyBase):
    pass

class LentMoneyUpdate(BaseModel):
    person_name: Optional[str] = None
    amount: Optional[float] = None
    date_lent: Optional[datetime] = None
    due_date: Optional[datetime] = None
    status: Optional[str] = None
    notes: Optional[str] = None

class LentMoneyResponse(LentMoneyBase):
    id: int
    user_id: int
    date_lent: datetime

    class Config:
        from_attributes = True
