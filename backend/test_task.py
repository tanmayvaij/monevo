import asyncio
from sqlalchemy.orm import Session
from api import database, models, tasks, schemas

db = next(database.get_db())
user = db.query(models.User).first()

task_in = schemas.TaskCreate(title="Test Task")
try:
    task = tasks.create_task(task=task_in, db=db, current_user=user)
    print("Success! Task ID:", task.id)
except Exception as e:
    print("Error:", e)
