from pydantic import BaseModel, EmailStr
from datetime import datetime
from typing import Optional

class UserCreate(BaseModel):
    email: EmailStr
    full_name: str

class UserResponse(BaseModel):
    id: int
    username: Optional[str] = None
    email: EmailStr
    full_name: str
    currency: Optional[str] = "USD"
    email_notifications_enabled: bool = True

    class Config:
        from_attributes = True


class LoginRequest(BaseModel):
    username: str
    password: str

class UserPreferencesUpdate(BaseModel):
    currency: Optional[str] = None
    email_notifications_enabled: Optional[bool] = None

class AccountCreate(BaseModel):
    name: str
    type: str
    asset_class: Optional[str] = None
    asset_subclass: Optional[str] = None
    credit_limit: Optional[float] = None
    billing_date: Optional[int] = None
    due_date: Optional[int] = None
    salary_amount: Optional[float] = None
    salary_account_id: Optional[int] = None
    interest_rate: Optional[float] = None
    compounding_frequency: Optional[str] = None
    maturity_date: Optional[datetime] = None

class AccountUpdate(BaseModel):
    name: Optional[str] = None
    type: Optional[str] = None
    asset_class: Optional[str] = None
    asset_subclass: Optional[str] = None
    balance: Optional[float] = None
    balance_date: Optional[datetime] = None
    credit_limit: Optional[float] = None
    billing_date: Optional[int] = None
    due_date: Optional[int] = None
    salary_amount: Optional[float] = None
    salary_account_id: Optional[int] = None
    interest_rate: Optional[float] = None
    compounding_frequency: Optional[str] = None
    maturity_date: Optional[datetime] = None
    from_account_id: Optional[int] = None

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
    split_group_id: Optional[str] = None

class TransactionUpdate(BaseModel):
    amount: Optional[float] = None
    type: Optional[str] = None
    category: Optional[str] = None
    description: Optional[str] = None
    date: Optional[datetime] = None
    account_id: Optional[int] = None
    to_account_id: Optional[int] = None
    split_group_id: Optional[str] = None

class TransactionResponse(TransactionCreate):
    id: int
    user_id: int
    date: datetime

    class Config:
        from_attributes = True

class Token(BaseModel):
    access_token: str
    token_type: str
    refresh_token: Optional[str] = None

class RefreshTokenRequest(BaseModel):
    refresh_token: str

class TransferCreate(BaseModel):
    from_account_id: int
    to_account_id: int
    amount: float
    description: Optional[str] = None
    category: Optional[str] = None
    date: Optional[datetime] = None
    split_group_id: Optional[str] = None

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
    
