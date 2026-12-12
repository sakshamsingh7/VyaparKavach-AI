@echo off
setlocal EnableExtensions EnableDelayedExpansion
cd /d "%~dp0"
title VyaparKavach AI - Merchant Evidence Intelligence

echo ============================================================
echo  VYAPARKAVACH AI - MERCHANT EVIDENCE INTELLIGENCE
echo ============================================================
echo.

where java >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Java 17 or newer is required. Install a JDK and retry.
    goto :fail
)

where mvn >nul 2>nul
if errorlevel 1 (
    echo [ERROR] Maven 3.8+ is required. Install Maven and add mvn to PATH.
    goto :fail
)

java -version
echo.
call mvn -version
if errorlevel 1 (
    echo [ERROR] Maven failed to run. Check your JAVA_HOME and Maven PATH.
    goto :fail
)

echo.
if defined GEMINI_API_KEY goto :run_tests

echo A live Gemini API key is required for AI workflows.
echo Get a key at: https://aistudio.google.com/app/apikey
echo (You can also press Enter to start the app and paste your key in "Configure AI".)
echo.
set "GEMINI_API_KEY="
set /p "GEMINI_API_KEY=Paste Gemini API key (or press Enter to configure in browser): "

:run_tests
echo.
echo [1/2] Running automated tests...
call mvn -q test
if errorlevel 1 (
    echo [ERROR] Automated tests failed. See Maven output above.
    goto :fail
)
echo All tests passed!

echo.
echo [2/2] Starting VyaparKavach AI at http://localhost:8080 ...
start "" powershell -NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File "%~dp0open-app.ps1"
call mvn spring-boot:run
echo.
echo Server stopped.
pause
exit /b 0

:fail
echo.
pause
exit /b 1
