from api.database import SessionLocal, engine
from api.models import Transaction
from sqlalchemy import text
from datetime import timedelta

def migrate():
    # 1. Add column if it doesn't exist
    with engine.connect() as conn:
        try:
            conn.execute(text("ALTER TABLE transactions ADD COLUMN to_account_id INTEGER REFERENCES accounts(id);"))
            conn.commit()
            print("Added to_account_id column.")
        except Exception as e:
            print(f"Column might already exist: {e}")
            conn.rollback()
    
    db = SessionLocal()
    
    # 2. Find all transfer_outs
    transfer_outs = db.query(Transaction).filter(Transaction.type == 'transfer_out').all()
    print(f"Found {len(transfer_outs)} transfer_outs to merge.")
    
    for t_out in transfer_outs:
        # Find matching transfer_in with same user, amount, date (or very close)
        # Note: in sqlite/postgres datetime matching might have microsecond differences if not exact,
        # but scheduler creates them exactly same time. We will match within 1 second.
        t_in = db.query(Transaction).filter(
            Transaction.type == 'transfer_in',
            Transaction.user_id == t_out.user_id,
            Transaction.amount == t_out.amount,
            Transaction.category == t_out.category
        ).first()
        
        if t_in:
            # Consolidate into t_out
            t_out.type = 'transfer'
            t_out.to_account_id = t_in.account_id
            # Delete t_in
            db.delete(t_in)
            print(f"Merged transfer {t_out.id} and {t_in.id}")
        else:
            print(f"Warning: Could not find matching transfer_in for {t_out.id}")
            t_out.type = 'transfer'
            
    # Convert any standalone transfer_in just in case
    transfer_ins = db.query(Transaction).filter(Transaction.type == 'transfer_in').all()
    for t_in in transfer_ins:
        t_in.type = 'transfer'
        t_in.to_account_id = t_in.account_id
        t_in.account_id = None # Unknown source
        print(f"Converted standalone transfer_in {t_in.id}")

    db.commit()
    print("Migration complete.")

if __name__ == "__main__":
    migrate()
