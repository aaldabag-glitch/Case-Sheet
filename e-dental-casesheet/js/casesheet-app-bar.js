/**
 * Emtihanati Integrated In-App Header & Sticky Mobile Print Dock
 * Keeps all printable Case Sheets 100% inside the Emtihanati app look & feel
 * (Sky Blue + Emerald Green + Green Logo) with smooth navigation and crystal-clear
 * one-tap Print / Save PDF on Android phones & desktop.
 */
(function () {
  'use strict';

  function getActivePage() {
    const p = (window.location.pathname || '').toLowerCase();
    if (p.includes('oral-surgery-complete')) return 'complete';
    if (p.includes('oral-surgery-page1')) return 'page1';
    if (p.includes('oral-surgery-page2')) return 'page2';
    if (p.includes('periodontics-page4')) return 'perio';
    return 'complete';
  }

  function injectUnifiedAppChrome() {
    document.body.classList.add('emt-casesheet-body');

    // Mark legacy toolbar so CSS hides it cleanly
    const legacyBars = document.querySelectorAll('body > div.no-print');
    legacyBars.forEach((el) => {
      if (!el.classList.contains('emt-app-topbar') && !el.classList.contains('emt-mobile-print-dock')) {
        el.classList.add('legacy-sheet-toolbar');
      }
    });

    // Wrap main sheet container if not wrapped
    const mainWrap = document.querySelector('body > div.max-w-\\[960px\\]:not(.no-print), body > div.max-w-\\[950px\\]:not(.no-print), body > div.page-container');
    if (mainWrap && !mainWrap.classList.contains('emt-sheet-wrapper')) {
      mainWrap.classList.add('emt-sheet-wrapper');
    }

    const active = getActivePage();
    const titles = {
      complete: 'Complete Oral Surgery Sheet (A4)',
      page1: 'Oral Surgery — Page 1',
      page2: 'Oral Surgery — Page 2',
      perio: 'Periodontics Sheet (4th Year)'
    };

    // 1. Sticky Top App Header (Matches Emtihanati Portal 100%)
    if (!document.querySelector('.emt-app-topbar')) {
      const header = document.createElement('header');
      header.className = 'emt-app-topbar no-print';
      header.setAttribute('dir', 'rtl');
      header.innerHTML = `
        <div class="emt-app-topbar-inner">
          <div style="display:flex;align-items:center;gap:10px;min-width:0;">
            <a href="index.html" style="display:inline-flex;align-items:center;gap:6px;padding:7px 11px;border-radius:12px;background:#f0fdfa;border:1.5px solid #99f6e4;color:#0f766e;font-weight:800;font-size:12px;text-decoration:none;flex-shrink:0;">
              <span>→</span>
              <span>البوابة</span>
            </a>
            <div style="display:flex;align-items:center;gap:8px;min-width:0;">
              <img src="assets/emtihanati-logo.png" alt="امتحاناتي" style="width:32px;height:32px;border-radius:10px;object-fit:cover;flex-shrink:0;box-shadow:0 2px 6px rgba(5,150,105,0.25);">
              <div style="min-width:0;">
                <div style="font-size:14px;font-weight:900;background:linear-gradient(90deg,#059669,#0284c7);-webkit-background-clip:text;-webkit-text-fill-color:transparent;line-height:1.15;">امتحاناتي</div>
                <div style="font-size:10px;font-weight:700;color:#475569;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;" dir="ltr">${titles[active]}</div>
              </div>
            </div>
          </div>

          <button type="button" onclick="window.print()" class="emt-print-primary-btn" style="padding:8px 13px;font-size:12px;border-radius:12px;flex-shrink:0;">
            <span>🖨️</span>
            <span>طباعة / PDF</span>
          </button>
        </div>

        <nav class="emt-app-pills-bar" dir="ltr" aria-label="Case Sheet Navigation">
          <a href="oral-surgery-complete.html" class="emt-pill ${active === 'complete' ? 'active' : ''}">📄 Complete (P1 &amp; P2)</a>
          <a href="oral-surgery-page1.html" class="emt-pill ${active === 'page1' ? 'active' : ''}">📋 Page 1</a>
          <a href="oral-surgery-page2.html" class="emt-pill ${active === 'page2' ? 'active' : ''}">🦷 Page 2</a>
          <a href="periodontics-page4.html" class="emt-pill ${active === 'perio' ? 'active' : ''}">🛡️ Periodontics</a>
        </nav>
      `;
      document.body.insertBefore(header, document.body.firstChild);
    }

    // 2. Sticky Bottom Mobile Action Dock (Always reachable with one thumb on Android phones!)
    if (!document.querySelector('.emt-mobile-print-dock')) {
      const hasSaveFn = typeof window.savePage1Data === 'function' || typeof window.savePage2Data === 'function' || typeof window.savePerioData === 'function';
      const saveHandler = typeof window.savePage1Data === 'function'
        ? 'savePage1Data()'
        : typeof window.savePage2Data === 'function'
          ? 'savePage2Data()'
          : typeof window.savePerioData === 'function'
            ? 'savePerioData()'
            : '';

      const dock = document.createElement('div');
      dock.className = 'emt-mobile-print-dock no-print';
      dock.setAttribute('dir', 'rtl');
      dock.innerHTML = `
        <div class="emt-mobile-print-dock-inner">
          <a href="index.html" style="display:inline-flex;align-items:center;gap:5px;padding:10px 12px;border-radius:12px;background:#f8fafc;border:1.5px solid #cbd5e1;color:#334155;font-weight:800;font-size:12px;text-decoration:none;flex-shrink:0;">
            <span>🏠</span>
            <span>رجوع</span>
          </a>
          ${hasSaveFn ? `
            <button type="button" onclick="${saveHandler}" style="display:inline-flex;align-items:center;justify-content:center;gap:6px;padding:10px 14px;border-radius:12px;background:#ecfdf5;border:1.5px solid #6ee7b7;color:#065f46;font-weight:800;font-size:12px;cursor:pointer;flex-shrink:0;">
              <span>💾</span>
              <span>حفظ</span>
            </button>
          ` : ''}
          <button type="button" onclick="window.print()" class="emt-print-primary-btn" style="flex:1;">
            <span>🖨️</span>
            <span>طباعة الاستمارة / حفظ PDF (A4)</span>
          </button>
        </div>
      `;
      document.body.appendChild(dock);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', injectUnifiedAppChrome);
  } else {
    injectUnifiedAppChrome();
  }
})();
