import asyncio
from sqlalchemy.orm import Session
from api.database import engine
from api.models import Account

def test():
    with Session(engine) as session:
        acc = session.query(Account).filter(Account.type == 'investment').first()
        if acc:
            print("Before:", acc.compounding_frequency)
            acc.compounding_frequency = 'annually'
            session.commit()
            session.refresh(acc)
            print("After DB update:", acc.compounding_frequency)
        else:
            print("No investment account found")

test()
