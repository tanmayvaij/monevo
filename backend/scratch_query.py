import requests
import json

payload_empty = {
    "messages": [
        {"role": "user", "content": "hi"},
        {"role": "assistant", "content": ""},
        {"role": "user", "content": "hello"}
    ]
}

payload_null = {
    "messages": [
        {"role": "user", "content": "hi"},
        {"role": "assistant", "content": None},
        {"role": "user", "content": "hello"}
    ]
}

r1 = requests.post("http://127.0.0.1:8000/api/chat", json=payload_empty)
print("Empty string:", r1.status_code, r1.text)

r2 = requests.post("http://127.0.0.1:8000/api/chat", json=payload_null)
print("Null:", r2.status_code, r2.text)
