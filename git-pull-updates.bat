@echo off
chcp 65001 >nul
echo ============================================
echo   سحب آخر التحديثات من GitHub (Pull)
echo ============================================
git pull --rebase origin main
if %ERRORLEVEL% NEQ 0 (
  echo.
  echo [!] يوجد تعارض او خطأ اثناء السحب. راجع الرسالة اعلاه.
) else (
  echo.
  echo [OK] تم تحديث المشروع بأحدث نسخة من GitHub بنجاح!
)
pause
