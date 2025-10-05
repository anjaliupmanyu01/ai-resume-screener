import requests

# Backend API ka URL
url = "http://127.0.0.1:5000/api/resume/analyze"

# Test ke liye ek sample resume file ka path
files = {"resume": open("C:/ai-resume-screener/backend/src/sample_resume.pdf", "rb")}

# Job description text
data = {"jd": "Looking for Node.js developer with MySQL skills"}

# POST request
res = requests.post(url, files=files, data=data)

# Output
print("Status Code:", res.status_code)
try:
    print("Response JSON:", res.json())
except Exception:
    print("Raw Response:", res.text)