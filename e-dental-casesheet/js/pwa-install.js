/**
 * Emtihanati 1-Tap Native App Installer (PWA + iOS Guide + Optional APK Fallback)
 * Installs directly to Android / Windows / Chrome / Edge / Samsung Home Screen as a real App
 * in ~1 second without downloading an APK file.
 */
(function () {
  'use strict';

  let deferredInstallPrompt = null;

  function isAlreadyInstalled() {
    try {
      return !!(
        window.AndroidNativeNfc ||
        window.matchMedia('(display-mode: standalone)').matches ||
        window.navigator.standalone === true
      );
    } catch (e) {
      return false;
    }
  }

  function isIosDevice() {
    return /iphone|ipad|ipod/i.test(navigator.userAgent || '') ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  }

  function hideInstallBoxes() {
    document.getElementById('emt-app-download-box')?.classList.add('hidden');
    document.getElementById('stu-app-download-banner')?.classList.add('hidden');
  }

  // Register Service Worker so Chrome / Edge / Samsung Internet enable 1-tap native App install
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    });
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    document.querySelectorAll('.emt-install-ready-badge').forEach((el) => {
      el.textContent = 'تثبيت فوري بضغطة واحدة ⚡';
    });
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    hideInstallBoxes();
  });

  window.installEmtihanatiApp = async function () {
    // 1. Instant 1-tap native OS App Install dialog (Android Chrome/Edge/Samsung & Desktop)
    if (deferredInstallPrompt) {
      try {
        deferredInstallPrompt.prompt();
        const choice = await deferredInstallPrompt.userChoice;
        if (choice && choice.outcome === 'accepted') {
          deferredInstallPrompt = null;
          hideInstallBoxes();
          return;
        }
      } catch (e) {}
    }

    // 2. iPhone / iPad (Apple iOS requires tapping Safari Share -> Add to Home Screen)
    if (isIosDevice()) {
      const m = document.getElementById('modal-ios-install-guide');
      if (m) {
        m.classList.remove('hidden');
        m.classList.add('flex');
      } else {
        alert('لتثبيت «امتحاناتي» على آيفون:\n1. اضغط زر المشاركة (⬆️) أسفل Safari\n2. اختر «إضافة إلى الشاشة الرئيسية» ثم «إضافة».');
      }
      return;
    }

    // 3. Fallback modal for browsers where beforeinstallprompt is suppressed or already dismissed
    let fallbackModal = document.getElementById('modal-browser-install-tip');
    if (!fallbackModal) {
      fallbackModal = document.createElement('div');
      fallbackModal.id = 'modal-browser-install-tip';
      fallbackModal.className = 'fixed inset-0 z-[9999] hidden items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4';
      fallbackModal.setAttribute('dir', 'rtl');
      fallbackModal.onclick = (ev) => {
        if (ev.target === fallbackModal) {
          fallbackModal.classList.add('hidden');
          fallbackModal.classList.remove('flex');
        }
      };
      fallbackModal.innerHTML = `
        <div class="bg-white rounded-3xl shadow-2xl border border-teal-200 max-w-sm w-full p-5 space-y-3.5 text-right">
          <div class="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <div class="flex items-center gap-2">
              <img src="assets/emtihanati-logo.png" alt="امتحاناتي" class="w-8 h-8 rounded-xl">
              <h4 class="text-sm font-black text-slate-900">تثبيت تطبيق «امتحاناتي»</h4>
            </div>
            <button type="button" onclick="document.getElementById('modal-browser-install-tip').classList.add('hidden');document.getElementById('modal-browser-install-tip').classList.remove('flex');" class="w-7 h-7 rounded-lg bg-slate-100 text-slate-600 font-black cursor-pointer">×</button>
          </div>
          <p class="text-xs font-bold text-slate-700 leading-relaxed">
            لتثبيت التطبيق مباشرةً على الشاشة الرئيسية بدون تحميل ملف APK:
          </p>
          <ol class="space-y-1.5 text-xs font-bold text-slate-700 list-decimal pr-4 leading-relaxed">
            <li>اضغط على قائمة المتصفح <strong>(⋮)</strong> في الأعلى.</li>
            <li>اختر <strong>«تثبيت التطبيق» (Install App)</strong> أو <strong>«إضافة إلى الشاشة الرئيسية»</strong>.</li>
          </ol>
          <div class="pt-2 border-t border-slate-100 flex flex-col gap-2">
            <a href="downloads/emtihanati.apk" download="Emtihanati.apk" class="w-full py-2.5 px-3 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-900 border border-emerald-200 text-xs font-black text-center">
              أو تحميل ملف Android APK المباشر (1.4 MB)
            </a>
            <button type="button" onclick="document.getElementById('modal-browser-install-tip').classList.add('hidden');document.getElementById('modal-browser-install-tip').classList.remove('flex');" class="w-full py-2.5 rounded-xl bg-slate-900 text-white text-xs font-black cursor-pointer">إغلاق</button>
          </div>
        </div>
      `;
      document.body.appendChild(fallbackModal);
    }
    fallbackModal.classList.remove('hidden');
    fallbackModal.classList.add('flex');
  };

  document.addEventListener('DOMContentLoaded', () => {
    if (isAlreadyInstalled()) {
      hideInstallBoxes();
    }
  });
})();
