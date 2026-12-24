@echo off
cd /d "%~dp0"
set "WS=%USERPROFILE%\.openclaw\workspace"
where openclaw >nul 2>nul
if errorlevel 1 (
  echo OpenClaw was not found. Install it first, then run this again.
  pause
  exit /b 1
)
if not exist "%WS%\dig-site\inbox" mkdir "%WS%\dig-site\inbox"
xcopy "skills\group-chat-archaeologist" "%WS%\skills\group-chat-archaeologist" /E /I /Y >nul
if errorlevel 1 goto failed
copy /Y "sample\01-december-chat.txt" "%WS%\dig-site\inbox\" >nul
if errorlevel 1 goto failed
call openclaw skills info group-chat-archaeologist
echo.
echo If you see Ready above, run:  openclaw dashboard
echo Then send:  Use the group-chat-archaeologist skill to dig through the inbox.
pause
exit /b 0
:failed
echo Copying the files failed.
pause
exit /b 1
