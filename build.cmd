@echo off
cd /d "%~dp0"
node build.cjs
if errorlevel 1 (
 echo Build failed. Install Node.js 18 or newer, then try again.
 pause
 exit /b 1
)
echo Build complete. Open the HTML file in the play folder.
pause
