@echo off
echo Killing all uvicorn processes on port 8001...
for /f "tokens=5" %%a in ('netstat -ano ^| findstr :8001 ^| findstr LISTENING') do (
    echo Killing PID: %%a
    taskkill /F /PID %%a
)
echo Done. Port 8001 should be free.