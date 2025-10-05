# Project Setup Guide

Follow these steps to make sure every service is running before you hit the Node.js backend.

## 1. Activate the NLP virtual environment

1. Open a terminal in the project root.
2. Move into the NLP service directory:
   ```powershell
   cd nlp-service
   ```
3. Activate the virtual environment:
   - PowerShell:
     ```powershell
     .\venv\Scripts\Activate.ps1
     ```
   - Command Prompt:
     ```cmd
     venv\Scripts\activate.bat
     ```
   - Git Bash or WSL:
     ```bash
     source venv/bin/activate
     ```

> If `venv` is missing, create it with `python -m venv venv` and install requirements using `pip install -r requirements.txt`.

## 2. Start the NLP service on port 6000

Run the Flask app while the virtual environment is active:
```powershell
python app.py
```
You should see Flask log output showing the service listening on `http://127.0.0.1:6000`.

Keep this terminal window open so the NLP service stays online.

## 3. Verify the NLP endpoint before hitting the backend

Use `curl` (or Postman) from another terminal to confirm the service responds:
```powershell
curl -X POST http://127.0.0.1:6000/analyze ^
  -H "Content-Type: application/json" ^
  -d "{\"resume\":\"Sample resume text\",\"jd\":\"Sample job description\"}"
```
- On macOS/Linux, replace the PowerShell line continuations (`^`) with `\`.
- In Postman, make a POST request to `http://127.0.0.1:6000/analyze` with a JSON body that includes `resume` and `jd` fields.

A healthy service returns a JSON payload with `matched_skills`, `missing_skills`, `score`, `feedback`, and `suggestions`. Once this works, you can run the Node.js backend or `apitest.py` with confidence that the NLP dependency is up.
