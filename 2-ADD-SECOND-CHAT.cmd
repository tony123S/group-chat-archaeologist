@echo off
cd /d "%~dp0"
copy /Y "sample\02-two-weeks-later.txt" "%USERPROFILE%\.openclaw\workspace\dig-site\inbox\" >nul
if errorlevel 1 (
  echo Copy failed. Run 1-INSTALL.cmd first.
) else (
  echo Done. Send the same message to OpenClaw again.
)
pause
