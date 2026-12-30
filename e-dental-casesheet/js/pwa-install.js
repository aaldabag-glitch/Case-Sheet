/**
 * Emtihanati Direct 1-Tap App Installer
 * - When browser supports native PWA beforeinstallprompt (Chrome / Edge / Samsung Internet):
 *   immediately triggers the OS "Install App" dialog (0 steps, ~1 second, no APK!).
 * - When opened inside an in-app browser (WhatsApp / Telegram / Facebook) on Android where
 *   beforeinstallprompt is unavailable: immediately starts direct app install download (no steps modal!).
 * - On iOS Safari: triggers native guide (Apple blocks 1-tap web installs outside the App Store).
 */
(function () {
  'use strict';

  let deferredInstallPrompt = null;

  function isAlreadyInstalled() {
    try {
      return !!(
        window.AndroidNativeNfc ||
        window.Capacitor ||
        /; wv\)/i.test(navigator.userAgent || '') ||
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

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      if (isAlreadyInstalled()) {
        // Inside Google Play / App Store native WebView: purge old Service Workers & stale caches so updates always appear immediately!
        navigator.serviceWorker.getRegistrations().then((regs) => {
          regs.forEach((r) => r.unregister().catch(() => {}));
        }).catch(() => {});
        if (window.caches && window.caches.keys) {
          caches.keys().then((keys) => keys.forEach((k) => caches.delete(k).catch(() => {}))).catch(() => {});
        }
      } else {
        navigator.serviceWorker.register('sw.js').catch(() => {});
      }
    });
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    document.querySelectorAll('.emt-install-ready-badge').forEach((el) => {
      el.textContent = 'جاهز للتثبيت الفوري بضغطة واحدة ⚡';
    });
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    hideInstallBoxes();
  });

  window.installEmtihanatiApp = async function () {
    // 1. Native 1-tap OS "Install App" dialog (zero steps, instant home screen app!)
    if (deferredInstallPrompt) {
      try {
        deferredInstallPrompt.prompt();
        const choice = await deferredInstallPrompt.userChoice;
        if (choice && choice.outcome === 'accepted') {
          deferredInstallPrompt = null;
          hideInstallBoxes();
        }
        return;
      } catch (e) {}
    }

    // 2. iPhone / iPad (Apple iOS hardware/OS policy requires Safari Share -> Add to Home Screen)
    if (isIosDevice()) {
      const m = document.getElementById('modal-ios-install-guide');
      if (m) {
        m.classList.remove('hidden');
        m.classList.add('flex');
      }
      return;
    }

    // 3. Android in-app browser (WhatsApp/Telegram) or fallback: download directly with ZERO steps modal!
    const a = document.createElement('a');
    a.href = 'downloads/emtihanati.apk';
    a.download = 'Emtihanati.apk';
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  document.addEventListener('DOMContentLoaded', () => {
    if (isAlreadyInstalled()) {
      hideInstallBoxes();
    }
  });
})();
