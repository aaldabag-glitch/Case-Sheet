#!/bin/bash
cd "$(dirname "$0")"
echo "============================================"
echo "  رفع تعديلاتك إلى GitHub (Push - Mac)"
echo "============================================"
read -p "اكتب وصفاً مختصراً للتعديل (أو اضغط Enter): " MSG
if [ -z "$MSG" ]; then
  MSG="Update project files from Mac"
fi
git add -A
git commit -m "$MSG"
git pull --rebase origin main
git push origin main
if [ $? -ne 0 ]; then
  echo ""
  echo "[!] فشل الرفع. تأكد من الاتصال بالإنترنت أو وجود تعارض."
else
  echo ""
  echo "[OK] تم رفع تعديلاتك إلى GitHub بنجاح!"
fi
read -n 1 -s -r -p "اضغط أي مفتاح للإغلاق..."
echo ""
