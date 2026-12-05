@echo off
setlocal
cd /d "%~dp0"
set "HOSTNAME=localhost"
set "PORT=3000"
set "NEXT_TELEMETRY_DISABLED=1"

curl.exe --noproxy localhost --silent --fail --max-time 2 http://localhost:3000/api/health >nul 2>nul
if not errorlevel 1 (
  start "" "http://localhost:3000/"
  exit /b 0
)

if not exist ".next\standalone\server.js" (
  echo The production build is missing. Run pnpm build in the Codex terminal.
  pause
  exit /b 1
)

set "AIRUS_NODE=%~dp0.local-runtime\node.exe"
if not exist "%AIRUS_NODE%" set "AIRUS_NODE=node.exe"
"%AIRUS_NODE%" --version >nul 2>nul
if errorlevel 1 (
  echo Node.js 24 is required. Install it or run pnpm dev in the Codex terminal.
  pause
  exit /b 1
)

echo Open http://localhost:3000/ after the server is ready.
"%AIRUS_NODE%" scripts\serve-standalone.mjs
pause
