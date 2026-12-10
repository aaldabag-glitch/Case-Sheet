# مشروع «امتحاناتي» — ملف التسليم والاسترجاع الكامل لـ Antigravity

> **الغرض من هذا الملف:** إذا نقلت المشروع إلى لابتوب جديد أو فتحت محادثة جديدة في Antigravity، فقط اطلب منه قراءة هذا الملف (`ANTIGRAVITY-PROJECT-HANDOFF.md`) ليفهم فوراً كامل المنظومة، الروابط، الإعدادات، وحالة النشر على Google Play وNetlify.

---

## 1. هوية المشروع والروابط المباشرة
- **اسم التطبيق:** امتحاناتي (`iq.dental.emtihanati`)
- **الموقع المباشر (Production URL — Netlify):** `https://dental-casesheet-erp.netlify.app`
- **Netlify Site ID:** `8a4f11a2-8e8a-43d6-a0e4-8a6169dde16b`
- **أمر النشر المباشر (تحديث الموقع وتطبيق الأندرويد معاً بدون إعادة بناء AAB):**
  ```powershell
  netlify.cmd deploy --prod --message "update"
  ```
- **سياسة الخصوصية وحذف الحساب:**
  - `https://dental-casesheet-erp.netlify.app/privacy-policy.html`
  - `https://dental-casesheet-erp.netlify.app/privacy-policy.html#delete-account`
- **حساب Google Play Console:**
  - نوع الحساب: شخصي (Personal) — اسم المطور: **امتحاناتي**
  - رقم الحساب: `4877840966471225652`
  - البريد: `aaldabag@gmail.com`

---

## 2. الملفات الأساسية في المشروع
### أ) الواجهات والمنظومة السريرية (`e-dental-casesheet/`)
- `college-portal.html` + `js/college-erp.js`: بوابة الدخول ببطاقة NFC + لوحة العميد + لوحة التدريسي (مع تبويب **تصحيح الأسئلة** الفردي والمراقبة الحية).
- `index.html` + `js/app.js`: بوابة الطالب بنظام التبويبات الـ 3 (الكيس شيت، العمل السريري، الامتحانات والدرجات السابقة).
- `js/mcq-exam-system.js`: نظام الامتحانات (مهلة خروج موحدة 5 ثوانٍ + تجميد يتطلب NFC + تصحيح فردي لكل طالب + عرض الأخطاء + أرشيف دائم).
- `js/medical-history-engine.js`: محرك **Medical History & Systemic Review** الإنجليزي الكامل (اختيار أمراض متعددة، أدوية كل مرض، نافذة **Oral Surgery Clinical Interaction Note**).
- `js/hard-tissue-charting.js`: محرك **Dental Hard Tissue Charting** (`UR / UL / LR / LL` + Primary `A–E`) لـ Missing, Caries, Retained Roots, Mobile Teeth + اختيار **Target Tooth #** بالإنجليزية.
- `oral-surgery-complete.html`, `oral-surgery-page1.html`, `oral-surgery-page2.html`, `periodontics-page4.html`: استمارات الـ Case Sheet الكاملة بالإنجليزية الطبية (`LTR`) وجاهزة للطباعة A4 مع عمر حر وميزة `No Pain`.

### ب) السحابة والـ Backend (`netlify/functions/`)
- `applications.js`: تخزين سحابي متزامن عبر Netlify Blobs بسجلات ذرية منفصلة (`exam_item:`, `sub_item:`, `alert_item:`) لدعم مئات الطلبة في نفس اللحظة.

### ج) تطبيق الأندرويد (`android/` + `capacitor.config.json`)
- Capacitor 9 متصل مباشرةً برابط Netlify الحي.
- `android/app/src/main/java/iq/dental/emtihanati/MainActivity.java`: جسر NFC أصلي لقراءة وكتابة البطاقات على جميع هواتف أندرويد (شاومي، سامسونج، وغيرها).
- `AndroidManifest.xml`: ميزة NFC اختيارية (`android:required="false"`) ليعمل على كل الأجهزة.

### د) ملفات Google Play الحساسة (`play-store-assets/` — مهم جداً حفظها في Google Drive!)
- **`emtihanati-upload-key.jks`** و **`RELEASE-KEYSTORE-BACKUP.txt`**: مفتاح التوقيع الرسمي (لا يُرفع إلى GitHub العام أبداً — يجب حفظه دائماً في Google Drive الخاص بك!).
- **`emtihanati-release.aab`**: ملف النشر الرسمي الموقّع لـ Google Play.
- **`emtihanati-release.apk`**: ملف التثبيت المباشر على هواتف أندرويد للتجربة.
- **`play-store-icon-512x512.png`** + **`feature-graphic-1024x500.png`** + **`screenshots/`**: الشعار الأخضر البسيط والغلاف و6 لقطات شاشة بأسماء تجريبية عامة فقط.
- **`GOOGLE-PLAY-DESCRIPTION-AND-GUIDE.md`**: الوصف المختصر والكامل وإجابات استبيانات المتجر.

---

## 3. كيفية العمل بأمان على لابتوبين (Laptop A + Laptop B)
1. **تشغيل Google Drive for Desktop** على اللابتوبين بنفس الحساب (`aaldabag@gmail.com`).
2. **بعد انتهاء أي جلسة شغل على اللابتوب الأول:** شغّل `.\backup-to-google-drive.ps1` (تأخذ ثوانٍ وتنسخ الكود النظيف + `play-store-assets` + مفتاح التوقيع إلى `My Drive\Emtihanati-Case-Sheet-Sync` بدون ملفات الكاش الثقيلة `node_modules` و`.netlify`).
3. **على اللابتوب الثاني:** افتح مجلد `Emtihanati-Case-Sheet-Sync` من Google Drive، انسخ التحديثات لمجلد الشغل المحلي (أو اعمل `npm install` مرة واحدة فقط)، وافتحه في Antigravity.
4. **تنبيه مهم:** لا تفتح نفس المشروع وتعدّل عليه من اللابتوبين في **نفس اللحظة** حتى لا تتضارب الملفات.
