import os
from dotenv import load_dotenv
load_dotenv()
from google import genai
from google.genai import types

client = genai.Client(api_key=os.environ.get("GEMINI_API_KEY"))

contents = [types.Content(role="user", parts=[types.Part.from_text(text="What is my net worth?")])]

system_instruction = "You are an AI."

tool = types.Tool(
    function_declarations=[
        types.FunctionDeclaration(
            name="get_net_worth",
            description="Gets the user's total net worth.",
        )
    ]
)

try:
    response = client.models.generate_content(
        model='gemini-2.5-flash',
        contents=contents,
        config=types.GenerateContentConfig(
            system_instruction=system_instruction,
            tools=[tool],
            temperature=0.7,
        )
    )
    if response.function_calls:
        print("Function Call:", response.function_calls[0].name)
        # Mock function response
        contents.append(response.candidates[0].content)
        contents.append(
            types.Content(
                role="user", 
                parts=[
                    types.Part.from_function_response(
                        name=response.function_calls[0].name,
                        response={"result": {"net_worth": 1000}}
                    )
                ]
            )
        )
        final_res = client.models.generate_content(
            model='gemini-2.5-flash',
            contents=contents,
            config=types.GenerateContentConfig(
                system_instruction=system_instruction,
                tools=[tool],
            )
        )
        print("Final:", final_res.text)
except Exception as e:
    import traceback
    traceback.print_exc()
