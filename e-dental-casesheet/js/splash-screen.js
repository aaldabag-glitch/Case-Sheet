/**
 * Emtihanati 3D Animated Launch Splash Screen
 * Displays once per app launch with the official green tooth emblem in 3D perspective,
 * app name "امتحاناتي — بوابة الامتحانات والعيادات السريرية", and smooth 1.1s fade-out.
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
          <img src="assets/icon-512.png" alt="امتحاناتي" style="width:94px;height:94px;border-radius:22px;object-fit:contain;">
        </div>
      </div>

      <div style="text-align:center;animation:emtSplashTextUp 0.55s ease 0.18s both;">
        <div style="font-size:32px;font-weight:900;background:linear-gradient(90deg,#059669,#0d9488,#0284c7);-webkit-background-clip:text;-webkit-text-fill-color:transparent;line-height:1.25;">امتحاناتي</div>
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
})();
