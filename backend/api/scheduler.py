import asyncio
from datetime import datetime, timezone, timedelta
from sqlalchemy.orm import Session
from api.database import SessionLocal
from api.models import RecurringTransaction, Transaction, User, Task
from api.routes import get_finance_summary
import calendar
from apscheduler.schedulers.asyncio import AsyncIOScheduler
from apscheduler.triggers.cron import CronTrigger
from api import mail

def add_months(sourcedate, months):
    month = sourcedate.month - 1 + months
    year = sourcedate.year + month // 12
    month = month % 12 + 1
    day = min(sourcedate.day, calendar.monthrange(year, month)[1])
    return datetime(year, month, day, sourcedate.hour, sourcedate.minute, sourcedate.second, sourcedate.microsecond, tzinfo=sourcedate.tzinfo)

async def process_recurring_transactions():
    print(f"[{datetime.now()}] Processing recurring transactions...")
    try:
        db: Session = SessionLocal()
        # RecurringTransaction.next_run_date is offset-naive in the DB
        now = datetime.now(timezone.utc).replace(tzinfo=None)
        
        due_transactions = db.query(RecurringTransaction).filter(
            RecurringTransaction.is_active == True,
            RecurringTransaction.next_run_date <= now
        ).all()
        
        for rt in due_transactions:
            while rt.next_run_date <= now:
                if rt.type == 'transfer':
                    tx = Transaction(
                        amount=rt.amount, type="transfer", category=rt.category,
                        description=rt.description or "Automated Transfer", date=rt.next_run_date,
                        user_id=rt.user_id, account_id=rt.account_id, to_account_id=rt.to_account_id
                    )
                    db.add(tx)
                else:
                    tx = Transaction(
                        amount=rt.amount, type=rt.type, category=rt.category,
                        description=rt.description or "Automated Transaction", date=rt.next_run_date,
                        user_id=rt.user_id, account_id=rt.account_id
                    )
                    db.add(tx)
                
                if rt.frequency == 'monthly':
                    rt.next_run_date = add_months(rt.next_run_date, 1)
                elif rt.frequency == 'weekly':
                    rt.next_run_date = rt.next_run_date + timedelta(days=7)
                elif rt.frequency == 'yearly':
                    rt.next_run_date = add_months(rt.next_run_date, 12)
                elif rt.frequency == 'daily':
                    rt.next_run_date = rt.next_run_date + timedelta(days=1)
                
            db.commit()
    except Exception as e:
        print(f"Error processing recurring transactions: {e}")
    finally:
        db.close()

async def send_daily_emails():
    print(f"[{datetime.now()}] Sending daily task emails...")
    try:
        db: Session = SessionLocal()
        today_start = datetime.now(timezone.utc).replace(hour=0, minute=0, second=0, microsecond=0)
        today_end = today_start + timedelta(days=1)
        
        users = db.query(User).filter(User.email_notifications_enabled == True).all()
        for user in users:
            todays_tasks = db.query(Task).filter(
                Task.user_id == user.id,
                Task.due_date >= today_start,
                Task.due_date < today_end,
                Task.is_completed == False
            ).all()
            
            if todays_tasks:
                date_str = today_start.strftime("%A, %b %d")
                task_dicts = [{"title": t.title} for t in todays_tasks]
                mail.send_daily_tasks_email(user.email, user.full_name or "User", date_str, task_dicts)
    except Exception as e:
        print(f"Error sending daily emails: {e}")
    finally:
        db.close()

async def send_weekly_emails():
    print(f"[{datetime.now()}] Sending weekly financial summary emails...")
    try:
        db: Session = SessionLocal()
        users = db.query(User).filter(User.email_notifications_enabled == True).all()
        # Transaction.date is offset-naive in the DB
        week_ago = datetime.now(timezone.utc).replace(tzinfo=None) - timedelta(days=7)
        
        for user in users:
            txs = db.query(Transaction).filter(
                Transaction.user_id == user.id,
                Transaction.date >= week_ago
            ).all()
            
            income = sum(t.amount for t in txs if t.type == 'income')
            expenses = sum(t.amount for t in txs if t.type == 'expense')
            
            currency = user.currency or "USD"
            inc_str = f"{income:,.2f} {currency}"
            exp_str = f"{expenses:,.2f} {currency}"
            
            summary = get_finance_summary(db=db, current_user=user)
            net_worth = summary["net_worth"]
            nw_str = f"{net_worth:,.2f} {currency}"
            
            date_str = datetime.now(timezone.utc).strftime("%b %d, %Y")
            mail.send_weekly_summary_email(user.email, user.full_name or "User", date_str, inc_str, exp_str, nw_str)
    except Exception as e:
        print(f"Error sending weekly emails: {e}")
    finally:
        db.close()

_scheduler = AsyncIOScheduler()

async def start_scheduler():
    # NOTE: recurring_transactions rows are used by the UI as SIP metadata for manual logging;
    # enabling automatic execution here would duplicate manually logged SIP transfers.
    # _scheduler.add_job(process_recurring_transactions, CronTrigger(minute=0))
    # Send daily emails at 8:00 AM UTC
    _scheduler.add_job(send_daily_emails, CronTrigger(hour=8, minute=0))
    # Send weekly emails every Sunday at 9:00 AM UTC
    _scheduler.add_job(send_weekly_emails, CronTrigger(day_of_week='sun', hour=9, minute=0))
    
    _scheduler.start()
