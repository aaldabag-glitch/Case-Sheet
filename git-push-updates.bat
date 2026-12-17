@echo off
chcp 65001 >nul
echo ============================================
echo   رفع تعديلاتك الى GitHub (Push)
echo ============================================
set /p MSG="اكتب وصفاً مختصراً للتعديل (او اضغط Enter): "
if "%MSG%"=="" set MSG=Update project files
git add -A
git commit -m "%MSG%"
git pull --rebase origin main
git push origin main
if %ERRORLEVEL% NEQ 0 (
  echo.
  echo [!] فشل الرفع. تأكد من الاتصال بالانترنت او وجود تعارض.
) else (
  echo.
  echo [OK] تم رفع تعديلاتك الى GitHub بنجاح!
)
pause
