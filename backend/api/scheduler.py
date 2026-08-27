import asyncio
from datetime import datetime, timezone, timedelta
from sqlalchemy.orm import Session
from api.database import SessionLocal
from api.models import RecurringTransaction, Transaction
import calendar

def add_months(sourcedate, months):
    month = sourcedate.month - 1 + months
    year = sourcedate.year + month // 12
    month = month % 12 + 1
    day = min(sourcedate.day, calendar.monthrange(year, month)[1])
    return datetime(year, month, day, sourcedate.hour, sourcedate.minute, sourcedate.second, sourcedate.microsecond, tzinfo=sourcedate.tzinfo)

async def process_recurring_transactions():
    while True:
        try:
            db: Session = SessionLocal()
            now = datetime.now(timezone.utc)
            
            # Find all due transactions
            due_transactions = db.query(RecurringTransaction).filter(
                RecurringTransaction.is_active == True,
                RecurringTransaction.next_run_date <= now
            ).all()
            
            for rt in due_transactions:
                # Create actual transaction(s)
                if rt.type == 'transfer':
                    tx = Transaction(
                        amount=rt.amount,
                        type="transfer",
                        category=rt.category,
                        description=rt.description or "Automated Transfer",
                        date=now,
                        user_id=rt.user_id,
                        account_id=rt.account_id,
                        to_account_id=rt.to_account_id
                    )
                    db.add(tx)
                else:
                    tx = Transaction(
                        amount=rt.amount,
                        type=rt.type,
                        category=rt.category,
                        description=rt.description or "Automated Transaction",
                        date=now,
                        user_id=rt.user_id,
                        account_id=rt.account_id
                    )
                    db.add(tx)
                
                # Update next run date
                if rt.frequency == 'monthly':
                    rt.next_run_date = add_months(rt.next_run_date, 1)
                elif rt.frequency == 'weekly':
                    rt.next_run_date = rt.next_run_date + timedelta(days=7)
                elif rt.frequency == 'yearly':
                    rt.next_run_date = add_months(rt.next_run_date, 12)
                else:
                    rt.next_run_date = add_months(rt.next_run_date, 1) # Default
            
            db.commit()
            db.close()
        except Exception as e:
            print(f"Error in scheduler: {e}")
            
        # Wait for an hour before checking again. 
        # For testing purposes, we can set this to 10 seconds if we want fast feedback.
        await asyncio.sleep(3600)

async def start_scheduler():
    asyncio.create_task(process_recurring_transactions())
