import os
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from typing import List, Optional
from sqlalchemy.orm import Session
from google import genai
from google.genai import types

from . import database, models, auth
from .routes import get_current_user

router = APIRouter()

# Initialize Gemini Client
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
if not GEMINI_API_KEY:
    print("WARNING: GEMINI_API_KEY is not set.")

client = genai.Client(api_key=GEMINI_API_KEY) if GEMINI_API_KEY else None

class ChatMessage(BaseModel):
    role: str
    content: str

class ChatRequest(BaseModel):
    messages: List[ChatMessage]

# Define Tools for the AI
def get_net_worth(db: Session, user: models.User):
    """Gets the user's total net worth, liquid balance, and total invested amount."""
    from .routes import get_finance_summary
    
    summary = get_finance_summary(db=db, current_user=user)
    return {
        "net_worth": summary["net_worth"],
        "liquid_balance": summary["liquid_balance"],
        "total_invested": summary["total_invested"],
        "total_lent": summary["total_lent"]
    }

def get_recent_transactions(db: Session, user_id: int, limit: int = 5):
    """Gets the most recent transactions made by the user."""
    transactions = db.query(models.Transaction).filter(models.Transaction.user_id == user_id).order_by(models.Transaction.date.desc()).limit(limit).all()
    return [{"date": t.date.isoformat(), "amount": t.amount, "type": t.type, "category": t.category, "description": t.description} for t in transactions]

def add_task(db: Session, user_id: int, title: str, description: Optional[str] = None, due_date: Optional[str] = None):
    """Adds a new task to the user's to-do list."""
    from datetime import datetime
    parsed_date = None
    if due_date:
        try:
            parsed_date = datetime.fromisoformat(due_date.replace('Z', '+00:00'))
        except:
            pass
            
    task = models.Task(title=title, description=description, due_date=parsed_date, user_id=user_id)
    db.add(task)
    db.commit()
    db.refresh(task)
    return {"message": f"Task '{title}' added successfully", "task_id": task.id}

def get_pending_tasks(db: Session, user_id: int):
    """Gets all pending tasks for the user."""
    tasks = db.query(models.Task).filter(models.Task.user_id == user_id, models.Task.is_completed == False).all()
    return [{"id": t.id, "title": t.title, "due_date": t.due_date.isoformat() if t.due_date else None} for t in tasks]

def send_email_tool(db: Session, user_id: int, to_email: str, subject: str, body: str):
    """Sends an email on the user's behalf."""
    from . import mail, mail_routes, schemas
    try:
        # Create the schema and call the router function directly
        email_data = schemas.SentEmailCreate(to_email=to_email, subject=subject, body=body)
        user = db.query(models.User).filter(models.User.id == user_id).first()
        mail_routes.send_email(email_data, db, user)
        return {"message": f"Email sent successfully to {to_email}"}
    except Exception as e:
        return {"error": str(e)}

def add_transaction_tool(db: Session, user_id: int, amount: float, type: str, category: str, description: Optional[str] = None):
    """Logs a new financial transaction (income or expense) for the user."""
    from datetime import datetime, timezone
    
    # If account is needed, we could fetch the first account.
    # But account_id is nullable, so we can just leave it unassigned or fetch primary account.
    first_account = db.query(models.Account).filter(models.Account.user_id == user_id).first()
    account_id = first_account.id if first_account else None
    
    tx = models.Transaction(
        amount=amount,
        type=type,
        category=category,
        description=description,
        date=datetime.now(timezone.utc),
        user_id=user_id,
        account_id=account_id
    )
    
    if first_account:
        # Update account balance
        if type == "income":
            first_account.balance += amount
        elif type == "expense":
            first_account.balance -= amount
            
    db.add(tx)
    db.commit()
    db.refresh(tx)
    return {"message": f"Successfully logged {type} of {amount} for {description or category}"}


