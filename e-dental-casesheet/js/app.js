/**
 * E-Dental CaseSheet Platform - Core Interactive Controller (Simplified Direct Mode)
 * Academic Year 2026–2027 • College of Dentistry Clinical Information System
 */

document.addEventListener('DOMContentLoaded', () => {
  // Safe storage wrappers to shield against Tracking Prevention exceptions
  const _appMemStore = {};
  const safeStorage = (typeof window !== 'undefined' && window.safeStorage) ? window.safeStorage : {
    getItem(k) {
      try { if (typeof window !== 'undefined' && window.localStorage) return window.localStorage.getItem(k); } catch (e) {}
      return Object.prototype.hasOwnProperty.call(_appMemStore, k) ? _appMemStore[k] : null;
    },
    setItem(k, v) {
      try { if (typeof window !== 'undefined' && window.localStorage) window.localStorage.setItem(k, String(v)); } catch (e) {}
      _appMemStore[k] = String(v);
    },
    removeItem(k) {
      try { if (typeof window !== 'undefined' && window.localStorage) window.localStorage.removeItem(k); } catch (e) {}
      delete _appMemStore[k];
    }
  };
  const _appSessionMemStore = {};
  const safeSessionStorage = (typeof window !== 'undefined' && window.safeSessionStorage) ? window.safeSessionStorage : {
    getItem(k) {
      try { if (typeof window !== 'undefined' && window.sessionStorage) return window.sessionStorage.getItem(k); } catch (e) {}
      return Object.prototype.hasOwnProperty.call(_appSessionMemStore, k) ? _appSessionMemStore[k] : null;
    },
    setItem(k, v) {
      try { if (typeof window !== 'undefined' && window.sessionStorage) window.sessionStorage.setItem(k, String(v)); } catch (e) {}
      _appSessionMemStore[k] = String(v);
    },
    removeItem(k) {
      try { if (typeof window !== 'undefined' && window.sessionStorage) window.sessionStorage.removeItem(k); } catch (e) {}
      delete _appSessionMemStore[k];
    }
  };

  // Security & Privacy Guard: Strip all other users' passwords from student browser storage
  (function sanitizeStudentBrowserPasswords() {
    try {
      const sRaw = safeSessionStorage.getItem('cosmo_dental_college_session') || safeStorage.getItem('cosmo_dental_college_session');
      const s = sRaw ? JSON.parse(sRaw) : null;
      if (!s || s.role !== 'STUDENT') return;
      const dbRaw = safeStorage.getItem('cosmo_dental_college_erp_v3');
      if (!dbRaw) return;
      const db = JSON.parse(dbRaw);
      let changed = false;
      if (Array.isArray(db.students)) {
        db.students.forEach((st) => {
          if (st && st.id !== s.id && st.password) { delete st.password; changed = true; }
        });
      }
      if (Array.isArray(db.instructors)) {
        db.instructors.forEach((inst) => {
          if (inst && inst.password) { delete inst.password; changed = true; }
        });
      }
      if (Array.isArray(db.colleges)) {
        db.colleges.forEach((col) => {
          if (col && col.adminPassword) { delete col.adminPassword; changed = true; }
        });
      }
      if (Array.isArray(db.applications)) {
        db.applications.forEach((a) => {
          if (a && a.proposedPassword) { delete a.proposedPassword; changed = true; }
        });
      }
      if (changed) safeStorage.setItem('cosmo_dental_college_erp_v3', JSON.stringify(db));
    } catch (e) {}
  })();

  // Live Account Revocation Guard: Kick out immediately if student account was deleted on cloud
  (function setupLiveStudentRevocationGuard() {
    async function verifyActiveStudentAccount() {
      try {
        if (document.hidden) return;
        const sRaw = safeSessionStorage.getItem('cosmo_dental_college_session') || safeStorage.getItem('cosmo_dental_college_session');
        const s = sRaw ? JSON.parse(sRaw) : null;
        if (!s || s.role !== 'STUDENT') return;
        // Skip cloud revocation on local file/localhost QA tests without backend API
        if (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' || window.location.protocol === 'file:') return;

        const norm = (v) => String(v || '').replace(/\s+/g, ' ').trim().toLowerCase();
        const endpoints = ['/api/students', '/.netlify/functions/applications?type=students'];
        for (const ep of endpoints) {
          try {
            const res = await fetch(ep, { cache: 'no-store' });
            if (!res.ok) continue;
            const data = await res.json();
            const cloudStudents = data.students || data.items;
            if (!Array.isArray(cloudStudents)) continue;

            const stillActive = cloudStudents.some(cs =>
              cs && (
                (s.id && cs.id === s.id) ||
                (s.username && cs.username && norm(cs.username) === norm(s.username))
              )
            );

            if (!stillActive) {
              try { safeSessionStorage.removeItem('cosmo_dental_college_session'); } catch (e) {}
              try { safeStorage.removeItem('cosmo_dental_college_session'); } catch (e) {}
              try {
                const dbRaw = safeStorage.getItem('cosmo_dental_college_erp_v3');
                if (dbRaw) {
                  const db = JSON.parse(dbRaw);
                  if (Array.isArray(db.students)) {
                    db.students = db.students.filter(st => st.id !== s.id && norm(st.username) !== norm(s.username));
                    safeStorage.setItem('cosmo_dental_college_erp_v3', JSON.stringify(db));
                  }
                }
              } catch (e) {}
              alert('⚠️ تم حذف حسابك من قبل إدارة الكلية. تم تسجيل الخروج تلقائياً.');
              window.location.replace('college-portal.html');
            }
            return;
          } catch (e) {}
        }
      } catch (e) {}
    }
    verifyActiveStudentAccount();
    setInterval(verifyActiveStudentAccount, 60000);
  })();

  // App State
  const state = {
    selectedDeptId: '',
    selectedSheetId: '',
    searchQuery: '',
    currentOpenSheet: null,
    activeOdontogramTooth: null,
    odontogramData: {}, // { toothNumber: { condition: 'caries', notes: '...' } }
    savedDrafts: JSON.parse(safeStorage.getItem('e_dental_drafts') || '[]'),
    stats: {
      todayCases: (typeof STUDENT_SESSION !== 'undefined' && STUDENT_SESSION?.stats?.todayCases) || 0,
      savedDrafts: (typeof STUDENT_SESSION !== 'undefined' && STUDENT_SESSION?.stats?.savedDrafts) || 0,
      approvedRequirements: (typeof STUDENT_SESSION !== 'undefined' && STUDENT_SESSION?.stats?.approvedRequirements) || 0,
      totalRequired: (typeof STUDENT_SESSION !== 'undefined' && STUDENT_SESSION?.stats?.totalRequired) || 25
    }
  };

  // DOM Elements
  const deptSelect = document.getElementById('dept-select');
  const sheetSelect = document.getElementById('sheet-select');
  const openSheetBtn = document.getElementById('open-sheet-btn');
  const searchInput = document.getElementById('search-input');
  const searchResults = document.getElementById('search-results');
  const searchResultsList = document.getElementById('search-results-list');
  const searchClearBtn = document.getElementById('search-clear');
  const caseModal = document.getElementById('case-sheet-modal');
  const modalCloseBtn = document.getElementById('modal-close-btn');
  const modalCancelBtn = document.getElementById('modal-cancel-btn');
  const saveDraftBtn = document.getElementById('save-draft-btn');
  const printCaseBtn = document.getElementById('print-case-btn');
  const submitSupervisorBtn = document.getElementById('submit-supervisor-btn');
  const toastContainer = document.getElementById('toast-container');

  // Stats Elements
  const statTodayCases = document.getElementById('stat-today-cases');
  const statDrafts = document.getElementById('stat-drafts');
  const statApproved = document.getElementById('stat-approved');
  const statProgressPercent = document.getElementById('stat-progress-percent');

  // Initialize Application
  initApp();

  function initApp() {
    renderSessionInfo();
    populateDeptDropdown();
    setupEventListeners();
    updateStatsDisplay();
    renderStudentRecentCases();
    renderStudentClinicalLog();
    renderStudentGradesHistory();
    syncStudentCasesFromCloud();
    setupHpiPainController();
    initIcons();
  }

  // Render Session & Header Details (Synchronized with College ERP if logged in)
  function renderSessionInfo() {
    const sessionDateElem = document.getElementById('session-date');
    if (sessionDateElem) {
      const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
      const today = new Date();
      sessionDateElem.textContent = today.toLocaleDateString('ar-IQ', options);
    }

    // Try reading active student session from College ERP
    let activeStudent = null;
    let erpInstructors = [];
    try {
      const rawSession = safeSessionStorage.getItem('cosmo_dental_college_session') || safeStorage.getItem('cosmo_dental_college_session');
      if (rawSession) {
        const parsed = JSON.parse(rawSession);
        if (parsed && (parsed.role === 'STUDENT' || parsed.role === 'COLLEGE_ADMIN' || parsed.role === 'INSTRUCTOR')) {
          activeStudent = parsed;
        }
      }
      const rawDb = safeStorage.getItem('cosmo_dental_college_erp_v3');
      if (rawDb) {
        const parsedDb = JSON.parse(rawDb);
        if (parsedDb && Array.isArray(parsedDb.instructors)) {
          erpInstructors = parsedDb.instructors;
        }
      }
    } catch (e) {}

    if (!activeStudent) {
      window.handleStudentLogout();
      return;
    }

    const studentNameElem = document.getElementById('student-name-display');
    const stageElem = document.getElementById('student-stage-badge');
    const collegeElem = document.getElementById('header-college-name');

    // Clean student name from email suffix if present
    let displayName = activeStudent.name || activeStudent.username || 'طالب';
    if (displayName.includes('@')) {
      displayName = displayName.split('@')[0];
    }
    if (studentNameElem) studentNameElem.textContent = displayName;
    if (stageElem) {
      stageElem.textContent = activeStudent.stage === '5th' ? 'المرحلة الخامسة (5th Year)' : 'المرحلة الرابعة (4th Year)';
    }
    const stageMobElem = document.getElementById('student-stage-badge-mob');
    if (stageMobElem) {
      stageMobElem.textContent = activeStudent.stage === '5th' ? '5th Year' : '4th Year';
    }
    if (collegeElem && activeStudent.collegeName) {
      collegeElem.textContent = activeStudent.collegeName;
    }

    // Populate instructor lists in case sheet modal
    populateSupervisorsDropdown(activeStudent, erpInstructors);
  }

  // Global logout handler for student
  window.handleStudentLogout = function() {
    if (typeof window.halatSendOfflineNow === 'function') {
      window.halatSendOfflineNow();
    }
    safeSessionStorage.removeItem('cosmo_dental_college_session');
    safeStorage.removeItem('cosmo_dental_college_session');
    const isLocalQa = location.hostname === '127.0.0.1' || location.hostname === 'localhost' || location.protocol === 'file:';
    window.location.href = isLocalQa ? 'college-portal.html' : 'auth-portal.html';
  };

  function populateSupervisorsDropdown(activeStudent, erpInstructors, targetDeptId) {
    const footerSelect = document.getElementById('footer-instructor-select');
    const caseSelect = document.getElementById('case-selected-supervisor');
    if (!footerSelect && !caseSelect) return;

    // Determine target department filter if provided or selected in main dropdown
    const currentDeptId = targetDeptId || deptSelect?.value || state.selectedDeptId;
    const currentDeptObj = DENTAL_DEPARTMENTS.find(d => d.id === currentDeptId);
    const deptKeywords = [];
    if (currentDeptObj) {
      deptKeywords.push(currentDeptObj.code.toLowerCase());
      if (currentDeptId === 'omfs') {
        deptKeywords.push('جراحة', 'omfs', 'قلع', 'فكين');
      } else if (currentDeptId === 'perio') {
        deptKeywords.push('لثة', 'perio', 'تقليح', 'periodontics');
      } else if (currentDeptId === 'cons') {
        deptKeywords.push('ترميم', 'معالجة', 'حشوات', 'conservative');
      } else if (currentDeptId === 'endo') {
        deptKeywords.push('عصب', 'جذور', 'endo', 'endodontics');
      } else if (currentDeptId === 'prostho') {
        deptKeywords.push('صناعة', 'prostho', 'تعويضات', 'prosthodontics');
      } else if (currentDeptId === 'ortho') {
        deptKeywords.push('تقويم', 'ortho', 'orthodontics');
      } else if (currentDeptId === 'pedodontics') {
        deptKeywords.push('أطفال', 'pedodontics', 'pedo');
      } else if (currentDeptId === 'oral-med') {
        deptKeywords.push('تشخيص', 'طب الفم', 'oral medicine');
      }
    }

    let instructorsList = [];
    if (activeStudent && erpInstructors && erpInstructors.length > 0) {
      // 1. Strict Isolation: Only instructors registered in THIS college
      let collegeInsts = erpInstructors.filter(inst => inst.collegeId === activeStudent.collegeId);

      // 2. Filter by stage if configured
      if (activeStudent.stage) {
        const stageInsts = collegeInsts.filter(inst => !inst.stage || inst.stage === 'ALL' || inst.stage === activeStudent.stage);
        if (stageInsts.length > 0) {
          collegeInsts = stageInsts;
        }
      }

      // 3. Specialty/Department Filter
      if (deptKeywords.length > 0) {
        const matchingInsts = collegeInsts.filter(inst => {
          const instDept = (inst.department || '').toLowerCase();
          return deptKeywords.some(kw => instDept.includes(kw));
        });
        if (matchingInsts.length > 0) {
          collegeInsts = matchingInsts;
        }
      }

      instructorsList = collegeInsts.map(inst => `${inst.title || 'د.'} ${inst.name} (${inst.department || 'مشرف العيادة التعليمية'})`);
    }

    if (instructorsList.length === 0 && activeStudent && erpInstructors && erpInstructors.length > 0) {
      // Fallback: any instructor from the same college
      const anyCollegeInsts = erpInstructors.filter(inst => inst.collegeId === activeStudent.collegeId);
      if (anyCollegeInsts.length > 0) {
        instructorsList = anyCollegeInsts.map(inst => `${inst.title || 'د.'} ${inst.name} (${inst.department || 'مشرف العيادة'})`);
      }
    }

    let htmlOptions = '';
    if (instructorsList.length > 0) {
      htmlOptions = instructorsList.map(name => `<option value="${name}">${name}</option>`).join('');
    } else {
      htmlOptions = '<option value="" disabled selected>-- لم يقم عميد الكلية بإضافة تدريسيين لهذا القسم بعد --</option>';
    }

    if (footerSelect) {
      footerSelect.innerHTML = htmlOptions;
      footerSelect.onchange = () => {
        if (caseSelect) caseSelect.value = footerSelect.value;
      };
    }
    if (caseSelect) {
      caseSelect.innerHTML = htmlOptions;
      caseSelect.onchange = () => {
        if (footerSelect) footerSelect.value = caseSelect.value;
      };
    }
  }

  // Populate Dropdown 1: Main Departments (Clean English)
  function populateDeptDropdown() {
    deptSelect.innerHTML = '<option value="" disabled selected>Select Academic Department</option>';
    DENTAL_DEPARTMENTS.forEach(dept => {
      const option = document.createElement('option');
      option.value = dept.id;
      option.textContent = (dept.nameEn || dept.nameAr || '').trim();
      deptSelect.appendChild(option);
    });
  }

  // Populate Dropdown 2: Case Sheets dynamically based on Dept selection (Clean English)
  function updateSheetDropdown(deptId) {
    sheetSelect.innerHTML = '<option value="" disabled selected>Select Case Sheet</option>';
    
    if (!deptId) {
      sheetSelect.disabled = true;
      openSheetBtn.disabled = true;
      openSheetBtn.classList.add('opacity-50', 'cursor-not-allowed');
      return;
    }

    const dept = DENTAL_DEPARTMENTS.find(d => d.id === deptId);
    if (!dept) return;

    dept.caseSheets.forEach(sheet => {
      const option = document.createElement('option');
      option.value = sheet.id;
      option.textContent = sheet.titleEn || sheet.titleAr;
      sheetSelect.appendChild(option);
    });

    sheetSelect.disabled = false;
    openSheetBtn.disabled = true;
    openSheetBtn.classList.add('opacity-50', 'cursor-not-allowed');
  }

  // Setup Event Listeners
  function setupEventListeners() {
    // Dropdown 1: Department Change
    deptSelect.addEventListener('change', (e) => {
      state.selectedDeptId = e.target.value;
      state.selectedSheetId = '';
      updateSheetDropdown(state.selectedDeptId);

      // Dynamically filter supervisors for the newly selected academic department
      let activeStudent = null;
      let erpInstructors = [];
      try {
        const rawSession = safeSessionStorage.getItem('cosmo_dental_college_session') || safeStorage.getItem('cosmo_dental_college_session');
        if (rawSession) activeStudent = JSON.parse(rawSession);
        const rawDb = safeStorage.getItem('cosmo_dental_college_erp_v3');
        if (rawDb) erpInstructors = JSON.parse(rawDb).instructors || [];
      } catch (err) {}
      populateSupervisorsDropdown(activeStudent, erpInstructors, state.selectedDeptId);
    });

    // Dropdown 2: Case Sheet Change
    sheetSelect.addEventListener('change', (e) => {
      state.selectedSheetId = e.target.value;
      if (state.selectedSheetId) {
        openSheetBtn.disabled = false;
        openSheetBtn.classList.remove('opacity-50', 'cursor-not-allowed');
        openSheetBtn.classList.add('hover:shadow-xl', 'hover:scale-[1.01]');
      } else {
        openSheetBtn.disabled = true;
        openSheetBtn.classList.add('opacity-50', 'cursor-not-allowed');
      }
    });

    // Action Button: Open Digital Case Sheet
    openSheetBtn.addEventListener('click', () => {
      const deptId = state.selectedDeptId || deptSelect.value;
      const sheetId = state.selectedSheetId || sheetSelect.value;
      if (deptId && sheetId) {
        openDigitalCaseSheet(deptId, sheetId);
      } else {
        showToast('يرجى اختيار الفرع الأكاديمي والكيس شيت أولاً', 'warning');
      }
    });

    // Fast Search Handler (with defensive null-guards)
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        const query = e.target.value.trim().toLowerCase();
        state.searchQuery = query;
        handleSearch(query);
      });
    }

    if (searchClearBtn && searchInput) {
      searchClearBtn.addEventListener('click', () => {
        searchInput.value = '';
        state.searchQuery = '';
        if (searchResults) searchResults.classList.add('hidden');
      });
    }

    // Keyboard shortcut Ctrl+K or / for Search
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        if (searchInput) {
          e.preventDefault();
          searchInput.focus();
        }
      } else if (e.key === 'Escape') {
        if (searchResults) searchResults.classList.add('hidden');
        closeCaseModal();
      }
    });

    // Click outside search to close
    document.addEventListener('click', (e) => {
      if (searchInput && searchResults && !searchInput.contains(e.target) && !searchResults.contains(e.target)) {
        searchResults.classList.add('hidden');
      }
    });

    // Modal Close
    modalCloseBtn.addEventListener('click', closeCaseModal);
    modalCancelBtn.addEventListener('click', closeCaseModal);

    // Modal Actions
    saveDraftBtn.addEventListener('click', saveCurrentCaseDraft);
    printCaseBtn.addEventListener('click', () => {
      if (state.currentOpenSheet && (state.currentOpenSheet.sheet.id === 'omfs-ext-01' || state.currentOpenSheet.dept.id === 'omfs')) {
        window.open('oral-surgery-complete.html', '_blank');
      } else {
        window.print();
      }
    });
    submitSupervisorBtn.addEventListener('click', submitCaseToSupervisor);

    // Realtime Evaluation Score Calculation for Al-Qabas 10-Mark Table
    for (let i = 1; i <= 6; i++) {
      const evalMarkElem = document.getElementById(`eval-mark-${i}`);
      if (evalMarkElem) {
        evalMarkElem.addEventListener('change', calculateTotalScore);
      }
    }

    // 2-Way Sync: Target Tooth Select Dropdown
    const p2TargetToothSelect = document.getElementById('p2-target-tooth');
    if (p2TargetToothSelect) {
      p2TargetToothSelect.addEventListener('change', () => {
        selectOdontogramTooth(p2TargetToothSelect.value);
      });
    }

    // Differential Diagnosis Dropdown Quick Selection
    const p2DiffDrop = document.getElementById('p2-diff-dropdown');
    const p2DiffTxt = document.getElementById('p2-diff-text');
    if (p2DiffDrop && p2DiffTxt) {
      p2DiffDrop.addEventListener('change', () => {
        if (p2DiffDrop.value) p2DiffTxt.value = p2DiffDrop.value;
      });
    }

    // Definitive Diagnosis Dropdown Quick Selection
    const p2DiagDrop = document.getElementById('p2-diag-dropdown');
    const p2DiagTxt = document.getElementById('p2-diag-text');
    if (p2DiagDrop && p2DiagTxt) {
      p2DiagDrop.addEventListener('change', () => {
        if (p2DiagDrop.value) p2DiagTxt.value = p2DiagDrop.value;
      });
    }

    // Intelligent Clinical Decision Support Button
    const btnSuggestDiag = document.getElementById('btn-suggest-diagnosis');
    if (btnSuggestDiag) {
      btnSuggestDiag.addEventListener('click', () => {
        suggestDifferentialDiagnosis();
        showToast('تم تحديث التشخيص التفريقي والاستدلال السريري بذكاء!', 'success');
      });
    }

    // Auto-update differential diagnosis on clinical input changes
    const clinicalInputs = [
      'p2-tooth-condition', 'p2-inspection', 'p2-ttp', 'p2-ttp-vert', 'p2-ttp-horiz',
      'p2-palpation', 'p2-mobility', 'p2-vitality', 'p2-vitality-thermal', 'p2-rad-findings',
      'p2-target-tooth', 'p2-rad-type', 'p2-occlusion'
    ];
    clinicalInputs.forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('change', () => suggestDifferentialDiagnosis());
      }
    });

    // Treatment Plan Dropdown Sync with Checkboxes
    const tpSelect = document.getElementById('p2-treatment-plan');
    if (tpSelect) {
      tpSelect.addEventListener('change', () => {
        const val = tpSelect.value;
        const simple = document.getElementById('p2-tp-simple');
        const surgical = document.getElementById('p2-tp-surgical');
        const drainage = document.getElementById('p2-tp-drainage');
        const operculectomy = document.getElementById('p2-tp-operculectomy');
        const referral = document.getElementById('p2-tp-referral');
        if (simple) simple.checked = (val === 'Simple Extraction');
        if (surgical) surgical.checked = (val === 'Surgical Extraction');
        if (drainage) drainage.checked = (val === 'Incision & Drainage');
        if (operculectomy) operculectomy.checked = (val === 'Operculectomy');
        if (referral) referral.checked = (val === 'Referral / Endodontics');
      });
    }

    // Odontogram Condition Picker Listeners (Supports both Al-Qabas and standard views)
    const conditionButtons = document.querySelectorAll('[data-tooth-condition], [data-p2-condition]');
    conditionButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        const condition = btn.dataset.toothCondition || btn.dataset.p2Condition;
        applyConditionToActiveTooth(condition);
      });
    });

    // Supabase Synchronization UI Setup
    setupSupabaseUI();
  }

  // Calculate Total Clinical Evaluation Score for Al-Qabas Page 2
  function calculateTotalScore() {
    let sum = 0;
    let found = false;
    for (let i = 1; i <= 6; i++) {
      const el = document.getElementById(`eval-mark-${i}`);
      if (el) {
        sum += parseFloat(el.value || '0');
        found = true;
      }
    }
    const display = document.getElementById('eval-total-display');
    if (display) {
      display.textContent = `${sum.toFixed(1)} / 10`;
    }
    return found ? parseFloat(sum.toFixed(1)) : null;
  }


  // Setup Supabase Cloud Sync UI & Event Handlers
  function setupSupabaseUI() {
    const sbBtn = document.getElementById('supabase-status-btn');
    const sbModal = document.getElementById('supabase-config-modal');
    const sbClose = document.getElementById('sb-modal-close');
    const sbDone = document.getElementById('sb-modal-done-btn');
    const sbTestSave = document.getElementById('sb-test-save-btn');
    const sbDisconnect = document.getElementById('sb-disconnect-btn');
    const sbCopySql = document.getElementById('sb-copy-sql-btn');
    const sbUrlInput = document.getElementById('sb-input-url');
    const sbKeyInput = document.getElementById('sb-input-key');

    const updateStatusPill = () => {
      const dot = document.getElementById('supabase-status-dot');
      const txt = document.getElementById('supabase-status-text');
      const dialogDot = document.getElementById('sb-dialog-status-dot');
      const dialogTxt = document.getElementById('sb-dialog-status-text');
      const disconnectBtn = document.getElementById('sb-disconnect-btn');

      const isConfigured = window.EDentalSupabase && window.EDentalSupabase.isConfigured();
      if (isConfigured) {
        if (dot) {
          dot.className = 'w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse';
        }
        if (txt) txt.textContent = 'سوبابيس: متصل 🟢';
        if (dialogDot) dialogDot.className = 'w-3 h-3 rounded-full bg-emerald-500';
        if (dialogTxt) dialogTxt.textContent = 'الحالة الحالية: متصل بسحابة سوبابيس (مزامنة فورية) 🟢';
        if (disconnectBtn) disconnectBtn.classList.remove('hidden');
      } else {
        if (dot) {
          dot.className = 'w-2.5 h-2.5 rounded-full bg-slate-400';
        }
        if (txt) txt.textContent = 'سوبابيس: أوفلاين ⚙️';
        if (dialogDot) dialogDot.className = 'w-3 h-3 rounded-full bg-slate-400';
        if (dialogTxt) dialogTxt.textContent = 'الحالة الحالية: غير متصل (يعمل محلياً فقط)';
        if (disconnectBtn) disconnectBtn.classList.add('hidden');
      }
    };

    updateStatusPill();

    if (sbBtn && sbModal) {
      sbBtn.addEventListener('click', () => {
        if (window.EDentalSupabase) {
          const creds = window.EDentalSupabase.getCredentials();
          if (sbUrlInput) sbUrlInput.value = creds.url;
          if (sbKeyInput) sbKeyInput.value = creds.key;
        }
        sbModal.classList.remove('hidden');
        sbModal.style.display = 'block';
        updateStatusPill();
        initIcons();
      });
    }

    const closeSbModal = () => {
      if (sbModal) {
        sbModal.classList.add('hidden');
        sbModal.style.display = '';
      }
    };

    if (sbClose) sbClose.addEventListener('click', closeSbModal);
    if (sbDone) sbDone.addEventListener('click', closeSbModal);

    if (sbTestSave) {
      sbTestSave.addEventListener('click', async () => {
        const url = (sbUrlInput ? sbUrlInput.value.trim() : '');
        const key = (sbKeyInput ? sbKeyInput.value.trim() : '');

        if (!url || !key) {
          showToast('يرجى إدخال رابط المشروع (Project URL) والمفتاح العام (Anon Key)', 'warning');
          return;
        }

        sbTestSave.disabled = true;
        sbTestSave.innerHTML = '<span class="animate-spin inline-block mr-2">⏳</span> جاري فحص الاتصال...';

        try {
          const res = await window.EDentalSupabase.testConnection(url, key);
          if (res.success) {
            window.EDentalSupabase.saveCredentials(url, key);
            updateStatusPill();
            showToast(res.message, res.needsSchema ? 'warning' : 'success');
            setTimeout(closeSbModal, 1500);
          } else {
            showToast(res.message, 'error');
          }
        } catch (err) {
          showToast('خطأ أثناء الفحص: ' + err.message, 'error');
        } finally {
          sbTestSave.disabled = false;
          sbTestSave.innerHTML = '<i data-lucide="plug-zap" class="w-4 h-4"></i><span>فحص وحفظ الاتصال السحابي</span>';
          initIcons();
        }
      });
    }

    if (sbDisconnect) {
      sbDisconnect.addEventListener('click', () => {
        if (window.EDentalSupabase) {
          window.EDentalSupabase.disconnect();
          if (sbUrlInput) sbUrlInput.value = '';
          if (sbKeyInput) sbKeyInput.value = '';
          updateStatusPill();
          showToast('تم فصل الاتصال بسوبابيس والعودة للوضع المحلي (أوفلاين)', 'info');
        }
      });
    }

    if (sbCopySql) {
      sbCopySql.addEventListener('click', () => {
        if (window.EDentalSupabase && navigator.clipboard) {
          navigator.clipboard.writeText(window.EDentalSupabase.SQL_SCHEMA).then(() => {
            showToast('تم نسخ كود SQL بنجاح! الصقه في Supabase SQL Editor واضغط Run', 'success');
          }).catch(() => {
            showToast('يرجى نسخ الكود يدوياً من الشرح أدناه', 'warning');
          });
        }
      });
    }
  }

  // Search Logic
  function handleSearch(query) {
    if (!query || query.length < 2) {
      searchResults.classList.add('hidden');
      return;
    }

    const matches = [];

    DENTAL_DEPARTMENTS.forEach(dept => {
      dept.caseSheets.forEach(sheet => {
        const inTitleAr = sheet.titleAr.toLowerCase().includes(query);
        const inTitleEn = sheet.titleEn.toLowerCase().includes(query);
        const inCode = sheet.code.toLowerCase().includes(query);
        const inKeywords = sheet.keywords.some(k => k.toLowerCase().includes(query));
        const inDeptAr = dept.nameAr.toLowerCase().includes(query);

        if (inTitleAr || inTitleEn || inCode || inKeywords || inDeptAr) {
          matches.push({ sheet, dept });
        }
      });
    });

    if (matches.length === 0) {
      searchResultsList.innerHTML = `
        <div class="p-6 text-center text-slate-500 text-xs">
          <i data-lucide="search-x" class="w-8 h-8 mx-auto text-slate-400 mb-2"></i>
          لا توجد شعبة مطابقة للبحث "<strong>${query}</strong>"
        </div>
      `;
    } else {
      searchResultsList.innerHTML = matches.map(({ sheet, dept }) => `
        <div class="p-3 hover:bg-slate-50 transition-colors border-b border-slate-100 last:border-b-0 flex items-center justify-between gap-3 cursor-pointer group" data-open-sheet data-dept-id="${dept.id}" data-sheet-id="${sheet.id}">
          <div class="flex items-center gap-2.5">
            <div class="w-8 h-8 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center font-bold text-xs font-latin">
              ${sheet.code.split('-')[0]}
            </div>
            <div>
              <div class="flex items-center gap-1.5">
                <span class="text-xs font-bold text-slate-900 group-hover:text-sky-600 transition-colors">${sheet.titleAr}</span>
                <span class="text-[10px] px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 font-latin font-medium">${sheet.code}</span>
              </div>
              <p class="text-[11px] text-slate-500">${dept.nameAr} • <span class="font-latin">${sheet.titleEn}</span></p>
            </div>
          </div>
          <button class="px-2.5 py-1 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-xs font-bold shrink-0 flex items-center gap-1">
            <span>فتح</span>
            <i data-lucide="external-link" class="w-3 h-3"></i>
          </button>
        </div>
      `).join('');

      // Add click listeners to search items
      searchResultsList.querySelectorAll('[data-open-sheet]').forEach(item => {
        item.addEventListener('click', () => {
          const deptId = item.dataset.deptId;
          const sheetId = item.dataset.sheetId;
          searchResults.classList.add('hidden');
          searchInput.value = '';
          openDigitalCaseSheet(deptId, sheetId);
        });
      });
    }

    searchResults.classList.remove('hidden');
    initIcons();
  }

  // Open Digital Case Sheet Modal
  function openDigitalCaseSheet(deptId, sheetId) {
    try {
      const dept = DENTAL_DEPARTMENTS.find(d => d.id === deptId);
      if (!dept) {
        showToast('تعذر العثور على الفرع الأكاديمي المحدد', 'error');
        return;
      }
      const sheet = dept.caseSheets.find(s => s.id === sheetId);
      if (!sheet) {
        showToast('تعذر العثور على الكيس شيت المحدد', 'error');
        return;
      }

      state.currentOpenSheet = { dept, sheet };
      state.activeOdontogramTooth = null;
      state.odontogramData = {};

      // Generate random Case ID for simulation
      const caseId = `CS-2026-${Math.floor(1000 + Math.random() * 9000)}`;

      const setElemText = (id, text) => {
        const el = document.getElementById(id);
        if (el) el.textContent = text;
      };
      const setElemVal = (id, val) => {
        const el = document.getElementById(id);
        if (el) el.value = val;
      };

      // Compute real sequential Case Sheet # for this student
      let studentCaseCount = 0;
      try {
        const erpSessRaw = sessionStorage.getItem('cosmo_dental_college_session') || localStorage.getItem('cosmo_dental_college_session');
        const erpSess = erpSessRaw ? JSON.parse(erpSessRaw) : null;
        const erpDbRaw = localStorage.getItem('cosmo_dental_college_erp_v3');
        const erpDb = erpDbRaw ? JSON.parse(erpDbRaw) : null;
        if (erpSess && erpDb && Array.isArray(erpDb.cases)) {
          studentCaseCount = erpDb.cases.filter(c => c.studentId === erpSess.id).length;
        } else if (Array.isArray(state.savedCases)) {
          studentCaseCount = state.savedCases.length;
        }
        if (erpSess && erpSess.group) {
          setElemVal('p2-group', erpSess.group);
        }
      } catch (e) {}
      const realCaseNumber = studentCaseCount + 1;
      const caseNumLabel = `Case Sheet #${realCaseNumber}`;

      // Populate Modal Header (Clean English-only for OMFS)
      if (sheetId === 'omfs-ext-01') {
        setElemText('modal-sheet-title', 'Oral and Maxillofacial Surgery Department');
        const enSub = document.getElementById('modal-sheet-en');
        if (enSub) enSub.classList.add('hidden');
      } else {
        setElemText('modal-sheet-title', dept.nameEn || sheet.titleEn || sheet.titleAr);
        const enSub = document.getElementById('modal-sheet-en');
        if (enSub) {
          enSub.textContent = sheet.titleEn || '';
          enSub.classList.remove('hidden');
        }
      }
      setElemText('modal-sheet-code', sheet.code);
      setElemText('modal-case-id', caseId);
      setElemText('modal-req-badge', caseNumLabel);
      setElemText('aq-case-number-display', caseNumLabel);
      setElemVal('aq-date', new Date().toLocaleDateString('en-GB'));
      setElemVal('p2-date', new Date().toLocaleDateString('en-GB'));
      setElemText('p2-sig-date', new Date().toLocaleDateString('en-GB'));

      // Sync real logged-in Student Name & actual selected Supervisor Name into signature block
      try {
        const erpSessRaw2 = sessionStorage.getItem('cosmo_dental_college_session') || localStorage.getItem('cosmo_dental_college_session');
        const erpSess2 = erpSessRaw2 ? JSON.parse(erpSessRaw2) : null;
        if (erpSess2 && erpSess2.name) {
          setElemVal('p2-student-name', erpSess2.name);
        }
        const syncSupervisorSig = () => {
          const sel = document.getElementById('footer-instructor-select');
          if (!sel) return;
          const opt = sel.options[sel.selectedIndex];
          const label = opt ? opt.textContent.trim() : '';
          setElemVal('p2-supervisor-name', label);
        };
        syncSupervisorSig();
        const footerSel = document.getElementById('footer-instructor-select');
        if (footerSel && !footerSel.dataset.sigBound) {
          footerSel.dataset.sigBound = '1';
          footerSel.addEventListener('change', syncSupervisorSig);
        }
      } catch (e) {}

      // Reset admission fields with intelligent defaults
      setElemVal('patient-name', '');
      setElemVal('patient-age', '24');
      setElemVal('patient-gender', 'male');
      setElemVal('patient-phone', '0770XXXXXXX');
      setElemVal('patient-cc', 'ألم متقطع في الفك السفلي يزداد مع المشروبات الباردة والساخنة');

      // If Periodontics & Scaling (4th Year BDS) selected, open dedicated case sheet
      if (sheetId === 'perio-surg-02') {
        const opened = window.open('periodontics-page4.html', '_blank');
        if (!opened) {
          window.location.href = 'periodontics-page4.html';
        }
        showToast('تم فتح طبلة عيادة أمراض وجراحة اللثة لطلاب المرحلة الرابعة (4th Year BDS) 🌿', 'success');
        return;
      }

      // Switch view based on sheetId / department
      const alqabasView = document.getElementById('modal-alqabas-view');
      const standardView = document.getElementById('modal-standard-view');
      if (sheetId === 'omfs-ext-01') {
        if (alqabasView) alqabasView.classList.remove('hidden');
        if (standardView) standardView.classList.add('hidden');
        calculateTotalScore();
      } else {
        if (alqabasView) alqabasView.classList.add('hidden');
        if (standardView) standardView.classList.remove('hidden');
      }

      // Render Department-specific Clinical Focus
      renderDepartmentClinicalFocus(sheet);

      // Render Interactive Odontogram
      renderOdontogram();

      // Default to Tooth #46 for Al-Qabas Oral Surgery
      if (sheetId === 'omfs-ext-01') {
        selectOdontogramTooth('46');
        suggestDifferentialDiagnosis();
      }

      // Show Modal
      if (caseModal) {
        caseModal.classList.remove('hidden');
        caseModal.style.display = 'block';
      }
      document.body.classList.add('overflow-hidden');
      initIcons();
      setupHpiPainController();

      showToast(`تم فتح الطبلة السريرية: ${sheet.titleAr}`, 'info');
    } catch (err) {
      console.error('Error opening case sheet modal:', err);
      showToast('حدث خطأ أثناء فتح الطبلة السريرية: ' + err.message, 'error');
    }
  }

  // Render Department-Specific Clinical Focus
  function renderDepartmentClinicalFocus(sheet) {
    const container = document.getElementById('clinical-focus-container');
    if (!container) return;

    container.innerHTML = `
      <div class="mb-3">
        <h4 class="text-sm font-bold text-slate-800 flex items-center gap-2">
          <i data-lucide="check-square" class="w-4 h-4 text-sky-600"></i>
          بنود الفحص السريري المعتمدة لـ (${sheet.titleAr}):
        </h4>
        <p class="text-xs text-slate-500 font-latin mt-0.5">Clinical Examination & Department Protocols</p>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
        ${sheet.clinicalFocus.map((focusItem, idx) => `
          <div class="p-3 bg-slate-50 rounded-xl border border-slate-200/80 flex items-start gap-3">
            <input type="checkbox" id="focus-check-${idx}" class="mt-1 w-4 h-4 text-sky-600 rounded border-slate-300 focus:ring-sky-500" checked>
            <label for="focus-check-${idx}" class="text-xs font-semibold text-slate-800 cursor-pointer">
              <span class="font-latin block text-slate-900">${focusItem}</span>
              <span class="text-[11px] text-slate-500">تم الفحص والتوثيق وفق المعايير السريرية للفرع</span>
            </label>
          </div>
        `).join('')}
      </div>
    `;
  }

  // Helper: Anatomical tooth label
  function getToothDisplayName(tNum) {
    const names = {
      '18': 'Tooth #18 (Upper Right 3rd Molar / Wisdom)',
      '17': 'Tooth #17 (Upper Right 2nd Molar)',
      '16': 'Tooth #16 (Upper Right 1st Molar)',
      '15': 'Tooth #15 (Upper Right 2nd Premolar)',
      '14': 'Tooth #14 (Upper Right 1st Premolar)',
      '13': 'Tooth #13 (Upper Right Canine)',
      '12': 'Tooth #12 (Upper Right Lateral Incisor)',
      '11': 'Tooth #11 (Upper Right Central Incisor)',
      '21': 'Tooth #21 (Upper Left Central Incisor)',
      '22': 'Tooth #22 (Upper Left Lateral Incisor)',
      '23': 'Tooth #23 (Upper Left Canine)',
      '24': 'Tooth #24 (Upper Left 1st Premolar)',
      '25': 'Tooth #25 (Upper Left 2nd Premolar)',
      '26': 'Tooth #26 (Upper Left 1st Molar)',
      '27': 'Tooth #27 (Upper Left 2nd Molar)',
      '28': 'Tooth #28 (Upper Left 3rd Molar / Wisdom)',
      '48': 'Tooth #48 (Lower Right 3rd Molar / Wisdom)',
      '47': 'Tooth #47 (Lower Right 2nd Molar)',
      '46': 'Tooth #46 (Lower Right 1st Molar)',
      '45': 'Tooth #45 (Lower Right 2nd Premolar)',
      '44': 'Tooth #44 (Lower Right 1st Premolar)',
      '43': 'Tooth #43 (Lower Right Canine)',
      '42': 'Tooth #42 (Lower Right Lateral Incisor)',
      '41': 'Tooth #41 (Lower Right Central Incisor)',
      '31': 'Tooth #31 (Lower Left Central Incisor)',
      '32': 'Tooth #32 (Lower Left Lateral Incisor)',
      '33': 'Tooth #33 (Lower Left Canine)',
      '34': 'Tooth #34 (Lower Left 1st Premolar)',
      '35': 'Tooth #35 (Lower Left 2nd Premolar)',
      '36': 'Tooth #36 (Lower Left 1st Molar)',
      '37': 'Tooth #37 (Lower Left 2nd Molar)',
      '38': 'Tooth #38 (Lower Left 3rd Molar / Wisdom)'
    };
    return names[tNum] || `Tooth #${tNum}`;
  }

  // Render FDI 2-Digit Odontogram (Supports Al-Qabas sheet and standard sheet)
  function renderOdontogram() {
    const upperRight = [18, 17, 16, 15, 14, 13, 12, 11];
    const upperLeft = [21, 22, 23, 24, 25, 26, 27, 28];
    const lowerRight = [48, 47, 46, 45, 44, 43, 42, 41];
    const lowerLeft = [31, 32, 33, 34, 35, 36, 37, 38];

    const renderQuadrant = (container, teeth) => {
      if (!container) return;
      container.innerHTML = teeth.map(tNum => `
        <div class="tooth-box group" data-tooth-num="${tNum}" title="سن رقم ${tNum}">
          <span class="text-[10px] font-bold text-slate-600 font-latin">${tNum}</span>
          <svg class="w-6 h-6 tooth-crown" viewBox="0 0 24 24" fill="#ffffff" stroke="#64748b" stroke-width="1.5">
            <path d="M7 2h10c2 0 3 1.5 3 3.5 0 2-1 4.5-2 9.5-1 4.5-3 7-6 7s-5-2.5-6-7C5 10 4 5.5 4 3.5 4 1.5 5 2 7 2z"/>
          </svg>
          <span class="text-[8px] tooth-status-lbl text-slate-400 font-latin">Sound</span>
        </div>
      `).join('');
    };

    // Render into Al-Qabas container
    renderQuadrant(document.getElementById('p2-odont-ur'), upperRight);
    renderQuadrant(document.getElementById('p2-odont-ul'), upperLeft);
    renderQuadrant(document.getElementById('p2-odont-lr'), lowerRight);
    renderQuadrant(document.getElementById('p2-odont-ll'), lowerLeft);

    // Render into Standard container
    renderQuadrant(document.getElementById('odont-ur'), upperRight);
    renderQuadrant(document.getElementById('odont-ul'), upperLeft);
    renderQuadrant(document.getElementById('odont-lr'), lowerRight);
    renderQuadrant(document.getElementById('odont-ll'), lowerLeft);

    // Add Tooth Click Listeners to all rendered tooth boxes
    const allToothBoxes = document.querySelectorAll('.tooth-box');
    allToothBoxes.forEach(box => {
      box.addEventListener('click', () => {
        const tNum = box.dataset.toothNum;
        selectOdontogramTooth(tNum);
      });
    });
  }

  // 2-Way Selection: Select a tooth and synchronize with Target Tooth dropdown
  function selectOdontogramTooth(tNum) {
    if (!tNum) return;
    state.activeOdontogramTooth = tNum;

    // Highlight active tooth across all odontograms
    document.querySelectorAll('.tooth-box').forEach(b => {
      if (b.dataset.toothNum === tNum) {
        b.classList.add('selected');
      } else {
        b.classList.remove('selected');
      }
    });

    // Update active tooth labels
    const displayName = getToothDisplayName(tNum);
    const p2ActiveDisplay = document.getElementById('p2-active-tooth-display');
    if (p2ActiveDisplay) {
      p2ActiveDisplay.textContent = displayName;
    }
    const activeToothDisplay = document.getElementById('active-tooth-display');
    if (activeToothDisplay) {
      activeToothDisplay.textContent = `السن المحدد: #${tNum}`;
    }

    // Update Target Tooth select if needed
    const p2TargetTooth = document.getElementById('p2-target-tooth');
    if (p2TargetTooth && p2TargetTooth.value !== tNum) {
      p2TargetTooth.value = tNum;
    }

    // Auto-suggest differential diagnosis for the newly selected tooth
    suggestDifferentialDiagnosis();
  }

  // Apply Condition to Currently Selected Tooth
  function applyConditionToActiveTooth(condition) {
    if (!state.activeOdontogramTooth) {
      showToast('يرجى النقر على رقم السن في المخطط أولاً لتحديده', 'warning');
      return;
    }

    const toothBoxes = document.querySelectorAll(`.tooth-box[data-tooth-num="${state.activeOdontogramTooth}"]`);
    if (!toothBoxes.length) return;

    const conditionNames = {
      'sound': 'Sound',
      'caries': 'Caries',
      'filled': 'Filled',
      'endo': 'Endo',
      'missing': 'Missing',
      'crowned': 'Crown'
    };

    toothBoxes.forEach(toothBox => {
      toothBox.setAttribute('data-condition', condition);
      const statusLbl = toothBox.querySelector('.tooth-status-lbl');
      if (statusLbl) statusLbl.textContent = conditionNames[condition] || 'Sound';
    });

    state.odontogramData[state.activeOdontogramTooth] = condition;

    // Smart sync with Tooth Condition dropdown
    const toothConditionSelect = document.getElementById('p2-tooth-condition');
    if (toothConditionSelect) {
      if (condition === 'caries') {
        toothConditionSelect.value = 'Carious / Broken Crown';
      } else if (condition === 'sound') {
        toothConditionSelect.value = 'Crown Intact';
      } else if (condition === 'missing') {
        toothConditionSelect.value = 'Retained Root';
      } else if (condition === 'endo') {
        toothConditionSelect.value = 'Carious / Broken Crown';
      }
      suggestDifferentialDiagnosis();
    }

    showToast(`تم تعيين حالة السن #${state.activeOdontogramTooth}: ${conditionNames[condition]}`, 'success');
  }

  // Intelligent Clinical Decision Support: Suggest Differential Diagnosis based on findings
  function suggestDifferentialDiagnosis() {
    const tooth = document.getElementById('p2-target-tooth')?.value || '46';
    const condition = document.getElementById('p2-tooth-condition')?.value || '';
    const inspection = document.getElementById('p2-inspection')?.value || '';
    const ttp = document.getElementById('p2-ttp')?.value || '';
    const ttpVert = document.getElementById('p2-ttp-vert')?.value || '';
    const ttpHoriz = document.getElementById('p2-ttp-horiz')?.value || '';
    const palpation = document.getElementById('p2-palpation')?.value || '';
    const mobility = document.getElementById('p2-mobility')?.value || '';
    const vitality = document.getElementById('p2-vitality')?.value || document.getElementById('p2-vitality-thermal')?.value || '';
    const rad = document.getElementById('p2-rad-findings')?.value || '';

    let diffOptions = [];
    let definitiveDiag = '';
    let rationale = '';
    let suggestedTreatments = { simple: true, surgical: false, drainage: false, operculectomy: false, referral: false, plan: 'Simple Extraction' };

    // Clinical Logic Rules
    const isWisdom = ['18', '28', '38', '48'].includes(tooth);
    const hasOperculum = inspection.includes('Operculum') || inspection.includes('Food Impaction') || condition.includes('Impacted');
    const isNecrotic = vitality.includes('Necrotic') || vitality.includes('Non-vital') || vitality.includes('No Response');
    const isHypersensitive = vitality.includes('Hypersensitive');
    const hasAbscess = palpation.includes('Fluctuant') || palpation.includes('Tender') || palpation.includes('Swelling');
    const isRetainedRoot = condition.includes('Retained Root');
    const isFractured = condition.includes('Fracture') || inspection.includes('Crown Fracture');
    const isGrade3Mob = mobility.includes('Grade III');
    const isAnkylosed = rad.includes('Ankylosis');
    const hasDilaceration = rad.includes('Dilaceration');

    if (isAnkylosed) {
      diffOptions = [
        'Ankylosed Tooth with Loss of Periodontal Space vs Severe Hypercementosis',
        'Failed Surgical Eruption / Bony Impaction with Ankylosis vs Dense Alveolar Sclerosis'
      ];
      definitiveDiag = 'Ankylosed Tooth / Failed Eruption';
      rationale = 'غياب مسافة الرباط السني والتحام الملاط بالعظم السنخي شعاعياً؛ يستدعي قلعاً جراحياً مع تجزئة عظمية وسنية.';
      suggestedTreatments = { simple: false, surgical: true, drainage: false, operculectomy: false, referral: false, plan: 'Surgical Extraction' };
    } else if (isWisdom && (hasOperculum || tooth === '48' || tooth === '38')) {
      diffOptions = [
        'Pericoronitis of Partially Erupted 3rd Molar vs Deep Distal Caries of Adjacent 2nd Molar',
        'Acute Pericoronitis with Trismus vs Masticatory Space Infection / Cellulitis',
        'Pericoronal Abscess vs Temporomandibular Joint Disorder (TMD) Myofascial Pain'
      ];
      definitiveDiag = 'Pericoronitis of Impacted Mandibular 3rd Molar';
      rationale = `سن عقل سفلي (#${tooth}) مع قلنسوة لثوية ملتهبة (Operculum) وانحشار طعام يسبب ألماً موضعياً وتشنجاً فكياً.`;
      suggestedTreatments = { simple: false, surgical: true, drainage: false, operculectomy: true, referral: false, plan: 'Surgical Extraction' };
    } else if (isRetainedRoot) {
      diffOptions = [
        'Retained Root with Chronic Periapical Pathology vs Residual Radicular Cyst',
        'Retained Subgingival Root Fragment vs Chronic Sclerosing Osteitis',
        'Non-restorable Carious Root with Chronic Periodontitis vs Chronic Alveolar Fistula'
      ];
      definitiveDiag = 'Retained Root with Chronic Periapical Pathology';
      rationale = 'جذر سني متبقي تحت اللثة مع نخر تاجي متهدم بالكامل وشفافية شعاعية ذروية مزمنة.';
      suggestedTreatments = { simple: true, surgical: true, drainage: false, operculectomy: false, referral: false, plan: 'Simple Extraction' };
    } else if (isFractured) {
      diffOptions = [
        'Unrestorable Crown-Root Fracture vs Vertical Root Fracture (VRF)',
        'Traumatic Oblique Split Fracture extending Subgingivally vs Deep Class V Breakdown'
      ];
      definitiveDiag = 'Unrestorable Crown-Root Fracture';
      rationale = 'كسر تاجي جذري ممتد عميقاً تحت الحافة السنخية يستحيل عزله أو ترميمه تعويضياً.';
      suggestedTreatments = { simple: false, surgical: true, drainage: false, operculectomy: false, referral: false, plan: 'Surgical Extraction' };
    } else if (isGrade3Mob) {
      diffOptions = [
        'Severe Periodontal Breakdown (Grade III Mobility) vs Combined Endo-Perio Lesion',
        'Terminal Periodontitis with Secondary Occlusal Trauma vs Deep Marginal Bone Resorption'
      ];
      definitiveDiag = 'Severe Periodontal Breakdown (Grade III Mobility)';
      rationale = 'تخلخل سني شديد من الدرجة الثالثة (أفقي وعمودي) مع امتصاص عظمي سنخي متقدم وفقدان الدعم السنخي.';
      suggestedTreatments = { simple: true, surgical: false, drainage: false, operculectomy: false, referral: false, plan: 'Simple Extraction' };
    } else if (hasAbscess && isNecrotic) {
      diffOptions = [
        'Acute Dentoalveolar Abscess with Vestibular Cellulitis vs Phoenix Abscess',
        'Infected Radicular Cyst with Acute Exacerbation vs Periodontal Abscess',
        'Acute Periapical Abscess with Subperiosteal Swelling vs Osteomyelitis'
      ];
      definitiveDiag = 'Acute Dentoalveolar Abscess';
      rationale = 'تموت اللب السني مع تورم دهليزي قيحي متموج وألم شديد عند جس الذروة مع إيجابية الفحص الارتجاجي.';
      suggestedTreatments = { simple: true, surgical: false, drainage: true, operculectomy: false, referral: false, plan: 'Incision & Drainage' };
    } else if (isHypersensitive) {
      diffOptions = [
        'Irreversible Pulpitis with Partial Necrosis vs Symptomatic Reversible Pulpitis',
        'Cracked Tooth Syndrome vs Deep Dentinal Caries with Pulpal Hyperemia'
      ];
      definitiveDiag = 'Irreversible Pulpitis with Partial Necrosis';
      rationale = 'استجابة حرارية حادة وممتدة بعد زوال المحفز ناتجة عن نخر عميق ممتد للحجرة اللبية.';
      suggestedTreatments = { simple: false, surgical: false, drainage: false, operculectomy: false, referral: true, plan: 'Referral / Endodontics' };
    } else {
      diffOptions = [
        'Chronic Apical Periodontitis with Periapical Granuloma vs Periapical Radicular Cyst',
        'Non-vital Tooth with Chronic Periapical Rarefying Osteitis vs Periapical Scar Tissue',
        'Chronic Dentoalveolar Abscess with Draining Sinus vs Cementoma (Early Osteolytic Stage)'
      ];
      definitiveDiag = 'Chronic Apical Periodontitis with Periapical Granuloma';
      rationale = 'لب سني متموت تماماً مع شفافية شعاعية ذروية مستديرة وإيجابية الطرق السني بدون تورم حاد.';
      suggestedTreatments = { simple: true, surgical: false, drainage: false, operculectomy: false, referral: false, plan: 'Simple Extraction' };
    }

    // Populate Differential Diagnosis Dropdown and Text
    const diffDrop = document.getElementById('p2-diff-dropdown');
    const diffText = document.getElementById('p2-diff-text');
    const diffRationale = document.getElementById('p2-diff-rationale');
    const diagDrop = document.getElementById('p2-diag-dropdown');
    const diagText = document.getElementById('p2-diag-text');

    if (diffDrop) {
      diffDrop.innerHTML = diffOptions.map((opt, i) => `<option value="${opt}" ${i===0?'selected':''}>${opt}</option>`).join('');
    }
    if (diffText && diffOptions.length > 0) {
      diffText.value = diffOptions[0];
    }
    if (diffRationale) {
      diffRationale.textContent = rationale;
    }

    // Pre-select matching Definitive Diagnosis
    if (diagDrop) {
      let found = false;
      for (let i = 0; i < diagDrop.options.length; i++) {
        if (diagDrop.options[i].value === definitiveDiag) {
          diagDrop.selectedIndex = i;
          found = true;
          break;
        }
      }
      if (!found) {
        const newOpt = new Option(definitiveDiag, definitiveDiag, true, true);
        diagDrop.add(newOpt);
      }
    }
    if (diagText) {
      diagText.value = definitiveDiag;
    }

    // Auto-update Treatment Plan Dropdown & Checkboxes
    const tpDropdown = document.getElementById('p2-treatment-plan');
    if (tpDropdown && suggestedTreatments.plan) {
      tpDropdown.value = suggestedTreatments.plan;
    }
    if (document.getElementById('p2-tp-simple')) document.getElementById('p2-tp-simple').checked = suggestedTreatments.simple;
    if (document.getElementById('p2-tp-surgical')) document.getElementById('p2-tp-surgical').checked = suggestedTreatments.surgical;
    if (document.getElementById('p2-tp-drainage')) document.getElementById('p2-tp-drainage').checked = suggestedTreatments.drainage;
    if (document.getElementById('p2-tp-operculectomy')) document.getElementById('p2-tp-operculectomy').checked = suggestedTreatments.operculectomy;
    if (document.getElementById('p2-tp-referral')) document.getElementById('p2-tp-referral').checked = suggestedTreatments.referral;
  }

  // Close Modal
  function closeCaseModal() {
    caseModal.classList.add('hidden');
    document.body.classList.remove('overflow-hidden');
  }

  // Save Draft to LocalStorage and Sync with Supabase Cloud
  async function saveCurrentCaseDraft() {
    if (!state.currentOpenSheet) return;

    const modalCaseId = document.getElementById('modal-case-id');
    const caseIdText = modalCaseId ? modalCaseId.textContent : `CS-${Date.now()}`;
    const isAlqabas = (state.currentOpenSheet.sheet.id === 'omfs-ext-01' || state.currentOpenSheet.dept.id === 'omfs');

    let patientName = '';
    let patientAge = '25';
    let patientSex = 'M';
    let patientPhone = '';
    let chiefComplaint = '';
    let chiefComplaintNotes = '';
    let hpiData = {};
    let pastDentalHistory = {};
    let medicalHistory = {};
    let currentMedications = {};
    let bloodPressure = {};
    let familyHistory = '';
    let socialHistory = '';
    let extraoralExam = {};
    let page2Data = null;

    if (isAlqabas) {
      const aqNameInput = document.getElementById('aq-name');
      patientName = (aqNameInput && aqNameInput.value.trim()) ? aqNameInput.value.trim() : 'مريض جراحة الفم والقلع';
      patientAge = document.getElementById('aq-age')?.value || '25';
      patientSex = document.getElementById('aq-sex')?.value || 'M';
      patientPhone = document.getElementById('aq-phone')?.value || '';
      chiefComplaint = getSelectedChiefComplaint();
      chiefComplaintNotes = document.getElementById('aq-cc-text')?.value || document.getElementById('aq-cc-notes')?.value || '';

      hpiData = {
        site: document.getElementById('aq-hpi-site')?.value || '',
        severity: document.getElementById('aq-hpi-severity')?.value || '',
        onset: getSelectValueOrOther('aq-hpi-onset', 'aq-hpi-onset-other'),
        aggravating: getSelectValueOrOther('aq-hpi-aggravating', 'aq-hpi-aggravating-other'),
        duration: getSelectValueOrOther('aq-hpi-duration', 'aq-hpi-duration-other'),
        relieving: getSelectValueOrOther('aq-hpi-relieving', 'aq-hpi-relieving-other'),
        character: getSelectValueOrOther('aq-hpi-character', 'aq-hpi-character-other'),
        frequency: getSelectValueOrOther('aq-hpi-frequency', 'aq-hpi-frequency-other'),
        associated: getSelectValueOrOther('aq-hpi-associated', 'aq-hpi-associated-other')
      };

      pastDentalHistory = {
        previousExtractions: document.getElementById('aq-pdh-prev')?.value || '',
        complications: document.getElementById('aq-pdh-comp')?.value || '',
        treatments: document.getElementById('aq-pdh-treatments')?.value || ''
      };

      for (let i = 1; i <= 24; i++) {
        const diseaseElem = document.getElementById(`aq-med-${i}`);
        if (diseaseElem) medicalHistory[`disease_${i}`] = diseaseElem.value;
      }

      currentMedications = {
        category: document.getElementById('aq-meds-class')?.value || '',
        notes: document.getElementById('aq-meds-notes')?.value || ''
      };

      bloodPressure = {
        classification: document.getElementById('aq-bp')?.value || '',
        systolic: document.getElementById('aq-bp-sys')?.value || '120',
        diastolic: document.getElementById('aq-bp-dia')?.value || '80'
      };

      familyHistory = document.getElementById('aq-fam')?.value || '';
      socialHistory = document.getElementById('aq-soc')?.value || '';

      extraoralExam = {
        symmetry: document.getElementById('aq-exam-sym')?.value || '',
        profile: document.getElementById('aq-exam-prof')?.value || '',
        lymphNodes: document.getElementById('aq-exam-ln')?.value || '',
        tmj: document.getElementById('aq-exam-tmj')?.value || '',
        mouthOpening: document.getElementById('aq-exam-opening')?.value || '',
        skinSalivary: document.getElementById('aq-exam-skin')?.value || '',
        eyes: document.getElementById('aq-exam-eyes')?.value || ''
      };

      // Page 2: Soft Tissues, Charting, Target Tooth, Diagnosis, Notes, & Evaluation
      const totalScore = calculateTotalScore();
      page2Data = {
        date: document.getElementById('p2-date')?.value || '',
        studentGroup: document.getElementById('p2-group')?.value || '',
        softTissues: {
          lips: document.getElementById('p2-lips')?.value || '',
          buccal: document.getElementById('p2-buccal')?.value || '',
          tongue: document.getElementById('p2-tongue')?.value || '',
          floor: document.getElementById('p2-floor')?.value || '',
          palate: document.getElementById('p2-palate')?.value || '',
          gingiva: document.getElementById('p2-gingiva')?.value || ''
        },
        hardTissueCharting: {
          missing: {
            ur: document.getElementById('p2-missing-ur')?.value || '',
            ul: document.getElementById('p2-missing-ul')?.value || '',
            lr: document.getElementById('p2-missing-lr')?.value || '',
            ll: document.getElementById('p2-missing-ll')?.value || ''
          },
          caries: {
            ur: document.getElementById('p2-caries-ur')?.value || '',
            ul: document.getElementById('p2-caries-ul')?.value || '',
            lr: document.getElementById('p2-caries-lr')?.value || '',
            ll: document.getElementById('p2-caries-ll')?.value || ''
          },
          retainedRoots: {
            ur: document.getElementById('p2-roots-ur')?.value || '',
            ul: document.getElementById('p2-roots-ul')?.value || '',
            lr: document.getElementById('p2-roots-lr')?.value || '',
            ll: document.getElementById('p2-roots-ll')?.value || ''
          },
          mobileTeeth: {
            ur: document.getElementById('p2-mob-ur')?.value || '',
            ul: document.getElementById('p2-mob-ul')?.value || '',
            lr: document.getElementById('p2-mob-lr')?.value || '',
            ll: document.getElementById('p2-mob-ll')?.value || ''
          }
        },
        targetTooth: {
          number: document.getElementById('p2-target-tooth')?.value || '',
          condition: document.getElementById('p2-tooth-condition')?.value || '',
          inspection: document.getElementById('p2-inspection')?.value || '',
          ttp: document.getElementById('p2-ttp')?.value || '',
          ttpVert: document.getElementById('p2-ttp-vert')?.value || '',
          ttpHoriz: document.getElementById('p2-ttp-horiz')?.value || '',
          palpation: document.getElementById('p2-palpation')?.value || '',
          mobility: document.getElementById('p2-mobility')?.value || '',
          vitality: document.getElementById('p2-vitality')?.value || document.getElementById('p2-vitality-thermal')?.value || '',
          vitalityVal: document.getElementById('p2-vitality-val')?.value || document.getElementById('p2-vitality-ept')?.value || '',
          occlusion: document.getElementById('p2-occlusion')?.value || '',
          radType: document.getElementById('p2-rad-type')?.value || '',
          radFindings: document.getElementById('p2-rad-findings')?.value || ''
        },
        differentialDiagnosis: document.getElementById('p2-diff-text')?.value || '',
        diagnosis: document.getElementById('p2-diag-text')?.value || '',
        treatmentPlan: {
          plan: document.getElementById('p2-treatment-plan')?.value || 'Simple Extraction',
          simple: document.getElementById('p2-tp-simple')?.checked || false,
          surgical: document.getElementById('p2-tp-surgical')?.checked || false,
          drainage: document.getElementById('p2-tp-drainage')?.checked || false,
          operculectomy: document.getElementById('p2-tp-operculectomy')?.checked || false,
          referral: document.getElementById('p2-tp-referral')?.checked || false
        },
        localAnesthesia: {
          technique: document.getElementById('p2-la-tech')?.value || '',
          agent: document.getElementById('p2-la-agent')?.value || ''
        },
        medicationsPostOp: {
          analgesics: document.getElementById('p2-med-analgesics')?.checked || false,
          antibiotics: document.getElementById('p2-med-antibiotics')?.checked || false,
          mouthwash: document.getElementById('p2-med-mouthwash')?.checked || false,
          gauze: document.getElementById('p2-med-gauze')?.checked || false,
          prescription: window.EmtihanatiRxEngine ? window.EmtihanatiRxEngine.getCurrentPrescription() : []
        },
        notes: document.getElementById('p2-notes')?.value || '',
        evaluation: {
          caseSheet: document.getElementById('eval-mark-1')?.value || '2.0',
          la: document.getElementById('eval-mark-2')?.value || '1.0',
          extraction: document.getElementById('eval-mark-3')?.value || '2.0',
          sterilization: document.getElementById('eval-mark-4')?.value || '2.0',
          woundCare: document.getElementById('eval-mark-5')?.value || '1.0',
          ethics: document.getElementById('eval-mark-6')?.value || '2.0',
          totalScore: totalScore
        }
      };
    } else {
      const patientNameInput = document.getElementById('patient-name');
      patientName = (patientNameInput && patientNameInput.value.trim()) ? patientNameInput.value.trim() : 'مريض مجهول';
      patientAge = document.getElementById('patient-age')?.value || '28';
      patientSex = document.getElementById('patient-gender')?.value || 'male';
      patientPhone = document.getElementById('patient-phone')?.value || '';
      chiefComplaint = document.getElementById('patient-cc')?.value || '';
    }

    const payload = {
      id: caseIdText,
      patientFile: isAlqabas ? 'AQ-2026-841' : 'P-2026-001',
      patientName,
      patientAge,
      patientSex,
      patientPhone,
      deptId: state.currentOpenSheet.dept.id,
      deptName: state.currentOpenSheet.dept.nameAr,
      sheetId: state.currentOpenSheet.sheet.id,
      sheetCode: state.currentOpenSheet.sheet.code,
      sheetTitle: state.currentOpenSheet.sheet.titleAr,
      studentId: STUDENT_SESSION.id,
      studentName: STUDENT_SESSION.name,
      chiefComplaint,
      chiefComplaintNotes,
      hpiData,
      pastDentalHistory,
      medicalHistory,
      currentMedications,
      bloodPressure,
      familyHistory,
      socialHistory,
      extraoralExam,
      page2Data,
      differentialDiagnosis: isAlqabas && page2Data ? page2Data.differentialDiagnosis : '',
      diagnosis: isAlqabas && page2Data ? page2Data.diagnosis : '',
      supervisorScore: isAlqabas && page2Data ? (page2Data.evaluation.totalScore !== null ? `${page2Data.evaluation.totalScore} / 10` : 'قيد تقييم المشرف') : '9/10',
      supervisorNotes: isAlqabas && page2Data ? page2Data.notes : 'Clinical case approved by supervisor',
      odontogramData: state.odontogramData,
      status: 'draft',
      date: new Date().toISOString()
    };

    // Update state & stats idempotently
    const existingDraftIdx = state.savedDrafts.findIndex(d => d.id === caseIdText || (d.patientName === patientName && d.sheetId === payload.sheetId));
    if (existingDraftIdx > -1) {
      state.savedDrafts[existingDraftIdx] = payload;
    } else {
      state.savedDrafts.push(payload);
      state.stats.savedDrafts++;
      updateStatsDisplay();
    }

    renderStudentRecentCases();
    renderStudentClinicalLog();

    // Save with Supabase Sync
    if (window.EDentalSupabase) {
      const result = await window.EDentalSupabase.saveCase(payload);
      if (result.source === 'supabase') {
        showToast(`تم الحفظ السحابي في سوبابيس بنجاح! 🟢☁️ (${patientName})`, 'success');
      } else {
        showToast(`تم الحفظ كمسودة محلياً بنجاح باسم (${patientName})`, 'info');
      }
    } else {
      showToast(`تم حفظ مسودة الحالة بنجاح باسم (${patientName})`, 'success');
    }
  }

  // Submit Case to Supervisor & Sync
  async function submitCaseToSupervisor() {
    if (!state.currentOpenSheet) return;

    const modalCaseId = document.getElementById('modal-case-id');
    const caseIdText = modalCaseId ? modalCaseId.textContent.trim() : ('CASE-' + Math.floor(1000 + Math.random() * 9000));

    // Debounce / Double-click prevention lock
    if (window.acquireSubmissionLock && !window.acquireSubmissionLock('submit_case_' + caseIdText, 4000)) {
      console.warn('Blocked duplicate click on submit case to supervisor');
      return;
    }

    const submitSupervisorBtn = document.getElementById('submit-supervisor-btn');
    let unlockBtn = () => {};
    if (window.lockSubmitButton && submitSupervisorBtn) {
      unlockBtn = window.lockSubmitButton(submitSupervisorBtn, 'جاري إرسال الطبلة للمشرف...');
    } else if (submitSupervisorBtn) {
      submitSupervisorBtn.disabled = true;
    }

    try {
      // Get selected instructor name
      const footerSelect = document.getElementById('footer-instructor-select');
      const caseSelect = document.getElementById('case-selected-supervisor');
      const selectedSupervisor = (footerSelect && footerSelect.value) || (caseSelect && caseSelect.value) || '';

      if (!selectedSupervisor || selectedSupervisor.includes('--')) {
        alert('⚠️ يرجى اختيار التدريسي المشرف المعتمد من كليتك لاعتماد الكيس شيت سريرياً.');
        if (window.releaseSubmissionLock) window.releaseSubmissionLock('submit_case_' + caseIdText);
        unlockBtn();
        return;
      }

      const aqNameEl = document.getElementById('aq-name');
      const modalNameEl = document.getElementById('modal-patient-name');
      const genericNameEl = document.getElementById('patient-name');
      const patientName = (aqNameEl && aqNameEl.value.trim()) ||
                          (genericNameEl && genericNameEl.value.trim()) ||
                          (modalNameEl && modalNameEl.value.trim()) ||
                          'مريض تدريب سريري';

      const isAlqabas = state.currentOpenSheet.sheet.id === 'omfs-ext-01' || state.currentOpenSheet.dept.id === 'omfs';
      const isPerio = state.currentOpenSheet.dept.id === 'perio';
      const targetSheetUrl = isAlqabas ? 'oral-surgery-complete.html' : (isPerio ? 'periodontics-page4.html' : 'oral-surgery-complete.html');
      const scoreVal = calculateTotalScore();
      const finalScore = isAlqabas ? (scoreVal !== null ? `${scoreVal} / 10` : 'قيد تقييم المشرف') : '9/10';
      const finalNotes = isAlqabas
        ? (document.getElementById('p2-notes')?.value || 'Oral Surgery Case submitted')
        : (document.getElementById('patient-notes')?.value || 'تم تقديم الكيس شيت للاعتماد السريري من قبل الطالب');

      // Collect complete filled clinical snapshot so Instructor's Evaluation Case Sheet renders every student entry
      let filledSnapshot = {};
      if (isAlqabas) {
        const medHistory = {};
        for (let i = 1; i <= 24; i++) {
          const el = document.getElementById(`aq-med-${i}`);
          if (el && el.value && !el.value.toLowerCase().startsWith('no')) {
            medHistory[`disease_${i}`] = el.value;
          }
        }
        filledSnapshot = {
          template: 'OMFS',
          caseNumber: document.getElementById('aq-case-number-display')?.textContent?.trim() || '',
          chairNumber: document.getElementById('aq-chair-no')?.value?.trim() || '',
          studentGroup: document.getElementById('p2-group')?.value?.trim() || '',
          patientAge: document.getElementById('aq-age')?.value || '',
          patientSex: document.getElementById('aq-sex')?.value || '',
          patientPhone: document.getElementById('aq-phone')?.value || '',
          patientOccupation: getSelectedOccupation(),
          patientAddress: document.getElementById('aq-address')?.value || '',
          chiefComplaint: getSelectedChiefComplaint(),
          chiefComplaintNotes: document.getElementById('aq-cc-text')?.value || document.getElementById('aq-cc-notes')?.value || '',
          painStatus: document.getElementById('aq-pain-status')?.value || 'pain',
          hpi: {
            site: document.getElementById('aq-hpi-site')?.value || '',
            severity: document.getElementById('aq-hpi-severity')?.value || '',
            onset: getSelectValueOrOther('aq-hpi-onset', 'aq-hpi-onset-other'),
            aggravating: getSelectValueOrOther('aq-hpi-aggravating', 'aq-hpi-aggravating-other'),
            duration: getSelectValueOrOther('aq-hpi-duration', 'aq-hpi-duration-other'),
            relieving: getSelectValueOrOther('aq-hpi-relieving', 'aq-hpi-relieving-other'),
            character: getSelectValueOrOther('aq-hpi-character', 'aq-hpi-character-other'),
            frequency: getSelectValueOrOther('aq-hpi-frequency', 'aq-hpi-frequency-other'),
            associated: getSelectValueOrOther('aq-hpi-associated', 'aq-hpi-associated-other')
          },
          medicalAlerts: Object.values(medHistory),
          medications: document.getElementById('aq-meds-class')?.value || '',
          medicationsNotes: document.getElementById('aq-meds-notes')?.value || '',
          bloodPressure: `${document.getElementById('aq-bp-sys')?.value || '120'}/${document.getElementById('aq-bp-dia')?.value || '80'} (${document.getElementById('aq-bp')?.value || ''})`,
          extraoral: {
            symmetry: document.getElementById('aq-exam-sym')?.value || '',
            lymphNodes: document.getElementById('aq-exam-ln')?.value || '',
            tmj: document.getElementById('aq-exam-tmj')?.value || '',
            mouthOpening: document.getElementById('aq-exam-opening')?.value || ''
          },
          hardTissue: {
            missing: ['ur','ul','lr','ll'].map(q => document.getElementById(`p2-missing-${q}`)?.value).filter(Boolean).join(', '),
            caries: ['ur','ul','lr','ll'].map(q => document.getElementById(`p2-caries-${q}`)?.value).filter(Boolean).join(', '),
            roots: ['ur','ul','lr','ll'].map(q => document.getElementById(`p2-roots-${q}`)?.value).filter(Boolean).join(', '),
            mob: ['ur','ul','lr','ll'].map(q => document.getElementById(`p2-mob-${q}`)?.value).filter(Boolean).join(', '),
            rct: ['ur','ul','lr','ll'].map(q => document.getElementById(`p2-rct-${q}`)?.value).filter(Boolean).join(', ')
          },
          targetTooth: document.getElementById('p2-target-tooth')?.value || '',
          toothCondition: document.getElementById('p2-tooth-condition')?.value || '',
          inspection: document.getElementById('p2-inspection')?.value || '',
          percussion: document.getElementById('p2-ttp')?.value || '',
          palpation: document.getElementById('p2-palpation')?.value || '',
          mobility: document.getElementById('p2-mobility')?.value || '',
          pulpVitality: document.getElementById('p2-vitality')?.value || '',
          radiographFindings: document.getElementById('p2-rad-findings')?.value || '',
          differentialDiagnosis: document.getElementById('p2-diff-text')?.value || '',
          diagnosis: document.getElementById('p2-diag-text')?.value || '',
          treatmentPlan: document.getElementById('p2-treatment-plan')?.value || '',
          laTechnique: document.getElementById('p2-la-tech')?.value || '',
          laAgent: document.getElementById('p2-la-agent')?.value || '',
          prescription: window.EmtihanatiRxEngine ? window.EmtihanatiRxEngine.getCurrentPrescription() : [],
          notes: finalNotes,
          odontogramData: state.odontogramData || {}
        };
      } else {
        filledSnapshot = {
          template: 'GENERAL',
          patientAge: document.getElementById('patient-age')?.value || '',
          patientSex: document.getElementById('patient-gender')?.value || '',
          patientPhone: document.getElementById('patient-phone')?.value || '',
          chiefComplaint: document.getElementById('patient-cc')?.value || '',
          medicalHistory: document.getElementById('patient-med')?.value || '',
          diagnosis: document.getElementById('patient-diagnosis')?.value || '',
          treatmentPlan: document.getElementById('patient-plan')?.value || '',
          notes: finalNotes,
          odontogramData: state.odontogramData || {}
        };
      }

      // Check if logged in via College ERP
      try {
        const rawSession = safeSessionStorage.getItem('cosmo_dental_college_session') || safeStorage.getItem('cosmo_dental_college_session');
        const rawDb = safeStorage.getItem('cosmo_dental_college_erp_v3');
        if (rawSession && rawDb) {
          const user = JSON.parse(rawSession);
          let db = JSON.parse(rawDb);
          if (user && user.role === 'STUDENT' && db && Array.isArray(db.cases)) {
            // Find matching instructor in db
            const matchedInst = db.instructors?.find(i => selectedSupervisor.includes(i.name) && i.collegeId === user.collegeId);

            const newCase = {
              id: caseIdText,
              collegeId: user.collegeId,
              studentId: user.id,
              studentUsername: user.username || '',
              studentName: user.name,
              stage: user.stage || '5th',
              type: state.currentOpenSheet.sheet.titleAr || 'جراحة الفم والقلع',
              deptName: state.currentOpenSheet.dept.nameAr || '',
              department: state.currentOpenSheet.dept.nameAr || state.currentOpenSheet.sheet.titleAr || '',
              sheetTitle: state.currentOpenSheet.sheet.titleAr || '',
              patientName: patientName,
              chiefComplaint: filledSnapshot.chiefComplaint || '',
              diagnosis: filledSnapshot.diagnosis || '',
              sheetUrl: targetSheetUrl,
              sheetData: filledSnapshot,
              status: 'Pending',
              assignedMark: '-',
              feedback: '',
              instructorId: matchedInst ? matchedInst.id : (db.instructors?.[0]?.id || 'inst_default'),
              instructorName: selectedSupervisor,
              date: new Date().toISOString(),
              createdAt: new Date().toISOString()
            };

            // Idempotent duplicate check: update if already exists, else push once
            const existingCaseIdx = db.cases.findIndex(c => 
              c.id === caseIdText || 
              (c.studentId === user.id && c.patientName.trim().toLowerCase() === patientName.toLowerCase() && c.type === newCase.type)
            );

            if (existingCaseIdx > -1) {
              db.cases[existingCaseIdx] = { ...db.cases[existingCaseIdx], ...newCase, id: db.cases[existingCaseIdx].id };
            } else {
              db.cases.push(newCase);
              state.stats.todayCases++;
              if (state.stats.approvedRequirements < state.stats.totalRequired) {
                state.stats.approvedRequirements++;
              }
              updateStatsDisplay();
            }

            // Auto deduplicate DB if function available
            if (window.autoDeduplicateDb) {
              const res = window.autoDeduplicateDb(db);
              db = res.db;
            }

            safeStorage.setItem('cosmo_dental_college_erp_v3', JSON.stringify(db));

            // Cloud push to Netlify Blobs so instructors and deans can see the submitted case immediately
            try {
              const candidateEndpoints = [
                '/api/cases',
                '/.netlify/functions/applications?type=cases',
                'https://halatdental.com/api/cases',
                'https://halatdental.com/.netlify/functions/applications?type=cases'
              ];
              for (const ep of candidateEndpoints) {
                try {
                  const res = await fetch(ep, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'upsert', type: 'cases', case: newCase })
                  });
                  if (res.ok) break;
                } catch (e) {}
              }
            } catch (e) {}
          }
        }
      } catch (e) {
        console.warn('ERP sync notice:', e);
      }

      if (window.EDentalSupabase && caseIdText) {
        await window.EDentalSupabase.submitCaseReview(caseIdText, {
          status: 'submitted',
          score: finalScore,
          notes: finalNotes,
          supervisor: selectedSupervisor
        });
      }

      closeCaseModal();
      showToast(`تم إرسال الطبلة للاعتماد السريري إلى (${selectedSupervisor}) بنجاح! 🎓`, 'success');
      renderStudentRecentCases();
      renderStudentClinicalLog();
      renderStudentGradesHistory();
    } finally {
      unlockBtn();
    }
  }

  // Update Stats Display in Dashboard Bar
  function updateStatsDisplay() {
    if (statTodayCases) statTodayCases.textContent = state.stats.todayCases;
    if (statDrafts) statDrafts.textContent = state.stats.savedDrafts;
    if (statApproved) statApproved.textContent = `${state.stats.approvedRequirements} / ${state.stats.totalRequired}`;
    
    const percentage = Math.round((state.stats.approvedRequirements / state.stats.totalRequired) * 100);
    if (statProgressPercent) statProgressPercent.textContent = `${percentage}%`;
  }

  // ========================================================================
  // SMART "OTHER" CUSTOM INPUT HELPERS (OCCUPATION & CHIEF COMPLAINT)
  // ========================================================================
  function getSelectedOccupation() {
    const sel = document.getElementById('aq-occ')?.value || '';
    if (sel === 'Other') {
      const custom = document.getElementById('aq-occ-other')?.value?.trim() || '';
      return custom || 'Other';
    }
    return sel;
  }

  function getSelectedChiefComplaint() {
    const sel = document.getElementById('aq-cc')?.value || '';
    if (sel === 'Other') {
      const custom = document.getElementById('aq-cc-other')?.value?.trim() || '';
      return custom || 'Other';
    }
    return sel;
  }

  function getSelectValueOrOther(selectId, otherInputId) {
    const sel = document.getElementById(selectId)?.value || '';
    if (sel === 'Other' || sel === 'Others') {
      const custom = document.getElementById(otherInputId)?.value?.trim() || '';
      return custom || sel;
    }
    return sel;
  }

  function getSelectedPainOnset() {
    return getSelectValueOrOther('aq-hpi-onset', 'aq-hpi-onset-other');
  }

  function setupCustomOtherFields() {
    const pairs = [
      { selectId: 'aq-occ', inputId: 'aq-occ-other' },
      { selectId: 'aq-cc', inputId: 'aq-cc-other' },
      { selectId: 'aq-hpi-onset', inputId: 'aq-hpi-onset-other' },
      { selectId: 'aq-hpi-aggravating', inputId: 'aq-hpi-aggravating-other' },
      { selectId: 'aq-hpi-duration', inputId: 'aq-hpi-duration-other' },
      { selectId: 'aq-hpi-relieving', inputId: 'aq-hpi-relieving-other' },
      { selectId: 'aq-hpi-character', inputId: 'aq-hpi-character-other' },
      { selectId: 'aq-hpi-frequency', inputId: 'aq-hpi-frequency-other' },
      { selectId: 'aq-hpi-associated', inputId: 'aq-hpi-associated-other' }
    ];

    pairs.forEach(({ selectId, inputId }) => {
      const selectEl = document.getElementById(selectId);
      const inputEl = document.getElementById(inputId);
      if (!selectEl || !inputEl) return;

      const syncVisibility = (shouldFocus = false) => {
        const isOther = selectEl.value === 'Other' || selectEl.value === 'Others';
        inputEl.classList.toggle('hidden', !isOther);
        if (isOther && shouldFocus) {
          inputEl.focus();
        }
      };

      if (!selectEl.dataset.otherBound) {
        selectEl.dataset.otherBound = 'true';
        selectEl.addEventListener('change', () => syncVisibility(true));
      }

      syncVisibility(false);
    });
  }

  // ========================================================================
  // SMART CHIEF COMPLAINT & H.P.I PAIN CONTROLLER (ELECTIVE / NO PAIN LOGIC)
  // ========================================================================
  function setupHpiPainController() {
    setupCustomOtherFields();
    const aqCc = document.getElementById('aq-cc');
    const aqCcText = document.getElementById('aq-cc-text');
    const painStatusSelect = document.getElementById('aq-pain-status');
    const noPainBanner = document.getElementById('aq-no-pain-banner');
    const hpiGrid = document.getElementById('aq-hpi-fields-grid');
    const hpiIcon = document.getElementById('aq-hpi-icon');

    if (!painStatusSelect || !hpiGrid) return;

    const hpiInputs = hpiGrid.querySelectorAll('select, input');

    function setPainMode(isNoPain, updateText = false) {
      if (isNoPain) {
        painStatusSelect.value = 'no-pain';
        painStatusSelect.className = 'p-1 px-2.5 rounded-lg text-xs font-bold border border-emerald-300 bg-emerald-50 text-emerald-800 transition-all cursor-pointer';
        if (noPainBanner) noPainBanner.classList.remove('hidden');
        hpiGrid.classList.add('opacity-35', 'pointer-events-none', 'grayscale');
        hpiInputs.forEach(el => el.disabled = true);
        if (hpiIcon) {
          hpiIcon.setAttribute('data-lucide', 'shield-check');
          hpiIcon.className = 'w-3.5 h-3.5 text-emerald-600';
        }

        if (updateText && aqCcText) {
          aqCcText.value = 'Patient requests extraction for elective/prosthetic reasons. No pain present.';
        }
      } else {
        painStatusSelect.value = 'pain';
        painStatusSelect.className = 'p-1 px-2.5 rounded-lg text-xs font-bold border border-rose-300 bg-rose-50 text-rose-800 transition-all cursor-pointer';
        if (noPainBanner) noPainBanner.classList.add('hidden');
        hpiGrid.classList.remove('opacity-35', 'pointer-events-none', 'grayscale');
        hpiInputs.forEach(el => el.disabled = false);
        if (hpiIcon) {
          hpiIcon.setAttribute('data-lucide', 'activity');
          hpiIcon.className = 'w-3.5 h-3.5 text-rose-600';
        }

        if (updateText && aqCcText && aqCcText.value.includes('No pain')) {
          aqCcText.value = 'Patient complains of severe throbbing pain in lower right molar preventing sleep for 2 days.';
        }
      }
      initIcons();
    }

    // Prevent duplicate event attachments
    if (!painStatusSelect.dataset.hpiBound) {
      painStatusSelect.dataset.hpiBound = 'true';

      // 1. Pain Status select change
      painStatusSelect.addEventListener('change', (e) => {
        setPainMode(e.target.value === 'no-pain', true);
      });

      // 2. Chief Complaint select change
      if (aqCc) {
        aqCc.addEventListener('change', () => {
          const val = aqCc.value.toLowerCase();
          const isElectiveOrNoPain = val.includes('اختياري') || 
                                     val.includes('elective') || 
                                     val.includes('طقم تعويضي') || 
                                     val.includes('prosthetic') || 
                                     val.includes('تقويم') || 
                                     val.includes('orthodontic');
          if (isElectiveOrNoPain) {
            setPainMode(true, true);
          } else if (val.includes('ألم') || val.includes('pain') || val.includes('toothache') || val.includes('swelling')) {
            setPainMode(false, true);
          }
        });
      }

      // 3. User typing in Chief Complaint text (detects "no pain" / "لا يوجد ألم" / "بدون ألم")
      if (aqCcText) {
        aqCcText.addEventListener('input', () => {
          const txt = aqCcText.value.toLowerCase().trim();
          if (txt.includes('no pain') || txt.includes('لا يوجد الم') || txt.includes('لا يوجد ألم') || txt.includes('بدون الم') || txt.includes('بدون ألم')) {
            setPainMode(true, false);
          } else if (txt.includes('pain') || txt.includes('ألم') || txt.includes('الم')) {
            if (painStatusSelect.value === 'no-pain' && !txt.includes('no pain') && !txt.includes('لا يوجد') && !txt.includes('بدون')) {
              setPainMode(false, false);
            }
          }
        });
      }
    }

    // Initial state evaluation
    if (aqCc) {
      const val = aqCc.value.toLowerCase();
      if (val.includes('elective') || val.includes('prosthetic') || val.includes('orthodontic') || val.includes('اختياري') || val.includes('طقم تعويضي') || val.includes('تقويم')) {
        setPainMode(true, false);
      }
    }
  }

  // ========================================================================
  // STUDENT PORTAL TAB CONTROLLER & DYNAMIC RECORD RENDERERS
  // ========================================================================
  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function getActiveStudentSession() {
    try {
      const raw = safeSessionStorage.getItem('cosmo_dental_college_session') || safeStorage.getItem('cosmo_dental_college_session');
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  window.switchStudentTab = function(tabId) {
    const tabs = [
      { id: 'casesheet', btnId: 'tab-btn-casesheet', panelId: 'tab-panel-casesheet', iconColor: 'text-teal-600' },
      { id: 'clinical', btnId: 'tab-btn-clinical', panelId: 'tab-panel-clinical', iconColor: 'text-teal-600' },
      { id: 'exams', btnId: 'tab-btn-exams', panelId: 'tab-panel-exams', iconColor: 'text-teal-600' }
    ];

    tabs.forEach(t => {
      const btn = document.getElementById(t.btnId);
      const panel = document.getElementById(t.panelId);
      if (t.id === tabId) {
        if (btn) {
          btn.className = 'student-nav-tab flex-1 py-2.5 px-2.5 sm:px-4 rounded-xl text-xs sm:text-sm font-black transition-all flex items-center justify-center gap-1.5 sm:gap-2 bg-white text-teal-900 shadow-sm cursor-pointer';
          const icon = btn.querySelector('svg, i');
          if (icon) icon.className = `w-4 h-4 ${t.iconColor} shrink-0`;
        }
        if (panel) panel.classList.remove('hidden');
      } else {
        if (btn) {
          btn.className = 'student-nav-tab flex-1 py-2.5 px-2.5 sm:px-4 rounded-xl text-xs sm:text-sm font-bold transition-all flex items-center justify-center gap-1.5 sm:gap-2 text-slate-600 hover:text-slate-900 hover:bg-white/50 cursor-pointer';
          const icon = btn.querySelector('svg, i');
          if (icon) icon.className = 'w-4 h-4 text-slate-500 shrink-0';
        }
        if (panel) panel.classList.add('hidden');
      }
    });

    if (tabId === 'casesheet') {
      renderStudentRecentCases();
    } else if (tabId === 'clinical') {
      renderStudentClinicalLog();
    } else if (tabId === 'exams') {
      renderStudentGradesHistory();
      if (typeof window.renderStudentExamGate === 'function') {
        window.renderStudentExamGate();
      }
    }

    initIcons();
  };

  function renderStudentRecentCases() {
    const listElem = document.getElementById('student-recent-cases-list');
    if (!listElem) return;

    const student = getActiveStudentSession();
    if (!student) return;

    let allCases = [];
    try {
      const rawDb = safeStorage.getItem('cosmo_dental_college_erp_v3');
      if (rawDb) {
        const parsedDb = JSON.parse(rawDb);
        if (parsedDb && Array.isArray(parsedDb.cases)) {
          allCases = parsedDb.cases.filter(c => 
            (c.studentId && c.studentId === student.id) || 
            (c.studentUsername && c.studentUsername === student.username)
          );
        }
      }
    } catch (e) {}

    // Add local drafts
    const drafts = state.savedDrafts || [];
    const draftItems = drafts.map(d => ({
      id: d.id || ('DRAFT-' + (d.savedAt || Date.now())),
      patientName: d.patientName || 'مريض غير محدد',
      department: d.department || 'جراحة الفم والفكين',
      instructorName: d.supervisor || 'غير محدد',
      status: 'Draft',
      date: d.savedAt || new Date().toISOString(),
      isDraft: true
    }));

    const combined = [...draftItems, ...allCases].sort((a, b) => {
      const da = new Date(a.date || a.timestamp || 0).getTime();
      const db = new Date(b.date || b.timestamp || 0).getTime();
      return db - da;
    });

    if (combined.length === 0) {
      listElem.innerHTML = `
        <div class="p-8 text-center bg-slate-50/70 rounded-2xl border border-dashed border-slate-200">
          <div class="w-10 h-10 rounded-2xl bg-teal-50 text-teal-600 flex items-center justify-center mx-auto mb-2">
            <i data-lucide="folder-plus" class="w-5 h-5"></i>
          </div>
          <p class="text-xs font-bold text-slate-700">لا توجد استمارات أو مسودات محفوظة حتى الآن</p>
          <p class="text-[11px] text-slate-400 mt-1">ابدأ باختيار الفرع الأكاديمي ثم اضغط "فتح الاستمارة" لتوثيق حالتك الأولى.</p>
        </div>
      `;
      initIcons();
      return;
    }

    const previewList = combined.slice(0, 6);
    listElem.innerHTML = previewList.map(item => {
      const isApproved = item.status === 'Approved' || item.status === 'معتمد';
      const isPending = item.status === 'Pending' || item.status === 'قيد التدقيق';
      const isDraft = item.status === 'Draft' || item.isDraft;

      const badgeClass = isApproved 
        ? 'bg-emerald-50 text-emerald-800 border-emerald-200/80' 
        : isPending 
          ? 'bg-sky-50 text-sky-800 border-sky-200/80' 
          : 'bg-amber-50 text-amber-800 border-amber-200/80';
      const badgeText = isApproved ? 'معتمد ✅' : isPending ? 'قيد التدقيق ⏳' : 'مسودة 📝';

      const rawDate = item.evaluatedAt || item.createdAt || item.date || item.timestamp;
      const dateStr = rawDate ? new Date(rawDate).toLocaleDateString('ar-IQ', { year: 'numeric', month: 'short', day: 'numeric' }) : '-';
      const caseTitle = item.type || item.sheetTitle || item.deptName || item.department || 'حالة سريرية';
      const deptLabel = item.deptName || item.department || '';
      const rawMark = (item.assignedMark && item.assignedMark !== '-' && item.assignedMark !== 'Pending') ? item.assignedMark : item.score;
      const markPill = isApproved && rawMark
        ? `<span class="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-600 text-white font-latin">${escapeHtml(String(rawMark))} / 10</span>`
        : '';
      const clickAttr = !isDraft && item.id
        ? `onclick="window.openStudentCaseReadOnlyModal('${escapeHtml(item.id)}')" role="button" tabindex="0"`
        : '';

      return `
        <div ${clickAttr} class="p-3.5 bg-slate-50/80 hover:bg-sky-50/70 rounded-2xl border border-slate-200/80 hover:border-teal-300 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 transition-all ${!isDraft ? 'cursor-pointer' : ''}">
          <div class="flex items-center gap-3 min-w-0">
            <div class="w-9 h-9 rounded-xl bg-white border border-teal-200 flex items-center justify-center text-teal-700 shadow-xs shrink-0">
              <i data-lucide="${isDraft ? 'file-edit' : 'clipboard-check'}" class="w-4 h-4"></i>
            </div>
            <div class="min-w-0">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="text-xs font-black text-slate-900">${escapeHtml(item.patientName || 'مريض')}</span>
                <span class="text-[10px] font-mono text-slate-400 font-latin">${escapeHtml(item.id || '')}</span>
                ${markPill}
              </div>
              <p class="text-[11px] text-slate-600 font-bold truncate">${escapeHtml(caseTitle)}${deptLabel && deptLabel !== caseTitle ? ` • ${escapeHtml(deptLabel)}` : ''}</p>
              <p class="text-[10px] text-slate-500 font-semibold truncate">المشرف: ${escapeHtml(item.instructorName || '-')}${item.diagnosis ? ` • <span class="font-latin">${escapeHtml(item.diagnosis)}</span>` : ''}</p>
            </div>
          </div>
          <div class="flex items-center justify-end gap-2 shrink-0">
            <span class="text-[10px] font-bold px-2.5 py-0.5 rounded-full border ${badgeClass}">${badgeText}</span>
            <span class="text-[11px] font-semibold text-slate-400 font-latin">${dateStr}</span>
            ${!isDraft ? `<span class="text-[10px] font-extrabold px-2 py-0.5 rounded-lg bg-white border border-teal-300 text-teal-800">👁️ عرض</span>` : ''}
          </div>
        </div>
      `;
    }).join('');

    initIcons();
  }

  function renderStudentClinicalLog() {
    const tbody = document.getElementById('student-clinical-cases-table');
    const student = getActiveStudentSession();
    if (!student) return;

    let studentCases = [];
    try {
      const rawDb = safeStorage.getItem('cosmo_dental_college_erp_v3');
      if (rawDb) {
        const parsedDb = JSON.parse(rawDb);
        if (parsedDb && Array.isArray(parsedDb.cases)) {
          studentCases = parsedDb.cases.filter(c => 
            (c.studentId && c.studentId === student.id) || 
            (c.studentUsername && c.studentUsername === student.username)
          );
        }
      }
    } catch (e) {}

    const draftsCount = (state.savedDrafts || []).length;
    
    // Calculate today's cases
    const todayStr = new Date().toDateString();
    const todayCases = studentCases.filter(c => {
      const d = c.date || c.timestamp;
      return d && new Date(d).toDateString() === todayStr;
    }).length;

    const approvedCount = studentCases.filter(c => c.status === 'Approved' || c.status === 'معتمد').length;
    const totalRequired = state.stats.totalRequired || 25;
    const progressPercent = Math.min(100, Math.round((approvedCount / totalRequired) * 100));

    // Update state & elements
    state.stats.todayCases = todayCases;
    state.stats.savedDrafts = draftsCount;
    state.stats.approvedRequirements = approvedCount;
    state.stats.totalRequired = totalRequired;
    updateStatsDisplay();

    const progressBar = document.getElementById('stat-progress-bar-fill');
    if (progressBar) progressBar.style.width = `${progressPercent}%`;

    const progressText = document.getElementById('stat-progress-text');
    if (progressText) progressText.textContent = `${approvedCount} / ${totalRequired} كيس معتمد (${progressPercent}%)`;

    if (!tbody) return;

    if (studentCases.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="7" class="py-8 text-center text-slate-400 font-semibold">
            لا توجد حالات سريرية مسجلة بعد في سجلك الأكاديمي.
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = studentCases.map(c => {
      const isApproved = c.status === 'Approved' || c.status === 'معتمد';
      const badge = isApproved
        ? '<span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">معتمد ✅</span>'
        : '<span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 text-sky-800 border border-sky-200">قيد التدقيق ⏳</span>';

      const rawDate = c.evaluatedAt || c.createdAt || c.submittedAt || c.date;
      const dateStr = rawDate ? new Date(rawDate).toLocaleDateString('ar-IQ', { year: 'numeric', month: 'short', day: 'numeric' }) : '-';
      const rawMark = (c.assignedMark && c.assignedMark !== '-' && c.assignedMark !== 'Pending') ? c.assignedMark : c.score;
      const scoreStr = rawMark ? `<span class="px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 font-black">${escapeHtml(String(rawMark))} / 10</span>` : '<span class="text-slate-400 text-[11px]">قيد التقييم</span>';
      const branchLabel = [c.deptName || c.department, c.type || c.sheetTitle].filter((v, i, arr) => v && arr.indexOf(v) === i).join(' • ') || '-';
      const diagSub = c.diagnosis ? `<span class="block text-[10px] text-slate-500 font-latin mt-0.5">${escapeHtml(c.diagnosis)}</span>` : '';

      return `
        <tr onclick="window.openStudentCaseReadOnlyModal('${escapeHtml(c.id || '')}')" class="hover:bg-sky-50/70 transition-colors cursor-pointer group">
          <td data-label="رمز الكيس" class="py-3 px-3 font-mono font-bold text-slate-800 font-latin">${escapeHtml(c.id || '-')}</td>
          <td data-label="اسم المريض" class="py-3 px-3 font-bold text-slate-900">
            <span>${escapeHtml(c.patientName || '-')}</span>
            ${diagSub}
          </td>
          <td data-label="الفرع / العيادة" class="py-3 px-3 text-slate-700 font-semibold">${escapeHtml(branchLabel)}</td>
          <td data-label="الطبيب المشرف" class="py-3 px-3 text-slate-600">${escapeHtml(c.instructorName || '-')}</td>
          <td data-label="الدرجة" class="py-3 px-3 text-center font-bold text-teal-800 font-latin">${scoreStr}</td>
          <td data-label="التاريخ" class="py-3 px-3 text-slate-500 font-latin">${dateStr}</td>
          <td data-label="حالة الاعتماد" class="py-3 px-3 text-center">
            <div class="inline-flex items-center gap-1.5 justify-center">
              ${badge}
              <span class="px-2 py-0.5 rounded-lg bg-white group-hover:bg-teal-600 group-hover:text-white text-teal-800 border border-teal-300 text-[10px] font-extrabold transition-colors">👁️ عرض</span>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  // Strictly Read-Only Case Sheet Modal for Students (View Approved Grade/Date/Feedback or Pending Case — No Editing Allowed After Submit)
  window.openStudentCaseReadOnlyModal = function (caseId) {
    if (!caseId) return;
    const student = getActiveStudentSession();
    let targetCase = null;
    try {
      const rawDb = safeStorage.getItem('cosmo_dental_college_erp_v3');
      if (rawDb) {
        const db = JSON.parse(rawDb);
        targetCase = (db.cases || []).find(c =>
          c.id === caseId &&
          (!student || c.studentId === student.id || c.studentUsername === student.username)
        );
      }
    } catch (e) {}
    if (!targetCase) {
      alert('تعذر العثور على تفاصيل هذه الحالة.');
      return;
    }

    let modal = document.getElementById('modal-student-case-readonly');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'modal-student-case-readonly';
      modal.className = 'fixed inset-0 z-[9999] hidden items-center justify-center bg-slate-900/65 backdrop-blur-sm p-2.5 sm:p-5';
      modal.setAttribute('dir', 'rtl');
      document.body.appendChild(modal);
      modal.addEventListener('click', (e) => { if (e.target === modal) { modal.classList.add('hidden'); modal.classList.remove('flex'); } });
    }

    const isApproved = targetCase.status === 'Approved' || targetCase.status === 'معتمد';
    const rawMark = (targetCase.assignedMark && targetCase.assignedMark !== '-' && targetCase.assignedMark !== 'Pending') ? targetCase.assignedMark : targetCase.score;
    const submittedDate = targetCase.createdAt || targetCase.date
      ? new Date(targetCase.createdAt || targetCase.date).toLocaleString('ar-IQ', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
      : '-';
    const approvedDate = targetCase.evaluatedAt
      ? new Date(targetCase.evaluatedAt).toLocaleString('ar-IQ', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
      : '-';
    const d = targetCase.sheetData || {};
    const hpi = d.hpi || {};
    const ht = d.hardTissue || {};
    const valOr = (v) => (v && String(v).trim() ? escapeHtml(String(v).trim()) : '<span class="text-slate-400">—</span>');

    modal.innerHTML = `
      <div class="bg-white rounded-3xl shadow-2xl border border-teal-200 w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        <!-- Header -->
        <div class="bg-gradient-to-l from-emerald-600 via-teal-600 to-sky-600 text-white px-4 sm:px-6 py-4 flex items-center justify-between gap-3 shrink-0">
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-2">
              <span class="px-2 py-0.5 rounded-lg bg-white/20 text-[11px] font-mono font-bold font-latin">${escapeHtml(targetCase.id)}</span>
              <span class="px-2.5 py-0.5 rounded-full text-[11px] font-black ${isApproved ? 'bg-emerald-100 text-emerald-900' : 'bg-amber-100 text-amber-900'}">
                ${isApproved ? 'معتمد ✅' : 'قيد التدقيق ⏳'}
              </span>
            </div>
            <h3 class="text-sm sm:text-base font-black mt-1 truncate">
              ${escapeHtml(targetCase.patientName || 'مريض')} — ${escapeHtml(targetCase.type || targetCase.deptName || 'Case Sheet')}
            </h3>
          </div>
          <button type="button" onclick="document.getElementById('modal-student-case-readonly').classList.add('hidden');document.getElementById('modal-student-case-readonly').classList.remove('flex');" class="w-9 h-9 rounded-xl bg-white/15 hover:bg-white/25 text-white font-black text-lg flex items-center justify-center shrink-0 cursor-pointer">×</button>
        </div>

        <!-- Body (100% Read-Only) -->
        <div class="p-4 sm:p-5 overflow-y-auto space-y-3.5 text-xs bg-slate-50/70">
          <!-- Read-Only Lock Notice + Grade & Approval Banner -->
          ${isApproved ? `
            <div class="p-4 rounded-2xl bg-gradient-to-l from-emerald-50 to-teal-50 border-2 border-emerald-300 space-y-2">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <div class="font-black text-emerald-900 text-sm">✅ تم اعتماد الحالة وتقييمها من قبل الطبيب المشرف</div>
                <div class="px-3.5 py-1.5 rounded-xl bg-emerald-600 text-white font-black text-sm font-latin shadow-sm">
                  الدرجة: ${rawMark ? escapeHtml(String(rawMark)) + ' / 10' : 'معتمد'}
                </div>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-[11px] text-emerald-950 font-bold">
                <div class="bg-white/80 p-2 rounded-xl border border-emerald-200">الطبيب المشرف: <span class="font-black">${escapeHtml(targetCase.instructorName || '-')}</span></div>
                <div class="bg-white/80 p-2 rounded-xl border border-emerald-200">تاريخ الاعتماد: <span class="font-latin">${approvedDate}</span></div>
                <div class="bg-white/80 p-2 rounded-xl border border-emerald-200">تاريخ الإرسال: <span class="font-latin">${submittedDate}</span></div>
              </div>
              ${targetCase.feedback ? `
                <div class="p-2.5 rounded-xl bg-white border border-emerald-200 text-slate-800">
                  <strong class="text-emerald-800">📝 ملاحظات الطبيب المشرف:</strong> ${escapeHtml(targetCase.feedback)}
                </div>
              ` : ''}
              <div class="text-[11px] font-bold text-emerald-800">🔒 هذه الحالة معتمدة ومغلقة للعرض فقط (لا يمكن تعديلها بعد الاعتماد).</div>
            </div>
          ` : `
            <div class="p-3.5 rounded-2xl bg-sky-50 border-2 border-sky-200 space-y-1.5">
              <div class="font-black text-sky-900 text-xs sm:text-sm">🔒 الحالة مرسلة وقيد التدقيق لدى المشرف — للعرض فقط (لا يمكن التعديل بعد الإرسال)</div>
              <div class="flex flex-wrap gap-3 text-[11px] font-bold text-slate-700">
                <span>المشرف: <strong>${escapeHtml(targetCase.instructorName || '-')}</strong></span>
                <span>تاريخ الإرسال: <strong class="font-latin">${submittedDate}</strong></span>
                <span>الدرجة: <strong class="text-amber-700">بانتظار تصحيح واعتماد التدريسي</strong></span>
              </div>
            </div>
          `}

          <!-- Clinical Data Sections (Read-Only LTR English Clinical Record) -->
          <div class="bg-white rounded-2xl border border-slate-200 p-3.5 space-y-2 font-latin text-left" dir="ltr">
            <div class="text-xs font-extrabold text-teal-800 border-b border-slate-100 pb-1">1. Patient Biography &amp; Chief Complaint</div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
              <div><span class="text-slate-400 block text-[10px]">Patient Name</span><strong class="text-slate-900">${valOr(targetCase.patientName)}</strong></div>
              <div><span class="text-slate-400 block text-[10px]">Age / Sex</span><strong>${valOr(d.patientAge)} ${d.patientSex ? '/ ' + escapeHtml(d.patientSex) : ''}</strong></div>
              <div><span class="text-slate-400 block text-[10px]">Phone</span><strong>${valOr(d.patientPhone)}</strong></div>
              <div><span class="text-slate-400 block text-[10px]">Address / Occupation</span><strong>${valOr(d.patientAddress || d.patientOccupation)}</strong></div>
              ${d.chairNumber ? `<div><span class="text-slate-400 block text-[10px]">Chair Number</span><strong class="text-teal-800">Chair ${escapeHtml(d.chairNumber)}</strong></div>` : ''}
            </div>
            <div class="pt-1 border-t border-slate-100 text-[11px] space-y-1">
              <div><span class="text-slate-500 font-bold">Chief Complaint:</span> <strong>${valOr(d.chiefComplaint || targetCase.chiefComplaint)}</strong></div>
              ${d.chiefComplaintNotes ? `<div><span class="text-slate-500 font-bold">CC Details:</span> ${valOr(d.chiefComplaintNotes)}</div>` : ''}
              <div><span class="text-slate-500 font-bold">Pain Status:</span> <strong>${d.painStatus === 'no-pain' ? 'No Pain (Elective / Asymptomatic)' : 'Pain Present'}</strong></div>
              ${d.painStatus !== 'no-pain' && (hpi.site || hpi.severity || hpi.duration) ? `
                <div class="grid grid-cols-2 sm:grid-cols-3 gap-1.5 pt-1 text-[10px] bg-slate-50 p-2 rounded-xl border border-slate-200">
                  <div><strong>Site:</strong> ${valOr(hpi.site)}</div>
                  <div><strong>Severity:</strong> ${valOr(hpi.severity)}</div>
                  <div><strong>Onset:</strong> ${valOr(hpi.onset)}</div>
                  <div><strong>Aggravating:</strong> ${valOr(hpi.aggravating)}</div>
                  <div><strong>Duration:</strong> ${valOr(hpi.duration)}</div>
                  <div><strong>Relieving:</strong> ${valOr(hpi.relieving)}</div>
                </div>
              ` : ''}
            </div>
          </div>

          <div class="bg-white rounded-2xl border border-slate-200 p-3.5 space-y-1.5 font-latin text-left text-[11px]" dir="ltr">
            <div class="text-xs font-extrabold text-teal-800 border-b border-slate-100 pb-1">2. Medical History &amp; Medications</div>
            <div><span class="text-slate-500 font-bold">Systemic History &amp; Drugs:</span> <strong>${valOr(d.medicationsNotes || (Array.isArray(d.medicalAlerts) && d.medicalAlerts.length ? d.medicalAlerts.join(', ') : d.medicalHistory || 'Medically Fit'))}</strong></div>
            ${d.bloodPressure ? `<div><span class="text-slate-500 font-bold">Blood Pressure:</span> <strong>${valOr(d.bloodPressure)}</strong></div>` : ''}
          </div>

          <div class="bg-white rounded-2xl border border-slate-200 p-3.5 space-y-2 font-latin text-left text-[11px]" dir="ltr">
            <div class="text-xs font-extrabold text-teal-800 border-b border-slate-100 pb-1">3. Clinical Examination, Hard Tissue &amp; Target Tooth</div>
            ${(ht.missing || ht.caries || ht.roots || ht.mob || ht.rct) ? `
              <div class="grid grid-cols-2 sm:grid-cols-5 gap-1.5 bg-slate-50 p-2 rounded-xl border border-slate-200 text-[10px]">
                <div><strong>Missing:</strong> ${valOr(ht.missing)}</div>
                <div><strong>Caries:</strong> ${valOr(ht.caries)}</div>
                <div><strong>Retained Roots:</strong> ${valOr(ht.roots)}</div>
                <div><strong>Mobile:</strong> ${valOr(ht.mob)}</div>
                <div><strong>Root Canal:</strong> ${valOr(ht.rct)}</div>
              </div>
            ` : ''}
            <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
              <div><span class="text-slate-400 block text-[10px]">Target Tooth</span><strong class="text-rose-700">${valOr(d.targetTooth)}</strong></div>
              <div><span class="text-slate-400 block text-[10px]">Tooth Condition</span><strong>${valOr(d.toothCondition)}</strong></div>
              <div><span class="text-slate-400 block text-[10px]">Radiograph</span><strong>${valOr(d.radiographFindings)}</strong></div>
              ${d.inspection ? `<div><span class="text-slate-400 block text-[10px]">Inspection</span><strong>${valOr(d.inspection)}</strong></div>` : ''}
              ${d.percussion ? `<div><span class="text-slate-400 block text-[10px]">Percussion (TTP)</span><strong>${valOr(d.percussion)}</strong></div>` : ''}
              ${d.pulpVitality ? `<div><span class="text-slate-400 block text-[10px]">Pulp Vitality</span><strong>${valOr(d.pulpVitality)}</strong></div>` : ''}
            </div>
          </div>

          <div class="bg-white rounded-2xl border border-slate-200 p-3.5 space-y-1.5 font-latin text-left text-[11px]" dir="ltr">
            <div class="text-xs font-extrabold text-teal-800 border-b border-slate-100 pb-1">4. Diagnosis &amp; Treatment Plan</div>
            <div><span class="text-slate-500 font-bold">Differential Diagnosis:</span> <strong>${valOr(d.differentialDiagnosis)}</strong></div>
            <div><span class="text-slate-500 font-bold">Definitive Diagnosis:</span> <strong class="text-rose-800">${valOr(d.diagnosis || targetCase.diagnosis)}</strong></div>
            <div><span class="text-slate-500 font-bold">Treatment Plan:</span> <strong class="text-emerald-800">${valOr(d.treatmentPlan)}</strong></div>
            ${(d.laTechnique || d.laAgent) ? `<div><span class="text-slate-500 font-bold">Local Anesthesia:</span> <strong>${valOr(d.laTechnique)} ${d.laAgent ? '• ' + escapeHtml(d.laAgent) : ''}</strong></div>` : ''}
            ${Array.isArray(d.prescription) && d.prescription.length ? `
              <div class="pt-2 border-t border-slate-100 space-y-1.5">
                <div class="flex items-center justify-between">
                  <span class="text-teal-800 font-extrabold text-xs">&#8478; Prescribed Medications (${d.prescription.length})</span>
                  <button type="button" id="ro-print-rx-btn" class="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-extrabold cursor-pointer">🖨️ Print Rx</button>
                </div>
                ${d.prescription.map((rx, i) => `
                  <div class="p-2 rounded-lg bg-slate-50 border border-slate-200">
                    <div class="font-extrabold text-slate-900">${i + 1}. ${escapeHtml(rx.drug)} <span class="text-sky-700">— ${escapeHtml(rx.strength)}</span></div>
                    <div class="text-[10px] text-slate-600">${escapeHtml(rx.freq)} • ${escapeHtml(rx.duration)}</div>
                    <div class="text-[10px] text-slate-800 mt-0.5"><strong>Sig:</strong> ${escapeHtml(rx.instructions)}</div>
                  </div>
                `).join('')}
              </div>
            ` : ''}
            ${d.notes ? `<div class="pt-1 border-t border-slate-100"><span class="text-slate-500 font-bold">Clinical Notes:</span> ${valOr(d.notes)}</div>` : ''}
          </div>
        </div>

        <!-- Footer -->
        <div class="px-4 sm:px-6 py-3 bg-white border-t border-slate-200 flex items-center justify-between gap-2 shrink-0">
          <span class="text-[11px] font-bold text-slate-500">🔒 سجل سريري مقفل — للعرض فقط</span>
          <button type="button" onclick="document.getElementById('modal-student-case-readonly').classList.add('hidden');document.getElementById('modal-student-case-readonly').classList.remove('flex');" class="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black cursor-pointer">إغلاق</button>
        </div>
      </div>
    `;

    modal.classList.remove('hidden');
    modal.classList.add('flex');

    const roPrintRxBtn = document.getElementById('ro-print-rx-btn');
    if (roPrintRxBtn && Array.isArray(d.prescription) && d.prescription.length && window.EmtihanatiRxEngine) {
      roPrintRxBtn.addEventListener('click', () => {
        window.EmtihanatiRxEngine.printPrescriptionSlip(d.prescription, {
          patientName: targetCase.patientName || 'Patient',
          patientAge: d.patientAge || '—',
          patientSex: d.patientSex || '—',
          diagnosis: d.diagnosis || targetCase.diagnosis || '—',
          caseId: targetCase.id || 'Rx',
          dateStr: dateDisplay
        });
      });
    }
  };

  // Sync latest instructor-approved cases & grades from cloud so student always sees updated status, grade & date
  async function syncStudentCasesFromCloud() {
    const student = getActiveStudentSession();
    if (!student) return;
    try {
      const endpoints = ['/api/cases', '/.netlify/functions/applications?type=cases'];
      let remoteCases = null;
      for (const ep of endpoints) {
        try {
          const res = await fetch(ep, { cache: 'no-store' });
          if (res.ok) {
            const json = await res.json();
            if (Array.isArray(json)) { remoteCases = json; break; }
            if (json && Array.isArray(json.data)) { remoteCases = json.data; break; }
          }
        } catch (e) {}
      }
      if (!Array.isArray(remoteCases)) return;

      const rawDb = safeStorage.getItem('cosmo_dental_college_erp_v3');
      const db = rawDb ? JSON.parse(rawDb) : { cases: [] };
      if (!Array.isArray(db.cases)) db.cases = [];
      const byId = new Map(db.cases.map(c => [c.id, c]));
      remoteCases.forEach(rc => {
        if (!rc || !rc.id) return;
        const existing = byId.get(rc.id);
        byId.set(rc.id, existing ? { ...existing, ...rc } : rc);
      });
      db.cases = Array.from(byId.values());
      safeStorage.setItem('cosmo_dental_college_erp_v3', JSON.stringify(db));
      renderStudentRecentCases();
      renderStudentClinicalLog();
      renderStudentGradesHistory();
    } catch (e) {}
  }

  function renderStudentGradesHistory() {
    const tbody = document.getElementById('student-grades-history-table');
    if (!tbody) return;

    const student = getActiveStudentSession();
    if (!student) return;

    let submissions = [];
    try {
      const raw = safeStorage.getItem('cosmo_dental_mcq_submissions_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          submissions = parsed.filter(s => 
            (s.studentId && s.studentId === student.id) || 
            (s.studentName && s.studentName === (student.name || student.username))
          );
        }
      }
    } catch (e) {}

    // Exams & Quizzes ONLY (Clinical cases live exclusively in the Clinical Work tab!)
    const allRecords = [...submissions].sort((a, b) => {
      const ta = new Date(a.submittedAt || 0).getTime();
      const tb = new Date(b.submittedAt || 0).getTime();
      return tb - ta;
    });

    if (allRecords.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="7" class="py-8 text-center text-slate-400 font-semibold">
            لا توجد امتحانات أو كويزات سابقة مسجلة في سجلك حتى الآن.
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = allRecords.map(rec => {
      const isPending = !rec.isClinicalCase && rec.gradingStatus === 'PENDING_REVIEW';
      const percent = rec.percentage != null ? rec.percentage : (rec.totalScore ? Math.round((rec.earnedScore / rec.totalScore) * 100) : 0);
      const percentBadgeClass = percent >= 80 
        ? 'bg-emerald-100 text-emerald-800 border-emerald-300' 
        : percent >= 50 
          ? 'bg-sky-100 text-sky-800 border-sky-300' 
          : 'bg-rose-100 text-rose-800 border-rose-300';
      
      const typeBadgeClass = rec.isClinicalCase
        ? 'bg-purple-50 text-purple-700 border-purple-200'
        : 'bg-teal-50 text-teal-700 border-teal-200';

      const dateStr = rec.submittedAt ? new Date(rec.submittedAt).toLocaleDateString('ar-IQ', { 
        year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' 
      }) : '-';

      const qMeta = !rec.isClinicalCase && rec.totalQuestions
        ? `<span class="block text-[10px] text-slate-400 font-semibold mt-0.5">${rec.totalQuestions} سؤال • من ${rec.totalScore} درجة</span>`
        : '';

      let scoreCell = `<span class="font-black text-slate-900 font-latin text-sm">${rec.earnedScore} <span class="text-xs text-slate-400 font-normal">/ ${rec.totalScore}</span></span>`;
      let pctCell = `<span class="px-2 py-0.5 rounded-full text-xs font-black font-latin border ${percentBadgeClass}">${percent}%</span>`;
      let statusCell = '';

      if (isPending) {
        scoreCell = `<span class="px-2 py-1 rounded-lg text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200">قيد التصحيح</span>`;
        pctCell = `<span class="text-xs text-slate-400 font-bold">—</span>`;
        statusCell = `
          <div class="flex flex-col items-center gap-1">
            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-300">⏳ بانتظار تصحيح التدريسي</span>
            ${(rec.terminationReason === 'CHEATING_TERMINATED' || rec.terminationReason === 'CHEATING_LOCKED_NFC_VERIFIED') ? '<span class="text-[9px] font-bold text-rose-600">مغادرة الامتحان > 5ث</span>' : ''}
          </div>
        `;
      } else if (rec.isClinicalCase) {
        statusCell = '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">معتمد سريرياً ✅</span>';
      } else {
        const wasExit = rec.terminationReason === 'CHEATING_TERMINATED' || rec.terminationReason === 'CHEATING_LOCKED_NFC_VERIFIED';
        statusCell = `
          <div class="flex flex-col items-center gap-1.5">
            <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${wasExit ? 'bg-rose-50 text-rose-700 border border-rose-200' : 'bg-emerald-50 text-emerald-800 border border-emerald-200'}">
              ${wasExit ? 'تم التصحيح (خروج > 5ث) ⚠️' : 'تم اعتماد الدرجة ✅'}
            </span>
            <button type="button" onclick="window.openStudentExamReviewModal && window.openStudentExamReviewModal('${rec.id}')" class="px-2.5 py-1 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-[10px] font-black cursor-pointer transition-colors">
              🔍 عرض الأسئلة والأخطاء
            </button>
          </div>
        `;
      }

      return `
        <tr class="hover:bg-slate-50/70 transition-colors">
          <td data-label="الامتحان / التقييم" class="py-3 px-3 font-bold text-slate-900">
            <div>
              ${escapeHtml(rec.examTitle || rec.subject || 'امتحان')}
              ${qMeta}
            </div>
          </td>
          <td data-label="النوع" class="py-3 px-3"><span class="px-2 py-0.5 rounded-full text-[10px] font-bold border ${typeBadgeClass}">${escapeHtml(rec.examType || 'امتحان')}</span></td>
          <td data-label="المادة / الفرع" class="py-3 px-3 text-slate-700 font-semibold">${escapeHtml(rec.subject || '-')}</td>
          <td data-label="الدرجة" class="py-3 px-3 text-center">${scoreCell}</td>
          <td data-label="النسبة" class="py-3 px-3 text-center">${pctCell}</td>
          <td data-label="التاريخ" class="py-3 px-3 text-slate-500 font-latin text-[11px]">${dateStr}</td>
          <td data-label="النتيجة" class="py-3 px-3 text-center">${statusCell}</td>
        </tr>
      `;
    }).join('');
  }
  window.renderStudentGradesHistory = renderStudentGradesHistory;

  // Toast Notification Function
  function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    const bgColors = {
      'info': 'bg-slate-900 text-white border-slate-700',
      'success': 'bg-emerald-600 text-white border-emerald-500',
      'warning': 'bg-amber-600 text-white border-amber-500',
      'error': 'bg-rose-600 text-white border-rose-500'
    };

    const icons = {
      'info': 'info',
      'success': 'check-circle',
      'warning': 'alert-triangle',
      'error': 'alert-circle'
    };

    toast.className = `clinical-toast px-4 py-3 rounded-xl border flex items-center gap-2.5 text-xs font-bold shadow-xl transition-all ${bgColors[type] || bgColors.info}`;
    toast.innerHTML = `
      <i data-lucide="${icons[type] || 'info'}" class="w-4 h-4 shrink-0"></i>
      <span>${message}</span>
    `;

    toastContainer.appendChild(toast);
    initIcons();

    setTimeout(() => {
      toast.classList.add('opacity-0', 'translate-y-2');
      setTimeout(() => toast.remove(), 300);
    }, 3800);
  }

  // Initialize Lucide Icons
  function initIcons() {
    if (window.lucide) {
      window.lucide.createIcons();
    }
  }
});
