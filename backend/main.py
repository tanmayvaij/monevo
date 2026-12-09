from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import os
from api import routes, ai, tasks, mail_routes
from api.scheduler import start_scheduler
from contextlib import asynccontextmanager
import firebase_admin
from firebase_admin import credentials

cred = credentials.Certificate("monevo.serviceaccount.json")
firebase_admin.initialize_app(cred)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: Start the background scheduler
    await start_scheduler()
    yield
    # Shutdown logic can go here

app = FastAPI(title="Backend API", lifespan=lifespan)

cors_origins_env = os.getenv("CORS_ORIGINS")
frontend_url = os.getenv("FRONTEND_URL")
if cors_origins_env:
    allow_origins = [o.strip() for o in cors_origins_env.split(",") if o.strip()]
else:
    allow_origins = ["http://localhost:3000", "http://127.0.0.1:3000"]
    if frontend_url and frontend_url.rstrip("/") not in allow_origins:
        allow_origins.append(frontend_url.rstrip("/"))

app.add_middleware(
    CORSMiddleware,
    allow_origins=allow_origins,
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
