from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from pydantic import BaseModel
from . import models, schemas, database
from .routes import get_current_user
from .mail import FROM_EMAIL
import resend
from google import genai
import os

router = APIRouter()

@router.get("/", response_model=List[schemas.SentEmailResponse])
def get_sent_emails(db: Session = Depends(database.get_db), current_user: models.User = Depends(get_current_user)):
    return db.query(models.SentEmail).filter(models.SentEmail.user_id == current_user.id).order_by(models.SentEmail.sent_at.desc()).all()

class DraftRequest(BaseModel):
    to_email: str
    subject: str

@router.post("/draft")
def draft_email(request: DraftRequest, current_user: models.User = Depends(get_current_user)):
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise HTTPException(status_code=500, detail="Gemini API Key is not configured.")
        
    client = genai.Client(api_key=api_key)
    prompt = f"Draft a professional email to {request.to_email} with the subject '{request.subject}'. Respond ONLY with the body of the email. Do not include introductory text like 'Here is the draft:'. Just output the email content directly, keeping it concise and polite."
    
    try:
        response = client.models.generate_content(
            model='gemini-3.5-flash',
            contents=prompt,
        )
        return {"content": response.text}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/send", response_model=schemas.SentEmailResponse)
def send_email(email_data: schemas.SentEmailCreate, db: Session = Depends(database.get_db), current_user: models.User = Depends(get_current_user)):
    if not resend.api_key:
        raise HTTPException(status_code=500, detail="Mailing service is not configured (missing API key).")

    try:
        r = resend.Emails.send({
            "from": FROM_EMAIL,
            "to": email_data.to_email,
            "subject": email_data.subject,
            "html": email_data.body
        })
        
        db_email = models.SentEmail(
            to_email=email_data.to_email,
            subject=email_data.subject,
            body=email_data.body,
            resend_id=r.get('id'),
            user_id=current_user.id
        )
        db.add(db_email)
        db.commit()
        db.refresh(db_email)
        
        return db_email
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to send email: {str(e)}")
