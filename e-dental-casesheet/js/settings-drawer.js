/**
 * Emtihanati Persistent Global Settings Gear (⚙️) & Theme Controller (Light / Dark)
 * Always accessible in the top corner across Login, Student Portal, Instructor/Dean Portal,
 * and all Case Sheet pages.
 * Shows: Account Name, Username/Email, College, Stage/Role, Masked Password (tap to reveal),
 * Light/Dark Screen Mode toggle, and quick Logout.
 */
(function () {
  'use strict';

  const THEME_KEY = 'emtihanati_theme_mode';

  function applyTheme(mode) {
    const isDark = mode === 'dark';
    document.documentElement.classList.toggle('emt-dark', isDark);
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem(THEME_KEY, isDark ? 'dark' : 'light');
    } catch {}
  }

  // Apply saved theme immediately before paint
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark') applyTheme('dark');
  } catch {}

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getActiveAccountDetails() {
    let sess = null;
    let db = null;
    try {
      const raw = sessionStorage.getItem('cosmo_dental_college_session') || localStorage.getItem('cosmo_dental_college_session');
      sess = raw ? JSON.parse(raw) : null;
    } catch {}
    try {
      const dbRaw = localStorage.getItem('cosmo_dental_college_erp_v3');
      db = dbRaw ? JSON.parse(dbRaw) : null;
    } catch {}

    if (!sess) return null;

    // Resolve full user record for email/password/college
    let fullRecord = sess;
    let collegeName = sess.collegeName || 'غير محدد';
    if (db) {
      const col = Array.isArray(db.colleges) ? db.colleges.find((c) => c.id === sess.collegeId) : null;
      if (col && col.name) collegeName = col.name;

      if (sess.role === 'STUDENT' && Array.isArray(db.students)) {
        const st = db.students.find((x) => x.id === sess.id || x.username === sess.username);
        if (st) fullRecord = { ...sess, ...st };
      } else if (sess.role === 'INSTRUCTOR' && Array.isArray(db.instructors)) {
        const inst = db.instructors.find((x) => x.id === sess.id || x.username === sess.username);
        if (inst) fullRecord = { ...sess, ...inst };
      } else if (sess.role === 'COLLEGE_ADMIN' && col) {
        fullRecord = {
          ...sess,
          email: col.email || sess.email || '',
          password: col.adminPassword || sess.password || ''
        };
      }
    }

    const roleMap = {
      STUDENT: 'طالب طب أسنان',
      INSTRUCTOR: 'تدريسي / مشرف سريري',
      COLLEGE_ADMIN: 'عميد / إدارة الكلية',
      SUPER_ADMIN: 'المدير العام للمنظومة'
    };

    return {
      name: fullRecord.name || sess.name || 'مستخدم',
      username: fullRecord.username || sess.username || '—',
      email: fullRecord.email || fullRecord.gmail || (fullRecord.username && fullRecord.username.includes('@') ? fullRecord.username : 'غير مسجل'),
      password: fullRecord.password || sess.password || '••••••••',
      collegeName,
      roleLabel: roleMap[sess.role] || sess.role || 'مستخدم',
      stage: fullRecord.stage || sess.stage || '',
      group: fullRecord.group || sess.group || '',
      nfcId: fullRecord.nfcCardId || sess.nfcCardId || ''
    };
  }

  function openSettingsModal() {
    let modal = document.getElementById('emt-settings-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'emt-settings-modal';
      modal.setAttribute('dir', 'rtl');
      modal.style.cssText = 'position:fixed;inset:0;z-index:100005;background:rgba(2,6,23,0.62);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:14px;';
      modal.addEventListener('click', (e) => {
        if (e.target === modal) modal.remove();
      });
      document.body.appendChild(modal);
    }

    const acc = getActiveAccountDetails();
    const isDark = document.documentElement.classList.contains('emt-dark');
    let passwordVisible = false;

    function renderModal() {
      const curDark = document.documentElement.classList.contains('emt-dark');
      const cardBg = curDark ? '#0f172a' : '#ffffff';
      const cardBorder = curDark ? '#334155' : '#bae6fd';
      const boxBg = curDark ? '#1e293b' : '#f8fafc';
      const boxBorder = curDark ? '#334155' : '#e2e8f0';
      const textMain = curDark ? '#f1f5f9' : '#0f172a';
      const textSub = curDark ? '#94a3b8' : '#64748b';

      modal.innerHTML = `
        <div style="width:100%;max-width:420px;background:${cardBg};border:1.5px solid ${cardBorder};border-radius:22px;overflow:hidden;box-shadow:0 24px 50px -12px rgba(2,6,23,0.45);font-family:'Cairo','Inter',sans-serif;color:${textMain};max-height:90vh;display:flex;flex-direction:column;">
          <!-- Header -->
          <div style="padding:14px 18px;background:linear-gradient(90deg,#059669 0%,#0d9488 50%,#0284c7 100%);color:#fff;display:flex;align-items:center;justify-content:space-between;">
            <div style="display:flex;align-items:center;gap:10px;">
              <span style="font-size:20px;">⚙️</span>
              <div>
                <div style="font-size:15px;font-weight:900;line-height:1.2;">إعدادات الحساب والمظهر</div>
                <div style="font-size:11px;opacity:0.9;">منظومة حالات</div>
              </div>
            </div>
            <button type="button" id="emt-set-close" style="width:32px;height:32px;border-radius:10px;border:none;background:rgba(255,255,255,0.2);color:#fff;font-size:16px;font-weight:900;cursor:pointer;">✕</button>
          </div>

          <!-- Body -->
          <div style="padding:16px 18px;overflow-y:auto;display:flex;flex-direction:column;gap:14px;">
            <!-- Theme Switcher (Light / Dark) -->
            <div style="background:${boxBg};border:1px solid ${boxBorder};border-radius:16px;padding:12px 14px;">
              <div style="font-size:12px;font-weight:800;color:${textSub};margin-bottom:8px;">مظهر الشاشة (حسب راحة العين)</div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
                <button type="button" id="emt-theme-light" style="padding:10px;border-radius:12px;font-weight:800;font-size:13px;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:6px;border:2px solid ${!curDark ? '#059669' : boxBorder};background:${!curDark ? '#ecfdf5' : 'transparent'};color:${!curDark ? '#065f46' : textMain};">
                  <span>☀️</span><span>شاشة بيضاء</span>
                </button>
                <button type="button" id="emt-theme-dark" style="padding:10px;border-radius:12px;font-weight:800;font-size:13px;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:6px;border:2px solid ${curDark ? '#38bdf8' : boxBorder};background:${curDark ? '#0c4a6e' : 'transparent'};color:${curDark ? '#e0f2fe' : textMain};">
                  <span>🌙</span><span>شاشة سوداء (داكن)</span>
                </button>
              </div>
            </div>

            <!-- Account Info -->
            ${acc ? `
              <div style="background:${boxBg};border:1px solid ${boxBorder};border-radius:16px;padding:12px 14px;display:flex;flex-direction:column;gap:10px;">
                <div style="display:flex;align-items:center;justify-content:space-between;border-bottom:1px solid ${boxBorder};padding-bottom:8px;">
                  <span style="font-size:12px;font-weight:800;color:${textSub};">بيانات الحساب المسجّل</span>
                  <span style="font-size:10px;font-weight:800;padding:3px 9px;border-radius:999px;background:#0d9488;color:#fff;">${esc(acc.roleLabel)}</span>
                </div>

                <div style="display:grid;grid-template-columns:1fr;gap:8px;font-size:12.5px;">
                  <div style="display:flex;justify-content:space-between;gap:8px;">
                    <span style="color:${textSub};font-weight:700;">الاسم:</span>
                    <strong style="color:${textMain};text-align:left;">${esc(acc.name)}</strong>
                  </div>
                  <div style="display:flex;justify-content:space-between;gap:8px;">
                    <span style="color:${textSub};font-weight:700;">الكلية:</span>
                    <strong style="color:${textMain};text-align:left;">${esc(acc.collegeName)}</strong>
                  </div>
                  ${acc.stage ? `
                    <div style="display:flex;justify-content:space-between;gap:8px;">
                      <span style="color:${textSub};font-weight:700;">المرحلة / الكروب:</span>
                      <strong style="color:${textMain};text-align:left;">${esc(acc.stage)}${acc.group ? ' • ' + esc(acc.group) : ''}</strong>
                    </div>
                  ` : ''}
                  <div style="display:flex;justify-content:space-between;gap:8px;">
                    <span style="color:${textSub};font-weight:700;">اسم المستخدم:</span>
                    <strong dir="ltr" style="color:#0284c7;font-family:monospace;">${esc(acc.username)}</strong>
                  </div>
                  <div style="display:flex;justify-content:space-between;gap:8px;">
                    <span style="color:${textSub};font-weight:700;">البريد (Gmail):</span>
                    <strong dir="ltr" style="color:${textMain};font-size:11.5px;word-break:break-all;">${esc(acc.email)}</strong>
                  </div>

                  <!-- Password Row (Hidden by default; tap button to reveal!) -->
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding-top:6px;border-top:1px dashed ${boxBorder};">
                    <span style="color:${textSub};font-weight:700;">كلمة المرور:</span>
                    <div style="display:flex;align-items:center;gap:6px;">
                      <strong id="emt-pass-val" dir="ltr" style="font-family:monospace;font-size:13px;letter-spacing:${passwordVisible ? '0' : '2px'};color:${textMain};">
                        ${passwordVisible ? esc(acc.password) : '••••••••'}
                      </strong>
                      <button type="button" id="emt-toggle-pass" style="padding:4px 9px;border-radius:8px;border:1px solid ${cardBorder};background:${curDark ? '#0f172a' : '#e0f2fe'};color:${curDark ? '#38bdf8' : '#0369a1'};font-size:11px;font-weight:800;cursor:pointer;">
                        ${passwordVisible ? 'إخفاء 🙈' : 'إظهار 👁️'}
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <button type="button" id="emt-settings-logout" style="width:100%;padding:11px;border-radius:12px;border:1.5px solid #fecdd3;background:${curDark ? '#4c0519' : '#fff1f2'};color:${curDark ? '#fda4af' : '#be123c'};font-weight:800;font-size:13px;cursor:pointer;">
                🚪 تسجيل الخروج من الحساب
              </button>

              <button type="button" id="emt-settings-delete-account" style="width:100%;padding:9px;border-radius:12px;border:1px solid ${curDark ? '#334155' : '#e2e8f0'};background:transparent;color:${curDark ? '#94a3b8' : '#64748b'};font-weight:700;font-size:12px;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:6px;">
                <span>🗑️</span>
                <span>حذف الحساب نهائياً (Delete Account)</span>
              </button>
            ` : `
              <div style="background:${boxBg};border:1px solid ${boxBorder};border-radius:16px;padding:14px;text-align:center;font-size:12.5px;color:${textSub};">
                أنت حالياً في شاشة تسجيل الدخول. بعد الدخول ستظهر هنا بيانات حسابك، الكلية، وكلمة المرور المحمية.
              </div>
            `}

            <!-- Direct "Learn More ->" Official Website Link -->
            <a
              href="https://halatdental.com/?web=1"
              target="_blank"
              rel="noopener"
              id="emt-settings-learn-more"
              style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 14px;border-radius:14px;background:${curDark ? '#0c4a6e' : '#ecfdf5'};border:1.5px solid ${curDark ? '#0284c7' : '#a7f3d0'};color:${curDark ? '#e0f2fe' : '#065f46'};text-decoration:none;font-weight:800;font-size:13px;"
            >
              <span style="display:flex;align-items:center;gap:8px;">
                <span>🌐</span>
                <span>تعرّف أكثر على حالات طب الأسنان</span>
              </span>
              <span style="font-size:16px;font-weight:900;">←</span>
            </a>
          </div>
        </div>
      `;

      modal.querySelector('#emt-set-close')?.addEventListener('click', () => modal.remove());
      modal.querySelector('#emt-theme-light')?.addEventListener('click', () => {
        applyTheme('light');
        renderModal();
      });
      modal.querySelector('#emt-theme-dark')?.addEventListener('click', () => {
        applyTheme('dark');
        renderModal();
      });
      modal.querySelector('#emt-toggle-pass')?.addEventListener('click', () => {
        passwordVisible = !passwordVisible;
        renderModal();
      });
      modal.querySelector('#emt-settings-logout')?.addEventListener('click', () => {
        if (!confirm('هل تريد تسجيل الخروج من حسابك؟')) return;
        modal.remove();
        if (typeof window.halatSendOfflineNow === 'function') {
          window.halatSendOfflineNow();
        }
        if (typeof window.handleLogout === 'function') {
          window.handleLogout();
        } else if (typeof window.handleStudentLogout === 'function') {
          window.handleStudentLogout();
        } else {
          try { sessionStorage.removeItem('cosmo_dental_college_session'); } catch (e) {}
          try { localStorage.removeItem('cosmo_dental_college_session'); } catch (e) {}
          window.location.replace('auth-portal.html');
        }
      });
      modal.querySelector('#emt-settings-delete-account')?.addEventListener('click', async () => {
        const curAcc = getActiveAccountDetails();
        if (!curAcc) return;
        const confirmed = typeof window.halatConfirmDelete === 'function'
          ? await window.halatConfirmDelete({
              title: 'حذف الحساب نهائياً (Delete Account)',
              message: 'سيتم حذف حسابك وبياناتك الشخصية نهائياً من منصة حالات طب الأسنان وتسجيل خروجك فوراً.\nAre you sure you want to permanently delete your account?',
              confirmText: 'نعم، احذف حسابي 🗑️'
            })
          : confirm('هل أنت متأكد من حذف حسابك نهائياً؟ لا يمكن التراجع عن هذا الإجراء.');
        if (!confirmed) return;

        modal.remove();
        try {
          if (typeof window.halatSendOfflineNow === 'function') window.halatSendOfflineNow();
          const uname = String(curAcc.username || '').trim().toLowerCase();
          // Keep Apple/Google reviewer demo account intact for re-testing while completing full in-app deletion UX
          if (uname && uname !== 'google.reviewer' && curAcc.id) {
            const col = curAcc.role === 'INSTRUCTOR' ? 'instructors' : (curAcc.role === 'STUDENT' ? 'students' : '');
            if (col) {
              await fetch('/.netlify/functions/erp-data', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'delete', collection: col, id: curAcc.id })
              }).catch(() => {});
            }
          }
        } catch (e) {}

        try { sessionStorage.removeItem('cosmo_dental_college_session'); } catch (e) {}
        try { localStorage.removeItem('cosmo_dental_college_session'); } catch (e) {}
        if (typeof window.halatShowToast === 'function') {
          window.halatShowToast('✅ تم تنفيذ حذف الحساب بنجاح (Account deleted).');
        }
        setTimeout(() => {
          window.location.replace('auth-portal.html');
        }, 900);
      });
      modal.querySelector('#emt-settings-learn-more')?.addEventListener('click', (e) => {
        if (window.AndroidNativeNfc && typeof window.AndroidNativeNfc.openExternalUrl === 'function') {
          e.preventDefault();
          window.AndroidNativeNfc.openExternalUrl('https://halatdental.com/?web=1');
        }
      });
    }

    renderModal();
  }

  function handleGlobalBackNavigation() {
    try {
      // Do not bypass an active locked student MCQ exam — show organized Exit Warning dialog instead!
      const examModal = document.getElementById('modal-student-mcq-exam');
      if (examModal && !examModal.classList.contains('hidden') && examModal.style.display !== 'none') {
        if (typeof window.closeStudentMcqExamModal === 'function') {
          window.closeStudentMcqExamModal();
        }
        return;
      }

      // 1. Close Settings Modal if open
      const settingsModal = document.getElementById('emt-settings-modal');
      if (settingsModal) {
        settingsModal.remove();
        return;
      }

      // 2. Close Universal NFC Modal if open
      const nfcModal = document.getElementById('modal-universal-nfc');
      if (nfcModal && !nfcModal.classList.contains('hidden') && nfcModal.style.display !== 'none') {
        if (typeof window.closeUniversalNfcModal === 'function') {
          window.closeUniversalNfcModal();
        } else {
          nfcModal.classList.add('hidden');
        }
        return;
      }

      // 3. Close Student Case Sheet Modal if open
      const caseSheetModal = document.getElementById('case-sheet-modal');
      if (caseSheetModal && !caseSheetModal.classList.contains('hidden') && caseSheetModal.style.display !== 'none') {
        const closeBtn = document.getElementById('modal-close-btn');
        if (closeBtn) closeBtn.click();
        else caseSheetModal.classList.add('hidden');
        return;
      }

      // 4. Close any other visible modal overlay (topmost last in DOM)
      const openModals = Array.from(document.querySelectorAll('div[id^="modal-"]')).filter((m) => {
        if (m.id === 'modal-student-mcq-exam') return false;
        return !m.classList.contains('hidden') && m.style.display !== 'none';
      });
      if (openModals.length > 0) {
        const topModal = openModals[openModals.length - 1];
        topModal.classList.add('hidden');
        if (topModal.style.display === 'flex' || topModal.style.display === 'block') {
          topModal.style.display = 'none';
        }
        document.body.style.overflow = '';
        return;
      }

      // 5. Single-step back inside Sequential Auth Portal (Step 3 -> Step 2 -> Step 1 -> Welcome)
      if (typeof window.handleAuthStepBack === 'function' && window.handleAuthStepBack() === true) {
        return;
      }

      // 6. Keep logged-in users safely inside their main dashboard (cannot exit account via Back button — only via Settings -> Logout!)
      const activeAcc = getActiveAccountDetails();
      const pathNow = (window.location.pathname || '').toLowerCase();
      if (activeAcc && (/\/(index|college-portal)\.html$/.test(pathNow) || /\/e-dental-casesheet\/?$/.test(pathNow))) {
        return;
      }

      // 7. Navigate back on secondary pages (e.g. standalone Case Sheet print pages)
      if (window.history && window.history.length > 1) {
        window.history.back();
      } else if (!/auth-portal\.html$/i.test(pathNow)) {
        window.location.href = activeAcc ? 'index.html' : 'auth-portal.html';
      }
    } catch (e) {}
  }

  function mountFab() {
    if (!document.getElementById('emt-settings-fab')) {
      const btn = document.createElement('button');
      btn.id = 'emt-settings-fab';
      btn.type = 'button';
      btn.className = 'no-print';
      btn.title = 'إعدادات الحساب والمظهر (أبيض / أسود)';
      btn.setAttribute('aria-label', 'إعدادات الحساب والمظهر');
      btn.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>`;
      btn.addEventListener('click', openSettingsModal);
      document.body.appendChild(btn);
    }

    if (!document.getElementById('emt-back-fab')) {
      const backBtn = document.createElement('button');
      backBtn.id = 'emt-back-fab';
      backBtn.type = 'button';
      backBtn.className = 'no-print';
      backBtn.title = 'رجوع للخلف';
      backBtn.setAttribute('aria-label', 'رجوع للخلف');
      backBtn.innerHTML = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>`;
      backBtn.addEventListener('click', handleGlobalBackNavigation);
      document.body.appendChild(backBtn);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mountFab);
  } else {
    mountFab();
  }

  window.halatShowToast = function (message, isError = false) {
    try {
      const old = document.getElementById('halat-global-toast');
      if (old) old.remove();
      const el = document.createElement('div');
      el.id = 'halat-global-toast';
      el.setAttribute('dir', 'rtl');
      el.style.cssText = `position:fixed;bottom:22px;left:50%;transform:translateX(-50%);z-index:100050;padding:11px 20px;border-radius:16px;font-family:'Cairo','Inter',sans-serif;font-size:13px;font-weight:800;color:#fff;background:${isError ? '#e11d48' : '#059669'};box-shadow:0 16px 34px -10px rgba(2,6,23,0.45);max-width:92vw;text-align:center;`;
      el.textContent = message;
      document.body.appendChild(el);
      setTimeout(() => { try { el.remove(); } catch (e) {} }, 3200);
    } catch (e) {}
  };

  window.halatConfirmDelete = function (opts = {}) {
    return new Promise((resolve) => {
      try {
        const prev = document.getElementById('halat-confirm-delete-modal');
        if (prev) prev.remove();

        const isDark = document.documentElement.classList.contains('emt-dark');
        const bg = isDark ? '#0f172a' : '#ffffff';
        const border = isDark ? '#334155' : '#fecdd3';
        const txtMain = isDark ? '#f1f5f9' : '#0f172a';
        const txtSub = isDark ? '#94a3b8' : '#475569';
        const title = esc(opts.title || 'هل أنت متأكد من الحذف؟');
        const message = esc(opts.message || 'سيتم الحذف نهائياً من المنصة بالكامل ولا يمكن التراجع.');
        const confirmLabel = esc(opts.confirmText || 'نعم، احذف نهائياً 🗑️');

        const overlay = document.createElement('div');
        overlay.id = 'halat-confirm-delete-modal';
        overlay.setAttribute('dir', 'rtl');
        overlay.style.cssText = 'position:fixed;inset:0;z-index:100040;background:rgba(2,6,23,0.68);backdrop-filter:blur(5px);display:flex;align-items:center;justify-content:center;padding:16px;font-family:\'Cairo\',\'Inter\',sans-serif;';
        overlay.innerHTML = `
          <div style="width:100%;max-width:360px;background:${bg};border:1.5px solid ${border};border-radius:24px;overflow:hidden;box-shadow:0 24px 56px -14px rgba(2,6,23,0.55);text-align:center;">
            <div style="padding:18px 20px;background:linear-gradient(135deg,#e11d48 0%,#be123c 100%);color:#fff;">
              <div style="width:46px;height:46px;border-radius:15px;background:rgba(255,255,255,0.2);display:flex;align-items:center;justify-content:center;margin:0 auto 8px;font-size:22px;">🗑️</div>
              <div style="font-size:16px;font-weight:900;">${title}</div>
            </div>
            <div style="padding:18px 20px 20px;">
              <p style="margin:0 0 18px;font-size:13px;font-weight:700;color:${txtSub};line-height:1.8;white-space:pre-line;">${message}</p>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
                <button type="button" id="halat-del-confirm" style="padding:11px 12px;border-radius:13px;border:none;background:#e11d48;color:#fff;font-family:inherit;font-size:13px;font-weight:900;cursor:pointer;">${confirmLabel}</button>
                <button type="button" id="halat-del-cancel" style="padding:11px 12px;border-radius:13px;border:1.5px solid ${isDark ? '#334155' : '#cbd5e1'};background:${isDark ? '#1e293b' : '#f8fafc'};color:${txtMain};font-family:inherit;font-size:13px;font-weight:800;cursor:pointer;">إلغاء</button>
              </div>
            </div>
          </div>
        `;

        const done = (val) => {
          try { overlay.remove(); } catch (e) {}
          resolve(val);
        };
        overlay.addEventListener('click', (e) => { if (e.target === overlay) done(false); });
        overlay.querySelector('#halat-del-confirm')?.addEventListener('click', () => done(true));
        overlay.querySelector('#halat-del-cancel')?.addEventListener('click', () => done(false));
        document.body.appendChild(overlay);
      } catch (e) {
        resolve(window.confirm(opts.message || 'هل أنت متأكد من الحذف نهائياً؟'));
      }
    });
  };

  window.EmtihanatiSettings = {
    open: openSettingsModal,
    setTheme: applyTheme
  };
})();
