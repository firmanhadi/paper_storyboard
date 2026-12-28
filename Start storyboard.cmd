@echo off
rem Starts the storyboard in your browser. Needs Node.js (nodejs.org).
cd /d "%~dp0"
node server.js --open
if errorlevel 1 pause
