/**
 * Emtihanati 3D Animated Launch Splash Screen
 * Displays once per app launch with the official green tooth emblem in 3D perspective,
 * app name "حالات — بوابة الامتحانات والعيادات السريرية", and smooth 1.1s fade-out.
 * Never blocks or hangs the app!
 */
(function () {
  'use strict';

  try {
    if (sessionStorage.getItem('emt_splash_shown_v1') === '1') return;
    sessionStorage.setItem('emt_splash_shown_v1', '1');
  } catch {}

  const style = document.createElement('style');
  style.id = 'emt-splash-style';
  style.textContent = `
    @keyframes emtSplashLogo3D {
      0% { transform: perspective(700px) rotateY(-28deg) scale(0.72); opacity: 0; }
      55% { transform: perspective(700px) rotateY(8deg) scale(1.06); opacity: 1; }
      100% { transform: perspective(700px) rotateY(0deg) scale(1); opacity: 1; }
    }
    @keyframes emtSplashPulseRing {
      0% { transform: scale(0.85); opacity: 0.7; }
      100% { transform: scale(1.55); opacity: 0; }
    }
    @keyframes emtSplashTextUp {
      0% { transform: translateY(14px); opacity: 0; }
      100% { transform: translateY(0); opacity: 1; }
    }
    @keyframes emtSplashBarFill {
      0% { width: 10%; }
      100% { width: 100%; }
    }
    #emt-launch-splash {
      position: fixed;
      inset: 0;
      z-index: 999999;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      background: radial-gradient(circle at 50% 35%, #ecfeff 0%, #f0fdf4 52%, #e0f2fe 100%);
      font-family: 'Cairo', 'Inter', system-ui, sans-serif;
      transition: opacity 0.35s ease, transform 0.35s ease;
    }
    html.emt-dark #emt-launch-splash {
      background: radial-gradient(circle at 50% 35%, #0f172a 0%, #0b1120 65%, #062825 100%);
    }
    #emt-launch-splash.emt-splash-hide {
      opacity: 0;
      transform: scale(1.04);
      pointer-events: none;
    }
  `;
  document.head.appendChild(style);

  function showSplash() {
    if (document.getElementById('emt-launch-splash')) return;
    const isDark = document.documentElement.classList.contains('emt-dark');
    const el = document.createElement('div');
    el.id = 'emt-launch-splash';
    el.setAttribute('dir', 'rtl');
    el.innerHTML = `
      <div style="position:relative;display:flex;align-items:center;justify-content:center;margin-bottom:22px;">
        <div style="position:absolute;width:132px;height:132px;border-radius:50%;border:2.5px solid rgba(16,185,129,0.45);animation:emtSplashPulseRing 1.3s ease-out infinite;"></div>
        <div style="position:absolute;width:132px;height:132px;border-radius:50%;border:2px solid rgba(2,132,199,0.35);animation:emtSplashPulseRing 1.3s ease-out 0.45s infinite;"></div>
        <div style="width:116px;height:116px;border-radius:30px;padding:10px;background:linear-gradient(145deg,#ffffff,#d1fae5);box-shadow:0 22px 45px -10px rgba(5,150,105,0.38),0 8px 18px -6px rgba(2,132,199,0.22),inset 0 2px 4px rgba(255,255,255,0.9);display:flex;align-items:center;justify-content:center;animation:emtSplashLogo3D 0.7s cubic-bezier(0.2,0.9,0.2,1) forwards;">
          <img src="assets/icon-512.png" alt="حالات" style="width:94px;height:94px;border-radius:22px;object-fit:contain;">
        </div>
      </div>

      <div style="text-align:center;animation:emtSplashTextUp 0.55s ease 0.18s both;">
        <div style="font-size:32px;font-weight:900;background:linear-gradient(90deg,#059669,#0d9488,#0284c7);-webkit-background-clip:text;-webkit-text-fill-color:transparent;line-height:1.25;">حالات</div>
        <div style="font-size:13px;font-weight:700;color:${isDark ? '#94a3b8' : '#475569'};margin-top:4px;">بوابة الامتحانات والعيادات السريرية</div>
      </div>

      <div style="width:150px;height:4px;border-radius:999px;background:rgba(148,163,184,0.28);overflow:hidden;margin-top:24px;">
        <div style="height:100%;border-radius:999px;background:linear-gradient(90deg,#10b981,#0284c7);animation:emtSplashBarFill 1.05s cubic-bezier(0.4,0,0.2,1) forwards;"></div>
      </div>
    `;
    document.body.appendChild(el);

    // Hard guaranteed dismiss after 1.15s — NEVER hangs!
    setTimeout(() => {
      el.classList.add('emt-splash-hide');
      setTimeout(() => {
        el.remove();
        style.remove();
      }, 360);
    }, 1150);
  }

  if (document.body) {
    showSplash();
  } else {
    document.addEventListener('DOMContentLoaded', showSplash);
  }

  // Live Offline Guard: if opened offline or connection drops, show clean single-page Halat Offline Screen
  function showHalatOfflineScreen() {
    if (document.getElementById('halat-offline-overlay')) return;
    const isDark = document.documentElement.classList.contains('emt-dark');
    const ov = document.createElement('div');
    ov.id = 'halat-offline-overlay';
    ov.setAttribute('dir', 'rtl');
    ov.style.cssText = `position:fixed;inset:0;z-index:1000000;display:flex;align-items:center;justify-content:center;padding:20px;font-family:'Cairo','Inter',system-ui,sans-serif;background:${isDark ? 'radial-gradient(circle at 50% 28%,#0f172a 0%,#0b1120 65%,#062825 100%)' : 'radial-gradient(circle at 50% 28%,#ecfeff 0%,#f0fdf4 52%,#e0f2fe 100%)'};`;
    ov.innerHTML = `
      <div style="width:100%;max-width:390px;background:${isDark ? '#111827' : 'rgba(255,255,255,0.96)'};border:1.5px solid ${isDark ? '#1f2937' : '#bae6fd'};border-radius:28px;padding:34px 26px 28px;text-align:center;box-shadow:0 22px 50px -14px rgba(2,132,199,0.22);">
        <div style="width:100px;height:100px;margin:0 auto 14px;border-radius:26px;padding:10px;background:linear-gradient(145deg,#ffffff,#d1fae5);box-shadow:0 16px 34px -10px rgba(5,150,105,0.35);display:flex;align-items:center;justify-content:center;position:relative;">
          <img src="assets/icon-512.png" alt="حالات" style="width:80px;height:80px;border-radius:18px;object-fit:contain;">
          <span style="position:absolute;bottom:-6px;left:-6px;width:32px;height:32px;border-radius:50%;background:#fff1f2;border:2.5px solid #fff;color:#e11d48;display:flex;align-items:center;justify-content:center;font-size:15px;">📡</span>
        </div>
        <div style="font-size:30px;font-weight:900;background:linear-gradient(90deg,#059669,#0d9488,#0284c7);-webkit-background-clip:text;-webkit-text-fill-color:transparent;line-height:1.25;margin-bottom:14px;">حالات</div>
        <div style="width:48px;height:3.5px;border-radius:999px;background:linear-gradient(90deg,#10b981,#0284c7);margin:0 auto 16px;opacity:0.55;"></div>
        <div style="font-size:19px;font-weight:800;color:${isDark ? '#f8fafc' : '#0f172a'};margin-bottom:8px;">لا يوجد اتصال بالإنترنت</div>
        <div style="font-size:13px;font-weight:600;color:${isDark ? '#94a3b8' : '#64748b'};line-height:1.65;margin-bottom:24px;">يرجى التحقق من اتصال الواي فاي أو بيانات الهاتف، ثم الضغط على زر إعادة المحاولة.</div>
        <button type="button" id="halat-offline-retry" style="width:100%;padding:14px 20px;border:none;border-radius:16px;background:linear-gradient(90deg,#059669 0%,#0d9488 50%,#0284c7 100%);color:#fff;font-family:inherit;font-size:15px;font-weight:800;cursor:pointer;box-shadow:0 10px 24px -6px rgba(5,150,105,0.42);">🔄 إعادة المحاولة</button>
        <div id="halat-offline-note" style="margin-top:12px;font-size:11.5px;font-weight:700;color:#94a3b8;min-height:18px;">halat.com</div>
      </div>
    `;
    (document.body || document.documentElement).appendChild(ov);
    ov.querySelector('#halat-offline-retry')?.addEventListener('click', () => {
      const note = ov.querySelector('#halat-offline-note');
      if (note) note.textContent = 'جاري التحقق من الاتصال...';
      if (!navigator.onLine) {
        setTimeout(() => { if (note) note.textContent = 'لا يزال الجهاز غير متصل بالإنترنت'; }, 400);
        return;
      }
      window.location.reload();
    });
  }

  function hideHalatOfflineScreen() {
    document.getElementById('halat-offline-overlay')?.remove();
  }

  window.addEventListener('offline', showHalatOfflineScreen);
  window.addEventListener('online', () => {
    hideHalatOfflineScreen();
  });
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    if (document.body) showHalatOfflineScreen();
    else document.addEventListener('DOMContentLoaded', showHalatOfflineScreen);
  }
})();
