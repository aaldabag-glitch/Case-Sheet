@echo off
chcp 65001 >nul
title E-Dental Local Wi-Fi (LAN) Exam Server
echo ======================================================================
echo   E-DENTAL LOCAL WI-FI ROUTER (LAN) EXAM GATEWAY ^& CLOUD RELAY
echo   بوابة الامتحانات المحلية عبر الراوتر (بدون إنترنت للطلاب)
echo ======================================================================
echo.
start "" "http://localhost:3000/e-dental-casesheet/college-portal.html"
node "%~dp0lan-exam-server.js"
pause
