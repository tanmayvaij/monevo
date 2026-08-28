import os
from dotenv import load_dotenv
load_dotenv()
from google import genai
from google.genai import types

client = genai.Client(api_key=os.environ.get("GEMINI_API_KEY"))
contents = [types.Content(role="user", parts=[types.Part.from_text(text="Hi")])]

for model_name in ['gemini-3.5-flash', 'gemini-3.7-flash', 'gemini-flash-latest']:
    try:
        print(f"Testing {model_name}...")
        response = client.models.generate_content(
            model=model_name,
            contents=contents,
        )
        print(f"SUCCESS: {model_name} -> {response.text}")
    except Exception as e:
        print(f"FAILED {model_name}: {e}")