@router.post("/chat")
def chat_with_assistant(request: ChatRequest, db: Session = Depends(database.get_db), current_user: models.User = Depends(get_current_user)):
    if not client:
        raise HTTPException(status_code=500, detail="Gemini API Key is not configured.")

    # Prepare conversation history
    contents = []
    for msg in request.messages:
        # Convert roles to Gemini roles if needed (user -> user, assistant -> model)
        role = "user" if msg.role == "user" else "model"
        contents.append(types.Content(role=role, parts=[types.Part.from_text(text=msg.content)]))
        
    system_instruction = (
        "You are a helpful AI Personal Assistant named Monevo AI. "
        "You help the user manage their finances, answer questions, and act as a smart advisor. "
        f"The user's name is {current_user.full_name or 'User'}. "
        "Keep your answers concise and friendly."
    )

    # We need to manually execute tools for now to be safe, or let the user do it
    # We will declare tools using the google-genai schema
    tool_get_net_worth = types.Tool(
        function_declarations=[
            types.FunctionDeclaration(
                name="get_net_worth",
                description="Gets the user's total net worth, liquid balance, and total invested amount.",
            ),
            types.FunctionDeclaration(
                name="get_recent_transactions",
                description="Gets the most recent transactions made by the user. Good for answering 'what did I buy recently?'.",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "limit": types.Schema(type=types.Type.INTEGER, description="Number of transactions to return")
                    }
                )
            ),
            types.FunctionDeclaration(
                name="add_task",
                description="Adds a new task to the user's to-do list.",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "title": types.Schema(type=types.Type.STRING, description="The title of the task"),
                        "description": types.Schema(type=types.Type.STRING, description="Optional description of the task"),
                        "due_date": types.Schema(type=types.Type.STRING, description="Optional due date in ISO 8601 format (YYYY-MM-DDTHH:MM:SSZ)")
                    },
                    required=["title"]
                )
            ),
            types.FunctionDeclaration(
                name="get_pending_tasks",
                description="Gets all pending tasks on the user's to-do list.",
            ),
            types.FunctionDeclaration(
                name="send_email",
                description="Sends an email on the user's behalf to a specific email address.",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "to_email": types.Schema(type=types.Type.STRING, description="The recipient's email address"),
                        "subject": types.Schema(type=types.Type.STRING, description="The subject line of the email"),
                        "body": types.Schema(type=types.Type.STRING, description="The body/content of the email (HTML or plain text)")
                    },
                    required=["to_email", "subject", "body"]
                )
            ),
            types.FunctionDeclaration(
                name="add_transaction",
                description="Logs a new financial transaction for the user, such as buying food or receiving salary.",
                parameters=types.Schema(
                    type=types.Type.OBJECT,
                    properties={
                        "amount": types.Schema(type=types.Type.NUMBER, description="The amount of the transaction"),
                        "type": types.Schema(type=types.Type.STRING, description="Must be either 'income' or 'expense'"),
                        "category": types.Schema(type=types.Type.STRING, description="The category, e.g., 'Food', 'Salary', 'Rent'"),
                        "description": types.Schema(type=types.Type.STRING, description="A brief description of what was bought or earned")
                    },
                    required=["amount", "type", "category"]
                )
            )
        ]
    )

    response = client.models.generate_content(
        model='gemini-3.5-flash',
        contents=contents,
        config=types.GenerateContentConfig(
            system_instruction=system_instruction,
            tools=[tool_get_net_worth],
            temperature=0.7,
        )
    )

    # Handle Function Calling
    if response.function_calls:
        # For simplicity, handle the first function call
        fc = response.function_calls[0]
        if fc.name == "get_net_worth":
            result = get_net_worth(db, current_user)
        elif fc.name == "get_recent_transactions":
            limit = int(fc.args.get("limit", 5)) if fc.args else 5
            result = get_recent_transactions(db, current_user.id, limit)
        elif fc.name == "add_task":
            title = fc.args.get("title")
            desc = fc.args.get("description")
            due = fc.args.get("due_date")
            result = add_task(db, current_user.id, title, desc, due)
        elif fc.name == "get_pending_tasks":
            result = get_pending_tasks(db, current_user.id)
        elif fc.name == "send_email":
            to_email = fc.args.get("to_email")
            subject = fc.args.get("subject")
            body = fc.args.get("body")
            result = send_email_tool(db, current_user.id, to_email, subject, body)
        elif fc.name == "add_transaction":
            amount = fc.args.get("amount")
            type_val = fc.args.get("type")
            category = fc.args.get("category")
            desc = fc.args.get("description")
            result = add_transaction_tool(db, current_user.id, amount, type_val, category, desc)
        else:
            result = {"error": "Unknown function"}

        # Send the result back to Gemini to get the final text answer
        contents.append(response.candidates[0].content) # Add the model's function call request to history
        contents.append(
            types.Content(
                role="user", 
                parts=[
                    types.Part.from_function_response(
                        name=fc.name,
                        response={"result": result}
                    )
                ]
            )
        )
        
        final_response = client.models.generate_content(
            model='gemini-3.5-flash',
            contents=contents,
            config=types.GenerateContentConfig(
                system_instruction=system_instruction,
                tools=[tool_get_net_worth],
            )
        )
        return {"role": "assistant", "content": final_response.text}
    else:
        return {"role": "assistant", "content": response.text}
