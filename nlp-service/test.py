import requests

data = {
    "resume": "Experienced Node.js developer with MySQL and Docker",
    "jd": "Looking for a Node.js and React developer with SQL experience"
}

res = requests.post("http://127.0.0.1:6000/analyze", json=data)

print("Status Code:", res.status_code)
print("Raw Response:", res.text)

try:
    print("As JSON:", res.json())
except Exception as e:
    print("⚠️ Response was not JSON:", e)