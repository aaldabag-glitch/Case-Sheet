#!/bin/bash
cd "$(dirname "$0")"
echo "============================================"
echo "  سحب آخر التحديثات من GitHub (Pull - Mac)"
echo "============================================"
git pull --rebase origin main
if [ $? -ne 0 ]; then
  echo ""
  echo "[!] يوجد تعارض أو خطأ أثناء السحب. راجع الرسالة أعلاه."
else
  echo ""
  echo "[OK] تم تحديث المشروع بأحدث نسخة من GitHub بنجاح!"
fi
read -n 1 -s -r -p "اضغط أي مفتاح للإغلاق..."
echo ""
