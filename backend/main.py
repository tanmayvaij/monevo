from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from datetime import datetime
from apscheduler.triggers.cron import CronTrigger
from api import routes, database, models, auth, ai, tasks, mail, mail_routes
from api.database import get_db
from api.scheduler import start_scheduler
from contextlib import asynccontextmanager
import firebase_admin
from firebase_admin import credentials

cred = credentials.Certificate("monevo.serviceaccount.json")
firebase_admin.initialize_app(cred)

@asynccontextmanager
async def run_daily_jobs():
    print(f"[{datetime.now()}] Running daily jobs (Recurring TXs and Task Emails)...")
    db: Session = next(get_db())
    
    # 1. Handle Recurring Transactions
    try:
        active_recurring = db.query(models.RecurringTransaction).filter(
            models.RecurringTransaction.is_active == True
        ).all()
        # ... logic continues inside
    finally:
        db.close()

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: Start the background scheduler
    await start_scheduler()
    yield
    # Shutdown logic can go here

app = FastAPI(title="Backend API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(routes.router, prefix="/api", tags=["api"])
app.include_router(ai.router, prefix="/api", tags=["ai"])
app.include_router(tasks.router, prefix="/api", tags=["tasks"])
app.include_router(mail_routes.router, prefix="/api/mail", tags=["mail"])

@app.get("/")
def read_root():
    return {"status": "ok", "message": "Welcome to FastAPI!"}
