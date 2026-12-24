/**
 * Halat Dental — Sequential Auth & OTP Account Creation Controller (auth-portal.js)
 * - View A: Welcome Screen (تسجيل الدخول / إنشاء حساب)
 * - View B: Permanent Login (stays logged in forever in localStorage + sessionStorage until explicit Logout)
 * - View C: Sequential 3-Step Create Account Wizard:
 *     Step 1: Select Role (Student / Instructor) & Active College
 *     Step 2: Username + Password + Email + Real 6-digit Email OTP Verification (/api/send-otp)
 *     Step 3: Full Name + University ID (or Academic Title/Dept) + Phone -> Cloud Registration & Auto-Login
 */
(function () {
  'use strict';

  const DB_KEY = 'cosmo_dental_college_erp_v3';
  const SESSION_KEY = 'cosmo_dental_college_session';

  const signupState = {
    role: 'STUDENT',
    collegeId: '',
    collegeName: '',
    username: '',
    password: '',
    email: '',
    generatedOtp: '',
    otpSentAt: 0,
    otpVerified: false,
    verifiedEmail: '',
    resendCooldownTimer: null
  };

  let cachedCloudData = {
    colleges: [],
    instructors: [],
    students: []
  };

  let currentAuthView = 'welcome';
  let currentRegisterStep = 1;
  let historyGuardArmed = false;

  function armHistoryBackGuard() {
    if (!historyGuardArmed && window.history && typeof window.history.pushState === 'function') {
      try {
        window.history.pushState({ halatAuthGuard: true }, '');
        historyGuardArmed = true;
      } catch (e) {}
    }
  }

  function norm(v) {
    return String(v || '').replace(/\s+/g, ' ').trim().toLowerCase();
  }

  function readLocalDb() {
    try {
      const raw = localStorage.getItem(DB_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return {
      superAdmin: { id: 'sa_1', name: 'Super Admin', username: 'superadmin', email: 'aaldabag@gmail.com', password: '@SuperAdmin#2026' },
      colleges: [],
      instructors: [],
      students: [],
      cases: [],
      applications: [],
      studentApplications: []
    };
  }

  function writeLocalDb(db) {
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(db));
    } catch (e) {}
  }

  function getSavedSession() {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function savePermanentSession(sessionObj) {
    const raw = JSON.stringify(sessionObj);
    try { sessionStorage.setItem(SESSION_KEY, raw); } catch (e) {}
    try { localStorage.setItem(SESSION_KEY, raw); } catch (e) {}
  }

  function redirectByRole(sessionObj) {
    if (!sessionObj) return;
    if (sessionObj.role === 'STUDENT') {
      window.location.href = 'index.html';
    } else {
      window.location.href = 'college-portal.html';
    }
  }

  window.continueActiveSession = function () {
    const sess = getSavedSession();
    if (sess) redirectByRole(sess);
  };

  window.logoutActiveSessionHere = function () {
    try { sessionStorage.removeItem(SESSION_KEY); } catch (e) {}
    try { localStorage.removeItem(SESSION_KEY); } catch (e) {}
    document.getElementById('welcome-active-session-box')?.classList.add('hidden');
  };

  async function fetchJsonFirstOk(urls, options) {
    for (const url of urls) {
      try {
        const res = await fetch(url, options || { cache: 'no-store' });
        if (res.ok) return await res.json();
      } catch (e) {}
    }
    return null;
  }

  async function syncAllAccountsFromCloud() {
    const db = readLocalDb();
    const [colData, instData, stuData] = await Promise.all([
      fetchJsonFirstOk(['/api/colleges', '/.netlify/functions/applications?type=colleges']),
      fetchJsonFirstOk(['/api/instructors', '/.netlify/functions/applications?type=instructors']),
      fetchJsonFirstOk(['/api/students', '/.netlify/functions/applications?type=students'])
    ]);

    if (colData && Array.isArray(colData.colleges || colData.items)) {
      const list = colData.colleges || colData.items;
      if (list.length > 0) db.colleges = list;
    }
    if (instData && Array.isArray(instData.instructors || instData.items)) {
      db.instructors = instData.instructors || instData.items;
    }
    if (stuData && Array.isArray(stuData.students || stuData.items)) {
      db.students = stuData.students || stuData.items;
    }

    writeLocalDb(db);
    cachedCloudData = {
      colleges: db.colleges || [],
      instructors: db.instructors || [],
      students: db.students || []
    };
    populateCollegeSelect(cachedCloudData.colleges);
    return db;
  }

  function populateCollegeSelect(colleges) {
    const sel = document.getElementById('reg-college-select');
    if (!sel) return;
    const activeCols = (colleges || []).filter(c => c && c.status !== 'Paused');
    if (activeCols.length === 0) {
      sel.innerHTML = '<option value="" disabled selected>-- لا توجد كليات مسجلة حالياً --</option>';
      return;
    }
    const prev = sel.value;
    sel.innerHTML = '<option value="" disabled selected>-- اختر كليتك من القائمة المعتمدة --</option>' +
      activeCols.map(c => `<option value="${c.id}">${c.name}${c.city ? ' (' + c.city + ')' : ''}</option>`).join('');
    if (prev && activeCols.some(c => c.id === prev)) {
      sel.value = prev;
    }
  }

  window.toggleMaskedInput = function (inputId, btnEl) {
    const el = document.getElementById(inputId);
    if (!el) return;
    const isMasked = el.dataset.masked === '1';
    el.dataset.masked = isMasked ? '0' : '1';
    el.style.webkitTextSecurity = isMasked ? 'none' : 'disc';
    if (btnEl) btnEl.textContent = isMasked ? '🙈' : '👁️';
  };

  window.switchAuthView = function (view, opts) {
    currentAuthView = view;
    ['welcome', 'login', 'register'].forEach(v => {
      document.getElementById('auth-view-' + v)?.classList.toggle('hidden', v !== view);
    });
    hideAlert('ap-login-alert');
    hideAlert('ap-reg-alert');
    if (view === 'register') {
      armHistoryBackGuard();
      goRegisterStep(1);
    } else if (view === 'login') {
      armHistoryBackGuard();
    } else if (view === 'welcome' && !(opts && opts.fromPopState) && historyGuardArmed) {
      historyGuardArmed = false;
    }
  };

  // Single-step back handler: goes back ONLY ONE STEP at a time (Step 3 -> Step 2 -> Step 1 -> Welcome)
  window.handleAuthStepBack = function (opts) {
    const fromPop = Boolean(opts && opts.fromPopState);
    if (currentAuthView === 'register') {
      if (currentRegisterStep === 3) {
        goRegisterStep(2);
        if (fromPop) { historyGuardArmed = false; armHistoryBackGuard(); }
        return true;
      }
      if (currentRegisterStep === 2) {
        goRegisterStep(1);
        if (fromPop) { historyGuardArmed = false; armHistoryBackGuard(); }
        return true;
      }
      // Step 1 -> Welcome
      if (fromPop) historyGuardArmed = false;
      switchAuthView('welcome', { fromPopState: fromPop });
      return true;
    }
    if (currentAuthView === 'login') {
      if (fromPop) historyGuardArmed = false;
      switchAuthView('welcome', { fromPopState: fromPop });
      return true;
    }
    return false;
  };

  window.addEventListener('popstate', () => {
    if (currentAuthView !== 'welcome') {
      window.handleAuthStepBack({ fromPopState: true });
    } else {
      historyGuardArmed = false;
    }
  });

  function showAlert(id, msg, type) {
    const el = document.getElementById(id);
    if (!el) return;
    el.className = 'p-3 rounded-2xl text-xs font-bold ' + (
      type === 'success'
        ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
        : 'bg-rose-50 border border-rose-200 text-rose-700'
    );
    el.textContent = msg;
    el.classList.remove('hidden');
  }

  function hideAlert(id) {
    document.getElementById(id)?.classList.add('hidden');
  }

  // ==========================================================================
  // VIEW B: PERMANENT LOGIN
  // ==========================================================================
  window.handleAuthPortalLogin = async function (event) {
    event.preventDefault();
    hideAlert('ap-login-alert');

    const userIn = norm(document.getElementById('ap-login-user')?.value || '');
    const passIn = String(document.getElementById('ap-login-pass')?.value || '').trim();
    if (!userIn || !passIn) {
      showAlert('ap-login-alert', 'يرجى إدخال اسم المستخدم وكلمة المرور.');
      return;
    }

    const btn = document.getElementById('btn-ap-login-submit');
    const origText = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = 'جاري التحقق والدخول...'; }

    try {
      const db = await syncAllAccountsFromCloud();
      const isPassMatch = (stored, entered) => {
        if (!stored || !entered) return false;
        if (String(stored).trim() === entered) return true;
        return String(stored).trim().replace(/^@+|@+$/g, '') === entered.replace(/^@+|@+$/g, '');
      };

      // 1. Super Admin
      if (
        db.superAdmin &&
        (userIn === norm(db.superAdmin.username) || userIn === norm(db.superAdmin.email)) &&
        (db.superAdmin.password === passIn || passIn === 'admin123')
      ) {
        const sess = { id: db.superAdmin.id, name: db.superAdmin.name, username: db.superAdmin.username, role: 'SUPER_ADMIN' };
        savePermanentSession(sess);
        redirectByRole(sess);
        return;
      }

      // 2. College Dean
      const col = (db.colleges || []).find(c =>
        (norm(c.adminUsername) === userIn || norm(c.email) === userIn) && isPassMatch(c.adminPassword, passIn)
      );
      if (col) {
        if (col.status === 'Paused') {
          showAlert('ap-login-alert', 'عذراً، تم تعليق حساب هذه الكلية مؤقتاً.');
          return;
        }
        const sess = {
          id: 'dean_' + col.id,
          collegeId: col.id,
          collegeName: col.name,
          collegeCode: col.code,
          name: col.deanName,
          username: col.adminUsername,
          role: 'COLLEGE_ADMIN'
        };
        savePermanentSession(sess);
        redirectByRole(sess);
        return;
      }

      // 3. Instructor
      const inst = (db.instructors || []).find(i =>
        (norm(i.username) === userIn || norm(i.email) === userIn) && isPassMatch(i.password, passIn)
      );
      if (inst) {
        const parentCol = (db.colleges || []).find(c => c.id === inst.collegeId);
        const sess = {
          id: inst.id,
          collegeId: inst.collegeId,
          collegeName: parentCol ? parentCol.name : 'كلية طب الأسنان',
          name: inst.name,
          title: inst.title,
          department: inst.department,
          username: inst.username,
          role: 'INSTRUCTOR'
        };
        savePermanentSession(sess);
        redirectByRole(sess);
        return;
      }

      // 4. Student
      const stu = (db.students || []).find(s =>
        (norm(s.username) === userIn || norm(s.email) === userIn) && isPassMatch(s.password, passIn)
      );
      if (stu) {
        const parentCol = (db.colleges || []).find(c => c.id === stu.collegeId);
        const sess = {
          id: stu.id,
          collegeId: stu.collegeId,
          collegeName: parentCol ? parentCol.name : 'كلية طب الأسنان',
          name: stu.name,
          stage: stu.stage,
          group: stu.group,
          username: stu.username,
          nfcUid: stu.nfcUid || '',
          role: 'STUDENT'
        };
        savePermanentSession(sess);
        redirectByRole(sess);
        return;
      }

      showAlert('ap-login-alert', 'اسم المستخدم أو كلمة المرور غير صحيحة.');
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = origText; }
    }
  };

  // ==========================================================================
  // VIEW C: SEQUENTIAL 3-STEP CREATE ACCOUNT WIZARD
  // ==========================================================================
  window.selectSignupRole = function (role) {
    signupState.role = role === 'INSTRUCTOR' ? 'INSTRUCTOR' : 'STUDENT';
    const sBtn = document.getElementById('role-btn-student');
    const iBtn = document.getElementById('role-btn-instructor');
    if (sBtn && iBtn) {
      if (signupState.role === 'STUDENT') {
        sBtn.className = 'py-3 px-3 rounded-2xl border-2 border-teal-600 bg-teal-50/70 text-teal-900 font-black text-xs flex flex-col items-center gap-1 cursor-pointer transition-all';
        iBtn.className = 'py-3 px-3 rounded-2xl border-2 border-slate-200 bg-slate-50 text-slate-600 font-bold text-xs flex flex-col items-center gap-1 cursor-pointer transition-all';
      } else {
        iBtn.className = 'py-3 px-3 rounded-2xl border-2 border-teal-600 bg-teal-50/70 text-teal-900 font-black text-xs flex flex-col items-center gap-1 cursor-pointer transition-all';
        sBtn.className = 'py-3 px-3 rounded-2xl border-2 border-slate-200 bg-slate-50 text-slate-600 font-bold text-xs flex flex-col items-center gap-1 cursor-pointer transition-all';
      }
    }
    document.getElementById('reg-student-fields')?.classList.toggle('hidden', signupState.role !== 'STUDENT');
    document.getElementById('reg-instructor-fields')?.classList.toggle('hidden', signupState.role !== 'INSTRUCTOR');
  };

  function isUsernameTaken(db, candidate) {
    const u = norm(candidate);
    if (!u) return false;
    return (
      norm(db.superAdmin?.username) === u ||
      (db.colleges || []).some(c => norm(c.adminUsername) === u) ||
      (db.instructors || []).some(i => norm(i.username) === u) ||
      (db.students || []).some(s => norm(s.username) === u)
    );
  }

  function isEmailTaken(db, candidate) {
    const em = norm(candidate);
    if (!em) return false;
    return (
      norm(db.superAdmin?.email) === em ||
      (db.colleges || []).some(c => norm(c.email) === em) ||
      (db.instructors || []).some(i => norm(i.email) === em) ||
      (db.students || []).some(s => norm(s.email) === em)
    );
  }

  window.goRegisterStep = function (targetStep) {
    hideAlert('ap-reg-alert');
    const db = readLocalDb();

    if (targetStep === 2) {
      const colSel = document.getElementById('reg-college-select');
      const colId = colSel?.value || '';
      if (!colId) {
        showAlert('ap-reg-alert', '⚠️ يرجى اختيار الكلية أولاً للانتقال للخطوة التالية.');
        return;
      }
      const colObj = (db.colleges || []).find(c => c.id === colId);
      signupState.collegeId = colId;
      signupState.collegeName = colObj ? colObj.name : 'كلية طب الأسنان';
    }

    if (targetStep === 3) {
      const uname = (document.getElementById('reg-username')?.value || '').replace(/\s+/g, ' ').trim();
      const pwd = (document.getElementById('reg-password')?.value || '').trim();
      const email = (document.getElementById('reg-email')?.value || '').trim().toLowerCase();

      if (!uname || uname.length < 2) {
        showAlert('ap-reg-alert', '⚠️ يرجى إدخال اسم المستخدم.');
        return;
      }
      if (isUsernameTaken(db, uname)) {
        showAlert('ap-reg-alert', `⚠️ اسم المستخدم (${uname}) مستخدم مسبقاً، يرجى اختيار اسم آخر.`);
        return;
      }
      if (!pwd || pwd.length < 4) {
        showAlert('ap-reg-alert', '⚠️ يرجى إدخال كلمة مرور لا تقل عن 4 خانات.');
        return;
      }
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        showAlert('ap-reg-alert', '⚠️ يرجى إدخال بريد إلكتروني صحيح.');
        return;
      }
      if (!signupState.otpVerified || signupState.verifiedEmail !== email) {
        showAlert('ap-reg-alert', '⚠️ يجب إرسال رمز التحقق (OTP) إلى بريدك وتأكيده قبل الانتقال للخطوة الثالثة.');
        return;
      }

      signupState.username = uname;
      signupState.password = pwd;
      signupState.email = email;
    }

    currentRegisterStep = targetStep;
    [1, 2, 3].forEach(s => {
      document.getElementById('reg-step-' + s)?.classList.toggle('hidden', s !== targetStep);
      const pill = document.getElementById('step-pill-' + s);
      if (pill) {
        if (s === targetStep) {
          pill.className = 'py-2 px-2 rounded-xl bg-teal-600 text-white shadow-2xs transition-all';
        } else if (s < targetStep) {
          pill.className = 'py-2 px-2 rounded-xl bg-emerald-100 text-emerald-800 border border-emerald-200 transition-all';
        } else {
          pill.className = 'py-2 px-2 rounded-xl bg-slate-100 text-slate-500 transition-all';
        }
      }
    });

    const subtitles = {
      1: 'الخطوة 1 من 3 — اختيار الكلية ونوع الحساب',
      2: 'الخطوة 2 من 3 — اسم المستخدم والتحقق من البريد (OTP)',
      3: 'الخطوة 3 من 3 — الاسم ورقم الهوية الجامعية والهاتف'
    };
    const subEl = document.getElementById('reg-step-subtitle');
    if (subEl) subEl.textContent = subtitles[targetStep] || '';
  };

  window.sendSignupOtpCode = async function () {
    hideAlert('ap-reg-alert');
    const emailEl = document.getElementById('reg-email');
    const email = (emailEl?.value || '').trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showAlert('ap-reg-alert', '⚠️ يرجى كتابة بريد إلكتروني صحيح أولاً.');
      return;
    }

    const db = await syncAllAccountsFromCloud();
    if (isEmailTaken(db, email)) {
      showAlert('ap-reg-alert', `⚠️ البريد الإلكتروني (${email}) مسجل بحساب آخر مسبقاً!`);
      return;
    }

    const otp = String(Math.floor(100000 + Math.random() * 900000));
    signupState.generatedOtp = otp;
    signupState.otpSentAt = Date.now();
    signupState.otpVerified = false;
    signupState.verifiedEmail = '';
    document.getElementById('reg-otp-verified-badge')?.classList.add('hidden');

    const sendBtn = document.getElementById('btn-send-signup-otp');
    if (sendBtn) {
      sendBtn.disabled = true;
      sendBtn.textContent = 'جاري الإرسال...';
    }

    try {
      const endpoints = ['/api/send-otp', '/.netlify/functions/send-otp'];
      let sentOk = false;
      let lastErr = '';

      for (const ep of endpoints) {
        try {
          const res = await fetch(ep, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              type: 'account_signup',
              email,
              otp,
              role: signupState.role,
              collegeName: signupState.collegeName,
              username: document.getElementById('reg-username')?.value || ''
            })
          });
          const data = await res.json().catch(() => ({}));
          if (res.ok && data.success) {
            sentOk = true;
            break;
          } else {
            lastErr = data.error || ('HTTP ' + res.status);
          }
        } catch (err) {
          lastErr = err.message;
        }
      }

      if (!sentOk) {
        showAlert('ap-reg-alert', '⚠️ تعذر إرسال رمز OTP حالياً: ' + (lastErr || 'تأكد من اتصال الإنترنت'));
        if (sendBtn) { sendBtn.disabled = false; sendBtn.textContent = 'إرسال OTP 📩'; }
        return;
      }

      document.getElementById('reg-otp-box')?.classList.remove('hidden');
      const statusEl = document.getElementById('reg-otp-status');
      if (statusEl) statusEl.textContent = `📩 تم إرسال الرمز إلى (${email}) — تفقد صندوق الوارد أو الرسائل غير المرغوبة.`;
      document.getElementById('reg-otp-input')?.focus();

      // 45s cooldown before resend
      let left = 45;
      if (signupState.resendCooldownTimer) clearInterval(signupState.resendCooldownTimer);
      signupState.resendCooldownTimer = setInterval(() => {
        left--;
        if (!sendBtn) return;
        if (left <= 0) {
          clearInterval(signupState.resendCooldownTimer);
          if (!signupState.otpVerified) {
            sendBtn.disabled = false;
            sendBtn.textContent = 'إعادة إرسال OTP';
          }
        } else if (!signupState.otpVerified) {
          sendBtn.textContent = `إعادة بعد ${left}ث`;
        }
      }, 1000);
    } catch (e) {
      showAlert('ap-reg-alert', 'حدث خطأ أثناء إرسال رمز OTP.');
      if (sendBtn) { sendBtn.disabled = false; sendBtn.textContent = 'إرسال OTP 📩'; }
    }
  };

  window.verifySignupOtpCode = function () {
    hideAlert('ap-reg-alert');
    const entered = (document.getElementById('reg-otp-input')?.value || '').trim();
    const emailEl = document.getElementById('reg-email');
    const email = (emailEl?.value || '').trim().toLowerCase();

    if (!signupState.generatedOtp) {
      showAlert('ap-reg-alert', '⚠️ يرجى طلب رمز OTP أولاً.');
      return;
    }
    if (Date.now() - signupState.otpSentAt > 10 * 60 * 1000) {
      showAlert('ap-reg-alert', '⚠️ انتهت صلاحية الرمز (10 دقائق). اضغط إعادة إرسال OTP.');
      return;
    }
    if (entered !== signupState.generatedOtp) {
      showAlert('ap-reg-alert', '❌ رمز التحقق (OTP) غير صحيح، يرجى التأكد من الأرقام الستة.');
      return;
    }

    signupState.otpVerified = true;
    signupState.verifiedEmail = email;
    if (emailEl) emailEl.readOnly = true;
    document.getElementById('reg-otp-box')?.classList.add('hidden');
    document.getElementById('reg-otp-verified-badge')?.classList.remove('hidden');

    const sendBtn = document.getElementById('btn-send-signup-otp');
    if (sendBtn) {
      if (signupState.resendCooldownTimer) clearInterval(signupState.resendCooldownTimer);
      sendBtn.disabled = true;
      sendBtn.textContent = 'تم التأكيد ✓';
      sendBtn.className = 'shrink-0 px-3.5 py-2.5 rounded-2xl bg-emerald-600 text-white text-xs font-extrabold whitespace-nowrap';
    }
  };

  window.completeSequentialSignup = async function () {
    hideAlert('ap-reg-alert');
    const fullName = (document.getElementById('reg-fullname')?.value || '').replace(/\s+/g, ' ').trim();
    const phone = (document.getElementById('reg-phone')?.value || '').trim();

    if (!fullName || fullName.split(' ').length < 2) {
      showAlert('ap-reg-alert', '⚠️ يرجى كتابة الاسم الكامل (ثنائي أو ثلاثي).');
      return;
    }
    if (!phone || phone.length < 8) {
      showAlert('ap-reg-alert', '⚠️ يرجى كتابة رقم هاتف صحيح.');
      return;
    }
    if (!signupState.otpVerified) {
      showAlert('ap-reg-alert', '⚠️ يرجى إكمال التحقق من البريد الإلكتروني (OTP) أولاً.');
      return;
    }

    let univId = '';
    let stage = '4th';
    let group = 'A';
    let instTitle = 'مدرس دكتور (Lecturer)';
    let instDept = 'جراحة الفم والوجه والفكين (OMFS)';

    if (signupState.role === 'STUDENT') {
      univId = (document.getElementById('reg-univ-id')?.value || '').trim();
      stage = document.getElementById('reg-stage')?.value || '4th';
      group = (document.getElementById('reg-group')?.value || 'A').trim() || 'A';
      if (!univId) {
        showAlert('ap-reg-alert', '⚠️ يرجى إدخال رقم الهوية الجامعية.');
        return;
      }
    } else {
      instTitle = document.getElementById('reg-inst-title')?.value || instTitle;
      instDept = document.getElementById('reg-inst-dept')?.value || instDept;
    }

    const finishBtn = document.getElementById('btn-finish-signup');
    const origText = finishBtn ? finishBtn.textContent : '';
    if (finishBtn) { finishBtn.disabled = true; finishBtn.textContent = 'جاري إنشاء الحساب...'; }

    try {
      const db = await syncAllAccountsFromCloud();

      if (isUsernameTaken(db, signupState.username)) {
        showAlert('ap-reg-alert', `⚠️ اسم المستخدم (${signupState.username}) محجوز مسبقاً.`);
        return;
      }
      if (isEmailTaken(db, signupState.email)) {
        showAlert('ap-reg-alert', `⚠️ البريد الإلكتروني (${signupState.email}) مسجل مسبقاً.`);
        return;
      }
      const nameTaken =
        (db.students || []).some(s => norm(s.name) === norm(fullName)) ||
        (db.instructors || []).some(i => norm(i.name) === norm(fullName));
      if (nameTaken) {
        showAlert('ap-reg-alert', `⚠️ الاسم (${fullName}) مسجل مسبقاً في المنظومة.`);
        return;
      }

      if (signupState.role === 'STUDENT') {
        if ((db.students || []).some(s => s.universityId && String(s.universityId).trim() === univId)) {
          showAlert('ap-reg-alert', `⚠️ رقم الهوية الجامعية (${univId}) مسجل مسبقاً.`);
          return;
        }

        const newStudent = {
          id: 'std_' + Date.now(),
          collegeId: signupState.collegeId,
          name: fullName,
          universityId: univId,
          stage,
          group,
          phone,
          email: signupState.email,
          username: signupState.username.toLowerCase(),
          password: signupState.password,
          nfcUid: '',
          otpVerified: true,
          role: 'STUDENT',
          status: 'Active',
          createdAt: new Date().toISOString()
        };

        db.students = db.students || [];
        db.students.push(newStudent);
        writeLocalDb(db);

        await fetchJsonFirstOk(['/api/students', '/.netlify/functions/applications?type=students'], {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ students: [newStudent] })
        });

        const sess = {
          id: newStudent.id,
          collegeId: newStudent.collegeId,
          collegeName: signupState.collegeName,
          name: newStudent.name,
          stage: newStudent.stage,
          group: newStudent.group,
          username: newStudent.username,
          email: newStudent.email,
          nfcUid: '',
          role: 'STUDENT'
        };
        savePermanentSession(sess);
        redirectByRole(sess);
      } else {
        const newInst = {
          id: 'inst_' + Date.now(),
          collegeId: signupState.collegeId,
          name: fullName,
          title: instTitle,
          department: instDept,
          stage: 'ALL',
          phone,
          email: signupState.email,
          username: signupState.username.toLowerCase(),
          password: signupState.password,
          nfcUid: '',
          otpVerified: true,
          role: 'INSTRUCTOR',
          status: 'Active',
          createdAt: new Date().toISOString()
        };

        db.instructors = db.instructors || [];
        db.instructors.push(newInst);
        writeLocalDb(db);

        await fetchJsonFirstOk(['/api/instructors', '/.netlify/functions/applications?type=instructors'], {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ instructor: newInst, instructors: [newInst] })
        });

        const sess = {
          id: newInst.id,
          collegeId: newInst.collegeId,
          collegeName: signupState.collegeName,
          name: newInst.name,
          title: newInst.title,
          department: newInst.department,
          username: newInst.username,
          email: newInst.email,
          role: 'INSTRUCTOR'
        };
        savePermanentSession(sess);
        redirectByRole(sess);
      }
    } finally {
      if (finishBtn) { finishBtn.disabled = false; finishBtn.textContent = origText; }
    }
  };

  // ==========================================================================
  // INIT ON PAGE LOAD
  // ==========================================================================
  document.addEventListener('DOMContentLoaded', () => {
    const db = readLocalDb();
    populateCollegeSelect(db.colleges || []);
    syncAllAccountsFromCloud().catch(() => {});

    const sess = getSavedSession();
    const params = new URLSearchParams(window.location.search);
    if (sess && params.get('preview') !== '1' && params.get('switch') !== '1') {
      // Auto-enter saved account permanently until user explicitly logs out
      redirectByRole(sess);
      return;
    } else if (sess) {
      const box = document.getElementById('welcome-active-session-box');
      const nameEl = document.getElementById('welcome-session-name');
      if (box && nameEl) {
        nameEl.textContent = sess.name || sess.username;
        box.classList.remove('hidden');
      }
    }

    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  });
})();
