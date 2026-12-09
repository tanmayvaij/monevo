import os
import resend
from jinja2 import Environment, FileSystemLoader

resend.api_key = os.environ.get("RESEND_API_KEY")

# Set up Jinja2 templates
templates_dir = os.path.join(os.path.dirname(os.path.dirname(__file__)), "templates")
env = Environment(loader=FileSystemLoader(templates_dir))

# Note: In a real production app, you would use a verified domain like 'updates@monevo.com'.
# Now using your custom verified domain!
FROM_EMAIL = "VittOS Assistant <vittos@tanmayvaij.dev>"

APP_URL = os.getenv("FRONTEND_URL", "http://localhost:3000").rstrip("/")


def send_daily_tasks_email(to_email: str, name: str, date_str: str, tasks: list):
    """Sends a daily task reminder email."""
    if not resend.api_key:
        print("Mailing Service: No Resend API Key found. Skipping email.")
        return

    template = env.get_template("daily_tasks.html")
    html_content = template.render(name=name, date=date_str, tasks=tasks, app_url=APP_URL)
    
    try:
        r = resend.Emails.send({
            "from": FROM_EMAIL,
            "to": to_email,
            "subject": f"Your Tasks for {date_str}",
            "html": html_content
        })
        print(f"Daily tasks email sent to {to_email}. Resend ID: {r.get('id')}")
    except Exception as e:
        print(f"Failed to send email to {to_email}: {e}")

def send_weekly_summary_email(to_email: str, name: str, date_str: str, income: str, expenses: str, net_worth: str):
    """Sends a weekly financial summary email."""
    if not resend.api_key:
        print("Mailing Service: No Resend API Key found. Skipping email.")
        return

    template = env.get_template("weekly_summary.html")
    html_content = template.render(
        name=name, 
        date=date_str, 
        income=income, 
        expenses=expenses, 
        net_worth=net_worth,
        app_url=APP_URL
    )
    
    try:
        r = resend.Emails.send({
            "from": FROM_EMAIL,
            "to": to_email,
            "subject": "Your Weekly Financial Summary",
            "html": html_content
        })
        print(f"Weekly summary email sent to {to_email}. Resend ID: {r.get('id')}")
    except Exception as e:
        print(f"Failed to send email to {to_email}: {e}")
