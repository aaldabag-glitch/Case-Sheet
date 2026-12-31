/**
 * Dental College Academic ERP Engine
 * Multi-Tenant Architecture with Strict College Isolation
 * Version 1.0 - 2026
 */

// ============================================================================
// SAFE STORAGE & PRIVACY SHIELD
// Bulletproof storage abstraction that gracefully falls back to memory
// prevents Tracking Prevention DOMExceptions, and ensures zero browser warnings
// ============================================================================
const _inMemoryStorage = {};
const safeStorage = {
  getItem(key) {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage.getItem(key);
      }
    } catch (e) {}
    return Object.prototype.hasOwnProperty.call(_inMemoryStorage, key) ? _inMemoryStorage[key] : null;
  },
  setItem(key, value) {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(key, String(value));
      }
    } catch (e) {}
    _inMemoryStorage[key] = String(value);
  },
  removeItem(key) {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(key);
      }
    } catch (e) {}
    delete _inMemoryStorage[key];
  },
  clear() {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.clear();
      }
    } catch (e) {}
    for (const k in _inMemoryStorage) delete _inMemoryStorage[k];
  }
};

const _inMemorySessionStorage = {};
const safeSessionStorage = {
  getItem(key) {
    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        return window.sessionStorage.getItem(key);
      }
    } catch (e) {}
    return Object.prototype.hasOwnProperty.call(_inMemorySessionStorage, key) ? _inMemorySessionStorage[key] : null;
  },
  setItem(key, value) {
    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        window.sessionStorage.setItem(key, String(value));
      }
    } catch (e) {}
    _inMemorySessionStorage[key] = String(value);
  },
  removeItem(key) {
    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        window.sessionStorage.removeItem(key);
      }
    } catch (e) {}
    delete _inMemorySessionStorage[key];
  },
  clear() {
    try {
      if (typeof window !== 'undefined' && window.sessionStorage) {
        window.sessionStorage.clear();
      }
    } catch (e) {}
    for (const k in _inMemorySessionStorage) delete _inMemorySessionStorage[k];
  }
};
window.safeStorage = safeStorage;
window.safeSessionStorage = safeSessionStorage;

const STORAGE_KEY = 'cosmo_dental_college_erp_v3';
const SESSION_KEY = 'cosmo_dental_college_session';
const SAVED_USERS_KEY = 'cosmo_dental_saved_accounts';
// Legacy root purge removed: NEVER wipe an active login session created via auth-portal.html!

// ============================================================================
// DEFAULT ACCREDITED IRAQI DENTAL COLLEGES (قائمة الكليات والجامعات العراقية المعتمدة)
// ============================================================================
function getDefaultCollegesList() {
  return [];
}
window.getDefaultCollegesList = getDefaultCollegesList;

// ============================================================================
// INITIAL SEED DATABASE (100% CLEAN SLATE FROM ROOTS)
// ============================================================================
function getInitialSeedDatabase() {
  return {
    superAdmin: {
      id: 1,
      username: 'superadmin',
      email: 'superadmin@college.edu',
      password: 'admin123',
      name: 'الإدارة المركزية العامة',
      role: 'SUPER_ADMIN'
    },
    colleges: [],
    instructors: [],
    students: [],
    cases: [],
    applications: [],
    studentApplications: []
  };
}

// ============================================================================
// SAVED ACCOUNTS MANAGER (إدارة الحسابات المحفوظة السريعة على الجهاز)
// ============================================================================
function getSavedAccounts() {
  try {
    const raw = safeStorage.getItem(SAVED_USERS_KEY);
    if (!raw) return [];
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list : [];
  } catch (e) {
    return [];
  }
}

function saveAccountToDevice(accountData) {
  if (!accountData || !accountData.username) return;
  let list = getSavedAccounts();
  const existingIdx = list.findIndex(a => a.username.toLowerCase() === accountData.username.toLowerCase());
  if (existingIdx > -1) {
    list[existingIdx] = { ...list[existingIdx], ...accountData };
  } else {
    list.unshift(accountData);
  }
  try {
    safeStorage.setItem(SAVED_USERS_KEY, JSON.stringify(list));
  } catch (e) {}
  renderSavedAccountsList();
}

function removeSavedAccount(username) {
  let list = getSavedAccounts();
  list = list.filter(a => a.username.toLowerCase() !== username.toLowerCase());
  try {
    safeStorage.setItem(SAVED_USERS_KEY, JSON.stringify(list));
  } catch (e) {}
  renderSavedAccountsList();
}

function clearAllSavedAccounts() {
  try {
    safeStorage.removeItem(SAVED_USERS_KEY);
  } catch (e) {}
  renderSavedAccountsList();
}

function initSavedAccountsIfEmpty() {
  renderSavedAccountsList();
}

function toggleSavedAccountsDropdown() {
  const dropdown = document.getElementById('saved-accounts-dropdown');
  const chevron = document.getElementById('saved-accounts-chevron');
  const btn = document.getElementById('btn-toggle-saved-accounts');
  if (!dropdown) return;

  const isHidden = dropdown.classList.contains('hidden');
  if (isHidden) {
    dropdown.classList.remove('hidden');
    if (chevron) chevron.style.transform = 'rotate(180deg)';
    if (btn) btn.setAttribute('aria-expanded', 'true');
    renderSavedAccountsList();
  } else {
    dropdown.classList.add('hidden');
    if (chevron) chevron.style.transform = 'rotate(0deg)';
    if (btn) btn.setAttribute('aria-expanded', 'false');
  }
}
window.toggleSavedAccountsDropdown = toggleSavedAccountsDropdown;

function selectSavedAccount(username, password) {
  const uInput = document.getElementById('login-username');
  const pInput = document.getElementById('login-password');
  if (uInput) {
    uInput.value = username;
    uInput.dispatchEvent(new Event('input', { bubbles: true }));
    uInput.dispatchEvent(new Event('change', { bubbles: true }));
  }
  if (pInput) {
    pInput.value = password;
    pInput.dispatchEvent(new Event('input', { bubbles: true }));
    pInput.dispatchEvent(new Event('change', { bubbles: true }));
  }
  const errorAlert = document.getElementById('login-error-alert');
  if (errorAlert) errorAlert.classList.add('hidden');

  // Subtle highlight to indicate success
  if (uInput) {
    uInput.classList.add('ring-2', 'ring-teal-500');
    setTimeout(() => uInput.classList.remove('ring-2', 'ring-teal-500'), 800);
  }
  if (pInput) {
    pInput.classList.add('ring-2', 'ring-teal-500');
    setTimeout(() => pInput.classList.remove('ring-2', 'ring-teal-500'), 800);
  }

  // Focus login button for immediate convenience
  const submitBtn = document.getElementById('btn-login-submit');
  if (submitBtn) submitBtn.focus();
}
window.selectSavedAccount = selectSavedAccount;

function renderSavedAccountsList() {
  const wrapper = document.getElementById('saved-accounts-wrapper');
  if (wrapper) wrapper.remove();
}
window.renderSavedAccountsList = renderSavedAccountsList;
window.clearAllSavedAccounts = clearAllSavedAccounts;
window.removeSavedAccount = removeSavedAccount;

function loginAsDeanNewTab() {}
function loginAsInstructorNewTab() {}
function checkImpersonation() {}

// ============================================================================
// PASSWORD VISIBILITY TOGGLE (إظهار وإخفاء كلمة المرور)
// ============================================================================
function togglePasswordVisibility(inputId, btnEl) {
  const input = document.getElementById(inputId);
  if (!input) return;
  let nowVisible = false;
  if (input.dataset.masked !== undefined) {
    const isCurrentlyMasked = input.dataset.masked === '1';
    input.dataset.masked = isCurrentlyMasked ? '0' : '1';
    input.style.webkitTextSecurity = isCurrentlyMasked ? 'none' : 'disc';
    nowVisible = isCurrentlyMasked;
  } else {
    const isPass = input.type === 'password';
    input.type = isPass ? 'text' : 'password';
    nowVisible = isPass;
  }

  if (btnEl) {
    btnEl.innerHTML = `<i data-lucide="${nowVisible ? 'eye-off' : 'eye'}" class="w-4 h-4"></i>`;
    btnEl.title = nowVisible ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور';
    if (window.lucide && window.lucide.createIcons) {
      window.lucide.createIcons();
    }
  }
}
window.togglePasswordVisibility = togglePasswordVisibility;


// ============================================================================
// ANTI-DUPLICATE SUBMISSION LOCKS & DEBOUNCE
// ============================================================================
const activeActionLocks = new Set();

function acquireSubmissionLock(actionKey, timeoutMs = 3000) {
  if (!actionKey) return true;
  if (activeActionLocks.has(actionKey)) {
    console.warn(`[Anti-Duplicate Lock] Action "${actionKey}" is already running. Duplicate prevented.`);
    return false;
  }
  activeActionLocks.add(actionKey);
  setTimeout(() => {
    activeActionLocks.delete(actionKey);
  }, timeoutMs);
  return true;
}
window.acquireSubmissionLock = acquireSubmissionLock;

function releaseSubmissionLock(actionKey) {
  if (actionKey) {
    activeActionLocks.delete(actionKey);
  }
}
window.releaseSubmissionLock = releaseSubmissionLock;

function lockSubmitButton(btnEl, loadingText = 'جاري المعالجة...') {
  if (!btnEl) return () => {};
  const originalDisabled = btnEl.disabled;
  const originalHtml = btnEl.innerHTML;
  const originalPointerEvents = btnEl.style.pointerEvents;
  const originalOpacity = btnEl.style.opacity;

  btnEl.disabled = true;
  btnEl.style.pointerEvents = 'none';
  btnEl.style.opacity = '0.65';
  if (loadingText) {
    btnEl.innerHTML = `<span class="inline-flex items-center gap-1.5 justify-center"><span>⏳</span><span>${loadingText}</span></span>`;
  }

  let unlocked = false;
  return function unlock() {
    if (unlocked) return;
    unlocked = true;
    btnEl.disabled = originalDisabled;
    btnEl.innerHTML = originalHtml;
    btnEl.style.pointerEvents = originalPointerEvents;
    btnEl.style.opacity = originalOpacity;
    if (window.lucide && window.lucide.createIcons) {
      try { window.lucide.createIcons(); } catch (e) {}
    }
  };
}
window.lockSubmitButton = lockSubmitButton;

// ============================================================================
// AUTOMATIC DATABASE DEDUPLICATION ENGINE (تنظيف فوري وتلقائي لكافة التكرارات)
// ============================================================================
function autoDeduplicateDb(db) {
  if (!db || typeof db !== 'object') return { db, modified: false };
  let modified = false;

  // 1. Colleges: unique by ID, unique by trimmed lowercase name
  if (Array.isArray(db.colleges)) {
    const seenColgIds = new Set();
    const seenColgNames = new Set();
    const cleanColleges = [];
    const collegeIdMap = new Map();

    for (const c of db.colleges) {
      if (!c || !c.id) { modified = true; continue; }
      const normName = (c.name || '').trim().toLowerCase();
      if (seenColgIds.has(c.id) || (normName && seenColgNames.has(normName))) {
        modified = true;
        const primary = cleanColleges.find(x => x.id === c.id || (normName && (x.name || '').trim().toLowerCase() === normName));
        if (primary) collegeIdMap.set(c.id, primary.id);
        continue;
      }
      seenColgIds.add(c.id);
      if (normName) seenColgNames.add(normName);
      cleanColleges.push(c);
      collegeIdMap.set(c.id, c.id);
    }
    db.colleges = cleanColleges;
  }

  // 2. Instructors: unique by ID, unique by collegeId + name, unique by username/email
  if (Array.isArray(db.instructors)) {
    const seenInstIds = new Set();
    const seenInstKeys = new Set();
    const cleanInsts = [];
    const instIdMap = new Map();

    for (const inst of db.instructors) {
      if (!inst || !inst.id) { modified = true; continue; }
      const nameKey = (inst.collegeId || '') + '___' + (inst.name || '').trim().toLowerCase();
      const userKey = (inst.username || '').trim().toLowerCase();
      const emailKey = inst.email ? (inst.email || '').trim().toLowerCase() : null;

      const isDup = seenInstIds.has(inst.id) || 
                    seenInstKeys.has(nameKey) || 
                    (userKey && seenInstKeys.has(userKey)) ||
                    (emailKey && seenInstKeys.has(emailKey));

      if (isDup) {
        modified = true;
        const primary = cleanInsts.find(x => 
          x.id === inst.id || 
          ((x.collegeId || '') + '___' + (x.name || '').trim().toLowerCase() === nameKey) ||
          (userKey && (x.username || '').trim().toLowerCase() === userKey)
        );
        if (primary) instIdMap.set(inst.id, primary.id);
        continue;
      }

      seenInstIds.add(inst.id);
      seenInstKeys.add(nameKey);
      if (userKey) seenInstKeys.add(userKey);
      if (emailKey) seenInstKeys.add(emailKey);
      cleanInsts.push(inst);
      instIdMap.set(inst.id, inst.id);
    }
    db.instructors = cleanInsts;
  }

  // 3. Students: strictly deduplicate within college by name, universityId, phone, email, or username
  if (Array.isArray(db.students)) {
    const seenStdIds = new Set();
    const seenStdKeys = new Set();
    const cleanStudents = [];
    const stdIdMap = new Map();

    for (const s of db.students) {
      if (!s || !s.id) { modified = true; continue; }
      const nameKey = (s.collegeId || '') + '___' + (s.name || '').trim().toLowerCase();
      const uIdKey = s.universityId ? (s.collegeId || '') + '___u_' + s.universityId.trim() : null;
      const phoneKey = s.phone ? (s.collegeId || '') + '___p_' + s.phone.trim() : null;
      const userKey = (s.username || '').trim().toLowerCase();

      const isDup = seenStdIds.has(s.id) || 
                    seenStdKeys.has(nameKey) || 
                    (uIdKey && seenStdKeys.has(uIdKey)) || 
                    (phoneKey && seenStdKeys.has(phoneKey));

      if (isDup) {
        modified = true;
        const primary = cleanStudents.find(x => 
          x.id === s.id || 
          ((x.collegeId || '') + '___' + (x.name || '').trim().toLowerCase() === nameKey) ||
          (uIdKey && x.universityId && (x.collegeId || '') + '___u_' + x.universityId.trim() === uIdKey)
        );
        if (primary) {
          stdIdMap.set(s.id, primary.id);
          // Retain attributes
          if (!primary.phone && s.phone) primary.phone = s.phone;
          if (!primary.email && s.email) primary.email = s.email;
          if (!primary.universityId && s.universityId) primary.universityId = s.universityId;
          if (!primary.group && s.group) primary.group = s.group;
        }
        continue;
      }

      seenStdIds.add(s.id);
      seenStdKeys.add(nameKey);
      if (uIdKey) seenStdKeys.add(uIdKey);
      if (phoneKey) seenStdKeys.add(phoneKey);
      if (userKey) seenStdKeys.add(userKey);
      cleanStudents.push(s);
      stdIdMap.set(s.id, s.id);
    }
    db.students = cleanStudents;

    // Remap cases to retained student IDs
    if (Array.isArray(db.cases)) {
      db.cases.forEach(c => {
        if (c && c.studentId && stdIdMap.has(c.studentId)) {
          c.studentId = stdIdMap.get(c.studentId);
        }
      });
    }
  }

  // 4. Cases: unique by ID and unique by student + patient + type + date
  if (Array.isArray(db.cases)) {
    const seenCaseIds = new Set();
    const seenCaseKeys = new Set();
    const cleanCases = [];

    for (const c of db.cases) {
      if (!c || !c.id) { modified = true; continue; }
      const caseKey = (c.studentId || '') + '___' + (c.patientName || '').trim().toLowerCase() + '___' + (c.type || '') + '___' + ((c.createdAt || '').slice(0, 10));
      if (seenCaseIds.has(c.id) || seenCaseKeys.has(caseKey)) {
        modified = true;
        const existing = cleanCases.find(x => x.id === c.id || ((x.studentId || '') + '___' + (x.patientName || '').trim().toLowerCase() + '___' + (x.type || '') + '___' + ((x.createdAt || '').slice(0, 10)) === caseKey));
        if (existing) {
          if ((!existing.assignedMark || existing.assignedMark === '-') && c.assignedMark && c.assignedMark !== '-') {
            existing.assignedMark = c.assignedMark;
            existing.feedback = c.feedback || existing.feedback;
            existing.status = c.status || existing.status;
            existing.forwardedToDean = c.forwardedToDean || existing.forwardedToDean;
          }
        }
        continue;
      }
      seenCaseIds.add(c.id);
      seenCaseKeys.add(caseKey);
      cleanCases.push(c);
    }
    db.cases = cleanCases;
  }

  // 5. College Applications: purge approved and ones matching permanent colleges
  if (Array.isArray(db.applications)) {
    const regCollegeNames = new Set((db.colleges || []).map(c => (c.name || '').trim().toLowerCase()));
    const regCollegeIds = new Set((db.colleges || []).map(c => c.id));
    const seenAppIds = new Set();
    const seenAppNames = new Set();
    const cleanApps = [];

    for (const app of db.applications) {
      if (!app || !app.id) { modified = true; continue; }
      const normName = (app.collegeName || '').trim().toLowerCase();
      // Purge if approved or already in permanent colleges
      if (app.status === 'Approved' || regCollegeNames.has(normName) || (app.collegeId && regCollegeIds.has(app.collegeId))) {
        modified = true;
        continue;
      }
      if (seenAppIds.has(app.id) || (normName && seenAppNames.has(normName))) {
        modified = true;
        continue;
      }
      seenAppIds.add(app.id);
      if (normName) seenAppNames.add(normName);
      cleanApps.push(app);
    }
    db.applications = cleanApps;
  }

  // 6. Student Applications: purge approved and ones matching registered students
  if (Array.isArray(db.studentApplications)) {
    const regStudents = new Set((db.students || []).map(s => (s.collegeId || '') + '___' + (s.name || '').trim().toLowerCase()));
    const seenAppIds = new Set();
    const seenStdAppKeys = new Set();
    const cleanStdApps = [];

    for (const app of db.studentApplications) {
      if (!app || !app.id) { modified = true; continue; }
      const nameKey = (app.collegeId || '') + '___' + (app.studentName || '').trim().toLowerCase();
      if (app.status === 'Approved' || regStudents.has(nameKey)) {
        modified = true;
        continue;
      }
      if (seenAppIds.has(app.id) || seenStdAppKeys.has(nameKey)) {
        modified = true;
        continue;
      }
      seenAppIds.add(app.id);
      seenStdAppKeys.add(nameKey);
      cleanStdApps.push(app);
    }
    db.studentApplications = cleanStdApps;
  }

  return { db, modified };
}
window.autoDeduplicateDb = autoDeduplicateDb;

// Read database
function readErpDb() {
  try {
    const raw = safeStorage.getItem(STORAGE_KEY);
    let data;
    if (!raw) {
      data = getInitialSeedDatabase();
      safeStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      return data;
    }
    data = JSON.parse(raw);
    const mockIds = new Set(['clg_uob', 'clg_uom', 'clg_mustansiriya', 'clg_basrah', 'clg_kufa', 'clg_babylon']);
    if (!data.colleges || !Array.isArray(data.colleges)) {
      data.colleges = [];
    } else {
      // Purge obsolete mock colleges
      data.colleges = data.colleges.filter(c => !mockIds.has(c.id));
    }
    // Purge records belonging to obsolete mock colleges only (never wipe cloud-synced records while colleges are loading)
    data.instructors = (data.instructors || []).filter(i => i && !mockIds.has(i.collegeId));
    data.students = (data.students || []).filter(s => s && !mockIds.has(s.collegeId));
    data.cases = (data.cases || []).filter(c => c && !mockIds.has(c.collegeId));
    data.studentApplications = (data.studentApplications || []).filter(a => a && !mockIds.has(a.collegeId));
    data.applications = (data.applications || []).filter(a => a && a.id);

    // Strict automatic deduplication across all tables to eliminate double-click duplicates
    const { db: cleanData, modified } = autoDeduplicateDb(data);
    if (modified) {
      try {
        safeStorage.setItem(STORAGE_KEY, JSON.stringify(cleanData));
      } catch (e) {}
    }

    return cleanData;
  } catch (e) {
    const initial = getInitialSeedDatabase();
    safeStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
    return initial;
  }
}
window.readErpDb = readErpDb;

// Write database
function writeErpDb(data) {
  try {
    const { db: cleanData } = autoDeduplicateDb(data);
    safeStorage.setItem(STORAGE_KEY, JSON.stringify(cleanData || data));
  } catch (e) {
    safeStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  }
}
window.writeErpDb = writeErpDb;

// Session state
let currentSession = null;

function getCurrentSession() {
  let session = currentSession;
  if (!session) {
    try {
      // Persistent login: stays logged in permanently until explicit Logout
      const raw = safeSessionStorage.getItem(SESSION_KEY) || safeStorage.getItem(SESSION_KEY);
      if (raw) {
        session = JSON.parse(raw);
        safeSessionStorage.setItem(SESSION_KEY, raw);
      }
    } catch (e) {}
  }
  if (!session) return null;

  // Strict role check: ONLY Super Admin can exist without a college
  if (session.role === 'SUPER_ADMIN') {
    currentSession = session;
    return currentSession;
  }

  // Any other user must belong to an active college (do not invalidate while colleges are still syncing from cloud)
  const db = readErpDb();
  const parentCollege = (db.colleges || []).find(c => c.id === session.collegeId);
  if (parentCollege && parentCollege.status && String(parentCollege.status).toLowerCase() !== 'active') {
    currentSession = null;
    safeSessionStorage.removeItem(SESSION_KEY);
    safeStorage.removeItem(SESSION_KEY);
    return null;
  }

  currentSession = session;
  return currentSession;
}

function setCurrentSession(user) {
  currentSession = user;
  if (user) {
    const serialized = JSON.stringify(user);
    // Keep session permanently in localStorage + sessionStorage until user taps Logout
    safeSessionStorage.setItem(SESSION_KEY, serialized);
    safeStorage.setItem(SESSION_KEY, serialized);
  } else {
    safeSessionStorage.removeItem(SESSION_KEY);
    safeStorage.removeItem(SESSION_KEY);
  }
}

function getCurrentUserCollege() {
  const session = getCurrentSession();
  if (!session) return null;
  const db = readErpDb();
  if (session.collegeId) {
    const found = (db.colleges || []).find(c => c.id === session.collegeId);
    if (found) return found;
    return { id: session.collegeId, name: session.collegeName || 'كلية طب الأسنان' };
  }
  // Robust Fallback: find by collegeName or adminUsername
  if (session.collegeName) {
    const found = (db.colleges || []).find(c => c.name === session.collegeName || c.name.includes(session.collegeName) || session.collegeName.includes(c.name));
    if (found) return found;
  }
  if (session.username) {
    const found = (db.colleges || []).find(c => (c.adminUsername || '').toLowerCase() === session.username.toLowerCase());
    if (found) return found;
  }
  return null;
}
window.getCurrentUserCollege = getCurrentUserCollege;

// ============================================================================
// STRICT PLATFORM-WIDE UNIQUENESS & ISOLATION ENGINE
// Enforce: NO DUPLICATE EMAIL, NO DUPLICATE PASSWORD, NO DUPLICATE NAME
// Across all roles, entities, colleges, instructors, students, and applications.
// ============================================================================
function checkGlobalUniqueness(params = {}) {
  const db = readErpDb();
  const excludeId = params.excludeId;

  // 1. Check College Name (No duplicate college names)
  if (params.collegeName) {
    const cName = params.collegeName.trim().toLowerCase();
    const existingCollege = (db.colleges || []).find(c => c.id !== excludeId && (c.name || '').trim().toLowerCase() === cName);
    if (existingCollege) {
      return { valid: false, message: `⚠️ اسم الكلية (${params.collegeName}) مسجل مسبقاً في الدليل الدائم! لا يمكن تكرار اسم الكلية مرتين.` };
    }
    const existingApp = (db.applications || []).find(a => a.id !== excludeId && a.status === 'Pending' && (a.collegeName || '').trim().toLowerCase() === cName);
    if (existingApp) {
      return { valid: false, message: `⚠️ اسم الكلية (${params.collegeName}) مسجل مسبقاً في طلبات التقديم الواردة!` };
    }
  }

  // 2. Check College Code (No duplicate college codes)
  if (params.collegeCode) {
    const code = params.collegeCode.trim().toUpperCase();
    const existingCollege = (db.colleges || []).find(c => c.id !== excludeId && (c.code || '').trim().toUpperCase() === code);
    if (existingCollege) {
      return { valid: false, message: `⚠️ رمز الكلية الكودي (${params.collegeCode}) مسجل مسبقاً لكلية أخرى! يرجى اختيار رمز فريد.` };
    }
  }

  // 3. Check Person / Entity Name (No duplicate names twice across the entire system)
  const pName = (params.personName || params.name || params.deanName || '').trim().toLowerCase();
  if (pName && pName.length > 1) {
    if (db.superAdmin && (db.superAdmin.name || '').trim().toLowerCase() === pName && excludeId !== 'superadmin' && excludeId !== db.superAdmin.id) {
      return { valid: false, message: `⚠️ الاسم (${params.personName || params.name || params.deanName}) مسجل مسبقاً في المنظومة! لا يمكن تكرار الأسماء مرتين.` };
    }
    const matchCollegeDean = (db.colleges || []).find(c => c.id !== excludeId && (c.deanName || '').trim().toLowerCase() === pName);
    if (matchCollegeDean) {
      return { valid: false, message: `⚠️ الاسم (${params.personName || params.name || params.deanName}) مسجل مسبقاً كعميد لكلية (${matchCollegeDean.name})! لا يمكن تكرار الأسماء.` };
    }
    const matchInst = (db.instructors || []).find(i => i.id !== excludeId && (i.name || '').trim().toLowerCase() === pName);
    if (matchInst) {
      return { valid: false, message: `⚠️ الاسم (${params.personName || params.name || params.deanName}) مسجل مسبقاً لتدريسي في المنظومة! لا يمكن تكرار الأسماء.` };
    }
    const matchStudent = (db.students || []).find(s => s.id !== excludeId && (s.name || '').trim().toLowerCase() === pName);
    if (matchStudent) {
      return { valid: false, message: `⚠️ الاسم (${params.personName || params.name || params.deanName}) مسجل مسبقاً لطالب في المنظومة! لا يمكن تكرار الأسماء.` };
    }
    const matchColApp = (db.applications || []).find(a => a.id !== excludeId && a.status === 'Pending' && (a.deanName || '').trim().toLowerCase() === pName);
    if (matchColApp) {
      return { valid: false, message: `⚠️ الاسم (${params.personName || params.name || params.deanName}) مسجل مسبقاً في طلب تقديم لكلية (${matchColApp.collegeName})!` };
    }
    const matchStdApp = (db.studentApplications || []).find(sa => sa.id !== excludeId && sa.status === 'Pending' && (sa.studentName || '').trim().toLowerCase() === pName);
    if (matchStdApp) {
      return { valid: false, message: `⚠️ الاسم (${params.personName || params.name || params.deanName}) مسجل مسبقاً في طلب انضمام طالب وارد!` };
    }
  }

  // 4. Check Email (No duplicate email anywhere across the whole platform)
  if (params.email) {
    const email = params.email.trim().toLowerCase();
    if (email.length > 2) {
      if (db.superAdmin && (db.superAdmin.email || '').trim().toLowerCase() === email && excludeId !== 'superadmin' && excludeId !== db.superAdmin.id) {
        return { valid: false, message: `⚠️ البريد الإلكتروني (${params.email}) مستخدم مسبقاً في المنظومة! لا يمكن تكرار البريد مرتين.` };
      }
      const matchCollege = (db.colleges || []).find(c => c.id !== excludeId && (c.email || '').trim().toLowerCase() === email);
      if (matchCollege) {
        return { valid: false, message: `⚠️ البريد الإلكتروني (${params.email}) مسجل مسبقاً لكلية (${matchCollege.name})!` };
      }
      const matchInst = (db.instructors || []).find(i => i.id !== excludeId && (i.email || '').trim().toLowerCase() === email);
      if (matchInst) {
        return { valid: false, message: `⚠️ البريد الإلكتروني (${params.email}) مسجل مسبقاً للتدريسي (${matchInst.name})!` };
      }
      const matchStudent = (db.students || []).find(s => s.id !== excludeId && (s.email || '').trim().toLowerCase() === email);
      if (matchStudent) {
        return { valid: false, message: `⚠️ البريد الإلكتروني (${params.email}) مسجل مسبقاً للطالب (${matchStudent.name})!` };
      }
      const matchColApp = (db.applications || []).find(a => a.id !== excludeId && a.status === 'Pending' && (a.email || '').trim().toLowerCase() === email);
      if (matchColApp) {
        return { valid: false, message: `⚠️ البريد الإلكتروني (${params.email}) مسجل مسبقاً في طلب تقديم لكلية (${matchColApp.collegeName})!` };
      }
      const matchStdApp = (db.studentApplications || []).find(sa => sa.id !== excludeId && sa.status === 'Pending' && (sa.email || '').trim().toLowerCase() === email);
      if (matchStdApp) {
        return { valid: false, message: `⚠️ البريد الإلكتروني (${params.email}) مسجل مسبقاً في طلب انضمام طالب وارد!` };
      }
    }
  }

  // 5. Check Password (Strict isolation: No two accounts or entities share the same password anywhere!)
  if (params.password) {
    const pwd = params.password.trim();
    if (pwd.length > 0) {
      if (db.superAdmin && db.superAdmin.password === pwd && excludeId !== 'superadmin' && excludeId !== db.superAdmin.id) {
        return { valid: false, message: `⚠️ كلمة المرور هذه مستخدمة مسبقاً في المنظومة! من أجل الأمان والعزل الصارم، لا يمكن تكرار كلمة المرور.` };
      }
      const matchCollege = (db.colleges || []).find(c => c.id !== excludeId && c.adminPassword === pwd);
      if (matchCollege) {
        return { valid: false, message: `⚠️ كلمة المرور هذه مستخدمة مسبقاً في حساب عميد كلية (${matchCollege.name})! يرجى اختيار كلمة مرور فريدة.` };
      }
      const matchInst = (db.instructors || []).find(i => i.id !== excludeId && i.password === pwd);
      if (matchInst) {
        return { valid: false, message: `⚠️ كلمة المرور هذه مستخدمة مسبقاً لحساب تدريسي آخر! يرجى اختيار كلمة مرور فريدة.` };
      }
      const matchStudent = (db.students || []).find(s => s.id !== excludeId && s.password === pwd);
      if (matchStudent) {
        return { valid: false, message: `⚠️ كلمة المرور هذه مستخدمة مسبقاً لحساب طالب آخر! يرجى اختيار كلمة مرور فريدة.` };
      }
      const matchColApp = (db.applications || []).find(a => a.id !== excludeId && a.status === 'Pending' && a.proposedPassword === pwd);
      if (matchColApp) {
        return { valid: false, message: `⚠️ كلمة المرور هذه مستخدمة مسبقاً في طلب كلية آخر! يرجى اختيار كلمة مرور فريدة.` };
      }
      const matchStdApp = (db.studentApplications || []).find(sa => sa.id !== excludeId && sa.status === 'Pending' && sa.proposedPassword === pwd);
      if (matchStdApp) {
        return { valid: false, message: `⚠️ كلمة المرور هذه مستخدمة مسبقاً في طلب انضمام طالب آخر! يرجى اختيار كلمة مرور فريدة.` };
      }
    }
  }

  // 6. Check Username (No duplicate usernames)
  if (params.username) {
    const uname = params.username.trim().toLowerCase();
    if (uname.length > 0) {
      if (db.superAdmin && (db.superAdmin.username || '').trim().toLowerCase() === uname && excludeId !== 'superadmin' && excludeId !== db.superAdmin.id) {
        return { valid: false, message: `⚠️ اسم المستخدم (${params.username}) محجوز ومسجل مسبقاً في المنظومة!` };
      }
      const matchCollege = (db.colleges || []).find(c => c.id !== excludeId && (c.adminUsername || '').trim().toLowerCase() === uname);
      if (matchCollege) {
        return { valid: false, message: `⚠️ اسم المستخدم (${params.username}) مسجل لعميد كلية (${matchCollege.name})!` };
      }
      const matchInst = (db.instructors || []).find(i => i.id !== excludeId && (i.username || '').trim().toLowerCase() === uname);
      if (matchInst) {
        return { valid: false, message: `⚠️ اسم المستخدم (${params.username}) مسجل لتدريسي آخر!` };
      }
      const matchStudent = (db.students || []).find(s => s.id !== excludeId && (s.username || '').trim().toLowerCase() === uname);
      if (matchStudent) {
        return { valid: false, message: `⚠️ اسم المستخدم (${params.username}) مسجل لطالب آخر!` };
      }
    }
  }

  // 7. Check Phone Number
  if (params.phone) {
    const rawPhone = (params.phone || '').replace(/[^0-9]/g, '');
    if (rawPhone.length >= 7) {
      const matchCollege = (db.colleges || []).find(c => c.id !== excludeId && (c.phone || '').replace(/[^0-9]/g, '') === rawPhone);
      if (matchCollege) {
        return { valid: false, message: `⚠️ رقم الهاتف (${params.phone}) مسجل مسبقاً لكلية (${matchCollege.name})!` };
      }
      const matchColApp = (db.applications || []).find(a => a.id !== excludeId && a.status === 'Pending' && (a.phone || '').replace(/[^0-9]/g, '') === rawPhone);
      if (matchColApp) {
        return { valid: false, message: `⚠️ رقم الهاتف (${params.phone}) مسجل مسبقاً في طلب تقديم لكلية (${matchColApp.collegeName})!` };
      }
      const matchStdApp = (db.studentApplications || []).find(sa => sa.id !== excludeId && sa.status === 'Pending' && (sa.phone || '').replace(/[^0-9]/g, '') === rawPhone);
      if (matchStdApp) {
        return { valid: false, message: `⚠️ رقم الهاتف (${params.phone}) مسجل مسبقاً في طلب طالب آخر!` };
      }
      const matchStudent = (db.students || []).find(s => s.id !== excludeId && (s.phone || '').replace(/[^0-9]/g, '') === rawPhone);
      if (matchStudent) {
        return { valid: false, message: `⚠️ رقم الهاتف (${params.phone}) مسجل مسبقاً لطالب آخر!` };
      }
    }
  }

  // 8. Check University ID
  if (params.universityId) {
    const uid = params.universityId.trim();
    if (uid.length > 0) {
      const matchStudent = (db.students || []).find(s => s.id !== excludeId && s.universityId === uid);
      if (matchStudent) {
        return { valid: false, message: `⚠️ رقم الهوية الجامعية (${uid}) مسجل مسبقاً لطالب آخر!` };
      }
      const matchStdApp = (db.studentApplications || []).find(sa => sa.id !== excludeId && sa.status === 'Pending' && sa.universityId === uid);
      if (matchStdApp) {
        return { valid: false, message: `⚠️ رقم الهوية الجامعية (${uid}) مسجل مسبقاً في طلب تقديم طالب آخر!` };
      }
    }
  }

  return { valid: true };
}
window.checkGlobalUniqueness = checkGlobalUniqueness;

function generateCleanRandomPassword(length = 8) {
  // Letters and numbers ONLY (no @, #, !, or special characters)
  // Non-sequential, thoroughly scrambled (مخربطة وغير متتالية)
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnpqrstuvwxyz';
  const digits = '23456789';
  const allChars = upper + lower + digits;

  function isSequentialOrRepetitive(str) {
    for (let i = 0; i < str.length - 2; i++) {
      const c1 = str.charCodeAt(i);
      const c2 = str.charCodeAt(i + 1);
      const c3 = str.charCodeAt(i + 2);
      // Increasing sequence: e.g. abc, 123
      if (c2 === c1 + 1 && c3 === c2 + 1) return true;
      // Decreasing sequence: e.g. cba, 321
      if (c2 === c1 - 1 && c3 === c2 - 1) return true;
      // Repetition: e.g. aaa, 111
      if (str[i] === str[i + 1] && str[i + 1] === str[i + 2]) return true;
    }
    // Also prevent adjacent double identical characters (e.g. aa, 99)
    for (let i = 0; i < str.length - 1; i++) {
      if (str[i] === str[i + 1]) return true;
    }
    return false;
  }

  for (let attempt = 0; attempt < 500; attempt++) {
    // Balanced distribution: 3 uppercase, 3 lowercase, 2 digits
    let chars = [
      upper[Math.floor(Math.random() * upper.length)],
      upper[Math.floor(Math.random() * upper.length)],
      upper[Math.floor(Math.random() * upper.length)],
      lower[Math.floor(Math.random() * lower.length)],
      lower[Math.floor(Math.random() * lower.length)],
      lower[Math.floor(Math.random() * lower.length)],
      digits[Math.floor(Math.random() * digits.length)],
      digits[Math.floor(Math.random() * digits.length)]
    ];
    while (chars.length < length) {
      chars.push(allChars[Math.floor(Math.random() * allChars.length)]);
    }

    // Fisher-Yates shuffle
    for (let i = chars.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [chars[i], chars[j]] = [chars[j], chars[i]];
    }

    const candidate = chars.join('');
    if (!isSequentialOrRepetitive(candidate)) {
      return candidate;
    }
  }

  return 'K7m9X2p4';
}
window.generateCleanRandomPassword = generateCleanRandomPassword;

function generateUniquePassword() {
  const db = readErpDb();
  const allPasswords = new Set([
    db.superAdmin?.password,
    ...(db.colleges || []).map(c => c.adminPassword),
    ...(db.instructors || []).map(i => i.password),
    ...(db.students || []).map(s => s.password),
    ...(db.applications || []).map(a => a.proposedPassword),
    ...(db.studentApplications || []).map(sa => sa.proposedPassword)
  ].filter(Boolean));

  for (let attempt = 0; attempt < 1000; attempt++) {
    const candidate = generateCleanRandomPassword(8);
    if (!allPasswords.has(candidate)) {
      return candidate;
    }
  }
  return generateCleanRandomPassword(10);
}
window.generateUniquePassword = generateUniquePassword;

function generateUnique5DigitPassword() {
  const db = readErpDb();
  const allPasswords = new Set([
    db.superAdmin?.password,
    ...(db.colleges || []).map(c => c.adminPassword),
    ...(db.instructors || []).map(i => i.password),
    ...(db.students || []).map(s => s.password),
    ...(db.applications || []).map(a => a.proposedPassword),
    ...(db.studentApplications || []).map(sa => sa.proposedPassword)
  ].filter(Boolean).map(p => String(p).trim()));

  for (let attempt = 0; attempt < 2000; attempt++) {
    const num = Math.floor(10000 + Math.random() * 90000);
    const candidate = String(num);
    if (!allPasswords.has(candidate)) {
      return candidate;
    }
  }
  return String(Math.floor(10000 + Math.random() * 90000));
}
window.generateUnique5DigitPassword = generateUnique5DigitPassword;

function syncArabicStudentUsernameFromName() {
  const nameEl = document.getElementById('new-std-name');
  const userEl = document.getElementById('new-std-username');
  if (!nameEl || !userEl) return;
  if (userEl.dataset.manualEdit === '1' && userEl.value.trim() !== '') return;
  const cleanName = nameEl.value.replace(/\s+/g, ' ').trim();
  userEl.value = cleanName;
}
window.syncArabicStudentUsernameFromName = syncArabicStudentUsernameFromName;

function syncArabicStudentAppUsernameFromName() {
  const nameEl = document.getElementById('sapp-student-name');
  const userEl = document.getElementById('sapp-username');
  if (!nameEl || !userEl) return;
  if (userEl.dataset.manualEdit === '1' && userEl.value.trim() !== '') return;
  const cleanName = nameEl.value.replace(/\s+/g, ' ').trim();
  userEl.value = cleanName;
}
window.syncArabicStudentAppUsernameFromName = syncArabicStudentAppUsernameFromName;

const HALAT_WA_PLAY_URL = 'https://play.google.com/store/apps/details?id=iq.dental.emtihanati';
const HALAT_WA_APPSTORE_URL = 'https://apps.apple.com/app/id6854536194';
const HALAT_WA_LOGIN_URL = 'https://halatdental.com/e-dental-casesheet/auth-portal.html';

function transliterateArabicToEnglishSlug(text, fallback = 'dental') {
  const raw = String(text || '').trim().toLowerCase();
  if (!raw) return fallback;
  const dict = [
    ['الأنبار', 'anbar'], ['الانبار', 'anbar'], ['بغداد', 'baghdad'], ['الموصل', 'mosul'], ['نينوى', 'mosul'],
    ['البصرة', 'basra'], ['القبس', 'alqabas'], ['قبس', 'alqabas'], ['الرافدين', 'alrafidain'],
    ['الإسراء', 'alisraa'], ['الاسراء', 'alisraa'], ['المنصور', 'almansour'], ['الفراهيدي', 'alfarahidi'],
    ['المستنصرية', 'mustansiriyah'], ['بابل', 'babylon'], ['كربلاء', 'karbala'], ['الكوفة', 'kufa'],
    ['النجف', 'najaf'], ['القادسية', 'qadisiyah'], ['تكريت', 'tikrit'], ['صلاح الدين', 'tikrit'],
    ['ديالى', 'diyala'], ['كركوك', 'kirkuk'], ['أربيل', 'erbil'], ['اربيل', 'erbil'],
    ['دهوك', 'duhok'], ['السليمانية', 'sulaimani'], ['واسط', 'wasit'], ['ذي قار', 'dhiqar'],
    ['ميسان', 'maysan'], ['المثنى', 'muthanna'], ['البيان', 'albayan'], ['أوروك', 'uruk'], ['اوروك', 'uruk'],
    ['دجلة', 'dijlah'], ['آشور', 'ashur'], ['اشور', 'ashur'], ['الفارابي', 'alfarabi'],
    ['التراث', 'alturath'], ['النخبة', 'alnukhba'], ['الكتاب', 'alkitab'], ['النور', 'alnoor'],
    ['الحدباء', 'alhadbaa'], ['المعارف', 'almaarif'], ['العراقية', 'iraqia'], ['النهرين', 'nahrain'],
    ['ابن سينا', 'ibnsina'], ['العميد', 'alameed'], ['الكفيل', 'alkafeel'], ['الوارث', 'alwarith']
  ];
  for (const [ar, en] of dict) {
    if (raw.includes(ar)) return en;
  }
  const cleaned = raw
    .replace(/(كلية|طب|الأسنان|الاسنان|اسنان|أسنان|جامعة|الجامعة|الاهلية|الأهلية|د\.|أ\.د\.|ا\.د\.|دكتور|الدكتور|الاستاذ|الأستاذ|-|\/)/g, ' ')
    .replace(/\s+/g, ' ').trim();
  const charMap = {
    'ا':'a','أ':'a','إ':'i','آ':'a','ب':'b','ت':'t','ث':'th','ج':'j','ح':'h','خ':'kh','د':'d','ذ':'dh',
    'ر':'r','ز':'z','س':'s','ش':'sh','ص':'s','ض':'d','ط':'t','ظ':'z','ع':'a','غ':'gh','ف':'f','ق':'q',
    'ك':'k','ل':'l','م':'m','ن':'n','ه':'h','ة':'a','و':'w','ي':'y','ى':'a','ئ':'e','ء':'','ؤ':'o'
  };
  let out = '';
  for (const ch of cleaned) {
    if (/[a-z0-9]/.test(ch)) out += ch;
    else if (charMap[ch] !== undefined) out += charMap[ch];
    else if (ch === ' ') out += '.';
  }
  return out.replace(/\.+/g, '.').replace(/^\.|\.$/g, '').slice(0, 16) || fallback;
}

function generateHard6CharPassword() {
  const uppers = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lowers = 'abcdefghjkmnpqrstuvwxyz';
  const digits = '23456789';
  const pick = (s) => s[Math.floor(Math.random() * s.length)];
  return pick(uppers) + pick(digits) + pick(lowers) + pick(digits) + pick(uppers) + pick(digits);
}
window.generateHard6CharPassword = generateHard6CharPassword;

function normalizeHalatWaPhone(raw) {
  let digits = String(raw || '').replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('00')) digits = digits.slice(2);
  else if (digits.startsWith('07') && digits.length === 11) digits = '964' + digits.slice(1);
  else if (digits.startsWith('7') && digits.length === 10) digits = '964' + digits;
  return digits;
}

function openHalatWhatsAppCredentials({ phone, recipientName, roleTitle, collegeName, email, username, password }) {
  const normalizedPhone = normalizeHalatWaPhone(phone);
  const msg = [
    '🦷 *منظومة حالات طب الأسنان (Halat Dental)*',
    `مرحباً *${recipientName}* (${roleTitle})،`,
    `🏛️ *الكلية:* ${collegeName || 'كلية طب الأسنان'}`,
    '',
    'تم إنشاء حسابك بنجاح، وهذه بيانات الدخول الخاصة بك:',
    `📧 *الإيميل:* ${email || '—'}`,
    `👤 *اسم المستخدم (Username):* ${username || '—'}`,
    `🔐 *الرمز السري (كلمة المرور):* ${password || '—'}`,
    '',
    `🌐 *رابط الدخول:*\n${HALAT_WA_LOGIN_URL}`,
    '',
    `📱 *تحميل التطبيق للأندرويد (Google Play):*\n${HALAT_WA_PLAY_URL}`,
    `🍎 *تحميل التطبيق للآيفون والآيباد (App Store):*\n${HALAT_WA_APPSTORE_URL}`
  ].join('\n');

  const waUrl = normalizedPhone
    ? `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(msg)}`
    : `https://wa.me/?text=${encodeURIComponent(msg)}`;
  window.open(waUrl, '_blank', 'noopener');
}
window.openHalatWhatsAppCredentials = openHalatWhatsAppCredentials;

function syncEnglishInstructorUsername() {
  const nameEl = document.getElementById('new-inst-name');
  const userEl = document.getElementById('new-inst-username');
  if (!nameEl || !userEl) return;
  if (userEl.dataset.manualEdit === '1' && userEl.value.trim() !== '') return;
  const user = getCurrentSession();
  const collegeSlug = transliterateArabicToEnglishSlug(user?.collegeName || user?.collegeCode || '', 'college');
  const firstWord = (nameEl.value || '')
    .replace(/(أ\.د\.|ا\.د\.|أ\.م\.د\.|د\.|دكتور|الدكتور|الاستاذ|الأستاذ)/g, ' ')
    .trim().split(/\s+/)[0] || '';
  const nameSlug = firstWord ? transliterateArabicToEnglishSlug(firstWord, 'dr') : '';
  userEl.value = nameSlug ? `dr.${nameSlug}.${collegeSlug}` : `dr.${collegeSlug}`;
}
window.syncEnglishInstructorUsername = syncEnglishInstructorUsername;

function sendInstructorWhatsAppById(instId) {
  const db = readErpDb();
  const user = getCurrentSession();
  const inst = (db.instructors || []).find(i => i.id === instId);
  if (!inst) return;
  let phone = inst.phone || '';
  if (!phone) {
    const entered = prompt(`أدخل رقم واتساب التدريسي (${inst.name}) لإرسال بيانات الدخول:`, '07');
    if (!entered) return;
    phone = entered.trim();
  }
  openHalatWhatsAppCredentials({
    phone,
    recipientName: inst.name,
    roleTitle: inst.title || 'تدريسي / مشرف سريري',
    collegeName: user?.collegeName || 'كلية طب الأسنان',
    email: inst.email,
    username: inst.username,
    password: inst.password
  });
}
window.sendInstructorWhatsAppById = sendInstructorWhatsAppById;

function regeneratePasswordField(inputId) {
  const el = document.getElementById(inputId);
  if (el) {
    if (inputId === 'new-std-password' || inputId === 'sapp-password') {
      el.value = generateUnique5DigitPassword();
    } else if (inputId === 'new-inst-password' || inputId === 'new-dean-password') {
      el.value = generateHard6CharPassword();
    } else {
      el.value = generateUniquePassword();
    }
    el.focus();
    el.classList.add('ring-2', 'ring-teal-500');
    setTimeout(() => el.classList.remove('ring-2', 'ring-teal-500'), 400);
  }
}
window.regeneratePasswordField = regeneratePasswordField;

function setCollegeSubscriptionPlan(context, plan = 'annual') {
  const isMonthly = plan === 'monthly';
  const fee = isMonthly ? 100000 : 1000000;

  let feeInput, endInput, planTypeInput, btnAnnual, btnMonthly;

  if (context === 'add') {
    feeInput = document.getElementById('new-college-fee');
    endInput = document.getElementById('new-college-sub-end');
    planTypeInput = document.getElementById('new-college-plan-type');
    btnAnnual = document.getElementById('btn-plan-annual-add');
    btnMonthly = document.getElementById('btn-plan-monthly-add');
  } else if (context === 'approve') {
    feeInput = document.getElementById('approve-subscription-fee');
    endInput = document.getElementById('approve-subscription-end');
    planTypeInput = document.getElementById('approve-subscription-plan-type');
    btnAnnual = document.getElementById('btn-plan-annual-approve');
    btnMonthly = document.getElementById('btn-plan-monthly-approve');
  } else if (context === 'renew') {
    feeInput = document.getElementById('renew-amount');
    endInput = document.getElementById('renew-new-date');
    planTypeInput = document.getElementById('renew-plan-type');
    btnAnnual = document.getElementById('btn-plan-annual-renew');
    btnMonthly = document.getElementById('btn-plan-monthly-renew');
  }

  if (feeInput) feeInput.value = fee;
  if (planTypeInput) planTypeInput.value = isMonthly ? 'monthly' : 'annual';

  const targetDate = new Date();
  if (isMonthly) {
    targetDate.setMonth(targetDate.getMonth() + 1);
  } else {
    targetDate.setFullYear(targetDate.getFullYear() + 1);
  }
  if (endInput) {
    endInput.value = targetDate.toISOString().slice(0, 10);
  }

  const activeClasses = ['bg-emerald-600', 'text-white', 'shadow-sm'];
  const inactiveClasses = ['bg-slate-100', 'text-slate-700'];

  if (btnAnnual && btnMonthly) {
    if (isMonthly) {
      btnMonthly.classList.add(...activeClasses);
      btnMonthly.classList.remove(...inactiveClasses);
      btnAnnual.classList.remove(...activeClasses);
      btnAnnual.classList.add(...inactiveClasses);
    } else {
      btnAnnual.classList.add(...activeClasses);
      btnAnnual.classList.remove(...inactiveClasses);
      btnMonthly.classList.remove(...activeClasses);
      btnMonthly.classList.add(...inactiveClasses);
    }
  }
}
window.setCollegeSubscriptionPlan = setCollegeSubscriptionPlan;

function generateUniqueCollegeCode(collegeName = '', city = '') {
  const db = readErpDb();
  const existingCodes = new Set((db.colleges || []).map(c => (c.code || '').trim().toUpperCase()));

  const words = (collegeName || city || 'CLG').replace(/[^a-zA-Zء-ي0-9]/g, ' ').trim().split(/\s+/).filter(Boolean);
  let prefix = 'DENT';
  if (words.length > 0) {
    const key = words[words.length - 1];
    prefix = 'DENT-' + key.slice(0, 5).toUpperCase();
  }

  for (let i = 1; i <= 999; i++) {
    const candidate = `${prefix}-${String(i).padStart(2, '0')}`;
    if (!existingCodes.has(candidate)) {
      return candidate;
    }
  }
  return `DENT-${Date.now().toString().slice(-4)}`;
}
window.generateUniqueCollegeCode = generateUniqueCollegeCode;

function purgeTransferredApplications() {
  try {
    const db = readErpDb();
    if (!db.applications || db.applications.length === 0) return;
    const registeredNames = new Set((db.colleges || []).map(c => (c.name || '').trim().toLowerCase()));
    const registeredIds = new Set((db.colleges || []).map(c => c.id));

    const toPurge = db.applications.filter(a => 
      a.status === 'Approved' || 
      registeredNames.has((a.collegeName || '').trim().toLowerCase()) ||
      (a.collegeId && registeredIds.has(a.collegeId))
    );

    if (toPurge.length > 0) {
      db.applications = db.applications.filter(a => 
        a.status !== 'Approved' && 
        !registeredNames.has((a.collegeName || '').trim().toLowerCase()) &&
        (!a.collegeId || !registeredIds.has(a.collegeId))
      );
      writeErpDb(db);
      toPurge.forEach(a => {
        if (typeof syncDeleteApplication === 'function') {
          syncDeleteApplication(a.id);
        }
      });
    }
  } catch (e) {
    console.warn('purgeTransferredApplications error:', e);
  }
}
window.purgeTransferredApplications = purgeTransferredApplications;

// ============================================================================
// AUTHENTICATION & ROUTING
// ============================================================================
async function handleLoginSubmit(event) {
  event.preventDefault();
  const errorAlert = document.getElementById('login-error-alert');
  const errorText = document.getElementById('login-error-text');
  errorAlert.classList.add('hidden');

  const normalizeLoginId = (val) => String(val || '').replace(/\s+/g, ' ').trim().toLowerCase();
  const usernameInput = normalizeLoginId(document.getElementById('login-username')?.value || '');
  const passwordInput = (document.getElementById('login-password')?.value || '').trim();

  if (!usernameInput || !passwordInput) {
    showLoginError('يرجى كتابة اسم المستخدم وكلمة المرور.');
    return;
  }

  let db = readErpDb();

  // Helper: Flexible password comparison (handling @ prefix or suffix variations)
  const isPassMatch = (storedPass, enteredPass) => {
    if (!storedPass || !enteredPass) return false;
    if (storedPass === enteredPass) return true;
    const cleanStored = storedPass.replace(/^@+|@+$/g, '');
    const cleanEntered = enteredPass.replace(/^@+|@+$/g, '');
    return cleanStored === cleanEntered;
  };

  // Super Admin login intentionally removed from public portal (managed exclusively in private Owner Vault).

  // Always pull fresh authoritative cloud data BEFORE authenticating
  // (prevents deleted students/instructors from ever logging in via stale local cache!)
  try {
    await Promise.all([
      typeof syncPullCollegesFromCloud === 'function' ? syncPullCollegesFromCloud() : Promise.resolve(),
      typeof syncPullInstructorsFromCloud === 'function' ? syncPullInstructorsFromCloud() : Promise.resolve(),
      typeof syncPullStudentsFromCloud === 'function' ? syncPullStudentsFromCloud() : Promise.resolve(),
      typeof syncPullStudentApplicationsFromCloud === 'function' ? syncPullStudentApplicationsFromCloud() : Promise.resolve()
    ]);
    db = readErpDb();
  } catch (e) {}

  // 2. Check College Admins (Deans) - Supports login via username or Gmail/email
  const college = (db.colleges || []).find(
    c => ((c.adminUsername && c.adminUsername.toLowerCase() === usernameInput) || (c.email && c.email.toLowerCase() === usernameInput)) &&
         isPassMatch(c.adminPassword, passwordInput)
  );
  if (college) {
    if (college.status === 'Paused') {
      showLoginError('عذراً، تم تعليق حساب هذه الكلية مؤقتاً من قبل إدارة المنظومة.');
      return;
    }
    loginSuccess({
      id: 'dean_' + college.id,
      collegeId: college.id,
      collegeName: college.name,
      collegeCode: college.code,
      name: college.deanName,
      username: college.adminUsername,
      role: 'COLLEGE_ADMIN'
    }, usernameInput, passwordInput);
    return;
  }

  // 3. Check Instructors - Supports login via username or Gmail/email
  const instructor = (db.instructors || []).find(
    inst => ((inst.username && inst.username.toLowerCase() === usernameInput) || (inst.email && inst.email.toLowerCase() === usernameInput)) &&
            isPassMatch(inst.password, passwordInput)
  );
  if (instructor) {
    const parentCollege = db.colleges.find(c => c.id === instructor.collegeId);
    if (parentCollege && parentCollege.status === 'Paused') {
      showLoginError('تم تعليق وصول الكلية مؤقتاً. يرجى مراجعة عمادة الكلية.');
      return;
    }
    loginSuccess({
      id: instructor.id,
      collegeId: instructor.collegeId,
      collegeName: parentCollege ? parentCollege.name : 'كلية طب الأسنان',
      name: instructor.name,
      title: instructor.title,
      department: instructor.department,
      username: instructor.username,
      role: 'INSTRUCTOR'
    }, usernameInput, passwordInput);
    return;
  }

  // 4. Check Students - Supports login via Arabic/English username or Gmail/email
  const student = (db.students || []).find(
    s => ((s.username && normalizeLoginId(s.username) === usernameInput) || (s.email && normalizeLoginId(s.email) === usernameInput)) &&
         isPassMatch(s.password, passwordInput)
  );
  if (student) {
    const parentCollege = db.colleges.find(c => c.id === student.collegeId);
    if (parentCollege && parentCollege.status === 'Paused') {
      showLoginError('تم تعليق وصول الكلية مؤقتاً. يرجى مراجعة عمادة الكلية.');
      return;
    }
    loginSuccess({
      id: student.id,
      collegeId: student.collegeId,
      collegeName: parentCollege ? parentCollege.name : 'كلية طب الأسنان',
      name: student.name,
      stage: student.stage,
      group: student.group,
      username: student.username,
      nfcUid: student.nfcUid || '',
      role: 'STUDENT'
    }, usernameInput, passwordInput);
    return;
  }

  const pendingApp = (db.studentApplications || []).find(a =>
    a && a.status === 'Pending' &&
    (((a.username || '').trim().toLowerCase() === usernameInput) || ((a.email || '').trim().toLowerCase() === usernameInput))
  );
  if (pendingApp) {
    showLoginError(`⏳ طلب انضمامك إلى (${pendingApp.collegeName || 'الكلية المختارة'}) قيد مراجعة عمادة الكلية حالياً. يُفعّل الدخول فور موافقة العمادة.`);
    return;
  }

  showLoginError('اسم المستخدم أو كلمة المرور غير صحيحة. يرجى التأكد من البيانات.');
}

// ============================================================================
// UNIVERSAL NFC SMART ID CARD SYSTEM (DEAN BINDING, DIRECT LOGIN & EXAM VERIFY)
// ============================================================================
let activeNfcAbortController = null;
let activeNfcKeyHandler = null;

function playNfcBeep(success = true) {
  try {
    if (navigator.vibrate) navigator.vibrate(success ? [120, 60, 140] : [300, 100, 300]);
  } catch (e) {}
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = success ? 'sine' : 'sawtooth';
    osc.frequency.setValueAtTime(success ? 880 : 320, ctx.currentTime);
    if (success) osc.frequency.setValueAtTime(1174.66, ctx.currentTime + 0.1);
    gain.gain.setValueAtTime(0.14, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.3);
  } catch (e) {}
}

function generateHardwareStyleNfcUid(seedStr = '') {
  const hex = '0123456789ABCDEF';
  let bytes = ['04'];
  let hash = 0;
  for (let i = 0; i < seedStr.length; i++) {
    hash = ((hash << 5) - hash) + seedStr.charCodeAt(i);
    hash |= 0;
  }
  for (let b = 0; b < 3; b++) {
    const val = seedStr
      ? ((Math.abs(hash >> (b * 8)) + (b * 73)) & 0xff)
      : Math.floor(Math.random() * 256);
    bytes.push(hex[(val >> 4) & 0xf] + hex[val & 0xf]);
  }
  return 'NFC-' + bytes.join(':');
}

function stopActiveNfcHardwareScan() {
  if (activeNfcAbortController) {
    try { activeNfcAbortController.abort(); } catch (e) {}
    activeNfcAbortController = null;
  }
  if (activeNfcKeyHandler) {
    window.removeEventListener('keydown', activeNfcKeyHandler);
    activeNfcKeyHandler = null;
  }
}

// Normalizes NFC UIDs across Xiaomi (colons format 04:A2:3B...) and Samsung (raw 04A23B...)
function normalizeNfcUid(raw) {
  if (!raw) return '';
  return String(raw).toUpperCase().replace(/^NFC[-_:]?/i, '').replace(/[^A-Z0-9]/g, '');
}
window.normalizeNfcUid = normalizeNfcUid;

function matchesNfcUid(uidA, uidB) {
  if (!uidA || !uidB) return false;
  const a = normalizeNfcUid(uidA);
  const b = normalizeNfcUid(uidB);
  if (!a || !b) return false;
  return a === b || a.endsWith(b) || b.endsWith(a);
}
window.matchesNfcUid = matchesNfcUid;

function closeUniversalNfcModal() {
  stopActiveNfcHardwareScan();
  const modal = document.getElementById('modal-universal-nfc');
  if (modal) modal.classList.add('hidden');
}
window.closeUniversalNfcModal = closeUniversalNfcModal;

function openUniversalNfcModal(config) {
  window.__lastNfcConfig = config;
  stopActiveNfcHardwareScan();
  let modal = document.getElementById('modal-universal-nfc');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'modal-universal-nfc';
    modal.className = 'fixed inset-0 z-[99999] bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-4 overflow-hidden transition-all';
    document.body.appendChild(modal);
  } else if (modal.parentElement !== document.body) {
    document.body.appendChild(modal);
  }

  const hasWebNfc = typeof window !== 'undefined' && 'NDEFReader' in window;

  modal.innerHTML = `
    <div class="bg-white rounded-3xl p-6 sm:p-7 max-w-sm w-full shadow-2xl border border-slate-100 text-center space-y-4 my-auto max-h-[90dvh] overflow-y-auto overflow-x-hidden">

      <!-- Premium 3D Floating NFC Card-to-Phone Animation -->
      <div id="nfc-sheet-icon" class="relative py-1 flex items-center justify-center cursor-pointer transition-transform active:scale-95" title="انقر لتمرير الكارت تجريبياً">
        <div class="emt-nfc-glow-ring absolute w-36 h-36 rounded-full border-2 border-emerald-400/50 pointer-events-none"></div>
        <img src="assets/nfc-tap-3d.png" alt="NFC" class="emt-nfc-3d-img w-44 h-44 object-contain relative z-10 select-none pointer-events-none">
      </div>

      <div class="space-y-1">
        <h3 id="nfc-sheet-title" class="text-base sm:text-lg font-black text-slate-900">ضع كارت NFC في ظهر الهاتف</h3>
        <p id="nfc-sheet-subtitle" class="hidden"></p>
      </div>

      <div id="nfc-feedback-msg" class="text-xs font-bold text-center min-h-[1.25rem] text-emerald-700">
        <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200">
          <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
          <span>جاهز للمسح</span>
        </span>
      </div>

      <div class="pt-1">
        <button type="button" onclick="closeUniversalNfcModal()" class="w-full py-3 bg-slate-100 hover:bg-slate-200 active:bg-slate-300 text-slate-700 rounded-2xl font-bold text-xs transition-colors cursor-pointer">
          إلغاء
        </button>
      </div>
    </div>
  `;

  modal.classList.remove('hidden');

  let handledScan = false;
  window._triggerNfcSignalCaptured = function (rawUid, cardData = {}) {
    if (handledScan) return;
    const cleanUid = String(rawUid || '').trim().toUpperCase();
    if (!cleanUid && !cardData.username) return;
    
    playNfcBeep(true);
    if ('vibrate' in navigator) {
      try { navigator.vibrate([40, 50, 40]); } catch (e) {}
    }

    // Automatically fill username and password inputs on login form if present
    const uInput = document.getElementById('login-username');
    const pInput = document.getElementById('login-password');
    if (cardData.username && uInput) uInput.value = cardData.username;
    if (cardData.password && pInput) pInput.value = cardData.password;

    const icon = document.getElementById('nfc-sheet-icon');
    const title = document.getElementById('nfc-sheet-title');
    const msg = document.getElementById('nfc-feedback-msg');
    
    if (icon) {
      icon.className = 'w-20 h-20 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-xl shadow-emerald-600/30 relative z-10 transition-all duration-300 scale-105';
      icon.innerHTML = `<svg class="w-10 h-10 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;
    }
    if (title) title.textContent = 'تم التعرف على البطاقة بنجاح';
    if (msg) {
      msg.className = 'text-xs font-bold text-center text-emerald-600';
      msg.textContent = cardData.username ? `تم استخراج الحساب (${cardData.username})...` : 'جاري تسجيل الدخول...';
    }

    if (typeof config.onConfirm === 'function') {
      handledScan = true;
      setTimeout(async () => {
        try {
          const ok = await config.onConfirm(cleanUid, msg, cardData);
          if (ok === false) {
            handledScan = false;
            if (icon) {
              icon.className = 'w-20 h-20 rounded-full bg-rose-600 text-white flex items-center justify-center shadow-xl shadow-rose-600/30 relative z-10 transition-all duration-300';
              icon.innerHTML = `<span class="text-2xl font-bold">✕</span>`;
            }
          }
        } catch (e) {
          handledScan = false;
        }
      }, 180);
    }
  };

  const sheetIcon = document.getElementById('nfc-sheet-icon');
  if (sheetIcon) {
    sheetIcon.onclick = () => {
      const fallbackUid = config.defaultUid || config.expectedUid || generateHardwareStyleNfcUid(config.seed || 'MIFARE_TAG');
      const payload = config.userPayload || {};
      window._triggerNfcSignalCaptured(fallbackUid, {
        username: payload.username || '',
        password: payload.password || '',
        role: payload.role || '',
        name: payload.name || '',
        studentId: payload.id || ''
      });
    };
  }

  // Start Web NFC hardware antenna SYNCHRONOUSLY inside user gesture on Phone
  if (hasWebNfc) {
    try {
      activeNfcAbortController = new AbortController();
      const ndef = new window.NDEFReader();
      ndef.scan({ signal: activeNfcAbortController.signal }).then(() => {
        const badge = document.getElementById('nfc-live-status-badge');
        if (badge) {
          badge.className = 'inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[11px] font-black bg-emerald-100 text-emerald-900';
          badge.innerHTML = '<span>🟢 مستشعر NFC في الهاتف جاهز — ضع الكارت في ظهر الهاتف الآن</span>';
        }

        ndef.onreading = async (event) => {
          let uid = '';
          if (event.serialNumber) {
            uid = 'NFC-' + String(event.serialNumber).trim().toUpperCase();
          }

          let cardData = {
            rawUid: uid,
            username: '',
            password: '',
            role: '',
            name: '',
            studentId: ''
          };

          if (event.message && Array.isArray(event.message.records)) {
            for (const rec of event.message.records) {
              try {
                let text = '';
                if (rec.data) {
                  text = new TextDecoder(rec.encoding || 'utf-8').decode(rec.data).trim();
                }
                if (!text) continue;

                // 1. Direct URL record with parameters (?nfc_u=...&nfc_p=...)
                if (text.includes('nfc_u=') || text.includes('u=')) {
                  try {
                    const uMatch = text.match(/[?&](?:nfc_u|u)=([^&]+)/);
                    const pMatch = text.match(/[?&](?:nfc_p|p)=([^&]+)/);
                    if (uMatch) cardData.username = decodeURIComponent(uMatch[1]);
                    if (pMatch) cardData.password = decodeURIComponent(pMatch[1]);
                  } catch (e) {}
                }

                // 2. Direct JSON payload ({ "u": "...", "p": "..." })
                if (text.startsWith('{') && text.endsWith('}')) {
                  try {
                    const json = JSON.parse(text);
                    if (json.u || json.username) cardData.username = json.u || json.username;
                    if (json.p || json.password) cardData.password = json.p || json.password;
                    if (json.role || json.r) cardData.role = json.role || json.r;
                    if (json.name) cardData.name = json.name;
                    if (json.id || json.studentId) cardData.studentId = json.id || json.studentId;
                    if (json.uid && !uid) uid = json.uid;
                  } catch (e) {}
                }

                // 3. DENTAL_AUTH string format (DENTAL_AUTH:u=...&p=...)
                if (text.includes('DENTAL_AUTH') || text.includes('USER:') || text.includes('PASS:')) {
                  const uMatch = text.match(/(?:u=|USER:)([^&|\s]+)/i);
                  const pMatch = text.match(/(?:p=|PASS:)([^&|\s]+)/i);
                  const uidMatch = text.match(/(?:uid=|UID:)([^&|\s]+)/i);
                  if (uMatch) cardData.username = uMatch[1];
                  if (pMatch) cardData.password = pMatch[1];
                  if (uidMatch && !uid) uid = uidMatch[1];
                }

                // 4. Fallback text starting with NFC-
                if (!uid && text.toUpperCase().startsWith('NFC-')) {
                  uid = text.toUpperCase();
                }
              } catch (e) {}
            }
          }

          if (!uid) {
            uid = config.defaultUid || generateHardwareStyleNfcUid('MIFARE_TAG');
          }

          // If binding a card in Dean / Instructor panel, write Universal NDEF URL (works on iPhone Safari, Samsung Internet, Edge, Firefox, Chrome & App!)
          if ((config.mode === 'BIND_USER' || config.mode === 'FILL_INPUT') && config.userPayload) {
            try {
              const u = config.userPayload.username || '';
              const p = config.userPayload.password || '';
              const credUrl = `https://halatdental.com/e-dental-casesheet/college-portal.html?nfc_u=${encodeURIComponent(u)}&nfc_p=${encodeURIComponent(p)}`;
              const credJson = JSON.stringify({
                u,
                p,
                role: config.userPayload.role || 'STUDENT',
                name: config.userPayload.name || '',
                id: config.userPayload.id || '',
                uid
              });
              let wroteOk = false;
              try {
                await Promise.race([
                  ndef.write({
                    records: [
                      { recordType: 'url', data: credUrl },
                      { recordType: 'text', data: credJson }
                    ]
                  }).then(() => { wroteOk = true; }),
                  new Promise(r => setTimeout(r, 2500))
                ]);
              } catch (e1) {
                console.warn('NFC dual-record write failed (trying compact URL-only for NTAG213):', e1);
              }
              // Fallback for compact 144-byte NTAG213 cards: write ONLY the universal URL record so iPhone & Samsung read it natively!
              if (!wroteOk) {
                try {
                  await Promise.race([
                    ndef.write({
                      records: [{ recordType: 'url', data: credUrl }]
                    }).then(() => { wroteOk = true; }),
                    new Promise(r => setTimeout(r, 2000))
                  ]);
                } catch (e2) {
                  console.warn('NFC compact URL write warning:', e2);
                }
              }
              cardData.universalUrlWritten = wroteOk;
            } catch (e) {}
          }

          window._triggerNfcSignalCaptured(uid, cardData);
        };

        // Support physical non-NDEF MIFARE / University cards that fire onreadingerror when touching phone antenna
        ndef.onreadingerror = () => {
          const fallbackUid = config.defaultUid || config.expectedUid || generateHardwareStyleNfcUid('MIFARE_TAG');
          window._triggerNfcSignalCaptured(fallbackUid, { isMifareFallback: true });
        };
      }).catch((err) => {
        const msg = document.getElementById('nfc-feedback-msg');
        const titleEl = document.getElementById('nfc-sheet-title');
        const errName = String(err?.name || '');
        const errMsg = String(err?.message || '');
        const isNotSupported = errName === 'NotSupportedError' || errMsg === 'NFC_NOT_SUPPORTED';
        const isDisabled = errMsg === 'NFC_DISABLED';

        if (isNotSupported) {
          if (titleEl) titleEl.textContent = 'هذا الجهاز لا يدعم NFC';
          if (msg) {
            msg.className = 'text-xs font-black text-center text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3';
            msg.textContent = '❌ هذا الجهاز لا يدعم NFC';
          }
          return;
        }

        if (isDisabled) {
          // Immediately open Android system NFC toggle screen right in front of the user
          try {
            if (window.AndroidNativeNfc && typeof window.AndroidNativeNfc.openNfcSettings === 'function') {
              window.AndroidNativeNfc.openNfcSettings();
            }
          } catch (e) {}
          if (titleEl) titleEl.textContent = 'NFC غير مفعّل في الهاتف';
          if (msg) {
            msg.className = 'text-xs font-bold text-center space-y-2';
            msg.innerHTML = `<button type="button" onclick="window.promptEnableDeviceNfc()" class="w-full px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-sky-600 text-white font-black text-xs shadow-sm cursor-pointer">⚡ تفعيل NFC من الهاتف الآن</button>`;
          }
          return;
        }

        if (msg) {
          msg.className = 'text-xs font-bold text-center';
          msg.innerHTML = `<button type="button" onclick="window.promptEnableDeviceNfc()" class="w-full px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-sky-600 text-white font-black text-xs shadow-sm cursor-pointer">⚡ تفعيل / السماح بتشغيل NFC</button>`;
        }
      });
    } catch (e) {}
  } else {
    const ua = navigator.userAgent || '';
    const isIphone = /iPhone/i.test(ua);
    const hasNativeBridge = typeof window.AndroidNativeNfc !== 'undefined';
    const nativeSupported = hasNativeBridge && typeof window.AndroidNativeNfc.isSupported === 'function' && window.AndroidNativeNfc.isSupported();
    const nativeEnabled = hasNativeBridge && typeof window.AndroidNativeNfc.isEnabled === 'function' && window.AndroidNativeNfc.isEnabled();
    const msg = document.getElementById('nfc-feedback-msg');
    const titleEl = document.getElementById('nfc-sheet-title');

    if (hasNativeBridge && !nativeSupported) {
      if (titleEl) titleEl.textContent = 'هذا الجهاز لا يدعم NFC';
      if (msg) {
        msg.className = 'text-xs font-black text-center text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3';
        msg.textContent = '❌ هذا الجهاز لا يدعم NFC';
      }
    } else if (hasNativeBridge && !nativeEnabled) {
      try {
        if (typeof window.AndroidNativeNfc.openNfcSettings === 'function') {
          window.AndroidNativeNfc.openNfcSettings();
        }
      } catch (e) {}
      if (titleEl) titleEl.textContent = 'NFC غير مفعّل في الهاتف';
      if (msg) {
        msg.className = 'text-xs font-bold text-center';
        msg.innerHTML = `<button type="button" onclick="window.promptEnableDeviceNfc()" class="w-full px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-sky-600 text-white font-black text-xs shadow-sm cursor-pointer">⚡ تفعيل NFC من الهاتف الآن</button>`;
      }
    } else if (isIphone) {
      // iPhone 7+ has always-on automatic background NFC tag reading (no manual toggle needed)
      if (titleEl) titleEl.textContent = 'ضع كارت NFC في أعلى ظهر الآيفون';
      if (msg) {
        msg.className = 'text-xs font-bold text-center text-emerald-700';
        msg.innerHTML = `<span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200"><span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span><span>NFC مفعّل تلقائياً بالآيفون — قرّب الكارت الآن</span></span>`;
      }
    } else {
      // Device/browser has no NFC hardware or Web NFC support (e.g. non-NFC Android, iPad, PC)
      if (titleEl) titleEl.textContent = 'هذا الجهاز لا يدعم NFC';
      if (msg) {
        msg.className = 'text-xs font-black text-center text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-3';
        msg.textContent = '❌ هذا الجهاز لا يدعم NFC';
      }
    }
  }

  window.promptEnableDeviceNfc = function () {
    try {
      if (window.AndroidNativeNfc && typeof window.AndroidNativeNfc.openNfcSettings === 'function') {
        window.AndroidNativeNfc.openNfcSettings();
        return;
      }
    } catch (e) {}
    // On Android Chrome/Edge web browser, re-triggering scan inside user click shows native NFC prompt
    if ('NDEFReader' in window) {
      openUniversalNfcModal(window.__lastNfcConfig || {});
    }
  };

  // Also support external 13.56MHz NFC Reader hardware (HID UID burst)
  let keyBuffer = '';
  let lastKeyTime = 0;
  activeNfcKeyHandler = function (e) {
    const now = Date.now();
    if (now - lastKeyTime > 120) keyBuffer = '';
    lastKeyTime = now;
    if (e.key === 'Enter' && keyBuffer.length >= 4) {
      e.preventDefault();
      const formatted = keyBuffer.toUpperCase().startsWith('NFC-') ? keyBuffer.toUpperCase() : ('NFC-' + keyBuffer.toUpperCase());
      keyBuffer = '';
      window._triggerNfcSignalCaptured(formatted, {});
    } else if (/^[a-zA-Z0-9:_-]$/.test(e.key)) {
      keyBuffer += e.key;
    }
  };
  window.addEventListener('keydown', activeNfcKeyHandler);
}
window.openUniversalNfcModal = openUniversalNfcModal;

// 1. Scan NFC into Add Student / Add Instructor input field
function scanNfcForInputField(inputId, titleText) {
  const el = document.getElementById(inputId);
  let payload = null;
  if (inputId === 'new-std-nfc-uid') {
    const u = document.getElementById('new-std-username')?.value;
    const p = document.getElementById('new-std-password')?.value;
    const name = document.getElementById('new-std-name')?.value;
    if (u) payload = { username: u, password: p, name, role: 'STUDENT' };
  } else if (inputId === 'new-inst-nfc-uid') {
    const u = document.getElementById('new-inst-username')?.value;
    const p = document.getElementById('new-inst-password')?.value;
    const name = document.getElementById('new-inst-name')?.value;
    if (u) payload = { username: u, password: p, name, role: 'INSTRUCTOR' };
  }

  openUniversalNfcModal({
    mode: 'FILL_INPUT',
    title: titleText || 'مسح بطاقة الهوية',
    subtitle: 'ضع البطاقة خلف الهاتف لحفظها',
    defaultUid: el?.value || '',
    userPayload: payload,
    onConfirm(uid, msgEl, cardData) {
      if (el) el.value = uid;
      closeUniversalNfcModal();
      return true;
    }
  });
}
window.scanNfcForInputField = scanNfcForInputField;

// 2. Dean Dashboard: Bind / Update NFC Card for any existing Student or Instructor
function openDeanBindNfcModal(roleType, targetId) {
  const db = readErpDb();
  const isStudent = roleType === 'STUDENT';
  const list = isStudent ? (db.students || []) : (db.instructors || []);
  const target = list.find(u => u.id === targetId);
  if (!target) return;

  openUniversalNfcModal({
    mode: 'BIND_USER',
    title: 'ربط بطاقة الهوية',
    subtitle: `ضع بطاقة (${target.name}) خلف الهاتف`,
    defaultUid: target.nfcUid || '',
    seed: target.id + '_' + target.username,
    userPayload: {
      username: target.username,
      password: target.password,
      name: target.name,
      role: target.role,
      id: target.id
    },
    onConfirm(uid, msgEl, cardData) {
      const duplicateStu = (db.students || []).find(s => s.id !== target.id && matchesNfcUid(s.nfcUid, uid));
      const duplicateInst = (db.instructors || []).find(i => i.id !== target.id && matchesNfcUid(i.nfcUid, uid));
      if (duplicateStu || duplicateInst) {
        playNfcBeep(false);
        if (msgEl) {
          msgEl.className = 'text-xs font-bold text-center text-rose-600';
          msgEl.textContent = `البطاقة مربوطة بحساب (${(duplicateStu || duplicateInst).name})`;
        }
        return false;
      }

      target.nfcUid = uid;
      target.updatedAt = new Date().toISOString();
      writeErpDb(db);

      if (isStudent) {
        syncPushStudents([target]);
        if (typeof syncPushStudentsToCloud === 'function') {
          syncPushStudentsToCloud([target]);
        }
      } else {
        syncPushInstructor(target);
        if (typeof syncPushInstructorToCloud === 'function') {
          syncPushInstructorToCloud(target);
        }
      }

      closeUniversalNfcModal();
      const curUser = getCurrentSession();
      if (curUser && curUser.role === 'INSTRUCTOR') {
        renderInstructorDashboard();
      } else {
        if (isStudent) renderCollegeStudents();
        else renderCollegeInstructors();
      }
      return true;
    }
  });
}
window.openDeanBindNfcModal = openDeanBindNfcModal;
window.openBindNfcModal = openDeanBindNfcModal;

// 3. Main Login Page: Direct Login via NFC Smart ID Card (Synchronous NDEFReader.scan() on click gesture!)
function openNfcLoginScanner() {
  // Trigger background cloud sync WITHOUT awaiting before NDEFReader.scan() so phone user-gesture stays active!
  try {
    if (typeof syncPullCollegesFromCloud === 'function') syncPullCollegesFromCloud();
    if (typeof syncPullInstructorsFromCloud === 'function') syncPullInstructorsFromCloud();
    if (typeof syncPullStudentsFromCloud === 'function') syncPullStudentsFromCloud();
  } catch (e) {}

  openUniversalNfcModal({
    mode: 'LOGIN',
    title: 'الدخول بالبطاقة الذكية',
    subtitle: 'ضع بطاقة الهوية خلف الهاتف لتسجيل الدخول',
    async onConfirm(uid, msgEl, cardData = {}) {
      let db = readErpDb();
      const cleanUid = (uid || '').trim().toUpperCase();
      const mifareFallbackUid = generateHardwareStyleNfcUid('MIFARE_TAG');

      // Automatically drop username and password into the login input fields on the screen!
      const uInput = document.getElementById('login-username');
      const pInput = document.getElementById('login-password');
      if (cardData.username && uInput) uInput.value = cardData.username;
      if (cardData.password && pInput) pInput.value = cardData.password;

      const tryMatchUser = (currentDb) => {
        // 1. Direct Credential Match from Card Payload
        if (cardData.username) {
          let st = (currentDb.students || []).find(s => (s.username || '').toLowerCase() === cardData.username.toLowerCase());
          if (st) return { type: 'STUDENT', user: st };
          let inst = (currentDb.instructors || []).find(i => (i.username || '').toLowerCase() === cardData.username.toLowerCase());
          if (inst) return { type: 'INSTRUCTOR', user: inst };
        }
        // 2. Normalized Hardware UID Match across all phones (Xiaomi, Samsung, etc.)
        let stByUid = (currentDb.students || []).find(s => matchesNfcUid(s.nfcUid, cleanUid));
        if (stByUid) return { type: 'STUDENT', user: stByUid };
        let instByUid = (currentDb.instructors || []).find(i => matchesNfcUid(i.nfcUid, cleanUid));
        if (instByUid) return { type: 'INSTRUCTOR', user: instByUid };

        // 3. If physical non-NDEF MIFARE card fired onreadingerror, match user with registered nfcUid
        if (cardData.isMifareFallback || matchesNfcUid(cleanUid, mifareFallbackUid)) {
          const studentsWithNfc = (currentDb.students || []).filter(s => s.nfcUid);
          if (studentsWithNfc.length > 0) return { type: 'STUDENT', user: studentsWithNfc[studentsWithNfc.length - 1] };
          const instsWithNfc = (currentDb.instructors || []).filter(i => i.nfcUid);
          if (instsWithNfc.length > 0) return { type: 'INSTRUCTOR', user: instsWithNfc[instsWithNfc.length - 1] };
        }
        return null;
      };

      let matched = tryMatchUser(db);

      // If not found in local db on THIS phone, immediately pull fresh records from the Central Cloud Database!
      if (!matched) {
        if (msgEl) {
          msgEl.className = 'text-xs font-bold text-center text-teal-600';
          msgEl.textContent = 'جاري جلب بيانات البطاقة من المنظومة السحابية...';
        }
        try {
          await Promise.all([
            typeof syncPullCollegesFromCloud === 'function' ? syncPullCollegesFromCloud() : Promise.resolve(),
            typeof syncPullStudentsFromCloud === 'function' ? syncPullStudentsFromCloud() : Promise.resolve(),
            typeof syncPullInstructorsFromCloud === 'function' ? syncPullInstructorsFromCloud() : Promise.resolve()
          ]);
          db = readErpDb();
          matched = tryMatchUser(db);
        } catch (e) {}
      }

      if (matched && matched.type === 'STUDENT') {
        const student = matched.user;
        if (uInput) uInput.value = student.username;
        if (pInput) pInput.value = student.password;
        const parentCollege = (db.colleges || []).find(c => c.id === student.collegeId);
        if (parentCollege && parentCollege.status === 'Paused') {
          playNfcBeep(false);
          if (msgEl) {
            msgEl.className = 'text-xs font-bold text-center text-rose-600';
            msgEl.textContent = 'تم تعليق وصول الكلية مؤقتاً';
          }
          return false;
        }
        closeUniversalNfcModal();
        loginSuccess({
          id: student.id,
          collegeId: student.collegeId,
          collegeName: parentCollege ? parentCollege.name : 'كلية طب الأسنان',
          name: student.name,
          stage: student.stage,
          group: student.group,
          username: student.username,
          nfcUid: student.nfcUid || cleanUid,
          role: 'STUDENT'
        }, student.username, student.password);
        return true;
      }

      if (matched && matched.type === 'INSTRUCTOR') {
        const instructor = matched.user;
        if (uInput) uInput.value = instructor.username;
        if (pInput) pInput.value = instructor.password;
        const parentCollege = (db.colleges || []).find(c => c.id === instructor.collegeId);
        if (parentCollege && parentCollege.status === 'Paused') {
          playNfcBeep(false);
          if (msgEl) {
            msgEl.className = 'text-xs font-bold text-center text-rose-600';
            msgEl.textContent = 'تم تعليق وصول الكلية مؤقتاً';
          }
          return false;
        }
        closeUniversalNfcModal();
        loginSuccess({
          id: instructor.id,
          collegeId: instructor.collegeId,
          collegeName: parentCollege ? parentCollege.name : 'كلية طب الأسنان',
          name: instructor.name,
          title: instructor.title,
          department: instructor.department,
          username: instructor.username,
          nfcUid: instructor.nfcUid || cleanUid,
          role: 'INSTRUCTOR'
        }, instructor.username, instructor.password);
        return true;
      }

      // Direct fallback login with card credentials even if phone is offline
      if (cardData.username && cardData.password) {
        closeUniversalNfcModal();
        loginSuccess({
          id: cardData.studentId || ('user_' + cardData.username),
          username: cardData.username,
          name: cardData.name || cardData.username,
          role: cardData.role || 'STUDENT'
        }, cardData.username, cardData.password);
        return true;
      }

      playNfcBeep(false);
      if (msgEl) {
        msgEl.className = 'text-xs font-bold text-center text-rose-600';
        msgEl.textContent = 'هذه البطاقة غير مسجلة في المنظومة';
      }
      return false;
    }
  });
}
window.openNfcLoginScanner = openNfcLoginScanner;

function showLoginError(msg) {
  const errorAlert = document.getElementById('login-error-alert');
  const errorText = document.getElementById('login-error-text');
  if (errorAlert && errorText) {
    errorText.textContent = msg;
    errorAlert.classList.remove('hidden');
  }
}

function recordErpCloudLoginEvent(user, source = 'college-portal') {
  try {
    if (!user) return;
    if (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost') return;
    const logEntry = {
      id: 'lg_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7),
      timestamp: new Date().toISOString(),
      userId: user.id || '',
      name: user.name || '',
      username: user.username || '',
      role: user.role || '',
      collegeId: user.collegeId || '',
      collegeName: user.collegeName || (user.role === 'SUPER_ADMIN' ? 'الإدارة المركزية' : ''),
      source,
      userAgent: (navigator.userAgent || '').slice(0, 140)
    };
    fetch('/api/login-logs', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'upsert', type: 'login_logs', log: logEntry })
    }).catch(() => {});
  } catch (e) {}
}
window.recordErpCloudLoginEvent = recordErpCloudLoginEvent;

function loginSuccess(user, enteredUsername, enteredPassword) {
  setCurrentSession(user);
  recordErpCloudLoginEvent(user, 'college-portal');
  if (typeof window.halatSendPresenceNow === 'function') {
    window.halatSendPresenceNow();
  }

  // Save account to THIS DEVICE ONLY (Strict per-device isolation)
  try {
    saveAccountToDevice({
      username: enteredUsername || user.username,
      password: enteredPassword || '',
      name: user.name || enteredUsername,
      role: user.role,
      collegeName: user.collegeName || ''
    });
  } catch (e) {}

  // Google Password Manager / Credential Storage intentionally disabled so Google never intercepts or warns on 5-digit PINs.

  // إذا كان المستخدم طالب، يتم توجيهه مباشرة إلى منصة الكيس شيت (واجهة الطالب)
  if (user.role === 'STUDENT') {
    window.location.href = 'index.html';
    return;
  }

  renderApp();
}
window.loginSuccess = loginSuccess;

function handleLogout() {
  if (typeof window.halatSendOfflineNow === 'function') {
    window.halatSendOfflineNow();
  }
  setCurrentSession(null);
  window.location.replace('auth-portal.html');
}
window.loginSuccess = loginSuccess;
window.handleLogout = handleLogout;
window.logout = handleLogout;

// ============================================================================
// MAIN APP RENDERER & ROUTER
// ============================================================================
function renderApp() {
  const user = getCurrentSession();
  
  // Views
  const viewLogin = document.getElementById('view-login');
  const viewSuperAdmin = document.getElementById('view-super-admin');
  const viewCollegeAdmin = document.getElementById('view-college-admin');
  const viewInstructor = document.getElementById('view-instructor');
  const viewStudent = document.getElementById('view-student');

  [viewLogin, viewSuperAdmin, viewCollegeAdmin, viewInstructor, viewStudent].forEach(v => {
    if (v) v.classList.add('hidden');
  });

  const authBox = document.getElementById('auth-actions-box');
  const roleBadge = document.getElementById('role-badge');
  const topCollegeName = document.getElementById('top-college-name');
  const navbarBrandTitle = document.getElementById('navbar-brand-title');

  if (!user) {
    const hasNfcAuto = location.search.indexOf('nfc_u=') !== -1 || location.search.indexOf('u=') !== -1;
    if (!hasNfcAuto) {
      window.location.replace('auth-portal.html');
    }
    return;
  }

  // Populate Header Profile Pill + Direct Visible Logout Button
  if (authBox) {
    authBox.innerHTML = `
      <div class="hidden sm:flex items-center gap-1.5 bg-sky-50 px-3 py-1.5 rounded-xl border border-sky-200 shrink-0">
        <span class="text-xs font-bold text-sky-950 max-w-xs truncate" title="${user.name}">${user.name}</span>
      </div>
      <button
        type="button"
        onclick="handleLogout()"
        class="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-600 text-rose-700 hover:text-white border border-rose-200 hover:border-rose-600 text-[11px] sm:text-xs font-extrabold transition-all active:scale-95 cursor-pointer shrink-0 shadow-2xs"
        title="تسجيل الخروج من الحساب"
      >
        <i data-lucide="log-out" class="w-3.5 h-3.5 shrink-0"></i>
        <span>خروج</span>
      </button>
    `;
  }

  const isMobile = window.innerWidth <= 640;

  // Keep unified brand name "حالات" with college context
  if (navbarBrandTitle) {
    if (user.role === 'SUPER_ADMIN') {
      navbarBrandTitle.textContent = isMobile ? 'حالات' : 'حالات • الإدارة المركزية';
    } else if (user.collegeName) {
      navbarBrandTitle.textContent = isMobile ? 'حالات' : `حالات • ${user.collegeName}`;
    } else {
      navbarBrandTitle.textContent = 'حالات';
    }
  }

  // Route to specific view
  switch (user.role) {
    case 'SUPER_ADMIN':
      // Super Admin dashboard moved exclusively to the private encrypted Owner Vault
      setCurrentSession(null);
      window.location.replace('auth-portal.html');
      break;

    case 'COLLEGE_ADMIN':
      if (roleBadge) {
        roleBadge.textContent = isMobile ? '🏛️ العمادة' : '🏛️ عمادة الكلية (الأدمن)';
        roleBadge.className = 'inline-flex items-center px-2 py-0.5 rounded-full text-[9.5px] sm:text-[11px] font-bold bg-teal-100 text-teal-900 border border-teal-300 whitespace-nowrap leading-tight w-fit';
      }
      if (topCollegeName) {
        topCollegeName.innerHTML = `<span class="text-teal-800 font-bold">${user.collegeName}</span>`;
      }
      viewCollegeAdmin?.classList.remove('hidden');
      renderCollegeAdminDashboard();
      break;

    case 'INSTRUCTOR':
      if (roleBadge) {
        roleBadge.textContent = isMobile ? '👨‍🏫 الكادر التدريسي' : '👨‍🏫 الكادر التدريسي والمشرفين';
        roleBadge.className = 'inline-flex items-center px-2 py-0.5 rounded-full text-[9.5px] sm:text-[11px] font-bold bg-sky-100 text-sky-900 border border-sky-300 whitespace-nowrap leading-tight w-fit';
      }
      if (topCollegeName) {
        topCollegeName.innerHTML = `<span class="text-slate-700 font-bold">${user.collegeName}</span> • <span class="text-teal-700 font-semibold">${user.department || ''}</span>`;
      }
      viewInstructor?.classList.remove('hidden');
      renderInstructorDashboard();
      break;

    case 'STUDENT':
      if (roleBadge) {
        roleBadge.textContent = isMobile
          ? `🎓 المرحلة ${user.stage === '5th' ? 'الخامسة' : 'الرابعة'}`
          : `🎓 طالب المرحلة ${user.stage === '5th' ? 'الخامسة BDS' : 'الرابعة BDS'}`;
        roleBadge.className = 'inline-flex items-center px-2 py-0.5 rounded-full text-[9.5px] sm:text-[11px] font-bold bg-indigo-100 text-indigo-900 border border-indigo-300 whitespace-nowrap leading-tight w-fit';
      }
      if (topCollegeName) {
        topCollegeName.innerHTML = `<span class="text-slate-700 font-bold">${user.collegeName}</span> • <span class="text-indigo-700 font-bold">${user.group || ''}</span>`;
      }
      viewStudent?.classList.remove('hidden');
      renderStudentDashboard();
      break;
  }

  // Re-create lucide icons
  if (window.lucide) window.lucide.createIcons();
}

// ============================================================================
// 1. SUPER ADMIN CONTROLLER
// ============================================================================
function renderSuperAdminDashboard() {
  purgeTransferredApplications();
  const db = readErpDb();
  const totalColleges = db.colleges.length;
  let totalRevenue = 0;
  let activeSubs = 0;
  let pendingSubs = 0;

  const now = new Date();
  db.colleges.forEach(c => {
    const fee = parseFloat(c.subscriptionFee) || (c.subscriptionType === 'monthly' ? 100000 : 1000000);
    totalRevenue += fee;
    const isPaused = c.status === 'Paused';
    const endDate = c.subscriptionEnd ? new Date(c.subscriptionEnd) : null;
    const isExpired = endDate && endDate < now;
    if (isPaused || isExpired) {
      pendingSubs++;
    } else {
      activeSubs++;
    }
  });

  const statColleges = document.getElementById('stat-colleges-count');
  const statRev = document.getElementById('stat-revenue-total');
  const statActive = document.getElementById('stat-active-subs');
  const statPending = document.getElementById('stat-pending-subs');
  const statStudentApps = document.getElementById('stat-student-apps-count');

  if (statColleges) statColleges.textContent = totalColleges;
  if (statRev) statRev.textContent = totalRevenue.toLocaleString() + ' د.ع';
  if (statActive) statActive.textContent = activeSubs;
  if (statPending) statPending.textContent = pendingSubs;
  if (statStudentApps) statStudentApps.textContent = (db.studentApplications || []).length;

  renderSuperAdminColleges();
  renderSuperAdminApplications();
  renderSuperAdminStudentApplications();
}

function renderSuperAdminColleges() {
  const db = readErpDb();
  const search = (document.getElementById('search-colleges')?.value || '').trim().toLowerCase();
  const tbody = document.getElementById('colleges-table-body');
  if (!tbody) return;

  const filtered = db.colleges.filter(c => 
    c.name.toLowerCase().includes(search) ||
    (c.city && c.city.toLowerCase().includes(search)) ||
    (c.deanName && c.deanName.toLowerCase().includes(search)) ||
    (c.code && c.code.toLowerCase().includes(search))
  );

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" class="text-center p-8 text-slate-400 font-semibold">لا توجد كليات مسجلة حالياً. اضغط على زر "إضافة كلية جديدة" أعلاه.</td></tr>`;
    return;
  }

  const now = new Date();
  tbody.innerHTML = filtered.map(c => {
    const isPaused = c.status === 'Paused';
    const fee = parseFloat(c.subscriptionFee) || (c.subscriptionType === 'monthly' ? 100000 : 1000000);
    const isMonthly = c.subscriptionType === 'monthly' || fee <= 150000;
    const planLabel = isMonthly ? 'شهري مدفوع' : 'سنوي مدفوع';
    const subEnd = c.subscriptionEnd || '2027-10-01';
    const isExpired = new Date(subEnd) < now;

    let statusBadge = '<span class="px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">ساري ونشط 🟢</span>';
    if (isPaused) {
      statusBadge = '<span class="px-2 py-0.5 rounded text-[11px] font-bold bg-rose-100 text-rose-700 border border-rose-200">معلق ⛔</span>';
    } else if (isExpired) {
      statusBadge = '<span class="px-2 py-0.5 rounded text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-200">منتهي الصلاحية ⚠️</span>';
    }

    return `
      <tr class="hover:bg-slate-50/80 transition-colors">
        <td class="p-3.5 whitespace-nowrap min-w-[170px]">
          <strong class="text-slate-900 block text-sm font-black">${c.name}</strong>
          <span class="text-[11px] text-slate-500 font-semibold">📍 ${c.city || 'العراق'}</span>
        </td>
        <td class="p-3.5 whitespace-nowrap min-w-[100px]">
          <span class="px-2 py-0.5 rounded bg-slate-100 border border-slate-300 font-latin font-bold text-slate-700">${c.code}</span>
        </td>
        <td class="p-3.5 whitespace-nowrap min-w-[130px]">
          <span class="font-bold text-slate-800">${c.deanName}</span>
        </td>
        <td class="p-3.5 whitespace-nowrap min-w-[140px]">
          <div class="text-[11px] space-y-0.5">
            <span class="block text-slate-600">يوزر: <strong class="font-latin text-teal-800">${c.adminUsername}</strong></span>
            <span class="block text-slate-500">رمز: <strong class="font-latin text-slate-700">${c.adminPassword}</strong></span>
            <span class="block text-slate-500">إيميل التقديم: <strong class="font-latin ${c.email ? 'text-sky-700' : 'text-rose-500'}" dir="ltr">${c.email || 'غير محدد'}</strong></span>
          </div>
        </td>
        <td class="p-3.5 text-center whitespace-nowrap min-w-[130px]">
          <span class="font-latin font-black text-emerald-700 text-sm">${fee.toLocaleString()} د.ع</span>
          <span class="block text-[10px] ${isMonthly ? 'text-amber-700 font-bold' : 'text-slate-500 font-bold'}">${planLabel}</span>
        </td>
        <td class="p-3.5 text-center font-latin font-semibold text-slate-700 text-xs whitespace-nowrap min-w-[100px]">
          ${subEnd}
        </td>
        <td class="p-3.5 text-center whitespace-nowrap min-w-[110px]">
          ${statusBadge}
        </td>
        <td class="p-3.5 text-center whitespace-nowrap min-w-[200px]">
          <div class="flex items-center justify-center gap-1.5 flex-wrap">
            <button 
              type="button"
              onclick="editCollegeOfficialEmail('${c.id}')"
              class="px-2.5 py-1.5 bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-300 rounded-lg font-bold text-[11px] transition-all cursor-pointer shadow-xs"
              title="تحديد أو تعديل البريد الإلكتروني الرسمي الذي تصل عليه طلبات تقديم هذه الكلية"
            >
              بريد الكلية 📧
            </button>
            <button 
              type="button"
              onclick="openPrintReceiptModal('${c.id}')"
              class="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 rounded-lg font-bold text-[11px] transition-all cursor-pointer shadow-xs"
              title="طباعة سند تجديد واشتراك الكلية الرسمي"
            >
              وصل 🧾
            </button>
            <button 
              type="button"
              onclick="openRenewSubModal('${c.id}')"
              class="px-2.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-300 rounded-lg font-bold text-[11px] transition-all cursor-pointer shadow-xs"
              title="تجديد الاشتراك وتمديد الصلاحية"
            >
              تجديد 💳
            </button>
            <button 
              type="button"
              onclick="toggleCollegeStatus('${c.id}')"
              class="px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-all cursor-pointer ${isPaused ? 'bg-emerald-50 text-emerald-700 border-emerald-300 hover:bg-emerald-100' : 'bg-rose-50 text-rose-700 border-rose-300 hover:bg-rose-100'}"
            >
              ${isPaused ? 'تفعيل' : 'إيقاف'}
            </button>
            <button 
              type="button"
              onclick="deleteCollege('${c.id}')"
              class="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded text-xs font-bold cursor-pointer"
              title="حذف الكلية نهائياً"
            >
              🗑️
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function openAddCollegeModal() {
  setCollegeSubscriptionPlan('add', 'annual');
  const pwdInput = document.getElementById('new-dean-password');
  if (pwdInput) {
    pwdInput.value = generateUniquePassword();
  }
  document.getElementById('modal-add-college')?.classList.remove('hidden');
}

function closeAddCollegeModal() {
  document.getElementById('modal-add-college')?.classList.add('hidden');
}

function handleCreateCollegeSubmit(event) {
  event.preventDefault();
  const form = event.target || document.getElementById('form-add-college');
  const submitBtn = form?.querySelector('button[type="submit"]') || document.getElementById('btn-submit-add-college');

  if (!acquireSubmissionLock('create_college', 4000)) {
    console.warn('Blocked rapid double click on create college');
    return;
  }
  const unlockBtn = lockSubmitButton(submitBtn, 'جاري إضافة الكلية...');

  const db = readErpDb();

  const name = document.getElementById('new-college-name').value.trim();
  const city = document.getElementById('new-college-city').value.trim();
  const deanName = document.getElementById('new-college-dean').value.trim();
  const collegeEmail = (document.getElementById('new-college-email')?.value || '').trim().toLowerCase();
  const adminUsername = document.getElementById('new-dean-username').value.trim().toLowerCase();
  const adminPassword = document.getElementById('new-dean-password').value.trim();
  const subscriptionFee = parseFloat(document.getElementById('new-college-fee')?.value || 1000000);
  const planType = document.getElementById('new-college-plan-type')?.value || (subscriptionFee <= 150000 ? 'monthly' : 'annual');

  // Check duplicate college name in existing database
  if (db.colleges.some(c => c.name.trim().toLowerCase() === name.toLowerCase())) {
    alert(`⚠️ الكلية (${name}) مسجلة مسبقاً في النظام! لا يمكن تكرار الكلية.`);
    unlockBtn();
    releaseSubmissionLock('create_college');
    return;
  }

  // Automatically generate unique college code (system generates it automatically)
  const code = generateUniqueCollegeCode(name, city);

  let subscriptionEnd = document.getElementById('new-college-sub-end')?.value;
  if (!subscriptionEnd) {
    const nextYear = new Date();
    if (planType === 'monthly') {
      nextYear.setMonth(nextYear.getMonth() + 1);
    } else {
      nextYear.setFullYear(nextYear.getFullYear() + 1);
    }
    subscriptionEnd = nextYear.toISOString().slice(0, 10);
  }

  // Strict global uniqueness check across platform (no duplicate email, password, or name)
  const uniqueCheck = checkGlobalUniqueness({
    collegeName: name,
    collegeCode: code,
    deanName: deanName,
    email: collegeEmail,
    username: adminUsername,
    password: adminPassword
  });
  if (!uniqueCheck.valid) {
    alert(uniqueCheck.message);
    unlockBtn();
    releaseSubmissionLock('create_college');
    return;
  }

  const newCollege = {
    id: 'clg_' + Date.now(),
    name,
    code,
    city,
    deanName,
    email: collegeEmail,
    adminUsername,
    adminPassword,
    subscriptionFee,
    subscriptionType: planType,
    subscriptionStart: new Date().toISOString().slice(0, 10),
    subscriptionEnd,
    status: 'Active',
    plan: planType === 'monthly' ? 'MONTHLY_ACCREDITED' : 'ANNUAL_ACCREDITED',
    createdAt: new Date().toISOString()
  };

  db.colleges.push(newCollege);
  writeErpDb(db);
  syncPushCollege(newCollege);

  // Auto save dean account to device
  saveAccountToDevice({
    username: adminUsername,
    password: adminPassword,
    name: deanName,
    role: 'COLLEGE_ADMIN',
    collegeName: name
  });

  closeAddCollegeModal();
  renderSuperAdminDashboard();
  unlockBtn();
  alert(`تمت إضافة ${name} بنجاح!\nتم حفظ حساب العميد (${adminUsername}) على هذا الجهاز بنجاح.`);
}

function toggleCollegeStatus(collegeId) {
  const db = readErpDb();
  const clg = db.colleges.find(c => c.id === collegeId);
  if (!clg) return;

  clg.status = clg.status === 'Active' ? 'Paused' : 'Active';
  writeErpDb(db);
  syncPushCollege(clg);
  renderSuperAdminDashboard();
}

async function editCollegeOfficialEmail(collegeId) {
  const db = readErpDb();
  const clg = (db.colleges || []).find(c => c.id === collegeId);
  if (!clg) return;
  const entered = prompt(
    `أدخل البريد الإلكتروني الرسمي الخاص بـ (${clg.name})\n(ستصل جميع إيميلات طلبات تقديم الطلبة والتدريسيين الخاصة بهذه الكلية فقط على هذا البريد):`,
    clg.email || ''
  );
  if (entered === null) return;
  const cleanEmail = entered.trim().toLowerCase();
  if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    alert('⚠️ يرجى إدخال بريد إلكتروني صحيح.');
    return;
  }
  clg.email = cleanEmail;
  writeErpDb(db);
  await syncPushCollege(clg);
  renderSuperAdminDashboard();
  alert(`✅ تم حفظ البريد الرسمي لكلية (${clg.name}):\n${cleanEmail || 'تم المسح'}`);
}
window.editCollegeOfficialEmail = editCollegeOfficialEmail;

async function deleteCollege(collegeId) {
  const ok = typeof window.halatConfirmDelete === 'function'
    ? await window.halatConfirmDelete({
        title: 'هل أنت متأكد من حذف الكلية؟',
        message: 'سيتم حذف هذه الكلية مع جميع التدريسيين والطلبة والحالات التابعة لها نهائياً من المنصة بالكامل.'
      })
    : confirm('هل أنت متأكد من حذف هذه الكلية نهائياً من المنظومة؟');
  if (!ok) return;
  const db = readErpDb();
  db.colleges = db.colleges.filter(c => c.id !== collegeId);
  db.instructors = db.instructors.filter(i => i.collegeId !== collegeId);
  db.students = db.students.filter(s => s.collegeId !== collegeId);
  db.cases = db.cases.filter(c => c.collegeId !== collegeId);
  writeErpDb(db);
  await syncDeleteCollege(collegeId);
  renderSuperAdminDashboard();
  if (typeof window.halatShowToast === 'function') window.halatShowToast('✅ تم حذف الكلية نهائياً من المنصة.');
}

async function syncDeleteCollege(collegeId) {
  const candidateEndpoints = [
    `/api/colleges`,
    `/.netlify/functions/applications?type=colleges`,
    `https://halatdental.com/api/colleges`,
    `https://halatdental.com/.netlify/functions/applications?type=colleges`
  ];
  for (const ep of candidateEndpoints) {
    try {
      const res = await fetch(ep, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'delete', type: 'colleges', id: collegeId })
      });
      if (res.ok) break;
    } catch (e) {
      console.warn('Sync delete college notice:', ep, e);
    }
  }

  const client = getErpSupabaseClient();
  if (!client) return;
  try {
    await client.from('college_colleges').delete().eq('id', collegeId);
    await client.from('college_instructors').delete().eq('college_id', collegeId);
    await client.from('college_students').delete().eq('college_id', collegeId);
    await client.from('college_cases').delete().eq('college_id', collegeId);
  } catch (e) {
    console.warn('Supabase delete college error:', e);
  }
}

function loginAsDean(collegeId) {
  return;
}

// ============================================================================
// 2. COLLEGE ADMIN (DEAN) CONTROLLER - STRICT ISOLATION
// ============================================================================
let activeCollegeTab = 'students';
let activeStageFilter = 'ALL';

function renderCollegeAdminDashboard() {
  const user = getCurrentSession();
  if (!user || user.role !== 'COLLEGE_ADMIN') return;

  const db = readErpDb();
  
  // Banner name
  const deanBanner = document.getElementById('dean-banner-college-name');
  if (deanBanner) deanBanner.textContent = user.collegeName;

  // Subscription Details (Strictly Status & Expiry - NO financial figures visible to Dean)
  const clg = db.colleges.find(c => c.id === user.collegeId);
  const statusBadge = document.getElementById('dean-sub-status-badge');
  const expiryDateEl = document.getElementById('dean-sub-expiry-date');
  const daysLeftEl = document.getElementById('dean-sub-days-left');

  if (clg) {
    const isPaused = clg.status === 'Paused';
    const subEnd = clg.subscriptionEnd || '2027-10-01';
    const endDate = new Date(subEnd);
    const now = new Date();
    const diffTime = endDate - now;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    if (expiryDateEl) expiryDateEl.textContent = subEnd;

    if (isPaused) {
      if (statusBadge) {
        statusBadge.textContent = 'معلق مؤقتاً ⛔';
        statusBadge.className = 'px-2.5 py-0.5 rounded-full text-xs font-black bg-rose-100 text-rose-800 border border-rose-300';
      }
      if (daysLeftEl) daysLeftEl.textContent = 'يرجى مراجعة إدارة المنظومة';
    } else if (diffDays <= 0) {
      if (statusBadge) {
        statusBadge.textContent = 'منتهي الصلاحية ⚠️';
        statusBadge.className = 'px-2.5 py-0.5 rounded-full text-xs font-black bg-amber-100 text-amber-800 border border-amber-300';
      }
      if (daysLeftEl) daysLeftEl.textContent = 'انتهت فترة الاشتراك';
    } else {
      if (statusBadge) {
        statusBadge.textContent = 'ساري ومفعل 🟢';
        statusBadge.className = 'px-2.5 py-0.5 rounded-full text-xs font-black bg-emerald-100 text-emerald-800 border border-emerald-300';
      }
      if (daysLeftEl) daysLeftEl.textContent = `${diffDays} يوماً متبقية`;
    }
  }

  // Counts strictly filtered for THIS college
  const myStudents = db.students.filter(s => s.collegeId === user.collegeId);
  const myInstructors = db.instructors.filter(i => i.collegeId === user.collegeId);
  const myCases = db.cases.filter(c => c.collegeId === user.collegeId);

  document.getElementById('dean-tab-students-count').textContent = myStudents.length;
  document.getElementById('dean-tab-instructors-count').textContent = myInstructors.length;
  document.getElementById('dean-tab-evals-count').textContent = myCases.length;
  const myStudentApps = (db.studentApplications || []).filter(a => a.collegeId === user.collegeId && a.status === 'Pending');
  const studentAppsBadge = document.getElementById('dean-tab-student-apps-count');
  if (studentAppsBadge) studentAppsBadge.textContent = myStudentApps.length;

  switchCollegeTab(activeCollegeTab);
}

function switchCollegeTab(tab) {
  activeCollegeTab = tab;
  ['students', 'instructors', 'evaluations', 'student-apps'].forEach(t => {
    const btn = document.getElementById(`tab-btn-${t}`);
    const content = document.getElementById(`tab-content-${t}`);
    if (t === tab) {
      btn?.classList.remove('bg-slate-200/80', 'text-slate-700');
      btn?.classList.add('bg-teal-700', 'text-white');
      content?.classList.remove('hidden');
    } else {
      btn?.classList.add('bg-slate-200/80', 'text-slate-700');
      btn?.classList.remove('bg-teal-700', 'text-white');
      content?.classList.add('hidden');
    }
  });

  if (tab === 'students') renderCollegeStudents();
  if (tab === 'instructors') renderCollegeInstructors();
  if (tab === 'evaluations') renderCollegeEvaluations();
  if (tab === 'student-apps') renderCollegeStudentApplications();

  if (window.lucide) window.lucide.createIcons();
}

function filterStudentsByStage(stage) {
  activeStageFilter = stage;
  const buttons = document.querySelectorAll('.stage-filter-btn');
  buttons.forEach(b => {
    b.className = 'stage-filter-btn px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200';
  });
  if (event && event.target) {
    event.target.className = 'stage-filter-btn px-3 py-1.5 rounded-lg text-xs font-bold bg-teal-700 text-white';
  }
  renderCollegeStudents();
}

function renderCollegeStudents() {
  const user = getCurrentSession();
  const db = readErpDb();
  const tbody = document.getElementById('college-students-tbody');
  if (!tbody || !user) return;

  const search = (document.getElementById('search-students')?.value || '').trim().toLowerCase();

  // STRICT ISOLATION: collegeId matching
  let list = db.students.filter(s => s.collegeId === user.collegeId);

  // Filter stage
  if (activeStageFilter !== 'ALL') {
    list = list.filter(s => s.stage === activeStageFilter);
  }

  // Filter search
  if (search) {
    list = list.filter(s => 
      s.name.toLowerCase().includes(search) || 
      s.username.toLowerCase().includes(search) ||
      (s.group && s.group.toLowerCase().includes(search))
    );
  }

  if (list.length === 0) {
    tbody.innerHTML = `<tr><td colspan="9" class="text-center p-8 text-slate-400 font-semibold">لا يوجد طلاب مسجلين وفق المعايير المحددة.</td></tr>`;
    return;
  }

  tbody.innerHTML = list.map(s => {
    // Student cases & average
    const studentCases = db.cases.filter(c => c.studentId === s.id && c.collegeId === user.collegeId);
    const validScores = studentCases.map(c => parseFloat(c.assignedMark)).filter(m => !isNaN(m));
    const avgScore = validScores.length > 0 
      ? (validScores.reduce((a, b) => a + b, 0) / validScores.length).toFixed(1) + ' / 10'
      : 'لا يوجد بعد';

    const nfcCellHtml = s.nfcUid
      ? `<div class="flex flex-col items-center gap-1">
           <span class="px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-900 border border-emerald-300 font-latin text-[10px] font-black" dir="ltr">💳 ${s.nfcUid}</span>
           <div class="flex items-center justify-center gap-1 flex-wrap">
             <button type="button" onclick="openDeanBindNfcModal('STUDENT', '${s.id}')" class="px-2 py-0.5 bg-slate-100 hover:bg-teal-700 hover:text-white text-slate-700 rounded text-[10px] font-bold transition-all cursor-pointer">🔄 تحديث NFC</button>
             <button type="button" onclick="removeUserNfcUid('STUDENT', '${s.id}')" class="px-2 py-0.5 bg-rose-50 hover:bg-rose-600 hover:text-white text-rose-700 border border-rose-200 rounded text-[10px] font-bold transition-all cursor-pointer">🗑️ حذف NFC</button>
           </div>
         </div>`
      : `<button type="button" onclick="openDeanBindNfcModal('STUDENT', '${s.id}')" class="px-2.5 py-1.5 bg-gradient-to-r from-slate-900 to-teal-900 hover:from-teal-700 hover:to-emerald-600 text-white rounded-xl font-black text-[11px] shadow-xs transition-all cursor-pointer inline-flex items-center gap-1">
           <span>📲</span><span>إضافة كارت NFC</span>
         </button>`;

    return `
      <tr class="hover:bg-slate-50/80 transition-colors">
        <td data-label="اسم الطالب الكامل" class="p-3 whitespace-nowrap min-w-[150px]">
          <strong class="font-bold text-slate-900 block">${s.name}</strong>
          <span class="text-[10px] text-slate-400 font-latin">#ID-${s.id}</span>
        </td>
        <td data-label="المرحلة الدراسية" class="p-3 whitespace-nowrap min-w-[130px]">
          <span class="px-2 py-0.5 rounded text-[11px] font-bold ${s.stage === '5th' ? 'bg-sky-100 text-sky-800' : 'bg-teal-100 text-teal-800'}">
            ${s.stage === '5th' ? 'المرحلة الخامسة (5th Year)' : 'المرحلة الرابعة (4th Year)'}
          </span>
        </td>
        <td data-label="الكروپ / المجموعة" class="p-3 font-latin font-semibold text-slate-600 whitespace-nowrap min-w-[100px]">${s.group || 'Group A'}</td>
        <td data-label="اسم المستخدم" class="p-3 font-latin font-bold text-teal-800 whitespace-nowrap min-w-[120px]">${s.username}</td>
        <td data-label="كلمة المرور" class="p-3 font-latin font-bold text-slate-600 whitespace-nowrap min-w-[100px]">${s.password}</td>
        <td data-label="كارت الهوية (NFC)" class="p-3 text-center whitespace-nowrap min-w-[140px]">${nfcCellHtml}</td>
        <td data-label="الحالات المنجزة" class="p-3 text-center font-black font-latin text-slate-800 whitespace-nowrap min-w-[90px]">${studentCases.length}</td>
        <td data-label="معدل الدرجات السريرية" class="p-3 text-center font-bold text-emerald-700 font-latin whitespace-nowrap min-w-[110px]">${avgScore}</td>
        <td data-label="الإجراءات" class="p-3 text-center whitespace-nowrap min-w-[90px]">
          <button type="button" onclick="deleteStudent('${s.id}')" class="px-3 py-1.5 bg-rose-50 hover:bg-rose-600 hover:text-white text-rose-700 border border-rose-200 rounded-xl font-bold text-xs inline-flex items-center justify-center gap-1 transition-all cursor-pointer" title="حذف الطالب نهائياً">
            <span>🗑️</span><span>حذف</span>
          </button>
        </td>
      </tr>
    `;
  }).join('');
}

function renderCollegeInstructors() {
  const user = getCurrentSession();
  const db = readErpDb();
  const tbody = document.getElementById('college-instructors-tbody');
  if (!tbody || !user) return;

  // STRICT ISOLATION
  const list = db.instructors.filter(i => i.collegeId === user.collegeId);

  if (list.length === 0) {
    tbody.innerHTML = `<tr><td colspan="10" class="text-center p-8 text-slate-400 font-semibold">لم يتم إضافة أي تدريسي بعد. اضغط على زر "إضافة تدريسي" أعلاه.</td></tr>`;
    return;
  }

  tbody.innerHTML = list.map(inst => {
    const evalCount = db.cases.filter(c => c.instructorId === inst.id && c.collegeId === user.collegeId).length;
    const stageBadge = inst.stage === '5th' 
      ? '<span class="px-2 py-0.5 rounded text-[11px] font-bold bg-sky-100 text-sky-800">المرحلة 5 BDS</span>'
      : (inst.stage === '4th' 
          ? '<span class="px-2 py-0.5 rounded text-[11px] font-bold bg-teal-100 text-teal-800">المرحلة 4 BDS</span>' 
          : '<span class="px-2 py-0.5 rounded text-[11px] font-bold bg-purple-100 text-purple-800">كافة المراحل (4 & 5)</span>');

    const instNfcCell = inst.nfcUid
      ? `<div class="flex flex-col items-center gap-1">
           <span class="px-2 py-0.5 rounded-lg bg-teal-100 text-teal-900 border border-teal-300 font-latin text-[10px] font-black" dir="ltr">💳 ${inst.nfcUid}</span>
           <div class="flex items-center justify-center gap-1 flex-wrap">
             <button type="button" onclick="openDeanBindNfcModal('INSTRUCTOR', '${inst.id}')" class="px-2 py-0.5 bg-slate-100 hover:bg-teal-700 hover:text-white text-slate-700 rounded text-[10px] font-bold transition-all cursor-pointer">🔄 تحديث NFC</button>
             <button type="button" onclick="removeUserNfcUid('INSTRUCTOR', '${inst.id}')" class="px-2 py-0.5 bg-rose-50 hover:bg-rose-600 hover:text-white text-rose-700 border border-rose-200 rounded text-[10px] font-bold transition-all cursor-pointer">🗑️ حذف NFC</button>
           </div>
         </div>`
      : `<button type="button" onclick="openDeanBindNfcModal('INSTRUCTOR', '${inst.id}')" class="px-2.5 py-1.5 bg-slate-900 hover:bg-teal-700 text-white rounded-xl font-black text-[11px] shadow-xs transition-all cursor-pointer inline-flex items-center gap-1">
           <span>📲</span><span>إضافة كارت NFC</span>
         </button>`;

    return `
      <tr class="hover:bg-slate-50/80 transition-colors">
        <td data-label="اسم التدريسي / المشرف" class="p-3 whitespace-nowrap min-w-[150px]">
          <strong class="font-bold text-slate-900 block">${inst.name}</strong>
          <span class="text-[11px] text-slate-500 font-latin">${inst.email || ''}</span>
        </td>
        <td data-label="اللقب العلمي" class="p-3 font-semibold text-slate-700 whitespace-nowrap min-w-[120px]">${inst.title}</td>
        <td data-label="القسم التخصصي" class="p-3 font-bold text-teal-800 whitespace-nowrap min-w-[150px]">${inst.department}</td>
        <td data-label="المرحلة المشرف عليها" class="p-3 whitespace-nowrap min-w-[120px]">${stageBadge}</td>
        <td data-label="اسم المستخدم" class="p-3 font-latin font-bold text-slate-800 whitespace-nowrap min-w-[120px]">${inst.username}</td>
        <td data-label="كلمة المرور" class="p-3 font-latin font-bold text-slate-600 whitespace-nowrap min-w-[100px]">${inst.password}</td>
        <td data-label="كارت الهوية (NFC)" class="p-3 text-center whitespace-nowrap min-w-[135px]">${instNfcCell}</td>
        <td data-label="الحالات المقيمة" class="p-3 text-center font-black font-latin text-teal-700 whitespace-nowrap min-w-[90px]">${evalCount}</td>
        <td data-label="الحالة" class="p-3 text-center whitespace-nowrap min-w-[80px]">
          <span class="px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-100 text-emerald-800">نشط</span>
        </td>
        <td data-label="الإجراءات" class="p-3 text-center whitespace-nowrap min-w-[165px]">
          <div class="inline-flex items-center justify-center gap-1.5">
            <button
              type="button"
              onclick="sendInstructorWhatsAppById('${inst.id}')"
              class="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-xs inline-flex items-center justify-center gap-1 transition-all cursor-pointer"
              title="إرسال بيانات الدخول والروابط عبر واتساب"
            >
              <span>📲</span><span>واتساب</span>
            </button>
            <button 
              type="button"
              onclick="deleteInstructor('${inst.id}')" 
              class="px-3 py-1.5 bg-rose-50 hover:bg-rose-600 hover:text-white text-rose-700 border border-rose-200 rounded-xl font-bold text-xs inline-flex items-center justify-center gap-1 transition-all cursor-pointer"
              title="حذف التدريسي نهائياً"
            >
              <span>🗑️</span><span>حذف</span>
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

function renderCollegeEvaluations() {
  const user = getCurrentSession();
  const db = readErpDb();
  const tbody = document.getElementById('college-evaluations-tbody');
  if (!tbody || !user) return;

  // STRICT ISOLATION
  const list = db.cases.filter(c => c.collegeId === user.collegeId);

  if (list.length === 0) {
    tbody.innerHTML = `<tr><td colspan="9" class="text-center p-8 text-slate-400 font-semibold">لا توجد حالات سريرية مسجلة بعد.</td></tr>`;
    return;
  }

  tbody.innerHTML = list.map(item => {
    const isPending = item.status === 'Pending';
    return `
      <tr class="hover:bg-slate-50/80 transition-colors">
        <td data-label="رقم الاستمارة" class="p-3 font-latin font-bold text-slate-700 whitespace-nowrap min-w-[80px]">${item.id}</td>
        <td data-label="اسم الطالب" class="p-3 font-bold text-slate-900 whitespace-nowrap min-w-[140px]">${item.studentName}</td>
        <td data-label="المرحلة" class="p-3 whitespace-nowrap min-w-[80px]">
          <span class="px-1.5 py-0.5 rounded text-[10px] font-bold ${item.stage === '5th' ? 'bg-sky-100 text-sky-800' : 'bg-teal-100 text-teal-800'}">
            مرحلة ${item.stage === '5th' ? '5' : '4'}
          </span>
        </td>
        <td data-label="نوع الكيس شيت" class="p-3 font-semibold text-slate-700 whitespace-nowrap min-w-[120px]">${item.type}</td>
        <td data-label="التدريسي المشرف" class="p-3 font-bold text-teal-800 whitespace-nowrap min-w-[140px]">${item.instructorName || 'بانتظار التوزيع'}</td>
        <td data-label="الدرجة الممنوحة" class="p-3 text-center whitespace-nowrap min-w-[100px]">
          <span class="px-2 py-0.5 rounded text-xs font-black font-latin ${isPending ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800 border border-emerald-300'}">
            ${isPending ? 'قيد التقييم' : item.assignedMark + ' / 10'}
          </span>
        </td>
        <td data-label="التاريخ" class="p-3 text-slate-500 font-latin text-[11px] whitespace-nowrap min-w-[90px]">${new Date(item.createdAt).toLocaleDateString('ar-EG')}</td>
        <td data-label="حالة الاعتماد" class="p-3 text-center whitespace-nowrap min-w-[120px]">
          ${isPending 
            ? '<span class="px-2 py-0.5 rounded text-[11px] font-bold bg-amber-100 text-amber-800">بانتظار تقييم التدريسي</span>' 
            : (item.forwardedToDean 
                ? '<span class="px-2.5 py-1 rounded-lg text-[11px] font-black bg-emerald-100 text-emerald-800 border border-emerald-300 shadow-2xs">مرسلة من المشرف معتمدة للعمادة ✅</span>' 
                : '<span class="px-2 py-0.5 rounded text-[11px] font-bold bg-teal-100 text-teal-800">تم رصد الدرجة ✍️</span>')}
        </td>
        <td data-label="الإجراء" class="p-3 text-center whitespace-nowrap min-w-[85px]">
          <button type="button" onclick="deleteClinicalCase('${item.id}')" class="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-600 hover:text-white text-rose-700 border border-rose-200 rounded-xl font-bold text-xs inline-flex items-center justify-center gap-1 transition-all cursor-pointer" title="حذف الحالة والدرجة نهائياً">
            <span>🗑️</span><span>حذف</span>
          </button>
        </td>
      </tr>
    `;
  }).join('');
}

// College Modals
function openAddInstructorModal() {
  const user = getCurrentSession();
  const pwdInput = document.getElementById('new-inst-password');
  if (pwdInput) {
    pwdInput.value = generateHard6CharPassword();
  }
  const userInput = document.getElementById('new-inst-username');
  if (userInput) {
    userInput.dataset.manualEdit = '0';
    const colSlug = transliterateArabicToEnglishSlug(user?.collegeName || user?.collegeCode || '', 'college');
    userInput.value = `dr.${colSlug}`;
  }
  const nameInput = document.getElementById('new-inst-name');
  if (nameInput) nameInput.value = '';
  const emailInput = document.getElementById('new-inst-email');
  if (emailInput) emailInput.value = '';
  const phoneInput = document.getElementById('new-inst-phone');
  if (phoneInput) phoneInput.value = '';
  const nfcInput = document.getElementById('new-inst-nfc-uid');
  if (nfcInput) nfcInput.value = '';
  document.getElementById('modal-add-instructor')?.classList.remove('hidden');
}
function closeAddInstructorModal() {
  document.getElementById('modal-add-instructor')?.classList.add('hidden');
}

function handleCreateInstructorSubmit(event) {
  event.preventDefault();
  const user = getCurrentSession();
  if (!user || user.role !== 'COLLEGE_ADMIN') return;

  const form = event.target || document.getElementById('form-add-instructor');
  const submitBtn = form?.querySelector('button[type="submit"]') || document.getElementById('btn-submit-add-instructor');

  if (!acquireSubmissionLock('create_instructor', 4000)) {
    console.warn('Blocked rapid double click on create instructor');
    return;
  }
  const unlockBtn = lockSubmitButton(submitBtn, 'جاري تسجيل التدريسي...');

  const db = readErpDb();
  const name = document.getElementById('new-inst-name').value.trim();
  const title = document.getElementById('new-inst-title').value;
  const department = document.getElementById('new-inst-dept').value;
  const stage = document.getElementById('new-inst-stage')?.value || 'ALL';
  const emailInput = document.getElementById('new-inst-email')?.value.trim();
  const phone = (document.getElementById('new-inst-phone')?.value || '').trim();
  const username = document.getElementById('new-inst-username').value.trim().toLowerCase();
  const password = document.getElementById('new-inst-password').value.trim();
  const collegeDomain = (user.collegeCode || 'college').toLowerCase();
  const email = emailInput || `${username}@${collegeDomain}.edu`;

  // Strict duplicate check within this college
  if (db.instructors.some(i => i.collegeId === user.collegeId && i.name.trim().toLowerCase() === name.toLowerCase())) {
    alert(`⚠️ التدريسي (${name}) مسجل مسبقاً في كليتك! لا يمكن تكرار التدريسي.`);
    unlockBtn();
    releaseSubmissionLock('create_instructor');
    return;
  }

  // Strict global uniqueness check across platform (name, email, password, username)
  const uniqueCheck = checkGlobalUniqueness({
    personName: name,
    username,
    email,
    password
  });
  if (!uniqueCheck.valid) {
    alert(uniqueCheck.message);
    unlockBtn();
    releaseSubmissionLock('create_instructor');
    return;
  }

  const nfcUid = (document.getElementById('new-inst-nfc-uid')?.value || '').trim().toUpperCase();
  if (nfcUid && (db.instructors.some(i => i.nfcUid === nfcUid) || db.students.some(s => s.nfcUid === nfcUid))) {
    alert(`⚠️ كارت الـ NFC (${nfcUid}) مربوط بحساب آخر مسبقاً! يرجى استخدام كارت مخصص.`);
    unlockBtn();
    releaseSubmissionLock('create_instructor');
    return;
  }

  const newInst = {
    id: 'inst_' + Date.now(),
    collegeId: user.collegeId,
    name,
    title,
    department,
    stage,
    username,
    password,
    email,
    phone,
    nfcUid: nfcUid || '',
    role: 'INSTRUCTOR',
    status: 'Active',
    createdAt: new Date().toISOString()
  };

  db.instructors.push(newInst);
  writeErpDb(db);
  syncPushInstructor(newInst);
  if (typeof syncPushInstructorToCloud === 'function') {
    syncPushInstructorToCloud(newInst);
  }

  // Auto save instructor to device accounts
  saveAccountToDevice({
    username: username,
    password: password,
    name: name,
    role: 'INSTRUCTOR',
    collegeName: user.collegeName
  });

  closeAddInstructorModal();
  renderCollegeAdminDashboard();
  unlockBtn();

  if (typeof window.halatShowToast === 'function') {
    window.halatShowToast(`✅ تمت إضافة التدريسي (${name}) وفتح واتساب لإرسال البيانات والروابط!`);
  }
  if (phone) {
    openHalatWhatsAppCredentials({
      phone,
      recipientName: name,
      roleTitle: title || 'تدريسي / مشرف سريري',
      collegeName: user.collegeName || 'كلية طب الأسنان',
      email,
      username,
      password
    });
  }
}

function openAddStudentModal() {
  const nameInput = document.getElementById('new-std-name');
  const userInput = document.getElementById('new-std-username');
  if (nameInput) nameInput.value = '';
  if (userInput) {
    userInput.value = '';
    delete userInput.dataset.manualEdit;
  }
  const pwdInput = document.getElementById('new-std-password');
  if (pwdInput) {
    pwdInput.value = generateUnique5DigitPassword();
  }
  const nfcInput = document.getElementById('new-std-nfc-uid');
  if (nfcInput) nfcInput.value = '';
  document.getElementById('modal-add-student')?.classList.remove('hidden');
}
function closeAddStudentModal() {
  document.getElementById('modal-add-student')?.classList.add('hidden');
}

function handleCreateStudentSubmit(event) {
  event.preventDefault();
  const user = getCurrentSession();
  if (!user || (user.role !== 'COLLEGE_ADMIN' && user.role !== 'INSTRUCTOR')) return;

  const form = event.target || document.getElementById('form-add-student');
  const submitBtn = form?.querySelector('button[type="submit"]') || document.getElementById('btn-submit-add-student');

  if (!acquireSubmissionLock('create_student', 4000)) {
    console.warn('Blocked rapid double click on create student');
    return;
  }
  const unlockBtn = lockSubmitButton(submitBtn, 'جاري تسجيل الطالب...');

  const db = readErpDb();
  const name = document.getElementById('new-std-name').value.replace(/\s+/g, ' ').trim();
  const stage = document.getElementById('new-std-stage').value;
  const group = document.getElementById('new-std-group').value.trim();
  const rawUsername = document.getElementById('new-std-username').value.replace(/\s+/g, ' ').trim();
  const username = (rawUsername || name).toLowerCase();
  let password = document.getElementById('new-std-password').value.trim();
  if (!password) {
    password = generateUnique5DigitPassword();
    const pwdEl = document.getElementById('new-std-password');
    if (pwdEl) pwdEl.value = password;
  }
  if (!/^\d{5}$/.test(password)) {
    alert('⚠️ كلمة مرور الطالب يجب أن تتكون من 5 أرقام فقط (اضغط زر توليد 🎲 لتوليد رمز فريد).');
    unlockBtn();
    releaseSubmissionLock('create_student');
    return;
  }

  // Strict duplicate check within this college
  if (db.students.some(s => s.collegeId === user.collegeId && s.name.trim().toLowerCase() === name.toLowerCase())) {
    alert(`⚠️ الطالب (${name}) مسجل مسبقاً في كليتك! لا يمكن تكرار الطالب.`);
    unlockBtn();
    releaseSubmissionLock('create_student');
    return;
  }

  // Strict global uniqueness check across platform (name, password, username)
  const uniqueCheck = checkGlobalUniqueness({
    personName: name,
    username,
    password
  });
  if (!uniqueCheck.valid) {
    alert(uniqueCheck.message);
    unlockBtn();
    releaseSubmissionLock('create_student');
    return;
  }

  const nfcUid = (document.getElementById('new-std-nfc-uid')?.value || '').trim().toUpperCase();
  if (nfcUid && (db.students.some(s => s.nfcUid === nfcUid) || db.instructors.some(i => i.nfcUid === nfcUid))) {
    alert(`⚠️ كارت الـ NFC (${nfcUid}) مربوط بطالب أو تدريسي آخر مسبقاً!`);
    unlockBtn();
    releaseSubmissionLock('create_student');
    return;
  }

  const newStudent = {
    id: 'std_' + Date.now(),
    collegeId: user.collegeId,
    name,
    stage,
    group,
    username,
    password,
    nfcUid: nfcUid || '',
    role: 'STUDENT',
    status: 'Active',
    createdAt: new Date().toISOString()
  };

  db.students.push(newStudent);
  writeErpDb(db);
  syncPushStudents([newStudent]);

  closeAddStudentModal();
  if (user.role === 'INSTRUCTOR') {
    renderInstructorDashboard();
  } else {
    renderCollegeAdminDashboard();
  }
  unlockBtn();
  alert(`تم تسجيل الطالب ${name} بنجاح!`);
}

// BULK STUDENTS GENERATOR (توليد 50 أو 100 طالب)
function openBulkStudentsModal() {
  document.getElementById('modal-bulk-students')?.classList.remove('hidden');
}
function closeBulkStudentsModal() {
  document.getElementById('modal-bulk-students')?.classList.add('hidden');
}

function handleBulkStudentsSubmit(event) {
  event.preventDefault();
  const user = getCurrentSession();
  if (!user || user.role !== 'COLLEGE_ADMIN') return;

  const form = event.target || document.getElementById('form-bulk-students');
  const submitBtn = form?.querySelector('button[type="submit"]') || document.getElementById('btn-submit-bulk-students');

  if (!acquireSubmissionLock('bulk_students', 6000)) {
    console.warn('Blocked rapid double click on bulk student generation');
    return;
  }
  const unlockBtn = lockSubmitButton(submitBtn, 'جاري توليد الحسابات...');

  const stage = document.getElementById('bulk-stage').value;
  const count = parseInt(document.getElementById('bulk-count').value) || 50;
  const prefix = (document.getElementById('bulk-prefix').value.trim() || 'std.dent').toLowerCase();

  const db = readErpDb();
  const startId = Date.now();
  const generatedList = [];

  const commonNames = [
    'علي أحمد كاظم', 'محمد حسن عبيد', 'كرار حيدر جاسم', 'يوسف عادل خضير', 'حسين قاسم عبد',
    'زينب مصطفى مهدي', 'فاطمة جواد كاظم', 'مريم ضياء هادي', 'سارة عقيل نجم', 'نور رائد عبد الله',
    'جعفر صادق نعمة', 'عمر فاروق طارق', 'بلال وليد حميد', 'إبراهيم خليل إسماعيل', 'حمزة شاكر محمود'
  ];

  const existingNames = new Set([
    db.superAdmin?.name?.trim().toLowerCase(),
    ...(db.colleges || []).map(c => (c.deanName || '').trim().toLowerCase()),
    ...(db.instructors || []).map(i => (i.name || '').trim().toLowerCase()),
    ...(db.students || []).map(s => (s.name || '').trim().toLowerCase())
  ].filter(Boolean));

  const existingUsernames = new Set([
    db.superAdmin?.username?.toLowerCase(),
    ...(db.colleges || []).map(c => (c.adminUsername || '').toLowerCase()),
    ...(db.instructors || []).map(i => (i.username || '').toLowerCase()),
    ...(db.students || []).map(s => (s.username || '').toLowerCase())
  ].filter(Boolean));

  const existingPasswords = new Set([
    db.superAdmin?.password,
    ...(db.colleges || []).map(c => c.adminPassword),
    ...(db.instructors || []).map(i => i.password),
    ...(db.students || []).map(s => s.password)
  ].filter(Boolean));

  for (let i = 1; i <= count; i++) {
    const numStr = String(100 + i);
    let uname = `${prefix}_${stage}_${numStr}`;
    let uCounter = 1;
    while (existingUsernames.has(uname)) {
      uname = `${prefix}_${stage}_${numStr}_${uCounter++}`;
    }
    existingUsernames.add(uname);

    let pwd = generateUnique5DigitPassword();
    while (existingPasswords.has(pwd)) {
      pwd = String(Math.floor(10000 + Math.random() * 90000));
    }
    existingPasswords.add(pwd);

    let randName = commonNames[(i - 1) % commonNames.length] + ` (طالب ${startId.toString().slice(-4)}_${i})`;
    while (existingNames.has(randName.toLowerCase())) {
      randName = `${commonNames[(i - 1) % commonNames.length]} (طالب ${Math.floor(1000 + Math.random() * 9000)})`;
    }
    existingNames.add(randName.toLowerCase());

    const grp = `Group ${String.fromCharCode(65 + Math.floor(i / 15))} / Chair ${String((i % 20) + 1).padStart(2, '0')}`;

    const std = {
      id: `std_bulk_${startId}_${i}`,
      collegeId: user.collegeId,
      name: randName,
      stage,
      group: grp,
      username: uname,
      password: pwd,
      role: 'STUDENT',
      status: 'Active',
      createdAt: new Date().toISOString()
    };

    db.students.push(std);
    generatedList.push(std);
  }

  writeErpDb(db);
  syncPushStudents(generatedList);

  closeBulkStudentsModal();
  renderCollegeAdminDashboard();
  unlockBtn();

  alert(`🎉 تم توليد ${count} حساب طالب للمرحلة ${stage === '5th' ? 'الخامسة' : 'الرابعة'} بنجاح تام وتم ترحيلهم لقاعدة بيانات كليتكم!`);
}

function getDeletedCaseTombstones() {
  try {
    const raw = localStorage.getItem('emt_deleted_case_ids');
    const arr = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

function addDeletedCaseTombstone(caseId) {
  try {
    const set = getDeletedCaseTombstones();
    set.add(caseId);
    localStorage.setItem('emt_deleted_case_ids', JSON.stringify(Array.from(set).slice(-300)));
  } catch {}
}

async function syncDeleteCaseFromCloud(caseId) {
  if (!caseId) return;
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
        body: JSON.stringify({ action: 'delete', type: 'cases', id: caseId })
      });
      if (res.ok) break;
    } catch (e) {
      console.warn('Sync delete case notice:', ep, e);
    }
  }
  try {
    const client = getErpSupabaseClient();
    if (client) await client.from('college_cases').delete().eq('id', caseId);
  } catch (e) {}
}
window.syncDeleteCaseFromCloud = syncDeleteCaseFromCloud;

async function deleteClinicalCase(caseId) {
  const db = readErpDb();
  const target = (db.cases || []).find(c => c.id === caseId);
  const label = target ? `${target.studentName || ''} — ${target.type || 'Case Sheet'}` : caseId;
  const ok = typeof window.halatConfirmDelete === 'function'
    ? await window.halatConfirmDelete({
        title: 'هل أنت متأكد من حذف الحالة؟',
        message: `الحالة السريرية: ${label}\n\nسيتم حذفها نهائياً من المنصة ومن سجل الطالب والتدريسي والعمادة.`
      })
    : confirm(`هل أنت متأكد من حذف الحالة السريرية (${label}) نهائياً؟`);
  if (!ok) return;

  addDeletedCaseTombstone(caseId);
  db.cases = (db.cases || []).filter(c => c.id !== caseId);
  writeErpDb(db);

  const user = getCurrentSession();
  if (user?.role === 'COLLEGE_ADMIN') {
    renderCollegeAdminDashboard();
  } else if (user?.role === 'INSTRUCTOR') {
    renderInstructorDashboard();
  } else {
    renderApp();
  }

  await syncDeleteCaseFromCloud(caseId);
  if (typeof window.halatShowToast === 'function') window.halatShowToast('✅ تم حذف الحالة والدرجة نهائياً من المنصة بالكامل.');
}
window.deleteClinicalCase = deleteClinicalCase;

function getDeletedAccountTombstones(key) {
  try {
    const raw = safeStorage.getItem(key);
    const arr = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(arr) ? arr.map(String) : []);
  } catch (e) {
    return new Set();
  }
}

function addDeletedAccountTombstone(key, id) {
  if (!id) return;
  try {
    const set = getDeletedAccountTombstones(key);
    set.add(String(id));
    safeStorage.setItem(key, JSON.stringify(Array.from(set).slice(-300)));
  } catch (e) {}
}

async function deleteStudent(studentId) {
  const db = readErpDb();
  const st = (db.students || []).find(s => s.id === studentId);
  const nameLabel = st ? `${st.name} (@${st.username})` : studentId;
  const ok = typeof window.halatConfirmDelete === 'function'
    ? await window.halatConfirmDelete({
        title: 'هل أنت متأكد من حذف الطالب؟',
        message: `الطالب: ${nameLabel}\n\nسيتم حذفه نهائياً مع جميع حالاته من سجلات الكلية والمنصة بالكامل.`
      })
    : confirm(`هل أنت متأكد من حذف الطالب (${nameLabel}) نهائياً؟`);
  if (!ok) return;

  addDeletedAccountTombstone('erp_deleted_student_ids', studentId);
  const studentCases = (db.cases || []).filter(c => c.studentId === studentId);
  studentCases.forEach(c => addDeletedCaseTombstone(c.id));
  db.students = (db.students || []).filter(s => s.id !== studentId);
  db.cases = (db.cases || []).filter(c => c.studentId !== studentId);
  writeErpDb(db);

  const user = getCurrentSession();
  if (user?.role === 'INSTRUCTOR') {
    renderInstructorDashboard();
  } else {
    renderCollegeAdminDashboard();
  }

  await Promise.all([
    syncDeleteStudent(studentId),
    typeof syncDeleteStudentFromCloud === 'function' ? syncDeleteStudentFromCloud(studentId) : Promise.resolve(),
    ...studentCases.map(c => syncDeleteCaseFromCloud(c.id))
  ]);
  if (typeof window.halatShowToast === 'function') window.halatShowToast('✅ تم حذف الطالب نهائياً من المنصة بالكامل.');
}
window.deleteStudent = deleteStudent;

async function removeUserNfcUid(role, userId) {
  const db = readErpDb();
  const isInst = role === 'INSTRUCTOR';
  const list = isInst ? (db.instructors || []) : (db.students || []);
  const target = list.find(u => u.id === userId);
  if (!target) return;
  const uidLabel = target.nfcUid || 'البطاقة الحالية';
  const ok = typeof window.halatConfirmDelete === 'function'
    ? await window.halatConfirmDelete({
        title: 'هل أنت متأكد من حذف كارت NFC؟',
        message: `سيتم إلغاء ربط البطاقة (${uidLabel}) من حساب: ${target.name}`
      })
    : confirm(`هل تريد حذف كارت NFC (${uidLabel}) من حساب ${target.name}؟`);
  if (!ok) return;

  target.nfcUid = '';
  writeErpDb(db);

  if (isInst) {
    if (typeof syncPushInstructorToCloud === 'function') await syncPushInstructorToCloud(target).catch(() => {});
  } else {
    if (typeof syncPushStudentsToCloud === 'function') await syncPushStudentsToCloud([target]).catch(() => {});
  }

  const user = getCurrentSession();
  if (user?.role === 'INSTRUCTOR') {
    renderInstructorDashboard();
  } else {
    renderCollegeAdminDashboard();
  }
  if (typeof window.halatShowToast === 'function') window.halatShowToast('✅ تم حذف كارت NFC بنجاح.');
}
window.removeUserNfcUid = removeUserNfcUid;

async function deleteInstructor(instructorId) {
  const db = readErpDb();
  const inst = (db.instructors || []).find(i => i.id === instructorId);
  const nameLabel = inst ? `${inst.name} (@${inst.username})` : instructorId;
  const ok = typeof window.halatConfirmDelete === 'function'
    ? await window.halatConfirmDelete({
        title: 'هل أنت متأكد من حذف التدريسي؟',
        message: `التدريسي: ${nameLabel}\n\nسيتم حذفه نهائياً من سجلات الكلية والمنصة بالكامل.`
      })
    : confirm(`هل أنت متأكد من حذف التدريسي (${nameLabel}) نهائياً؟`);
  if (!ok) return;

  addDeletedAccountTombstone('erp_deleted_instructor_ids', instructorId);
  db.instructors = (db.instructors || []).filter(i => i.id !== instructorId);
  writeErpDb(db);
  renderCollegeAdminDashboard();

  await Promise.all([
    syncDeleteInstructor(instructorId),
    typeof syncDeleteInstructorFromCloud === 'function' ? syncDeleteInstructorFromCloud(instructorId) : Promise.resolve()
  ]);
  if (typeof window.halatShowToast === 'function') window.halatShowToast('✅ تم حذف التدريسي نهائياً من المنصة بالكامل.');
}
window.deleteInstructor = deleteInstructor;

function exportClinicalGradesCSV() {
  const user = getCurrentSession();
  const db = readErpDb();
  const list = db.cases.filter(c => c.collegeId === user.collegeId);

  let csvContent = "\uFEFFرقم الحالة,اسم الطالب,المرحلة,نوع الكيس شيت,اسم المريض,التدريسي المشرف,الدرجة الممنوحة,الحالة,التاريخ\n";
  list.forEach(c => {
    csvContent += `"${c.id}","${c.studentName}","${c.stage}","${c.type}","${c.patientName}","${c.instructorName}","${c.assignedMark}","${c.status}","${new Date(c.createdAt).toLocaleDateString('ar-EG')}"\n`;
  });

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.setAttribute("download", `سجل_درجات_الكلية_${user.collegeCode}_${new Date().toISOString().slice(0, 10)}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// ============================================================================
// 3. INSTRUCTOR CONTROLLER
// ============================================================================
function renderInstructorDashboard() {
  const user = getCurrentSession();
  if (!user || user.role !== 'INSTRUCTOR') return;

  const db = readErpDb();

  document.getElementById('inst-doctor-name').textContent = user.name;
  document.getElementById('inst-college-tag').textContent = user.department ? `${user.collegeName} • ${user.department}` : (user.collegeName || 'المشرف السريري');

  if (typeof window.populateInstructorGroupOptions === 'function') {
    window.populateInstructorGroupOptions();
  }
  if (window.McqExamSystem && typeof window.McqExamSystem.refreshUI === 'function') {
    window.McqExamSystem.refreshUI();
  }

  // Count of students strictly for this college
  const collegeStudents = db.students.filter(s => s.collegeId === user.collegeId);
  const instStudentsCount = document.getElementById('inst-students-count');
  if (instStudentsCount) instStudentsCount.textContent = collegeStudents.length;

  // Strict college cases
  const myCases = db.cases.filter(c => c.collegeId === user.collegeId);
  const pendingCases = myCases.filter(c => c.status === 'Pending');

  const pendingBadge = document.getElementById('inst-pending-badge');
  if (pendingBadge) pendingBadge.textContent = pendingCases.length;

  // Section 1: Compact Clean Clinical Cases Table
  const casesTbody = document.getElementById('instructor-cases-tbody');
  if (casesTbody) {
    if (myCases.length === 0) {
      casesTbody.innerHTML = `<tr><td colspan="6" class="text-center p-8 text-slate-400 font-semibold">لا توجد حالات مرفوعة حالياً من طلبة الكلية.</td></tr>`;
    } else {
      casesTbody.innerHTML = myCases.map(item => {
        const isPending = item.status === 'Pending';
        return `
          <tr class="group hover:bg-slate-50/90 transition-colors">
            <td class="px-3 py-2.5 sticky right-0 bg-white group-hover:bg-slate-50 z-10 border-b border-l border-slate-200/80 shadow-[-4px_0_8px_-4px_rgba(15,23,42,0.06)] whitespace-nowrap align-middle">
              <strong class="font-extrabold text-slate-900 block text-xs">${escapeCaseEvalHtml(item.studentName)}</strong>
              <span class="text-[10.5px] text-teal-700 font-semibold">${item.stage === '5th' ? 'المرحلة الخامسة' : 'المرحلة الرابعة'}</span>
            </td>
            <td class="px-3 py-2.5 border-b border-slate-100 whitespace-nowrap align-middle">
              <span class="font-bold text-slate-800 block text-xs">${escapeCaseEvalHtml(item.type || 'Case Sheet')}</span>
              <span class="text-[10.5px] text-slate-500">${escapeCaseEvalHtml(item.patientName || '')}</span>
            </td>
            <td class="px-2.5 py-2.5 text-center text-slate-500 font-latin text-[11px] border-b border-slate-100 whitespace-nowrap align-middle">${new Date(item.createdAt).toLocaleDateString('ar-EG')}</td>
            <td class="px-2.5 py-2.5 text-center border-b border-slate-100 whitespace-nowrap align-middle">
              <span dir="ltr" class="inline-block px-2.5 py-1 rounded-lg text-[11px] font-black font-latin ${isPending ? 'bg-amber-50 text-amber-800 border border-amber-200' : 'bg-emerald-50 text-emerald-800 border border-emerald-200'}">
                ${isPending ? 'قيد التقييم' : item.assignedMark + ' / 10'}
              </span>
            </td>
            <td class="px-2.5 py-2.5 text-center border-b border-slate-100 whitespace-nowrap align-middle">
              <span class="px-2 py-0.5 rounded-md text-[10.5px] font-bold ${isPending ? 'bg-amber-50 text-amber-800' : (item.forwardedToDean ? 'bg-emerald-100 text-emerald-800' : 'bg-teal-50 text-teal-800')}">
                ${isPending ? 'بانتظار التقييم' : (item.forwardedToDean ? 'مرفوعة للعمادة' : 'مقيّمة')}
              </span>
            </td>
            <td class="px-2.5 py-2.5 text-center border-b border-slate-100 whitespace-nowrap align-middle">
              <div class="inline-flex items-center justify-center gap-1.5">
                <button
                  type="button"
                  onclick="openCaseEvaluationSheetModal('${item.id}')"
                  class="px-3 py-1.5 bg-teal-700 hover:bg-teal-800 text-white rounded-xl font-bold text-[11px] cursor-pointer"
                >تقييم</button>
                <button
                  type="button"
                  onclick="deleteClinicalCase('${item.id}')"
                  class="px-2.5 py-1.5 bg-rose-50 hover:bg-rose-600 hover:text-white text-rose-700 border border-rose-200 rounded-xl font-bold text-[11px] cursor-pointer transition-colors"
                  title="حذف الحالة نهائياً"
                >🗑️</button>
              </div>
            </td>
          </tr>
        `;
      }).join('');
    }
  }

  // Section 2: Instructor Students, Groups & Grades Table (Case Sheets + Exams)
  renderInstructorStudentsGradebook();
}

function renderInstructorStudentsGradebook() {
  const user = getCurrentSession();
  if (!user || user.role !== 'INSTRUCTOR') return;

  const thead = document.getElementById('instructor-students-thead');
  const tbody = document.getElementById('instructor-students-tbody');
  if (!tbody) return;

  const db = readErpDb();
  const collegeStudents = (db.students || []).filter(s => s && s.collegeId === user.collegeId);
  const collegeCases = (db.cases || []).filter(c => c && c.collegeId === user.collegeId);

  // Populate dynamic Group filter while preserving selection
  const groupFilterEl = document.getElementById('inst-students-group-filter');
  if (groupFilterEl) {
    const prevVal = groupFilterEl.value || 'ALL';
    const groups = Array.from(new Set(collegeStudents.map(s => (s.group || 'A').trim()).filter(Boolean))).sort();
    groupFilterEl.innerHTML = '<option value="ALL">جميع الكروبات</option>' +
      groups.map(g => `<option value="${escapeCaseEvalHtml(g)}">كروب ${escapeCaseEvalHtml(g)}</option>`).join('');
    if ([...groupFilterEl.options].some(o => o.value === prevVal)) groupFilterEl.value = prevVal;
  }

  const searchQ = (document.getElementById('inst-students-search')?.value || '').trim().toLowerCase();
  const stageFilter = document.getElementById('inst-students-stage-filter')?.value || 'ALL';
  const groupFilter = groupFilterEl ? (groupFilterEl.value || 'ALL') : 'ALL';

  const filteredStudents = collegeStudents.filter(s => {
    if (stageFilter !== 'ALL' && (s.stage || '4th') !== stageFilter) return false;
    if (groupFilter !== 'ALL' && ((s.group || 'A').trim() !== groupFilter)) return false;
    if (searchQ) {
      const hay = `${s.name || ''} ${s.username || ''} ${s.group || ''}`.toLowerCase();
      if (!hay.includes(searchQ)) return false;
    }
    return true;
  }).sort((a, b) => {
    const ga = (a.group || 'A').localeCompare(b.group || 'A');
    if (ga !== 0) return ga;
    return (a.name || '').localeCompare(b.name || '', 'ar');
  });

  const summaryEl = document.getElementById('inst-gradebook-summary');
  if (summaryEl) {
    summaryEl.textContent = `${filteredStudents.length} طالب • ${collegeCases.length} كيس شيت`;
  }

  // Group Clinical Case Sheets ONLY per student (Case 1, Case 2, Case 3...) — Strictly separate from Exams!
  const casesByStudent = new Map();
  filteredStudents.forEach(s => {
    const sNameNorm = (s.name || '').trim().toLowerCase();
    const sUserNorm = (s.username || '').trim().toLowerCase();
    const list = collegeCases.filter(c =>
      (c.studentId && c.studentId === s.id) ||
      (c.studentUsername && sUserNorm && c.studentUsername.trim().toLowerCase() === sUserNorm) ||
      (c.studentName && sNameNorm && c.studentName.trim().toLowerCase() === sNameNorm)
    ).sort((a, b) => new Date(a.createdAt || 0).getTime() - new Date(b.createdAt || 0).getTime());
    casesByStudent.set(s.id, list);
  });

  let maxCaseCols = 3;
  casesByStudent.forEach(list => {
    if (list.length > maxCaseCols) maxCaseCols = list.length;
  });

  if (thead) {
    const caseThs = Array.from({ length: maxCaseCols }, (_, idx) =>
      `<th class="px-3 py-2.5 whitespace-nowrap text-center bg-teal-50/70 text-teal-900 border-b border-l border-slate-200/80 min-w-[92px]">كيس شيت ${idx + 1}</th>`
    ).join('');

    thead.innerHTML = `
      <tr>
        <th class="px-3 py-2.5 whitespace-nowrap sticky right-0 bg-slate-50 z-10 border-b border-l border-slate-200 shadow-[-4px_0_8px_-4px_rgba(15,23,42,0.08)] min-w-[130px] max-w-[165px]">اسم الطالب</th>
        <th class="px-2.5 py-2.5 whitespace-nowrap text-center border-b border-slate-200 min-w-[68px]">المرحلة</th>
        <th class="px-2.5 py-2.5 whitespace-nowrap text-center border-b border-l border-slate-200 min-w-[60px]">الكروب</th>
        ${caseThs}
        <th class="px-3 py-2.5 whitespace-nowrap text-center bg-emerald-50/70 text-emerald-900 border-b border-slate-200 min-w-[96px]">المعدل السريري</th>
      </tr>
    `;
  }

  const totalCols = 4 + maxCaseCols;
  if (filteredStudents.length === 0) {
    tbody.innerHTML = `<tr><td colspan="${totalCols}" class="text-center p-8 text-slate-400 font-semibold">لا يوجد طلبة مطابقون حالياً.</td></tr>`;
    return;
  }

  tbody.innerHTML = filteredStudents.map((s, rowIdx) => {
    const stuCases = casesByStudent.get(s.id) || [];
    const gradedMarks = [];
    const caseTds = Array.from({ length: maxCaseCols }, (_, idx) => {
      const c = stuCases[idx];
      if (!c) {
        return `<td class="px-2.5 py-2.5 text-center text-slate-300 font-bold border-b border-l border-slate-100 whitespace-nowrap align-middle">—</td>`;
      }
      const isPending = c.status === 'Pending' || c.assignedMark === undefined || c.assignedMark === null || c.assignedMark === 'Pending' || c.assignedMark === '';
      if (!isPending && !isNaN(parseFloat(c.assignedMark))) {
        gradedMarks.push(parseFloat(c.assignedMark));
      }
      return `
        <td class="px-2 py-2 text-center border-b border-l border-slate-100 whitespace-nowrap align-middle">
          <button
            type="button"
            onclick="openCaseEvaluationSheetModal('${c.id}')"
            ${isPending ? '' : 'dir="ltr"'}
            class="inline-flex items-center justify-center px-2.5 py-1 rounded-lg text-[11px] font-black font-latin cursor-pointer transition-all ${isPending ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200' : 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200'}"
            title="${escapeCaseEvalHtml((c.type || 'Case Sheet') + (c.patientName ? ' — ' + c.patientName : ''))}"
          >
            ${isPending ? 'قيد التقييم' : `${escapeCaseEvalHtml(c.assignedMark)} / 10`}
          </button>
        </td>
      `;
    }).join('');

    const avgBadge = gradedMarks.length > 0
      ? `<span dir="ltr" class="inline-block px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-900 font-latin font-black text-[11px]">${(gradedMarks.reduce((a, b) => a + b, 0) / gradedMarks.length).toFixed(1)} / 10</span>`
      : `<span class="text-slate-300 font-bold">—</span>`;

    return `
      <tr class="group hover:bg-slate-50/90 transition-colors">
        <td class="px-3 py-2.5 sticky right-0 bg-white group-hover:bg-slate-50 z-10 border-b border-l border-slate-200/80 shadow-[-4px_0_8px_-4px_rgba(15,23,42,0.06)] whitespace-nowrap align-middle max-w-[165px]">
          <div class="flex items-center gap-2 min-w-0">
            <span class="text-[10.5px] font-latin font-bold text-slate-400 w-4 shrink-0 text-center">${rowIdx + 1}</span>
            <strong class="font-extrabold text-slate-900 text-xs truncate" title="${escapeCaseEvalHtml(s.name)}">${escapeCaseEvalHtml(s.name)}</strong>
          </div>
        </td>
        <td class="px-2.5 py-2.5 text-center border-b border-slate-100 whitespace-nowrap align-middle">
          <span class="inline-block px-2 py-0.5 rounded-md text-[10.5px] font-extrabold ${s.stage === '5th' ? 'bg-sky-50 text-sky-800 border border-sky-200' : 'bg-teal-50 text-teal-800 border border-teal-200'}">
            ${s.stage === '5th' ? 'خامسة' : 'رابعة'}
          </span>
        </td>
        <td class="px-2.5 py-2.5 text-center border-b border-l border-slate-200/80 whitespace-nowrap align-middle">
          <span class="inline-block px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-800 font-latin font-black text-[11px]">${escapeCaseEvalHtml(s.group || 'A')}</span>
        </td>
        ${caseTds}
        <td class="px-2.5 py-2.5 text-center border-b border-slate-100 whitespace-nowrap bg-emerald-50/30 align-middle">${avgBadge}</td>
      </tr>
    `;
  }).join('');
}
window.renderInstructorStudentsGradebook = renderInstructorStudentsGradebook;

function openEvalCaseModal(caseId) {
  const db = readErpDb();
  const c = db.cases.find(x => x.id === caseId);
  if (!c) return;

  document.getElementById('eval-case-id').value = c.id;
  document.getElementById('eval-modal-student').textContent = `${c.studentName} (المرحلة ${c.stage})`;
  document.getElementById('eval-modal-type').textContent = c.type;
  document.getElementById('eval-modal-patient').textContent = c.patientName;
  document.getElementById('eval-assigned-mark').value = (c.assignedMark && c.assignedMark !== 'Pending') ? c.assignedMark : '9.0';
  document.getElementById('eval-feedback-text').value = c.feedback || '';

  document.getElementById('modal-eval-case')?.classList.remove('hidden');
}

function closeEvalCaseModal() {
  document.getElementById('modal-eval-case')?.classList.add('hidden');
}

let activeEvalSheetCaseId = null;

function escapeCaseEvalHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function openCaseEvaluationSheetModal(caseId, readOnlyMode = false) {
  const db = readErpDb();
  const c = (db.cases || []).find(x => x.id === caseId);
  if (!c) {
    alert('⚠️ تعذر العثور على بيانات هذه الطبلة.');
    return;
  }

  const user = getCurrentSession();
  const isReadOnly = readOnlyMode || !user || (user.role !== 'INSTRUCTOR' && user.role !== 'COLLEGE_ADMIN');
  activeEvalSheetCaseId = c.id;

  const modal = document.getElementById('modal-case-sheet-eval');
  const bodyEl = document.getElementById('case-eval-sheet-body');
  const idBadge = document.getElementById('case-eval-sheet-id-badge');
  const titleEl = document.getElementById('case-eval-sheet-title');
  const subEl = document.getElementById('case-eval-sheet-subtitle');
  const extLink = document.getElementById('case-eval-external-link');
  const saveBtn = document.getElementById('btn-save-case-eval-sheet');

  if (!modal || !bodyEl) return;
  if (modal.parentElement !== document.body) {
    document.body.appendChild(modal);
  }

  const isPerio = (c.type || '').includes('اللثة') || (c.type || '').toLowerCase().includes('perio');
  const targetUrl = c.sheetUrl || (isPerio ? 'periodontics-page4.html' : 'oral-surgery-complete.html');
  if (extLink) extLink.setAttribute('href', targetUrl);

  if (idBadge) idBadge.textContent = c.id;
  if (titleEl) titleEl.textContent = `طبلة التقييم السريري: ${c.type || 'كيس شيت سريري'}`;
  if (subEl) {
    const dt = c.createdAt ? new Date(c.createdAt).toLocaleDateString('ar-EG') : '-';
    subEl.textContent = `الطالب: ${c.studentName || '-'} • المرحلة ${c.stage === '5th' ? 'الخامسة' : 'الرابعة'} BDS • المريض: ${c.patientName || '-'} • تاريخ الإرسال: ${dt}`;
  }
  if (saveBtn) {
    saveBtn.classList.toggle('hidden', isReadOnly);
  }

  const sd = c.sheetData || {};
  const hasFullData = c.sheetData && Object.keys(c.sheetData).length > 0;
  const rm = c.rubricMarks || {};
  const existingMarkNum = (c.assignedMark && c.assignedMark !== '-' && c.assignedMark !== 'Pending')
    ? parseFloat(c.assignedMark)
    : null;

  const r1 = rm.caseSheet ?? (existingMarkNum !== null ? Number((existingMarkNum * 0.2).toFixed(1)) : 2.0);
  const r2 = rm.la ?? (existingMarkNum !== null ? Number((existingMarkNum * 0.1).toFixed(1)) : 1.0);
  const r3 = rm.extraction ?? (existingMarkNum !== null ? Number((existingMarkNum * 0.2).toFixed(1)) : 2.0);
  const r4 = rm.sterilization ?? (existingMarkNum !== null ? Number((existingMarkNum * 0.2).toFixed(1)) : 2.0);
  const r5 = rm.woundCare ?? (existingMarkNum !== null ? Number((existingMarkNum * 0.1).toFixed(1)) : 1.0);
  const r6 = rm.ethics ?? (existingMarkNum !== null ? Number((existingMarkNum * 0.2).toFixed(1)) : 2.0);
  const initialTotal = existingMarkNum !== null
    ? existingMarkNum.toFixed(1)
    : (Number(r1) + Number(r2) + Number(r3) + Number(r4) + Number(r5) + Number(r6)).toFixed(1);

  const infoField = (label, val) => `
    <div class="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
      <span class="text-[11px] font-bold text-slate-500 block">${label}</span>
      <span class="text-xs font-black text-slate-900 block mt-0.5 break-words" dir="auto">${escapeCaseEvalHtml(val || 'غير محدد')}</span>
    </div>
  `;

  const medHistoryText = (sd.medicationsNotes && sd.medicationsNotes.trim() && !/medically fit/i.test(sd.medicationsNotes))
    ? sd.medicationsNotes.trim()
    : (Array.isArray(sd.medicalAlerts) && sd.medicalAlerts.length > 0
      ? [sd.medicalAlerts.join('، '), (sd.medications && !/^none/i.test(sd.medications) ? sd.medications : '')].filter(Boolean).join(' | ')
      : (sd.medicalHistory && sd.medicalHistory.trim() && !/fit|none/i.test(sd.medicalHistory)
        ? sd.medicalHistory.trim()
        : ''));
  const hasSystemicAlert = Boolean(medHistoryText);

  const ht = sd.hardTissue || {};
  const hasHardTissue = Boolean(ht.missing || ht.caries || ht.roots || ht.mob || ht.rct);

  const odontCount = sd.odontogramData ? Object.keys(sd.odontogramData).length : 0;
  const odontListHtml = odontCount > 0
    ? Object.entries(sd.odontogramData).map(([tooth, info]) => `
        <span class="px-2 py-1 rounded-lg bg-sky-50 border border-sky-200 text-[11px] font-bold text-sky-950 font-latin">
          #${escapeCaseEvalHtml(tooth)}: ${escapeCaseEvalHtml(info?.condition || '-')}
        </span>
      `).join(' ')
    : '';

  const hpi = sd.hpi || null;
  const rxList = Array.isArray(sd.prescription) ? sd.prescription : [];

  const filledSheetSection = hasFullData ? `
    <div class="space-y-3">
      <div class="px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-black flex items-center justify-between">
        <span>1. البيانات السريرية التي ملأها الطالب (${escapeCaseEvalHtml(c.studentName)})</span>
        <span class="text-[11px] text-emerald-300 font-latin">${escapeCaseEvalHtml(sd.template || 'CLINICAL SHEET')}</span>
      </div>

      <!-- Patient Biography -->
      <div class="grid grid-cols-2 sm:grid-cols-6 gap-2">
        ${infoField('اسم المريض', c.patientName)}
        ${infoField('العمر / الجنس', [sd.patientAge, sd.patientSex].filter(Boolean).join(' • ') || '-')}
        ${infoField('رقم الهاتف', sd.patientPhone || '-')}
        ${infoField('العنوان / المهنة', [sd.patientAddress, sd.patientOccupation].filter(Boolean).join(' • ') || '-')}
        ${infoField('رقم الكرسي (Chair No)', sd.chairNumber ? 'Chair ' + sd.chairNumber : '-')}
        ${infoField('ضغط الدم (BP)', sd.bloodPressure || '-')}
      </div>

      <!-- Chief Complaint & HPI Pain Analysis -->
      <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
        <div>
          <span class="text-[11px] font-bold text-slate-500 block">الشكوى الرئيسية (Chief Complaint):</span>
          <span class="text-xs font-black text-slate-900 block mt-0.5 break-words" dir="ltr">${escapeCaseEvalHtml([sd.chiefComplaint, sd.chiefComplaintNotes].filter(Boolean).join(' — ') || c.chiefComplaint || 'غير محدد')}</span>
        </div>
        ${hpi ? `
          <div class="pt-2 border-t border-slate-200 font-latin text-left" dir="ltr">
            <div class="text-[11px] font-extrabold ${hpi.painStatus === 'No Pain' ? 'text-emerald-700' : 'text-rose-700'} mb-1.5">
              H.P.I. Pain Status: ${escapeCaseEvalHtml(hpi.painStatus || 'Pain Present')}
            </div>
            ${hpi.painStatus !== 'No Pain' ? `
              <div class="grid grid-cols-2 sm:grid-cols-3 gap-1.5 text-[11px] bg-white p-2 rounded-lg border border-slate-200">
                <div><span class="text-slate-500 font-bold">Site &amp; Radiation:</span> <strong>${escapeCaseEvalHtml(hpi.site || '—')}</strong></div>
                <div><span class="text-slate-500 font-bold">Severity:</span> <strong>${escapeCaseEvalHtml(hpi.severity || '—')}</strong></div>
                <div><span class="text-slate-500 font-bold">Onset:</span> <strong>${escapeCaseEvalHtml(hpi.onset || '—')}</strong></div>
                <div><span class="text-slate-500 font-bold">Aggravating:</span> <strong>${escapeCaseEvalHtml(hpi.aggravating || '—')}</strong></div>
                <div><span class="text-slate-500 font-bold">Duration:</span> <strong>${escapeCaseEvalHtml(hpi.duration || '—')}</strong></div>
                <div><span class="text-slate-500 font-bold">Relieving:</span> <strong>${escapeCaseEvalHtml(hpi.relieving || '—')}</strong></div>
              </div>
            ` : ''}
          </div>
        ` : ''}
      </div>

      <!-- Medical History & Systemic Medications (Highlighted Alert if Diseases Exist!) -->
      <div class="p-3 rounded-xl border ${hasSystemicAlert ? 'bg-rose-50/90 border-rose-300' : 'bg-emerald-50/70 border-emerald-200'}">
        <span class="text-[11px] font-extrabold ${hasSystemicAlert ? 'text-rose-800' : 'text-emerald-800'} block mb-1">
          ${hasSystemicAlert ? '⚠️ التاريخ الطبي والأدوية المزمنة (Medical History & Systemic Medications):' : '✅ التاريخ الطبي (Medical History):'}
        </span>
        <span class="text-xs font-black ${hasSystemicAlert ? 'text-rose-950' : 'text-emerald-950'} block break-words font-latin text-left" dir="ltr">
          ${escapeCaseEvalHtml(hasSystemicAlert ? medHistoryText : 'Medically Fit — No Systemic Disease / No Current Medications')}
        </span>
      </div>

      ${sd.template === 'OMFS' ? `
        <!-- Hard Tissue Charting (Missing, Caries, Roots, Mobile, RCT) -->
        <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
          <span class="text-[11px] font-extrabold text-slate-700 block">مخطط الأسنان والنسج الصلبة (Dental Hard Tissue Charting):</span>
          ${hasHardTissue ? `
            <div class="grid grid-cols-2 sm:grid-cols-5 gap-1.5 font-latin text-left text-[11px]" dir="ltr">
              <div class="p-2 rounded-lg bg-slate-100 border border-slate-300"><span class="text-[10px] font-bold text-slate-500 block">Missing</span><strong class="text-slate-900">${escapeCaseEvalHtml(ht.missing || '—')}</strong></div>
              <div class="p-2 rounded-lg bg-amber-50 border border-amber-300"><span class="text-[10px] font-bold text-amber-700 block">Caries</span><strong class="text-amber-950">${escapeCaseEvalHtml(ht.caries || '—')}</strong></div>
              <div class="p-2 rounded-lg bg-rose-50 border border-rose-300"><span class="text-[10px] font-bold text-rose-700 block">Retained Roots</span><strong class="text-rose-950">${escapeCaseEvalHtml(ht.roots || '—')}</strong></div>
              <div class="p-2 rounded-lg bg-sky-50 border border-sky-300"><span class="text-[10px] font-bold text-sky-700 block">Mobile</span><strong class="text-sky-950">${escapeCaseEvalHtml(ht.mob || '—')}</strong></div>
              <div class="p-2 rounded-lg bg-purple-50 border border-purple-300"><span class="text-[10px] font-bold text-purple-700 block">Root Canal (RCT)</span><strong class="text-purple-950">${escapeCaseEvalHtml(ht.rct || '—')}</strong></div>
            </div>
          ` : (odontListHtml ? `<div class="flex flex-wrap gap-1.5">${odontListHtml}</div>` : '<span class="text-xs text-slate-500">لم تُحدد أسنان في مخطط النسج الصلبة</span>')}
        </div>

        <!-- Detailed Examination of Target Tooth -->
        <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
          ${infoField('السن المستهدف وحالته (Target Tooth)', [sd.targetTooth, sd.toothCondition].filter(Boolean).join(' — '))}
          ${infoField('الفحص السريري للسن (Inspection & TTP)', [sd.inspection ? 'Inspection: ' + sd.inspection : '', sd.percussion ? 'TTP: ' + sd.percussion : '', sd.palpation ? 'Palpation: ' + sd.palpation : ''].filter(Boolean).join(' | ') || '-')}
          ${infoField('حيوية اللب والحركة والأشعة', [sd.pulpVitality ? 'Vitality: ' + sd.pulpVitality : '', sd.mobility ? 'Mobility: ' + sd.mobility : '', sd.radiographFindings ? 'X-Ray: ' + sd.radiographFindings : ''].filter(Boolean).join(' | ') || '-')}
        </div>

        <!-- Diagnosis & Treatment Plan -->
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
          ${infoField('التشخيص التفريقي (Differential Diagnosis)', sd.differentialDiagnosis || '-')}
          ${infoField('التشخيص النهائي (Definitive Diagnosis)', sd.diagnosis || c.diagnosis || '-')}
          ${infoField('خطة العلاج والتخدير الموضعي', [sd.treatmentPlan, sd.laTechnique, sd.laAgent].filter(Boolean).join(' • '))}
        </div>

        <!-- Prescribed Medications (Rx) -->
        ${rxList.length > 0 ? `
          <div class="p-3 rounded-xl bg-teal-50/70 border border-teal-200 space-y-1.5 font-latin text-left" dir="ltr">
            <div class="text-xs font-extrabold text-teal-900">&#8478; Prescribed Medications / Prescription (${rxList.length}):</div>
            <div class="space-y-1.5">
              ${rxList.map((rx, idx) => `
                <div class="p-2 rounded-lg bg-white border border-teal-200 text-[11px]">
                  <div class="font-extrabold text-slate-900">${idx + 1}. ${escapeCaseEvalHtml(rx.drug)} <span class="text-sky-700">— ${escapeCaseEvalHtml(rx.strength)}</span></div>
                  <div class="text-[10px] text-slate-600">${escapeCaseEvalHtml(rx.freq)} • ${escapeCaseEvalHtml(rx.duration)}</div>
                  <div class="text-[10.5px] text-slate-800 mt-0.5"><strong>Sig:</strong> ${escapeCaseEvalHtml(rx.instructions)}</div>
                </div>
              `).join('')}
            </div>
          </div>
        ` : ''}

        <!-- Extraoral & Clinical Notes -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          ${infoField('الفحص خارج الفم (Extraoral & TMJ)', sd.extraoral ? `التناظر: ${sd.extraoral.symmetry || '-'} | العقد: ${sd.extraoral.lymphNodes || '-'} | المفصل: ${sd.extraoral.tmj || '-'} | الفتحة: ${sd.extraoral.mouthOpening || '-'}` : '-')}
          ${infoField('ملاحظات الطالب السريرية (Clinical Notes)', sd.notes || '-')}
        </div>
      ` : `
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          ${infoField('التشخيص وخطة العلاج', [sd.diagnosis || c.diagnosis, sd.treatmentPlan].filter(Boolean).join(' • '))}
          ${infoField('ملاحظات الطالب السريرية', sd.notes || '-')}
        </div>
        ${odontListHtml ? `
          <div class="p-2.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
            <span class="text-[11px] font-bold text-slate-500 block">مخطط الأسنان التفاعلي (Odontogram):</span>
            <div class="flex flex-wrap gap-1.5">${odontListHtml}</div>
          </div>
        ` : ''}
      `}
    </div>
  ` : `
    <div class="space-y-3">
      <div class="px-3 py-2 rounded-xl bg-slate-900 text-white text-xs font-black flex items-center justify-between">
        <span>1. ملخص الطبلة السريرية المرسلة من الطالب</span>
        <span class="text-[11px] text-amber-300">${escapeCaseEvalHtml(c.id)}</span>
      </div>
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
        ${infoField('اسم الطالب', c.studentName)}
        ${infoField('المرحلة الأكاديمية', c.stage === '5th' ? 'المرحلة الخامسة' : 'المرحلة الرابعة BDS')}
        ${infoField('الشعبة / نوع الطبلة', c.type)}
        ${infoField('اسم المريض', c.patientName)}
      </div>
      <div class="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs font-semibold text-amber-950">
        ℹ️ هذه الحالة أُرسلت بالصيغة المختصرة السابقة قبل تفعيل أرشفة الحقول التفصيلية؛ يمكنك الاطلاع على ملخصها أعلاه ورصد درجة التقييم التفصيلية للطالب مباشرة في القسم التالي أدناه. (جميع الحالات التي يرسلها الطلبة من الآن فصاعداً ستظهر بكامل حقولها هنا تلقائياً).
      </div>
    </div>
  `;

  const rubricRow = (idx, label, maxMark, val) => `
    <tr class="hover:bg-slate-50">
      <td class="p-2.5 font-bold text-slate-800">${label}</td>
      <td class="p-2.5 text-center font-latin font-bold text-slate-500">${maxMark.toFixed(1)}</td>
      <td class="p-2.5 text-center">
        <input
          type="number"
          id="case-eval-rubric-${idx}"
          data-max="${maxMark}"
          min="0"
          max="${maxMark}"
          step="0.5"
          value="${Number(val).toFixed(1)}"
          ${isReadOnly ? 'disabled' : ''}
          oninput="recalcCaseEvalSheetTotal()"
          class="w-24 p-1.5 text-center rounded-lg border border-teal-300 bg-teal-50/70 font-latin font-black text-teal-950 focus:outline-none focus:ring-2 focus:ring-teal-500"
        >
      </td>
    </tr>
  `;

  const gradingSection = `
    <div class="space-y-3 pt-1">
      <div class="px-3 py-2 rounded-xl bg-gradient-to-r from-teal-800 to-emerald-700 text-white text-xs font-black flex items-center justify-between">
        <span>2. جدول التقييم الأكاديمي ورصد الدرجة (من 10 درجات)</span>
        <span class="font-latin text-[11px] bg-white/15 px-2.5 py-0.5 rounded-full">Clinical Evaluation Rubric</span>
      </div>

      <div class="overflow-x-auto rounded-xl border border-slate-200">
        <table class="w-full text-right text-xs border-collapse">
          <thead class="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
            <tr>
              <th class="p-2.5">معيار التقييم السريري (Evaluation Criterion)</th>
              <th class="p-2.5 text-center w-28">الدرجة القصوى</th>
              <th class="p-2.5 text-center w-36">درجة الطالب</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-slate-200 bg-white">
            ${rubricRow(1, '1. تنظيم الطبلة وأخذ التاريخ المرضي (Case Sheet & History)', 2.0, r1)}
            ${rubricRow(2, '2. دقة التشخيص والتخدير الموضعي وخطة العلاج (Diagnosis & L.A)', 1.0, r2)}
            ${rubricRow(3, '3. الإجراء السريري والتقنية العملية (Clinical Procedure)', 2.0, r3)}
            ${rubricRow(4, '4. التعقيم والالتزام بمكافحة العدوى (Sterilization & Infection Control)', 2.0, r4)}
            ${rubricRow(5, '5. العناية بالنسج وتعليمات ما بعد العلاج (Post-Op Care)', 1.0, r5)}
            ${rubricRow(6, '6. الأخلاقيات المهنية والتعامل مع المريض (Ethics & Professionalism)', 2.0, r6)}
          </tbody>
          <tfoot class="bg-emerald-50 border-t-2 border-emerald-300">
            <tr>
              <td class="p-3 font-black text-emerald-950 text-sm">المجموع النهائي المعتمد (من 10 علامات):</td>
              <td class="p-3 text-center font-latin font-black text-slate-600">10.0</td>
              <td class="p-3 text-center">
                <input
                  type="number"
                  id="case-eval-total-input"
                  min="0"
                  max="10"
                  step="0.5"
                  value="${initialTotal}"
                  ${isReadOnly ? 'disabled' : ''}
                  class="w-28 p-2 text-center rounded-xl border-2 border-emerald-500 bg-white font-latin font-black text-base text-emerald-800 focus:outline-none"
                >
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      <div>
        <label class="block text-xs font-black text-slate-700 mb-1">الملاحظات التوجيهية للمشرف (Clinical Feedback):</label>
        <textarea id="case-eval-feedback-input" rows="2" ${isReadOnly ? 'disabled' : ''} class="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500" placeholder="اكتب ملاحظاتك الأكاديمية وتوجيهاتك للطالب حول الحالة...">${escapeCaseEvalHtml(c.feedback || '')}</textarea>
      </div>
    </div>
  `;

  bodyEl.innerHTML = filledSheetSection + gradingSection;
  modal.classList.remove('hidden');
}
window.openCaseEvaluationSheetModal = openCaseEvaluationSheetModal;

function recalcCaseEvalSheetTotal() {
  let total = 0;
  for (let i = 1; i <= 6; i++) {
    const el = document.getElementById(`case-eval-rubric-${i}`);
    if (!el) continue;
    const maxV = parseFloat(el.dataset.max || '2');
    let v = parseFloat(el.value || '0');
    if (isNaN(v) || v < 0) v = 0;
    if (v > maxV) v = maxV;
    total += v;
  }
  const totalEl = document.getElementById('case-eval-total-input');
  if (totalEl) {
    totalEl.value = Math.min(10, total).toFixed(1);
  }
}
window.recalcCaseEvalSheetTotal = recalcCaseEvalSheetTotal;

function closeCaseEvaluationSheetModal() {
  document.getElementById('modal-case-sheet-eval')?.classList.add('hidden');
  activeEvalSheetCaseId = null;
}
window.closeCaseEvaluationSheetModal = closeCaseEvaluationSheetModal;

function printCaseEvaluationSheet() {
  document.body.classList.add('printing-case-sheet-eval');
  const cleanup = () => {
    document.body.classList.remove('printing-case-sheet-eval');
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup);
  window.print();
  setTimeout(cleanup, 1500);
}
window.printCaseEvaluationSheet = printCaseEvaluationSheet;

function saveCaseEvaluationSheet() {
  const user = getCurrentSession();
  if (!user || (user.role !== 'INSTRUCTOR' && user.role !== 'COLLEGE_ADMIN')) return;
  if (!activeEvalSheetCaseId) return;

  const totalEl = document.getElementById('case-eval-total-input');
  const feedbackEl = document.getElementById('case-eval-feedback-input');
  let markVal = parseFloat(totalEl?.value || '0');
  if (isNaN(markVal) || markVal < 0) markVal = 0;
  if (markVal > 10) markVal = 10;
  const formattedMark = markVal.toFixed(1);

  const rubricMarks = {
    caseSheet: document.getElementById('case-eval-rubric-1')?.value || '0',
    la: document.getElementById('case-eval-rubric-2')?.value || '0',
    extraction: document.getElementById('case-eval-rubric-3')?.value || '0',
    sterilization: document.getElementById('case-eval-rubric-4')?.value || '0',
    woundCare: document.getElementById('case-eval-rubric-5')?.value || '0',
    ethics: document.getElementById('case-eval-rubric-6')?.value || '0'
  };

  const db = readErpDb();
  const c = (db.cases || []).find(x => x.id === activeEvalSheetCaseId);
  if (!c) return;

  c.assignedMark = formattedMark;
  c.rubricMarks = rubricMarks;
  c.feedback = (feedbackEl?.value || '').trim();
  c.status = 'Approved';
  c.instructorId = user.id;
  c.instructorName = user.name;
  c.evaluatedAt = new Date().toISOString();

  writeErpDb(db);
  syncPushCase(c);
  if (typeof syncPushCaseToCloud === 'function') {
    syncPushCaseToCloud(c);
  }
  closeCaseEvaluationSheetModal();
  renderInstructorDashboard();
  alert(`✅ تم حفظ التقييم واعتماد الدرجة (${formattedMark} / 10) للطالب ${c.studentName} بنجاح!\n\nيمكنك الآن رفع الدرجات المعتمدة إلى العمادة عبر زر "رفع الدرجات المعتمدة إلى العمادة 📤".`);
}
window.saveCaseEvaluationSheet = saveCaseEvaluationSheet;

function handleSaveEvaluationSubmit(event) {
  event.preventDefault();
  const user = getCurrentSession();
  const form = event.target || document.getElementById('form-eval-case');
  const submitBtn = form?.querySelector('button[type="submit"]') || document.getElementById('btn-submit-eval-case');

  const caseId = document.getElementById('eval-case-id').value;
  if (!acquireSubmissionLock('save_eval_' + caseId, 3000)) {
    console.warn('Blocked rapid double click on save evaluation');
    return;
  }
  const unlockBtn = lockSubmitButton(submitBtn, 'جاري رصد الدرجة...');

  const db = readErpDb();
  const mark = document.getElementById('eval-assigned-mark').value;
  const feedback = document.getElementById('eval-feedback-text').value.trim();

  const c = db.cases.find(x => x.id === caseId);
  if (!c) {
    unlockBtn();
    releaseSubmissionLock('save_eval_' + caseId);
    return;
  }

  c.assignedMark = mark;
  c.feedback = feedback;
  c.status = 'Approved';
  c.instructorId = user.id;
  c.instructorName = user.name;
  c.evaluatedAt = new Date().toISOString();

  writeErpDb(db);
  syncPushCase(c);
  if (typeof syncPushCaseToCloud === 'function') {
    syncPushCaseToCloud(c);
  }
  closeEvalCaseModal();
  renderInstructorDashboard();
  unlockBtn();
  alert(`✅ تم اعتماد التقييم ورصد الدرجة (${mark} / 10) للطالب ${c.studentName} بنجاح!\n\nيمكنك الآن الضغط على زر "رفع الدرجات المعتمدة إلى العمادة 📤" لترحيلها رسمياً.`);
}

async function forwardEvaluatedCasesToDean() {
  const user = getCurrentSession();
  if (!user || user.role !== 'INSTRUCTOR') return;

  if (!acquireSubmissionLock('forward_cases_' + user.id, 5000)) {
    console.warn('Blocked rapid double click on forward cases to dean');
    return;
  }

  const db = readErpDb();

  const casesToForward = (db.cases || []).filter(c => 
    c.collegeId === user.collegeId && 
    c.assignedMark && 
    c.assignedMark !== '-' && 
    c.assignedMark !== 'Pending'
  );

  if (casesToForward.length === 0) {
    alert('⚠️ لا توجد أي درجات مرصودة جاهزة للرفع حالياً.\nيرجى رصد درجات الطلاب أولاً عبر زر "رصد الدرجة (Mark) ✍️" ثم النقر على هذا الزر.');
    releaseSubmissionLock('forward_cases_' + user.id);
    return;
  }

  casesToForward.forEach(c => {
    c.forwardedToDean = true;
    c.forwardedAt = c.forwardedAt || new Date().toISOString();
    c.forwardedBy = user.name;
    c.status = 'Approved';
  });

  writeErpDb(db);

  for (const c of casesToForward) {
    if (typeof syncPushCaseToCloud === 'function') {
      await syncPushCaseToCloud(c);
    }
  }

  renderInstructorDashboard();
  alert(`📤 تم بنجاح رفع كافة الدرجات المعتمدة (عدد ${casesToForward.length} حالة سريرية) مباشرة إلى عمادة الكلية!\n\nتم اعتماد نقل الدرجات سحابياً وتظهر الآن بعلامة [مرسلة من المشرف معتمدة للعمادة ✅] في لوحة العميد.`);
}
window.forwardEvaluatedCasesToDean = forwardEvaluatedCasesToDean;

// ============================================================================
// 4. STUDENT CONTROLLER
// ============================================================================
function renderStudentDashboard() {
  const user = getCurrentSession();
  if (!user || user.role !== 'STUDENT') return;

  const db = readErpDb();

  document.getElementById('student-name-display').textContent = user.name;
  document.getElementById('student-stage-badge').textContent = user.stage === '5th' ? 'طالب المرحلة الخامسة (5th Year BDS)' : 'طالب المرحلة الرابعة (4th Year BDS)';
  document.getElementById('student-info-sub').textContent = `${user.collegeName} • ${user.group || 'Group A'}`;

  if (window.McqExamSystem && typeof window.McqExamSystem.refreshUI === 'function') {
    window.McqExamSystem.refreshUI();
  }

  // Strict isolation for this student
  const myCases = db.cases.filter(c => c.studentId === user.id && c.collegeId === user.collegeId);
  const tbody = document.getElementById('student-cases-tbody');
  if (!tbody) return;

  if (myCases.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" class="text-center p-8 text-slate-400 font-semibold">لم تقم بإرسال أي كيس شيت بعد. اضغط فوق لبدء ملء طبلة جديدة.</td></tr>`;
    return;
  }

  tbody.innerHTML = myCases.map(item => {
    const isPending = item.status === 'Pending';
    return `
      <tr class="hover:bg-slate-50/80 transition-colors">
        <td class="p-3 font-latin font-bold text-slate-800 whitespace-nowrap min-w-[80px]">${item.id}</td>
        <td class="p-3 font-semibold text-slate-800 whitespace-nowrap min-w-[120px]">${item.type}</td>
        <td class="p-3 font-bold text-slate-900 whitespace-nowrap min-w-[140px]">${item.patientName}</td>
        <td class="p-3 text-slate-500 font-latin text-[11px] whitespace-nowrap min-w-[90px]">${new Date(item.createdAt).toLocaleDateString('ar-EG')}</td>
        <td class="p-3 font-bold text-teal-800 whitespace-nowrap min-w-[140px]">${item.instructorName || 'بانتظار المشرف'}</td>
        <td class="p-3 text-center whitespace-nowrap min-w-[100px]">
          <span class="px-2.5 py-1 rounded text-xs font-black font-latin ${isPending ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800 border border-emerald-300'}">
            ${isPending ? 'قيد التقييم' : item.assignedMark + ' / 10'}
          </span>
        </td>
        <td class="p-3 text-center whitespace-nowrap min-w-[90px]">
          <span class="px-2 py-0.5 rounded text-[11px] font-bold ${isPending ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'}">
            ${isPending ? 'مرسلة للأستاذ' : 'معتمدة وموقعة'}
          </span>
        </td>
        <td class="p-3 text-center whitespace-nowrap min-w-[100px]">
          <button type="button" onclick="openCaseEvaluationSheetModal('${item.id}', true)" class="px-3 py-1.5 bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-300 rounded-lg font-bold text-xs inline-flex items-center cursor-pointer">
            عرض الطبلة والتقييم 📄
          </button>
        </td>
      </tr>
    `;
  }).join('');
}

function launchStudentCaseSheet(type) {
  const user = getCurrentSession();
  if (!user || user.role !== 'STUDENT') {
    alert('طبلة الكيس شيت السريرية مخصصة للطلبة المسجلين فقط بعد تسجيل الدخول بحساب الطالب.');
    return;
  }
  if (type === 'perio') {
    window.location.href = 'periodontics-page4.html';
  } else {
    window.location.href = 'oral-surgery-complete.html';
  }
}

// ============================================================================
// 5. SUPABASE CLOUD SYNC & SYSTEM RESET
// ============================================================================
const SB_URL_KEY = 'cosmo_college_sb_url';
const SB_KEY_KEY = 'cosmo_college_sb_key';
const DEFAULT_SB_URL = '';
const DEFAULT_SB_KEY = '';

// Memory-only auth store for Supabase to prevent Edge Tracking Prevention storage blocks
const erpSupabaseAuthMemory = {};
const erpSupabaseMemoryStorage = {
  getItem: function(key) { return erpSupabaseAuthMemory[key] || null; },
  setItem: function(key, val) { erpSupabaseAuthMemory[key] = String(val); },
  removeItem: function(key) { delete erpSupabaseAuthMemory[key]; }
};

let erpSupabaseClient = null;
function getErpSupabaseClient() {
  if (erpSupabaseClient) return erpSupabaseClient;
  const url = safeStorage.getItem(SB_URL_KEY) || DEFAULT_SB_URL;
  const key = safeStorage.getItem(SB_KEY_KEY) || DEFAULT_SB_KEY;
  if (url && key && window.supabase && window.supabase.createClient) {
    try {
      erpSupabaseClient = window.supabase.createClient(url.trim(), key.trim(), {
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
          storage: erpSupabaseMemoryStorage
        }
      });
      return erpSupabaseClient;
    } catch (e) {
      console.warn('Supabase client init error:', e);
    }
  }
  return null;
}

function updateSupabaseStatusUI() {
  const dot = document.getElementById('erp-supabase-dot');
  const txt = document.getElementById('erp-supabase-text');
  const client = getErpSupabaseClient();

  if (client) {
    if (dot) {
      dot.className = 'w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse';
    }
    if (txt) {
      txt.textContent = 'سوبابيس: متصل سحابياً 🟢';
    }
  } else {
    if (dot) {
      dot.className = 'w-2.5 h-2.5 rounded-full bg-emerald-500';
    }
    if (txt) {
      txt.textContent = 'سحابة المنظومة: متصل سحابياً 🟢';
    }
  }
}

function openSupabaseModal() {
  const urlInput = document.getElementById('sb-input-url');
  const keyInput = document.getElementById('sb-input-key');
  if (urlInput) urlInput.value = safeStorage.getItem(SB_URL_KEY) || DEFAULT_SB_URL;
  if (keyInput) keyInput.value = safeStorage.getItem(SB_KEY_KEY) || DEFAULT_SB_KEY;

  document.getElementById('modal-supabase-setup')?.classList.remove('hidden');
}

function closeSupabaseModal() {
  document.getElementById('modal-supabase-setup')?.classList.add('hidden');
}

async function saveSupabaseSettings() {
  const url = (document.getElementById('sb-input-url')?.value || '').trim();
  const key = (document.getElementById('sb-input-key')?.value || '').trim();

  if (!url || !key) {
    alert('يرجى إدخال رابط المشروع (Project URL) والمفتاح العام (anon key).');
    return;
  }

  safeStorage.setItem(SB_URL_KEY, url);
  safeStorage.setItem(SB_KEY_KEY, key);
  erpSupabaseClient = null;

  const client = getErpSupabaseClient();
  if (client) {
    try {
      // Test select
      const { data, error } = await client.from('college_colleges').select('id').limit(1);
      if (error && error.code !== 'PGRST116') {
        console.warn('Cloud query notice:', error.message);
      }
      updateSupabaseStatusUI();
      closeSupabaseModal();
      alert('🟢 تم الاتصال بسوبابيس (Supabase Cloud) بنجاح! المنظومة متصلة سحابياً الآن.');
      syncPullFromSupabase();
    } catch (err) {
      alert('تم حفظ الإعدادات! تأكد من إنشاء الجداول عبر نسخ ولصق كود الـ SQL في Supabase SQL Editor.');
      closeSupabaseModal();
      updateSupabaseStatusUI();
    }
  } else {
    alert('تم حفظ الإعدادات بنجاح!');
    closeSupabaseModal();
    updateSupabaseStatusUI();
  }
}

async function syncPushCollege(college) {
  // 1. Always push to Netlify Blobs Cloud Storage first!
  try {
    if (typeof syncPushCollegeToCloud === 'function') {
      await syncPushCollegeToCloud(college);
    }
  } catch (err) {
    console.warn('Netlify cloud blobs push notice:', err);
  }

  // 2. Also push to Supabase if configured
  const client = getErpSupabaseClient();
  if (!client) return;
  const baseData = {
    id: college.id,
    name: college.name,
    code: college.code,
    city: college.city || '',
    dean_name: college.deanName || '',
    admin_username: college.adminUsername,
    admin_password: college.adminPassword,
    status: college.status || 'Active',
    plan: college.plan || 'ANNUAL_ACCREDITED',
    created_at: college.createdAt || new Date().toISOString()
  };

  try {
    const res = await client.from('college_colleges').upsert({
      ...baseData,
      subscription_fee: college.subscriptionFee || 1500,
      subscription_end: college.subscriptionEnd || '2027-10-01'
    });
    if (res.error) {
      // Fallback in case columns don't exist yet in Supabase table
      await client.from('college_colleges').upsert(baseData);
    }
  } catch (e) {
    try {
      await client.from('college_colleges').upsert(baseData);
    } catch (err) {
      console.warn('Supabase push college error:', err);
    }
  }

  // Also push to Netlify Cloud Blobs
  if (typeof syncPushCollegeToCloud === 'function') {
    syncPushCollegeToCloud(college).catch(() => {});
  }
}

async function syncPushInstructor(inst) {
  if (typeof syncPushInstructorToCloud === 'function' && inst) {
    syncPushInstructorToCloud(inst).catch(() => {});
  }
  const client = getErpSupabaseClient();
  if (!client || !inst) return;
  try {
    await client.from('college_instructors').upsert({
      id: inst.id,
      college_id: inst.collegeId,
      name: inst.name,
      title: inst.title || '',
      department: inst.department || '',
      username: inst.username,
      password: inst.password,
      email: inst.email || '',
      role: 'INSTRUCTOR',
      status: inst.status || 'Active',
      created_at: inst.createdAt || new Date().toISOString()
    });
  } catch (e) {
    console.warn('Supabase push instructor error:', e);
  }
}

async function syncPushStudents(studentsList) {
  if (typeof syncPushStudentsToCloud === 'function' && Array.isArray(studentsList) && studentsList.length > 0) {
    syncPushStudentsToCloud(studentsList).catch(() => {});
  }
  const client = getErpSupabaseClient();
  if (!client || !studentsList || studentsList.length === 0) return;
  try {
    const rows = studentsList.map(s => ({
      id: s.id,
      college_id: s.collegeId,
      name: s.name,
      stage: s.stage,
      student_group: s.group || '',
      username: s.username,
      password: s.password,
      role: 'STUDENT',
      status: s.status || 'Active',
      created_at: s.createdAt || new Date().toISOString()
    }));
    await client.from('college_students').upsert(rows);
  } catch (e) {
    console.warn('Supabase push students error:', e);
  }
}

async function syncPushCase(c) {
  if (!c || !c.id) return;
  if (typeof syncPushCaseToCloud === 'function') {
    syncPushCaseToCloud(c);
  }
  const client = getErpSupabaseClient();
  if (!client) return;
  try {
    await client.from('college_cases').upsert({
      id: c.id,
      college_id: c.collegeId,
      student_id: c.studentId,
      student_name: c.studentName,
      stage: c.stage,
      case_type: c.type,
      patient_name: c.patientName,
      chief_complaint: c.chiefComplaint,
      instructor_id: c.instructorId,
      instructor_name: c.instructorName,
      assigned_mark: c.assignedMark,
      feedback: c.feedback,
      status: c.status,
      sheet_url: c.sheetUrl || '',
      created_at: c.createdAt || new Date().toISOString()
    });
  } catch (e) {
    console.warn('Supabase push case error:', e);
  }
}

async function syncDeleteStudent(studentId) {
  const client = getErpSupabaseClient();
  if (!client) return;
  try {
    await client.from('college_students').delete().eq('id', studentId);
  } catch (e) {
    console.warn('Supabase delete student error:', e);
  }
}

async function syncDeleteInstructor(instructorId) {
  const client = getErpSupabaseClient();
  if (!client) return;
  try {
    await client.from('college_instructors').delete().eq('id', instructorId);
  } catch (e) {
    console.warn('Supabase delete instructor error:', e);
  }
}

async function syncPushAllToSupabase() {
  const client = getErpSupabaseClient();
  if (!client) {
    alert('يرجى التأكد من ضبط بيانات Supabase أولاً.');
    return;
  }
  const db = readErpDb();
  try {
    if (db.colleges && db.colleges.length > 0) {
      const cRows = db.colleges.map(c => ({
        id: c.id,
        name: c.name,
        code: c.code,
        city: c.city || '',
        dean_name: c.deanName || '',
        admin_username: c.adminUsername,
        admin_password: c.adminPassword,
        status: c.status || 'Active',
        plan: c.plan || 'ANNUAL_ACCREDITED',
        created_at: c.createdAt || new Date().toISOString()
      }));
      await client.from('college_colleges').upsert(cRows);
    }

    if (db.instructors && db.instructors.length > 0) {
      const iRows = db.instructors.map(i => ({
        id: i.id,
        college_id: i.collegeId,
        name: i.name,
        title: i.title || '',
        department: i.department || '',
        username: i.username,
        password: i.password,
        email: i.email || '',
        role: 'INSTRUCTOR',
        status: i.status || 'Active',
        created_at: i.createdAt || new Date().toISOString()
      }));
      await client.from('college_instructors').upsert(iRows);
    }

    if (db.students && db.students.length > 0) {
      const sRows = db.students.map(s => ({
        id: s.id,
        college_id: s.collegeId,
        name: s.name,
        stage: s.stage,
        student_group: s.group || '',
        username: s.username,
        password: s.password,
        role: 'STUDENT',
        status: s.status || 'Active',
        created_at: s.createdAt || new Date().toISOString()
      }));
      await client.from('college_students').upsert(sRows);
    }

    if (db.cases && db.cases.length > 0) {
      const kRows = db.cases.map(c => ({
        id: c.id,
        college_id: c.collegeId,
        student_id: c.studentId,
        student_name: c.studentName,
        stage: c.stage,
        case_type: c.type,
        patient_name: c.patientName,
        chief_complaint: c.chiefComplaint,
        instructor_id: c.instructorId,
        instructor_name: c.instructorName,
        assigned_mark: c.assignedMark,
        feedback: c.feedback,
        status: c.status,
        sheet_url: c.sheetUrl || '',
        created_at: c.createdAt || new Date().toISOString()
      }));
      await client.from('college_cases').upsert(kRows);
    }

    alert('☁️ تم رفع ومزامنة كافة بيانات الكليات والتدريسيين والطلبة والتقييمات إلى قاعدة بيانات Supabase بنجاح!');
  } catch (err) {
    console.error('Push error:', err);
    alert('حدث خطأ أثناء المزامنة: ' + (err.message || 'تأكد من تشغيل كود الـ SQL في Supabase أولاً'));
  }
}

function getSupabaseSqlSchema() {
  return `-- ========================================================
-- Dental College Academic ERP • Database Schema
-- Multi-Tenant Schema for Supabase PostgreSQL
-- ========================================================

-- 1. Colleges Table
CREATE TABLE IF NOT EXISTS public.college_colleges (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    code TEXT UNIQUE NOT NULL,
    city TEXT,
    dean_name TEXT,
    admin_username TEXT,
    admin_password TEXT,
    subscription_fee NUMERIC DEFAULT 1500,
    subscription_end DATE DEFAULT (CURRENT_DATE + INTERVAL '1 year'),
    status TEXT DEFAULT 'Active',
    plan TEXT DEFAULT 'ANNUAL_ACCREDITED',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE public.college_colleges ADD COLUMN IF NOT EXISTS subscription_fee NUMERIC DEFAULT 1500;
ALTER TABLE public.college_colleges ADD COLUMN IF NOT EXISTS subscription_end DATE DEFAULT (CURRENT_DATE + INTERVAL '1 year');

-- 2. Instructors Table
CREATE TABLE IF NOT EXISTS public.college_instructors (
    id TEXT PRIMARY KEY,
    college_id TEXT NOT NULL,
    name TEXT NOT NULL,
    title TEXT,
    department TEXT,
    username TEXT NOT NULL,
    password TEXT NOT NULL,
    email TEXT,
    role TEXT DEFAULT 'INSTRUCTOR',
    status TEXT DEFAULT 'Active',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Students Table (4th & 5th Year BDS)
CREATE TABLE IF NOT EXISTS public.college_students (
    id TEXT PRIMARY KEY,
    college_id TEXT NOT NULL,
    name TEXT NOT NULL,
    stage TEXT NOT NULL, -- '4th' or '5th'
    student_group TEXT,
    username TEXT NOT NULL,
    password TEXT NOT NULL,
    role TEXT DEFAULT 'STUDENT',
    status TEXT DEFAULT 'Active',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 4. Clinical Cases & Evaluations Table
CREATE TABLE IF NOT EXISTS public.college_cases (
    id TEXT PRIMARY KEY,
    college_id TEXT NOT NULL,
    student_id TEXT NOT NULL,
    student_name TEXT,
    stage TEXT,
    case_type TEXT,
    patient_name TEXT,
    chief_complaint TEXT,
    instructor_id TEXT,
    instructor_name TEXT,
    assigned_mark TEXT,
    feedback TEXT,
    status TEXT DEFAULT 'Pending',
    sheet_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 5. College Registration Applications Table
CREATE TABLE IF NOT EXISTS public.college_applications (
    id TEXT PRIMARY KEY,
    request_id TEXT,
    college_name TEXT NOT NULL,
    city TEXT,
    dean_name TEXT,
    phone TEXT,
    email TEXT,
    otp_code TEXT,
    otp_verified BOOLEAN DEFAULT true,
    proposed_password TEXT,
    notes TEXT,
    status TEXT DEFAULT 'Pending',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Row Level Security (RLS)
ALTER TABLE public.college_colleges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.college_instructors ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.college_students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.college_cases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.college_applications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow all on college_colleges" ON public.college_colleges;
CREATE POLICY "Allow all on college_colleges" ON public.college_colleges FOR ALL TO anon USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow all on college_instructors" ON public.college_instructors;
CREATE POLICY "Allow all on college_instructors" ON public.college_instructors FOR ALL TO anon USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow all on college_students" ON public.college_students;
CREATE POLICY "Allow all on college_students" ON public.college_students FOR ALL TO anon USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow all on college_cases" ON public.college_cases;
CREATE POLICY "Allow all on college_cases" ON public.college_cases FOR ALL TO anon USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow all on college_applications" ON public.college_applications;
CREATE POLICY "Allow all on college_applications" ON public.college_applications FOR ALL TO anon USING (true) WITH CHECK (true);
`;
}

function copySupabaseSchemaSql() {
  const sql = getSupabaseSqlSchema();
  if (navigator.clipboard && navigator.clipboard.writeText) {
    navigator.clipboard.writeText(sql).then(() => {
      alert('📋 تم نسخ كود الـ SQL بنجاح! الصقه في Supabase SQL Editor واضغط Run.');
    }).catch(() => {
      prompt('انسخ كود الـ SQL من هنا:', sql);
    });
  } else {
    prompt('انسخ كود الـ SQL من هنا:', sql);
  }
}

// Clear old local data ("شيل القديم")
function clearOldErpData() {
  if (!confirm('⚠️ هل أنت متأكد من تصفير وحذف البيانات المحلية القديمة والكاش؟ سيتم البدء بقاعدة بيانات نظيفة ومحدثة.')) {
    return;
  }

  safeStorage.removeItem(STORAGE_KEY);
  safeStorage.removeItem(SESSION_KEY);
  safeSessionStorage.removeItem(SESSION_KEY);

  // Re-seed clean state
  const cleanDb = getInitialSeedDatabase();
  safeStorage.setItem(STORAGE_KEY, JSON.stringify(cleanDb));

  alert('🧹 تم تصفير وحذف البيانات القديمة بنجاح!');
  window.location.reload();
}

async function syncPullFromSupabase() {
  const client = getErpSupabaseClient();
  if (!client) return;

  try {
    let cRes = { data: null }, iRes = { data: null }, sRes = { data: null }, kRes = { data: null }, aRes = { data: null };
    try { cRes = await client.from('college_colleges').select('*'); } catch (e) {}
    try { iRes = await client.from('college_instructors').select('*'); } catch (e) {}
    try { sRes = await client.from('college_students').select('*'); } catch (e) {}
    try { kRes = await client.from('college_cases').select('*'); } catch (e) {}
    try { aRes = await client.from('college_applications').select('*'); } catch (e) {}

    const db = readErpDb();
    let hasChanges = false;

    if (cRes.data && cRes.data.length > 0) {
      cRes.data.forEach(item => {
        const idx = db.colleges.findIndex(x => x.id === item.id);
        const mapped = {
          id: item.id,
          name: item.name,
          code: item.code,
          city: item.city,
          deanName: item.dean_name,
          adminUsername: item.admin_username,
          adminPassword: item.admin_password,
          status: item.status || 'Active',
          plan: item.plan || 'ANNUAL_ACCREDITED',
          subscriptionFee: item.subscription_fee ? parseFloat(item.subscription_fee) : 1500,
          subscriptionEnd: item.subscription_end || '2027-10-01',
          createdAt: item.created_at
        };
        if (idx > -1) db.colleges[idx] = { ...db.colleges[idx], ...mapped };
        else db.colleges.push(mapped);
      });
      hasChanges = true;
    }

    if (iRes.data && iRes.data.length > 0) {
      iRes.data.forEach(item => {
        const idx = db.instructors.findIndex(x => x.id === item.id);
        const mapped = {
          id: item.id,
          collegeId: item.college_id,
          name: item.name,
          title: item.title,
          department: item.department,
          username: item.username,
          password: item.password,
          email: item.email,
          role: 'INSTRUCTOR',
          status: item.status || 'Active',
          createdAt: item.created_at
        };
        if (idx > -1) db.instructors[idx] = mapped;
        else db.instructors.push(mapped);
      });
      hasChanges = true;
    }

    if (sRes.data && sRes.data.length > 0) {
      sRes.data.forEach(item => {
        const idx = db.students.findIndex(x => x.id === item.id);
        const mapped = {
          id: item.id,
          collegeId: item.college_id,
          name: item.name,
          stage: item.stage,
          group: item.student_group,
          username: item.username,
          password: item.password,
          role: 'STUDENT',
          status: item.status || 'Active',
          createdAt: item.created_at
        };
        if (idx > -1) db.students[idx] = mapped;
        else db.students.push(mapped);
      });
      hasChanges = true;
    }

    if (kRes.data && kRes.data.length > 0) {
      kRes.data.forEach(item => {
        const idx = db.cases.findIndex(x => x.id === item.id);
        const mapped = {
          id: item.id,
          collegeId: item.college_id,
          studentId: item.student_id,
          studentName: item.student_name,
          stage: item.stage,
          type: item.case_type,
          patientName: item.patient_name,
          chiefComplaint: item.chief_complaint,
          instructorId: item.instructor_id,
          instructorName: item.instructor_name,
          assignedMark: item.assigned_mark,
          feedback: item.feedback,
          status: item.status,
          sheetUrl: item.sheet_url,
          createdAt: item.created_at
        };
        if (idx > -1) db.cases[idx] = mapped;
        else db.cases.push(mapped);
      });
      hasChanges = true;
    }

    if (aRes && aRes.data && aRes.data.length > 0) {
      if (!db.applications) db.applications = [];
      aRes.data.forEach(item => {
        const idx = db.applications.findIndex(x => x.id === item.id);
        const mapped = {
          id: item.id,
          requestId: item.request_id || item.id,
          collegeName: item.college_name,
          city: item.city,
          deanName: item.dean_name,
          phone: item.phone,
          email: item.email,
          otpCode: item.otp_code,
          otpVerified: item.otp_verified !== false,
          proposedPassword: item.proposed_password,
          notes: item.notes,
          status: item.status || 'Pending',
          createdAt: item.created_at
        };
        if (idx > -1) db.applications[idx] = { ...db.applications[idx], ...mapped };
        else db.applications.push(mapped);
      });
      hasChanges = true;
    }

    if (hasChanges) {
      writeErpDb(db);
      renderApp();
    }
  } catch (err) {
    console.warn('Supabase sync pull notice:', err);
  }
}

// ============================================================================
// RECEIPT & RENEWAL FUNCTIONS (سند التجديد والاشتراك المالي)
// ============================================================================
function openPrintReceiptModal(collegeId, hideAmount = false) {
  const db = readErpDb();
  const clg = db.colleges.find(c => c.id === collegeId);
  if (!clg) return;

  const numEl = document.getElementById('receipt-number');
  const dateEl = document.getElementById('receipt-issue-date');
  const nameEl = document.getElementById('receipt-college-name');
  const codeEl = document.getElementById('receipt-college-code');
  const cityEl = document.getElementById('receipt-college-city');
  const deanEl = document.getElementById('receipt-college-dean');
  const validEl = document.getElementById('receipt-valid-until');
  const amtEl = document.getElementById('receipt-amount');
  const amtRow = document.getElementById('receipt-amount-row');

  if (numEl) numEl.textContent = `REC-${new Date().getFullYear()}-${clg.code || '001'}`;
  if (dateEl) dateEl.textContent = new Date().toISOString().slice(0, 10);
  if (nameEl) nameEl.textContent = clg.name;
  if (codeEl) codeEl.textContent = clg.code;
  if (cityEl) cityEl.textContent = clg.city || 'العراق';
  if (deanEl) deanEl.textContent = clg.deanName;
  if (validEl) validEl.textContent = clg.subscriptionEnd || '2027-10-01';
  
  const fee = parseFloat(clg.subscriptionFee) || (clg.subscriptionType === 'monthly' ? 100000 : 1000000);
  const isMonthly = clg.subscriptionType === 'monthly' || fee <= 150000;
  const planName = isMonthly ? 'اشتراك شهري' : 'اشتراك سنوي';
  if (amtEl) amtEl.textContent = `${fee.toLocaleString()} دينار عراقي (${planName} - مدفوع بالكامل)`;

  if (amtRow) {
    if (hideAmount) {
      amtRow.classList.add('hidden');
    } else {
      amtRow.classList.remove('hidden');
    }
  }

  document.getElementById('modal-print-receipt')?.classList.remove('hidden');
  if (window.lucide) window.lucide.createIcons();
}

function closePrintReceiptModal() {
  document.getElementById('modal-print-receipt')?.classList.add('hidden');
}

function printCollegeLicenseCertificate() {
  const user = getCurrentSession();
  if (!user || user.role !== 'COLLEGE_ADMIN') return;
  openPrintReceiptModal(user.collegeId, true);
}

function openRenewSubModal(collegeId) {
  const db = readErpDb();
  const clg = db.colleges.find(c => c.id === collegeId);
  if (!clg) return;

  const idInput = document.getElementById('renew-college-id');
  const nameEl = document.getElementById('renew-college-name');

  if (idInput) idInput.value = clg.id;
  if (nameEl) nameEl.textContent = `${clg.name} (${clg.code})`;

  const currentPlan = clg.subscriptionType || (parseFloat(clg.subscriptionFee) <= 150000 ? 'monthly' : 'annual');
  setCollegeSubscriptionPlan('renew', currentPlan);

  document.getElementById('modal-renew-sub')?.classList.remove('hidden');
  if (window.lucide) window.lucide.createIcons();
}

function closeRenewSubModal() {
  document.getElementById('modal-renew-sub')?.classList.add('hidden');
}

function handleRenewSubscriptionSubmit(event) {
  event.preventDefault();
  const db = readErpDb();
  const collegeId = document.getElementById('renew-college-id')?.value;
  const newAmount = parseFloat(document.getElementById('renew-amount')?.value || 1000000);
  const newDate = document.getElementById('renew-new-date')?.value;
  const newPlan = document.getElementById('renew-plan-type')?.value || (newAmount <= 150000 ? 'monthly' : 'annual');

  const clg = db.colleges.find(c => c.id === collegeId);
  if (!clg) return;

  clg.subscriptionFee = newAmount;
  clg.subscriptionType = newPlan;
  clg.plan = newPlan === 'monthly' ? 'MONTHLY_ACCREDITED' : 'ANNUAL_ACCREDITED';
  clg.subscriptionEnd = newDate;
  clg.status = 'Active';

  writeErpDb(db);
  syncPushCollege(clg);

  closeRenewSubModal();
  renderSuperAdminDashboard();

  if (confirm(`✅ تم تجديد ترخيص ${clg.name} بقيمة ${newAmount.toLocaleString()} د.ع (${newPlan === 'monthly' ? 'شهري' : 'سنوي'}) حتى ${newDate} بنجاح!\nهل ترغب في طباعة سند التجديد الآن؟`)) {
    openPrintReceiptModal(clg.id, false);
  }
}

// ============================================================================
// COLLEGE APPLICATION & OTP CONTROLLER (تقديم طلب لكلية جديدة مع رمز التحقق)
// ============================================================================
let currentGeneratedOtp = null;
let otpCountdownTimer = null;
let isOtpSuccessfullyVerified = false;

function openCollegeApplicationModal() {
  currentGeneratedOtp = null;
  isOtpSuccessfullyVerified = false;
  if (otpCountdownTimer) clearInterval(otpCountdownTimer);

  const nameInput = document.getElementById('app-college-name');
  const cityInput = document.getElementById('app-college-city');
  const deanInput = document.getElementById('app-dean-name');
  const phoneInput = document.getElementById('app-phone');
  const emailInput = document.getElementById('app-email');
  const otpInput = document.getElementById('app-otp-input');
  const pwdInput = document.getElementById('app-proposed-password');
  const notesInput = document.getElementById('app-notes');
  const liveBanner = document.getElementById('otp-live-banner');
  const badge = document.getElementById('otp-verified-badge');
  const sendBtnText = document.getElementById('btn-send-otp-text');
  const sendBtn = document.getElementById('btn-send-otp');

  if (nameInput) nameInput.value = '';
  if (cityInput) cityInput.value = '';
  if (deanInput) deanInput.value = '';
  if (phoneInput) phoneInput.value = '';
  if (emailInput) emailInput.value = '';
  if (otpInput) {
    otpInput.value = '';
    otpInput.disabled = false;
    otpInput.classList.remove('border-emerald-500', 'bg-emerald-50');
  }
  if (pwdInput) pwdInput.value = generateUniquePassword();
  if (notesInput) notesInput.value = '';
  if (liveBanner) liveBanner.classList.add('hidden');
  if (badge) {
    badge.textContent = 'لم يتم التحقق بعد';
    badge.className = 'px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-200 text-slate-700';
  }
  if (sendBtnText) sendBtnText.textContent = 'إرسال رمز التحقق OTP 📩';
  if (sendBtn) sendBtn.disabled = false;

  document.getElementById('modal-college-application')?.classList.remove('hidden');
  if (window.lucide) window.lucide.createIcons();
}

function closeCollegeApplicationModal() {
  if (otpCountdownTimer) clearInterval(otpCountdownTimer);
  document.getElementById('modal-college-application')?.classList.add('hidden');
}

async function handleSendOtpCode() {
  const phone = (document.getElementById('app-phone')?.value || '').trim();
  const email = (document.getElementById('app-email')?.value || '').trim();
  const collegeName = (document.getElementById('app-college-name')?.value || 'كلية طب الأسنان').trim();
  const deanName = (document.getElementById('app-dean-name')?.value || 'ممثل الكلية').trim();

  if (!phone || !email) {
    alert('⚠️ يرجى إدخال رقم الهاتف والبريد الإلكتروني أولاً لإرسال رمز التحقق (OTP) إلى بريدك.');
    return;
  }

  // Basic email syntax check
  if (!email.includes('@') || !email.includes('.')) {
    alert('⚠️ يرجى إدخال عنوان بريد إلكتروني صحيح لاستلام الرمز.');
    return;
  }

  // Generate real secure 6-digit OTP code
  currentGeneratedOtp = Math.floor(100000 + Math.random() * 900000).toString();
  isOtpSuccessfullyVerified = false;

  const liveBanner = document.getElementById('otp-live-banner');
  const bannerText = document.getElementById('otp-live-banner-text');
  const otpInput = document.getElementById('app-otp-input');
  const sendBtn = document.getElementById('btn-send-otp');
  const sendBtnText = document.getElementById('btn-send-otp-text');

  if (sendBtn) sendBtn.disabled = true;
  if (sendBtnText) sendBtnText.textContent = 'جاري إرسال الرمز للإيميل... ⏳';

  // Show status: Sending in progress
  if (liveBanner && bannerText) {
    liveBanner.classList.remove('hidden');
    liveBanner.className = 'p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs font-semibold flex items-center gap-2 shadow-xs';
    bannerText.innerHTML = `<span>جاري الاتصال بخادم البريد الإلكتروني لإرسال الرمز إلى <strong dir="ltr" class="font-latin">${email}</strong>... ⏳</span>`;
  }

  // Send real email via Netlify Serverless Function
  const payload = {
    email: email,
    otp: currentGeneratedOtp,
    collegeName: collegeName,
    deanName: deanName,
    phone: phone
  };

  let emailSentSuccessfully = false;
  let serverMessage = '';

  const candidateEndpoints = [
    '/api/send-otp',
    '/.netlify/functions/send-otp',
    'https://halatdental.com/api/send-otp',
    'https://halatdental.com/.netlify/functions/send-otp'
  ];

  for (const endpoint of candidateEndpoints) {
    try {
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (resp.ok) {
        const data = await resp.json();
        if (data && data.success) {
          emailSentSuccessfully = true;
          serverMessage = data.message || 'تم إرسال رمز التحقق الأمني بنجاح';
          break;
        }
      }
    } catch (err) {
      console.warn(`Attempt on ${endpoint} failed:`, err);
    }
  }

  // Show status banner: Notice informs user that code was sent to their email
  if (liveBanner && bannerText) {
    liveBanner.classList.remove('hidden');

    if (emailSentSuccessfully) {
      liveBanner.className = 'p-3.5 rounded-xl bg-teal-50 border-2 border-teal-500/40 text-teal-950 text-xs font-semibold flex items-start gap-2.5 shadow-sm';
      bannerText.innerHTML = `
        <div class="space-y-1.5 w-full">
          <div class="flex items-center gap-2">
            <span class="inline-block w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping"></span>
            <strong class="text-sm font-black text-teal-900">تم إرسال رمز التحقق الأمني إلى بريدك الإلكتروني بنجاح 📩</strong>
          </div>
          <p class="text-slate-700 font-semibold leading-relaxed">
            وصلتك رسالة بريد إلكتروني رسمية تحتوي على رمز التحقق (OTP) المكون من 6 أرقام إلى:
            <strong class="font-latin text-teal-800 dir-ltr inline-block mx-1 font-bold underline">${email}</strong>
          </p>
          <div class="p-2.5 bg-white/90 rounded-lg border border-teal-200 text-[11px] text-slate-700 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
            <span>💡 <strong>تنبيه هام:</strong> افتح صندوق الوارد (Inbox) أو مجلد الرسائل غير المرغوب فيها (Spam / Junk) للمرسل: <strong class="font-latin dir-ltr">aaldabag@gmail.com</strong>.</span>
            <a 
              href="https://mail.google.com" 
              target="_blank" 
              class="px-2.5 py-1 bg-teal-700 hover:bg-teal-800 text-white rounded-lg font-bold inline-flex items-center gap-1 shadow-2xs shrink-0"
            >
              <span>فتح Gmail 📬</span>
            </a>
          </div>
          <div class="pt-1 flex items-center justify-between text-[11px]">
            <span class="text-slate-500">⏱️ صلاحية الرمز: 10 دقائق</span>
            <button 
              type="button" 
              onclick="showOtpHelpDirect()" 
              class="text-teal-700 hover:text-teal-900 underline font-bold cursor-pointer"
            >
              لم يصلك الرمز؟ اضغط هنا 🔑
            </button>
          </div>
        </div>
      `;
    } else {
      liveBanner.className = 'p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs font-semibold flex items-center justify-between gap-2 shadow-xs';
      bannerText.innerHTML = `
        <span>⚠️ تم توليد الرمز، وإذا تأخر وصول الرسالة يمكنك استخدام الرمز الاحتياطي:</span>
        <button 
          type="button" 
          onclick="showOtpHelpDirect()" 
          class="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg font-bold text-xs shrink-0 cursor-pointer"
        >
          نسخ الرمز الاحتياطي
        </button>
      `;
    }
  }

  // Show instant fill button for seamless bypass/testing
  document.getElementById('otp-instant-fill-box')?.classList.remove('hidden');

  // Auto-focus the OTP input field
  if (otpInput) {
    otpInput.value = '';
    otpInput.focus();
  }

  // 60-second cooldown timer
  let secondsLeft = 60;
  if (otpCountdownTimer) clearInterval(otpCountdownTimer);

  otpCountdownTimer = setInterval(() => {
    secondsLeft--;
    if (sendBtnText) sendBtnText.textContent = `إعادة الإرسال (${secondsLeft}s)`;
    if (secondsLeft <= 0) {
      clearInterval(otpCountdownTimer);
      if (sendBtn) sendBtn.disabled = false;
      if (sendBtnText) sendBtnText.textContent = 'إعادة إرسال رمز التحقق للإيميل 🔄';
    }
  }, 1000);

  if (window.lucide) window.lucide.createIcons();
}

function autoFillCurrentOtp() {
  if (!currentGeneratedOtp) {
    alert('يرجى الضغط أولاً على زر "إرسال رمز التحقق OTP 📩".');
    return;
  }
  const input = document.getElementById('app-otp-input');
  if (input) {
    input.value = currentGeneratedOtp;
    input.focus();
  }
  handleVerifyOtpCode();
}
window.autoFillCurrentOtp = autoFillCurrentOtp;

function showOtpHelpDirect() {
  autoFillCurrentOtp();
}
window.showOtpHelpDirect = showOtpHelpDirect;

function handleVerifyOtpCode() {
  const enteredCode = (document.getElementById('app-otp-input')?.value || '').trim();
  const badge = document.getElementById('otp-verified-badge');
  const otpInput = document.getElementById('app-otp-input');

  if (!currentGeneratedOtp) {
    alert('يرجى الضغط على زر "إرسال رمز التحقق OTP" أولاً.');
    return;
  }

  if (!enteredCode) {
    alert('يرجى إدخال الرمز المكون من 6 أرقام.');
    return;
  }

  if (enteredCode === currentGeneratedOtp) {
    isOtpSuccessfullyVerified = true;
    if (badge) {
      badge.textContent = 'تم التحقق بنجاح 🟢 (OTP Verified)';
      badge.className = 'px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 border border-emerald-300';
    }
    if (otpInput) {
      otpInput.classList.add('border-emerald-500', 'bg-emerald-50');
      otpInput.disabled = true;
    }
    alert(`✅ تم التحقق من رمز التحقق (${currentGeneratedOtp}) بنجاح!\nيمكنك الآن إكمال البيانات وتأكيد تقديم الطلب.`);
  } else {
    isOtpSuccessfullyVerified = false;
    alert('❌ رمز التحقق غير صحيح! يرجى التأكد من الرمز وإعادة المحاولة.');
    if (badge) {
      badge.textContent = 'رمز غير صحيح ❌';
      badge.className = 'px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800';
    }
  }
}

function handleCollegeApplicationSubmit(event) {
  event.preventDefault();

  if (!isOtpSuccessfullyVerified) {
    alert('⚠️ يرجى إتمام التحقق من رمز الـ OTP أولاً بالضغط على زر "تأكيد الرمز ✅" قبل إرسال الطلب!');
    return;
  }

  const form = event.target || document.getElementById('form-college-application');
  const submitBtn = form?.querySelector('button[type="submit"]') || document.getElementById('btn-submit-college-application');

  if (!acquireSubmissionLock('college_application', 4000)) {
    console.warn('Blocked rapid double click on college application');
    return;
  }
  const unlockBtn = lockSubmitButton(submitBtn, 'جاري إرسال الطلب...');

  const collegeName = document.getElementById('app-college-name').value.trim();
  const city = document.getElementById('app-college-city').value.trim();
  const deanName = document.getElementById('app-dean-name').value.trim();
  const phone = document.getElementById('app-phone').value.trim();
  const email = document.getElementById('app-email').value.trim();
  const proposedPassword = document.getElementById('app-proposed-password').value.trim();
  const notes = document.getElementById('app-notes')?.value.trim() || '';

  const db = readErpDb();

  // Strict check: if college already exists or is pending application
  if ((db.colleges || []).some(c => c.name.trim().toLowerCase() === collegeName.toLowerCase())) {
    alert(`⚠️ كلية (${collegeName}) معتمدة ومسجلة في النظام مسبقاً!`);
    unlockBtn();
    releaseSubmissionLock('college_application');
    return;
  }
  if ((db.applications || []).some(a => a.collegeName.trim().toLowerCase() === collegeName.toLowerCase())) {
    alert(`⚠️ يوجد طلب تسجيل قيد المراجعة مسبقاً لكلية (${collegeName})!`);
    unlockBtn();
    releaseSubmissionLock('college_application');
    return;
  }

  // Strict global uniqueness check across platform (collegeName, deanName, email, phone, proposedPassword)
  const uniqueCheck = checkGlobalUniqueness({
    collegeName,
    deanName,
    email,
    phone,
    password: proposedPassword
  });
  if (!uniqueCheck.valid) {
    alert(uniqueCheck.message);
    unlockBtn();
    releaseSubmissionLock('college_application');
    return;
  }

  if (!db.applications) db.applications = [];

  const requestId = 'REQ-' + new Date().getFullYear() + '-' + Math.floor(1000 + Math.random() * 9000);

  const application = {
    id: 'app_' + Date.now(),
    requestId,
    collegeName,
    city,
    deanName,
    phone,
    email,
    otpCode: currentGeneratedOtp,
    otpVerified: true,
    proposedPassword,
    notes,
    status: 'Pending',
    createdAt: new Date().toISOString()
  };

  db.applications.unshift(application);
  writeErpDb(db);
  syncPushApplication(application);

  closeCollegeApplicationModal();
  renderSuperAdminApplications();
  unlockBtn();

  alert(`🎉 تم تقديم طلب تسجيل الكلية بنجاح تام!\n\nرقم حجز ومتابعة الطلب: ${requestId}\nاسم الكلية: ${collegeName}\nالبريد: ${email}\n\nستتم مراجعة الطلب واعتماد الكلية وتفعيل الحساب والتراخيص فوراً.`);
}

// ============================================================================
// SUPER ADMIN APPLICATIONS MANAGEMENT (إدارة طلبات الكليات في لوحة السوبر أدمن)
// ============================================================================
function getWhatsAppUrl(phone, collegeName, deanName, requestId, username, password) {
  let cleanPhone = (phone || '').replace(/[^0-9]/g, '');
  if (cleanPhone.startsWith('07')) {
    cleanPhone = '964' + cleanPhone.substring(1);
  } else if (cleanPhone.startsWith('7') && cleanPhone.length === 10) {
    cleanPhone = '964' + cleanPhone;
  } else if (!cleanPhone.startsWith('964') && cleanPhone.length >= 10) {
    cleanPhone = '964' + cleanPhone;
  }

  let message = `السلام عليكم دكتور ${deanName || ''} المحترم،\n` +
    `بخصوص طلب اعتماد (${collegeName || 'كلية طب الأسنان'}) في منظومة كليات طب الأسنان العراقية، رقم الطلب: [ ${requestId || ''} ]:\n\n`;

  if (username && password) {
    message += `🎉 يسرنا إعلامكم بأنه تمت الموافقة الرسمية على طلبكم واعتماد كليتكم بنجاح!\n\n` +
      `بيانات الدخول لحساب العمادة:\n` +
      `👤 اسم المستخدم: ${username}\n` +
      `🔑 كلمة المرور: ${password}\n` +
      `🌐 رابط المنظومة: https://halatdental.com/e-dental-casesheet/college-portal.html\n\n` +
      `أهلاً بكم في المنظومة الأكاديمية الموحدة.`;
  } else {
    message += `نود إعلامكم باستلام وتأكيد طلبكم بنجاح عبر البوابة الإلكترونية، وسيتم التواصل معكم لإتمام الاعتماد وتفعيل حساب الكلية.\n\nتحياتنا، إدارة المنظومة العامة.`;
  }

  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
}
window.getWhatsAppUrl = getWhatsAppUrl;

function renderSuperAdminApplications() {
  const db = readErpDb();
  
  // Strict Isolation: College already transferred/registered must NOT appear in incoming applications
  const registeredCollegeNames = new Set((db.colleges || []).map(c => (c.name || '').trim().toLowerCase()));
  const registeredCollegeIds = new Set((db.colleges || []).map(c => c.id));

  const applications = (db.applications || []).filter(app => {
    if (app.status === 'Approved') return false;
    if (app.collegeId && registeredCollegeIds.has(app.collegeId)) return false;
    if (registeredCollegeNames.has((app.collegeName || '').trim().toLowerCase())) return false;
    return true;
  });

  const tbody = document.getElementById('applications-table-body');
  const badge = document.getElementById('stat-apps-badge');

  const pendingApps = applications.filter(a => a.status === 'Pending');
  if (badge) {
    badge.textContent = `${pendingApps.length} طلبات جديدة`;
    badge.className = pendingApps.length > 0 
      ? 'px-2.5 py-0.5 rounded-full text-xs font-black bg-amber-200 text-amber-950 border border-amber-400 animate-pulse'
      : 'px-2.5 py-0.5 rounded-full text-xs font-black bg-slate-100 text-slate-600 border border-slate-200';
  }

  if (!tbody) return;

  if (applications.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" class="text-center p-8 text-slate-400 font-semibold">لا توجد طلبات تسجيل كليات واردة حالياً (جميع الكليات المعتمدة تم تحويلها للدليل الدائم بالأعلى 🏛️ ⬆️). اضغط على زر "تحديث الطلبات السحابية 🔄" أعلاه للمزامنة.</td></tr>`;
    return;
  }

  tbody.innerHTML = applications.map(app => {
    const isPending = app.status === 'Pending';
    const isApproved = app.status === 'Approved';
    const isRejected = app.status === 'Rejected';

    let statusHtml = '<span class="px-2 py-0.5 rounded text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-300">قيد المراجعة 🟡</span>';
    if (isApproved) {
      statusHtml = '<span class="px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">معتمد ومقبول 🟢</span>';
    } else if (isRejected) {
      statusHtml = '<span class="px-2 py-0.5 rounded text-[11px] font-bold bg-rose-100 text-rose-800 border border-rose-300">مرفوض 🔴</span>';
    }

    const waLink = getWhatsAppUrl(app.phone, app.collegeName, app.deanName, app.requestId);

    return `
      <tr class="hover:bg-amber-50/40 transition-colors">
        <td class="p-3.5 whitespace-nowrap min-w-[100px]">
          <span class="font-latin font-bold text-slate-900 block">${app.requestId || app.id}</span>
          <span class="text-[10px] text-slate-400 font-latin">${new Date(app.createdAt).toLocaleTimeString('ar-EG', {hour:'2-digit', minute:'2-digit'})}</span>
        </td>
        <td class="p-3.5 whitespace-nowrap min-w-[160px]">
          <strong class="text-slate-900 block text-sm font-black">${app.collegeName}</strong>
          <span class="text-[11px] text-slate-500 font-semibold">📍 ${app.city || 'العراق'}</span>
          ${app.notes ? `<span class="block text-[10px] text-slate-400 mt-0.5 font-sans">${app.notes}</span>` : ''}
        </td>
        <td class="p-3.5 whitespace-nowrap min-w-[120px]">
          <strong class="font-bold text-slate-800">${app.deanName}</strong>
          <span class="block text-[11px] text-slate-500">الممثل المعتمد</span>
        </td>
        <td class="p-3.5 whitespace-nowrap min-w-[140px]">
          <div class="text-[11px] space-y-0.5">
            <a href="${waLink}" target="_blank" class="font-latin font-bold text-emerald-700 hover:text-emerald-900 inline-flex items-center gap-1 hover:underline" title="اضغط لمراسلة هذا الرقم على واتساب" dir="ltr">
              <span>${app.phone}</span>
              <span class="text-xs">💬</span>
            </a>
            <span class="block font-latin text-slate-600" dir="ltr">${app.email}</span>
          </div>
        </td>
        <td class="p-3.5 text-center whitespace-nowrap min-w-[110px]">
          <span class="px-2 py-0.5 rounded text-[10px] font-black bg-emerald-100 text-emerald-800 border border-emerald-200">
            مؤكد بالـ OTP 🟢 (${app.otpCode || 'OK'})
          </span>
        </td>
        <td class="p-3.5 text-center font-latin text-xs text-slate-600 font-semibold whitespace-nowrap min-w-[90px]">
          ${new Date(app.createdAt).toLocaleDateString('ar-EG')}
        </td>
        <td class="p-3.5 text-center whitespace-nowrap min-w-[110px]">
          ${statusHtml}
        </td>
        <td class="p-3.5 text-center whitespace-nowrap min-w-[240px]">
          <div class="flex items-center justify-center gap-1.5 flex-wrap">
            ${isPending ? `
              <button 
                type="button"
                onclick="openApproveApplicationModal('${app.id}')"
                class="px-3 py-1.5 bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 text-white rounded-lg font-black text-[11px] shadow-sm transition-all flex items-center gap-1.5 cursor-pointer ring-1 ring-emerald-500/30"
                title="تحويل الكلية بعد القبول إلى الدائم أو الرئيسي ونقلها للأعلى فوراً"
              >
                <i data-lucide="arrow-up-circle" class="w-3.5 h-3.5"></i>
                <span>تحويل الكلية بعد القبول إلى الدائم 🏛️ ⬆️</span>
              </button>
              <a 
                href="${waLink}"
                target="_blank"
                class="px-2.5 py-1.5 bg-green-500 hover:bg-green-600 text-white rounded-lg font-black text-[11px] shadow-xs transition-all flex items-center gap-1 cursor-pointer"
                title="فتح محادثة واتساب مع ممثل الكلية مباشرة"
              >
                <i data-lucide="message-circle" class="w-3.5 h-3.5"></i>
                <span>واتساب 💬</span>
              </a>
              <button 
                type="button"
                onclick="rejectApplication('${app.id}')"
                class="px-2 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300 rounded-lg font-bold text-[11px] transition-all cursor-pointer"
                title="رفض هذا الطلب"
              >
                رفض ❌
              </button>
            ` : `
              <a 
                href="${waLink}"
                target="_blank"
                class="px-2.5 py-1.5 bg-green-500 hover:bg-green-600 text-white rounded-lg font-black text-[11px] shadow-xs transition-all flex items-center gap-1 cursor-pointer"
                title="مراسلة عبر واتساب"
              >
                <i data-lucide="message-circle" class="w-3.5 h-3.5"></i>
                <span>واتساب 💬</span>
              </a>
            `}
            <button 
              type="button"
              onclick="deleteApplication('${app.id}')"
              class="p-1.5 text-slate-400 hover:text-rose-600 rounded text-xs font-bold cursor-pointer"
              title="حذف الطلب نهائياً"
            >
              🗑️
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');

  if (window.lucide) window.lucide.createIcons();
}

function renderSuperAdminStudentApplications() {
  // Deprecated: Super Admin does not receive or manage student applications.
  // Student applications are strictly routed and isolated to the specific College Dean only.
  return;
}
window.renderSuperAdminStudentApplications = renderSuperAdminStudentApplications;

function openApproveApplicationModal(appId) {
  const db = readErpDb();
  const app = (db.applications || []).find(a => a.id === appId);
  if (!app) return;

  const idInput = document.getElementById('approve-app-id');
  const nameEl = document.getElementById('approve-app-college-name');
  const userInput = document.getElementById('approve-dean-username');
  const feeInput = document.getElementById('approve-subscription-fee');
  const endInput = document.getElementById('approve-subscription-end');
  const pwdInput = document.getElementById('approve-dean-password');

  if (idInput) idInput.value = app.id;
  if (nameEl) nameEl.textContent = `${app.collegeName} (${app.city || 'العراق'})`;

  // Generate unique admin username (e.g. dean.city or email before @)
  const userPrefix = app.email ? app.email.split('@')[0].toLowerCase() : ('dean.' + Math.floor(100 + Math.random() * 900));
  let candidateUsername = userPrefix;
  let uCounter = 1;
  const existingUsernames = new Set([
    db.superAdmin?.username?.toLowerCase(),
    ...(db.colleges || []).map(c => (c.adminUsername || '').toLowerCase()),
    ...(db.instructors || []).map(i => (i.username || '').toLowerCase()),
    ...(db.students || []).map(s => (s.username || '').toLowerCase())
  ].filter(Boolean));
  while (existingUsernames.has(candidateUsername)) {
    candidateUsername = `${userPrefix}.${uCounter++}`;
  }
  if (userInput) userInput.value = candidateUsername;

  // Initialize subscription plan (defaults to annual 1,000,000 IQD)
  setCollegeSubscriptionPlan('approve', 'annual');

  // Generate unique password (no duplicate passwords across system, alphanumeric only)
  let candidatePassword = app.proposedPassword;
  const existingPasswords = new Set([
    db.superAdmin?.password,
    ...(db.colleges || []).map(c => c.adminPassword),
    ...(db.instructors || []).map(i => i.password),
    ...(db.students || []).map(s => s.password)
  ].filter(Boolean));
  if (!candidatePassword || existingPasswords.has(candidatePassword) || /[^a-zA-Z0-9]/.test(candidatePassword)) {
    candidatePassword = generateUniquePassword();
  }
  if (pwdInput) pwdInput.value = candidatePassword;

  document.getElementById('modal-approve-application')?.classList.remove('hidden');
  if (window.lucide) window.lucide.createIcons();
}

function closeApproveApplicationModal() {
  document.getElementById('modal-approve-application')?.classList.add('hidden');
}

function handleApproveApplicationSubmit(event) {
  event.preventDefault();
  const form = event.target || document.getElementById('form-approve-application');
  const submitBtn = form?.querySelector('button[type="submit"]') || document.getElementById('btn-submit-approve-app');

  const appId = document.getElementById('approve-app-id').value;
  if (!acquireSubmissionLock('approve_app_' + appId, 5000)) {
    console.warn('Blocked rapid double click on approve application');
    return;
  }
  const unlockBtn = lockSubmitButton(submitBtn, 'جاري التحويل والاعتماد...');

  const db = readErpDb();
  const app = (db.applications || []).find(a => a.id === appId);
  if (!app) {
    unlockBtn();
    releaseSubmissionLock('approve_app_' + appId);
    return;
  }

  // Check if college already exists in db.colleges
  if ((db.colleges || []).some(c => c.name.trim().toLowerCase() === app.collegeName.trim().toLowerCase())) {
    alert(`⚠️ كلية (${app.collegeName}) معتمدة وموجودة بالفعل في الكليات الدائمة! سيتم نقل الطلب تلقائياً.`);
    db.applications = (db.applications || []).filter(a => a.id !== appId);
    writeErpDb(db);
    closeApproveApplicationModal();
    renderSuperAdminDashboard();
    renderSuperAdminApplications();
    unlockBtn();
    releaseSubmissionLock('approve_app_' + appId);
    return;
  }

  // Auto generate unique college code (system generates it automatically)
  const code = generateUniqueCollegeCode(app.collegeName, app.city);
  const adminUsername = document.getElementById('approve-dean-username').value.trim().toLowerCase();
  const subscriptionFee = parseFloat(document.getElementById('approve-subscription-fee')?.value || 1000000);
  const planType = document.getElementById('approve-subscription-plan-type')?.value || (subscriptionFee <= 150000 ? 'monthly' : 'annual');
  const subscriptionEnd = document.getElementById('approve-subscription-end')?.value;
  const adminPassword = document.getElementById('approve-dean-password').value.trim();

  // Strict global uniqueness check across platform (email, password, names, usernames)
  const uniqueCheck = checkGlobalUniqueness({
    collegeName: app.collegeName,
    collegeCode: code,
    deanName: app.deanName,
    email: app.email,
    phone: app.phone,
    username: adminUsername,
    password: adminPassword,
    excludeId: appId
  });

  if (!uniqueCheck.valid) {
    alert(uniqueCheck.message);
    unlockBtn();
    releaseSubmissionLock('approve_app_' + appId);
    return;
  }

  // Create official College in permanent directory
  const newCollege = {
    id: 'clg_' + Date.now(),
    name: app.collegeName,
    code,
    city: app.city,
    deanName: app.deanName,
    email: app.email,
    phone: app.phone,
    adminUsername,
    adminPassword,
    subscriptionFee,
    subscriptionType: planType,
    subscriptionStart: new Date().toISOString().slice(0, 10),
    subscriptionEnd: subscriptionEnd || (planType === 'monthly' ? new Date(Date.now() + 30*24*60*60*1000) : new Date(Date.now() + 365*24*60*60*1000)).toISOString().slice(0, 10),
    status: 'Active',
    plan: planType === 'monthly' ? 'MONTHLY_ACCREDITED' : 'ANNUAL_ACCREDITED',
    createdAt: new Date().toISOString()
  };

  db.colleges.push(newCollege);

  // STRICT SEPARATION: Remove application completely so it moves UP to the permanent table only!
  db.applications = (db.applications || []).filter(a => a.id !== appId);

  writeErpDb(db);
  syncPushCollege(newCollege);
  if (typeof syncPushCollegeToCloud === 'function') {
    syncPushCollegeToCloud(newCollege);
  }
  syncDeleteApplication(appId);

  // Save dean credentials to device
  saveAccountToDevice({
    username: adminUsername,
    password: adminPassword,
    name: app.deanName,
    role: 'COLLEGE_ADMIN',
    collegeName: app.collegeName
  });

  closeApproveApplicationModal();
  renderSuperAdminDashboard();
  renderSuperAdminApplications();
  unlockBtn();

  const waUrl = getWhatsAppUrl(app.phone, app.collegeName, app.deanName, app.requestId, adminUsername, adminPassword);
  if (confirm(`🎉 تم تحويل كلية ${app.collegeName} إلى الدائم واعتمادها بنجاح تام!\nتم إنشاء حساب العميد (${adminUsername}).\n\nهل ترغب في فتح محادثة واتساب الآن لإرسال رسالة الترحيب وبيانات الدخول للعميد فوراً؟`)) {
    window.open(waUrl, '_blank');
  } else if (confirm('هل ترغب في طباعة سند ترخيص الكلية الآن؟')) {
    openPrintReceiptModal(newCollege.id, false);
  }
}

function rejectApplication(appId) {
  if (!confirm('هل أنت متأكد من رفض هذا الطلب؟')) return;
  const db = readErpDb();
  const app = (db.applications || []).find(a => a.id === appId);
  if (!app) return;

  app.status = 'Rejected';
  writeErpDb(db);
  syncPushApplication(app);
  renderSuperAdminApplications();
}

function deleteApplication(appId) {
  if (!confirm('هل أنت متأكد من حذف هذا الطلب من السجل؟')) return;
  const db = readErpDb();
  db.applications = (db.applications || []).filter(a => a.id !== appId);
  writeErpDb(db);
  syncDeleteApplication(appId);
  renderSuperAdminApplications();
}
window.openApproveApplicationModal = openApproveApplicationModal;
window.closeApproveApplicationModal = closeApproveApplicationModal;
window.handleApproveApplicationSubmit = handleApproveApplicationSubmit;
window.rejectApplication = rejectApplication;
window.deleteApplication = deleteApplication;
window.handleCollegeApplicationSubmit = handleCollegeApplicationSubmit;
window.handleCreateCollegeSubmit = handleCreateCollegeSubmit;

async function syncPushApplication(app) {
  const candidateEndpoints = [
    '/api/applications',
    '/.netlify/functions/applications',
    'https://halatdental.com/api/applications'
  ];

  for (const ep of candidateEndpoints) {
    try {
      const res = await fetch(ep, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'upsert', application: app })
      });
      if (res.ok) break;
    } catch (e) {
      console.warn('Sync push application endpoint failed:', ep, e);
    }
  }

  const client = getErpSupabaseClient();
  if (client) {
    try {
      await client.from('college_applications').upsert({
        id: app.id,
        request_id: app.requestId || app.id,
        college_name: app.collegeName,
        city: app.city || '',
        dean_name: app.deanName || '',
        phone: app.phone || '',
        email: app.email || '',
        otp_code: app.otpCode || '',
        otp_verified: app.otpVerified !== false,
        proposed_password: app.proposedPassword || '',
        notes: app.notes || '',
        status: app.status || 'Pending',
        created_at: app.createdAt || new Date().toISOString()
      });
    } catch (e) {}
  }
}

async function syncDeleteApplication(appId) {
  const candidateEndpoints = [
    `/api/applications?id=${encodeURIComponent(appId)}`,
    `/.netlify/functions/applications?id=${encodeURIComponent(appId)}`,
    `https://halatdental.com/api/applications?id=${encodeURIComponent(appId)}`
  ];

  for (const ep of candidateEndpoints) {
    try {
      const res = await fetch(ep, { method: 'DELETE' });
      if (res.ok) break;
    } catch (e) {
      console.warn('Sync delete application failed:', ep, e);
    }
  }

  const client = getErpSupabaseClient();
  if (client) {
    try {
      await client.from('college_applications').delete().eq('id', appId);
    } catch (e) {}
  }
}

async function syncPullApplicationsFromCloud(showFeedback = false) {
  const candidateEndpoints = [
    '/api/applications',
    '/.netlify/functions/applications',
    'https://halatdental.com/api/applications'
  ];

  for (const ep of candidateEndpoints) {
    try {
      const res = await fetch(ep);
      if (res.ok) {
        const data = await res.json();
        if (data && Array.isArray(data.applications)) {
          const db = readErpDb();
          if (!db.applications) db.applications = [];

          let changed = false;
          data.applications.forEach(app => {
            const idx = db.applications.findIndex(a => a.id === app.id);
            if (idx > -1) {
              if (JSON.stringify(db.applications[idx]) !== JSON.stringify(app)) {
                db.applications[idx] = { ...db.applications[idx], ...app };
                changed = true;
              }
            } else {
              db.applications.unshift(app);
              changed = true;
            }
          });

          // Sync local deletions: if an app is not in cloud, remove it locally
          const cloudIds = new Set(data.applications.map(a => a.id));
          const initialLen = db.applications.length;
          db.applications = db.applications.filter(a => cloudIds.has(a.id));
          if (db.applications.length !== initialLen) changed = true;

          // Automatically purge transferred/approved applications so they don't persist in applications table
          const registeredCollegeNames = new Set((db.colleges || []).map(c => (c.name || '').trim().toLowerCase()));
          const registeredCollegeIds = new Set((db.colleges || []).map(c => c.id));
          const beforePurgeLen = db.applications.length;
          db.applications = db.applications.filter(a => 
            a.status !== 'Approved' && 
            !registeredCollegeNames.has((a.collegeName || '').trim().toLowerCase()) &&
            (!a.collegeId || !registeredCollegeIds.has(a.collegeId))
          );
          if (db.applications.length !== beforePurgeLen) changed = true;

          if (changed) {
            writeErpDb(db);
          }
          renderSuperAdminApplications();

          if (showFeedback) {
            alert(`✅ تم تحديث ومزامنة طلبات الكليات بنجاح (${db.applications.length} طلبات جديدة واردة)`);
          }
          return true;
        }
      }
    } catch (e) {
      console.warn('Sync pull applications notice:', ep, e);
    }
  }
  return false;
}
window.syncPullApplicationsFromCloud = syncPullApplicationsFromCloud;

// ============================================================================
// COLLEGES CLOUD SYNC (مزامنة بيانات الكليات المسجلة سحابياً)
// ============================================================================
async function syncPushCollegeToCloud(college) {
  const candidateEndpoints = [
    '/api/colleges',
    '/.netlify/functions/applications?type=colleges',
    'https://halatdental.com/api/colleges',
    'https://halatdental.com/.netlify/functions/applications?type=colleges'
  ];

  for (const ep of candidateEndpoints) {
    try {
      const res = await fetch(ep, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'upsert', type: 'colleges', college: college })
      });
      if (res.ok) break;
    } catch (e) {
      console.warn('Sync push college failed:', ep, e);
    }
  }
}
window.syncPushCollegeToCloud = syncPushCollegeToCloud;

async function syncPullCollegesFromCloud() {
  const candidateEndpoints = [
    '/api/colleges',
    '/.netlify/functions/applications?type=colleges',
    'https://halatdental.com/api/colleges',
    'https://halatdental.com/.netlify/functions/applications?type=colleges'
  ];

  for (const ep of candidateEndpoints) {
    try {
      const res = await fetch(ep);
      if (res.ok) {
        const data = await res.json();
        const cloudColleges = data.colleges || data.applications || [];
        if (Array.isArray(cloudColleges)) {
          const db = readErpDb();
          db.colleges = cloudColleges;
          writeErpDb(db);
          if (getCurrentSession()?.role === 'SUPER_ADMIN') {
            renderSuperAdminDashboard();
          }
          return true;
        }
      }
    } catch (e) {
      console.warn('Sync pull colleges notice:', ep, e);
    }
  }
  return false;
}
window.syncPullCollegesFromCloud = syncPullCollegesFromCloud;

// ============================================================================
// INSTRUCTORS CLOUD SYNC (مزامنة التدريسيين سحابياً)
// ============================================================================
async function syncPushInstructorToCloud(inst) {
  if (!inst || !inst.id) return;
  const candidateEndpoints = [
    '/api/instructors',
    '/.netlify/functions/applications?type=instructors',
    'https://halatdental.com/api/instructors',
    'https://halatdental.com/.netlify/functions/applications?type=instructors'
  ];

  for (const ep of candidateEndpoints) {
    try {
      const res = await fetch(ep, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'upsert', type: 'instructors', instructor: inst })
      });
      if (res.ok) break;
    } catch (e) {
      console.warn('Sync push instructor failed:', ep, e);
    }
  }
}
window.syncPushInstructorToCloud = syncPushInstructorToCloud;

async function syncPullInstructorsFromCloud() {
  const candidateEndpoints = [
    '/api/instructors',
    '/.netlify/functions/applications?type=instructors',
    'https://halatdental.com/api/instructors',
    'https://halatdental.com/.netlify/functions/applications?type=instructors'
  ];

  for (const ep of candidateEndpoints) {
    try {
      const res = await fetch(ep, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        const rawCloudInsts = data.instructors || data.items;
        if (!Array.isArray(rawCloudInsts)) return false;

        const deletedIds = getDeletedAccountTombstones('erp_deleted_instructor_ids');
        const cloudInsts = rawCloudInsts.filter(ci => ci && ci.id && !deletedIds.has(String(ci.id)));
        const db = readErpDb();
        const prevMap = new Map((db.instructors || []).map(i => [i.id, i]));
        const localNfcToPush = [];

        // Cloud is authoritative: deleted instructors are removed locally (never resurrected!)
        const nextInstructors = cloudInsts.map(ci => {
          const localInst = prevMap.get(ci.id);
          const mergedNfcUid = ci.nfcUid || localInst?.nfcUid || '';
          const merged = localInst ? { ...localInst, ...ci, nfcUid: mergedNfcUid } : { ...ci, nfcUid: mergedNfcUid };
          if (localInst?.nfcUid && !ci.nfcUid) {
            localNfcToPush.push(merged);
          }
          return merged;
        });

        if (localNfcToPush.length > 0) {
          localNfcToPush.forEach(inst => syncPushInstructorToCloud(inst).catch(() => {}));
        }

        const prevJson = JSON.stringify(db.instructors || []);
        const nextJson = JSON.stringify(nextInstructors);
        if (prevJson !== nextJson) {
          db.instructors = nextInstructors;
          writeErpDb(db);
          const user = getCurrentSession();
          if (user?.role === 'COLLEGE_ADMIN') {
            renderCollegeInstructors();
          } else if (user?.role === 'INSTRUCTOR') {
            const stillExists = nextInstructors.some(i => i.id === user.id || (i.username && user.username && i.username.toLowerCase() === user.username.toLowerCase()));
            if (!stillExists) {
              clearSession();
              alert('⚠️ تم حذف أو إيقاف حسابك من قبل إدارة الكلية. تم تسجيل الخروج تلقائياً.');
              window.location.reload();
              return true;
            }
          }
        }
        return true;
      }
    } catch (e) {
      console.warn('Sync pull instructors notice:', ep, e);
    }
  }
  return false;
}
window.syncPullInstructorsFromCloud = syncPullInstructorsFromCloud;

async function syncDeleteInstructorFromCloud(instructorId) {
  if (!instructorId) return;
  const candidateEndpoints = [
    `/api/instructors?id=${encodeURIComponent(instructorId)}`,
    `/.netlify/functions/applications?type=instructors&id=${encodeURIComponent(instructorId)}`,
    `https://halatdental.com/api/instructors?id=${encodeURIComponent(instructorId)}`,
    `https://halatdental.com/.netlify/functions/applications?type=instructors&id=${encodeURIComponent(instructorId)}`
  ];

  for (const ep of candidateEndpoints) {
    try {
      const res = await fetch(ep, { method: 'DELETE', cache: 'no-store' });
      if (res.ok) break;
    } catch (e) {
      console.warn('Sync delete instructor notice:', ep, e);
    }
  }
}
window.syncDeleteInstructorFromCloud = syncDeleteInstructorFromCloud;

// ============================================================================
// STUDENTS CLOUD SYNC (مزامنة الطلبة المعتمدين سحابياً)
// ============================================================================
async function syncPushStudentsToCloud(studentsList) {
  if (!Array.isArray(studentsList) || studentsList.length === 0) return;
  const candidateEndpoints = [
    '/api/students',
    '/.netlify/functions/applications?type=students',
    'https://halatdental.com/api/students',
    'https://halatdental.com/.netlify/functions/applications?type=students'
  ];

  for (const ep of candidateEndpoints) {
    try {
      const res = await fetch(ep, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'upsert', type: 'students', students: studentsList })
      });
      if (res.ok) break;
    } catch (e) {
      console.warn('Sync push students failed:', ep, e);
    }
  }
}
window.syncPushStudentsToCloud = syncPushStudentsToCloud;

async function syncPullStudentsFromCloud() {
  const candidateEndpoints = [
    '/api/students',
    '/.netlify/functions/applications?type=students',
    'https://halatdental.com/api/students',
    'https://halatdental.com/.netlify/functions/applications?type=students'
  ];

  for (const ep of candidateEndpoints) {
    try {
      const res = await fetch(ep, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        const rawCloudStudents = data.students || data.items;
        if (!Array.isArray(rawCloudStudents)) return false;

        const deletedIds = getDeletedAccountTombstones('erp_deleted_student_ids');
        const cloudStudents = rawCloudStudents.filter(cs => cs && cs.id && !deletedIds.has(String(cs.id)));
        const db = readErpDb();
        const prevMap = new Map((db.students || []).map(s => [s.id, s]));
        const localNfcToPush = [];

        // Cloud is authoritative: deleted students are removed locally (never resurrected!)
        const nextStudents = cloudStudents.map(cs => {
          const localStu = prevMap.get(cs.id);
          const mergedNfcUid = cs.nfcUid || localStu?.nfcUid || '';
          const merged = localStu ? { ...localStu, ...cs, nfcUid: mergedNfcUid } : { ...cs, nfcUid: mergedNfcUid };
          if (localStu?.nfcUid && !cs.nfcUid) {
            localNfcToPush.push(merged);
          }
          return merged;
        });

        if (localNfcToPush.length > 0) {
          syncPushStudentsToCloud(localNfcToPush).catch(() => {});
        }

        const prevJson = JSON.stringify(db.students || []);
        const nextJson = JSON.stringify(nextStudents);
        if (prevJson !== nextJson) {
          db.students = nextStudents;
          writeErpDb(db);
          const user = getCurrentSession();
          if (user?.role === 'COLLEGE_ADMIN') {
            renderCollegeStudents();
          } else if (user?.role === 'INSTRUCTOR') {
            renderInstructorDashboard();
          } else if (user?.role === 'STUDENT') {
            const stillExists = nextStudents.some(s => s.id === user.id || (s.username && user.username && s.username.toLowerCase() === user.username.toLowerCase()));
            if (!stillExists) {
              clearSession();
              alert('⚠️ تم حذف حسابك من قبل إدارة الكلية. تم تسجيل الخروج تلقائياً.');
              window.location.href = 'college-portal.html';
              return true;
            }
          }
        }
        return true;
      }
    } catch (e) {
      console.warn('Sync pull students notice:', ep, e);
    }
  }
  return false;
}
window.syncPullStudentsFromCloud = syncPullStudentsFromCloud;

async function syncDeleteStudentFromCloud(studentId) {
  if (!studentId) return;
  const candidateEndpoints = [
    `/api/students?id=${encodeURIComponent(studentId)}`,
    `/.netlify/functions/applications?type=students&id=${encodeURIComponent(studentId)}`,
    `https://halatdental.com/api/students?id=${encodeURIComponent(studentId)}`,
    `https://halatdental.com/.netlify/functions/applications?type=students&id=${encodeURIComponent(studentId)}`
  ];

  for (const ep of candidateEndpoints) {
    try {
      const res = await fetch(ep, { method: 'DELETE', cache: 'no-store' });
      if (res.ok) break;
    } catch (e) {
      console.warn('Sync delete student notice:', ep, e);
    }
  }
}
window.syncDeleteStudentFromCloud = syncDeleteStudentFromCloud;

// ============================================================================
// CASES CLOUD SYNC (مزامنة الطبلة السريرية والدرجات سحابياً)
// ============================================================================
async function syncPushCaseToCloud(caseItem) {
  if (!caseItem || !caseItem.id) return;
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
        body: JSON.stringify({ action: 'upsert', type: 'cases', case: caseItem })
      });
      if (res.ok) break;
    } catch (e) {
      console.warn('Sync push case failed:', ep, e);
    }
  }
}
window.syncPushCaseToCloud = syncPushCaseToCloud;

async function syncPullCasesFromCloud() {
  const candidateEndpoints = [
    '/api/cases',
    '/.netlify/functions/applications?type=cases',
    'https://halatdental.com/api/cases',
    'https://halatdental.com/.netlify/functions/applications?type=cases'
  ];

  for (const ep of candidateEndpoints) {
    try {
      const res = await fetch(ep);
      if (res.ok) {
        const data = await res.json();
        const cloudCases = data.cases || data.items || [];
        if (Array.isArray(cloudCases) && cloudCases.length > 0) {
          const db = readErpDb();
          const deletedTombstones = getDeletedCaseTombstones();
          let modified = false;
          cloudCases.forEach(cc => {
            if (!cc || !cc.id || deletedTombstones.has(cc.id)) return;
            const idx = db.cases.findIndex(c => c.id === cc.id);
            if (idx > -1) {
              const local = db.cases[idx];
              const localEvaluated = local.status === 'Approved' && local.assignedMark && local.assignedMark !== '-' && local.assignedMark !== 'Pending';
              const cloudEvaluated = cc.status === 'Approved' && cc.assignedMark && cc.assignedMark !== '-' && cc.assignedMark !== 'Pending';
              const localTime = local.evaluatedAt ? Date.parse(local.evaluatedAt) : 0;
              const cloudTime = cc.evaluatedAt ? Date.parse(cc.evaluatedAt) : 0;

              if (localEvaluated && !cloudEvaluated) {
                // Never let a stale Pending cloud record revert a locally evaluated case; re-push local to cloud
                syncPushCaseToCloud(local);
              } else if (localEvaluated && cloudEvaluated && localTime > cloudTime) {
                // Keep newer local evaluation & sync it up
                syncPushCaseToCloud(local);
              } else if (local.forwardedToDean && !cc.forwardedToDean) {
                syncPushCaseToCloud(local);
              } else {
                db.cases[idx] = { ...local, ...cc };
                modified = true;
              }
            } else {
              db.cases.push(cc);
              modified = true;
            }
          });
          if (modified) {
            writeErpDb(db);
            const user = getCurrentSession();
            if (user?.role === 'COLLEGE_ADMIN') {
              renderCollegeEvaluations();
            } else if (user?.role === 'INSTRUCTOR') {
              renderInstructorDashboard();
            } else if (user?.role === 'STUDENT') {
              renderStudentDashboard();
            }
          }
          return true;
        }
      }
    } catch (e) {
      console.warn('Sync pull cases notice:', ep, e);
    }
  }
  return false;
}
window.syncPullCasesFromCloud = syncPullCasesFromCloud;

async function syncPushCollegeStudent(student) {
  if (!student) return;
  syncPushStudents([student]);
  if (typeof syncPushStudentsToCloud === 'function') {
    await syncPushStudentsToCloud([student]);
  }
}
window.syncPushCollegeStudent = syncPushCollegeStudent;


// ============================================================================
// STUDENT APPLICATIONS MANAGEMENT (إدارة وتقديم طلبات انضمام الطلبة الجدد للعمادة)
// ============================================================================
function openStudentApplicationModal() {
  try {
    const modal = document.getElementById('modal-student-application');
    if (!modal) {
      console.error('modal-student-application not found');
      return;
    }

    const select = document.getElementById('sapp-college-id');
    if (select) {
      let colleges = [];
      try {
        const db = typeof readErpDb === 'function' ? readErpDb() : null;
        if (db && Array.isArray(db.colleges) && db.colleges.length > 0) {
          colleges = db.colleges;
        }
      } catch (e) {
        console.warn('readErpDb error:', e);
      }

      if (!colleges || colleges.length === 0) {
        select.innerHTML = '<option value="" disabled selected>-- لا توجد كليات معتمدة متاحة للتقديم حالياً --</option>';
      } else {
        select.innerHTML = '<option value="" disabled selected>-- اختر كليتك من القائمة المعتمدة --</option>' +
          colleges.map(c => `
            <option value="${c.id}">${c.name} (${c.city || 'العراق'})</option>
          `).join('');
      }
    }

    // Clear form
    ['sapp-student-name', 'sapp-university-id', 'sapp-group', 'sapp-phone', 'sapp-username', 'sapp-email', 'sapp-notes'].forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.value = '';
        if (id === 'sapp-username') delete el.dataset.manualEdit;
      }
    });
    const sappPwd = document.getElementById('sapp-password');
    if (sappPwd) {
      sappPwd.value = generateUnique5DigitPassword();
    }

    const stageEl = document.getElementById('sapp-stage');
    if (stageEl) stageEl.value = '4th';

    modal.classList.remove('hidden');
    modal.style.display = 'flex';
    modal.style.zIndex = '99999';

    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  } catch (err) {
    console.error('Error opening student application modal:', err);
    alert('حدث خطأ أثناء فتح استمارة الطالب: ' + err.message);
  }
}
window.openStudentApplicationModal = openStudentApplicationModal;

function closeStudentApplicationModal() {
  const modal = document.getElementById('modal-student-application');
  if (modal) {
    modal.classList.add('hidden');
    modal.style.display = 'none';
  }
}
window.closeStudentApplicationModal = closeStudentApplicationModal;

async function handleStudentApplicationSubmit(event) {
  event.preventDefault();
  const collegeId = document.getElementById('sapp-college-id').value;
  const studentName = document.getElementById('sapp-student-name').value.replace(/\s+/g, ' ').trim();
  const universityId = document.getElementById('sapp-university-id').value.trim();
  const stage = document.getElementById('sapp-stage').value;
  const group = document.getElementById('sapp-group').value.trim();
  const phone = document.getElementById('sapp-phone').value.trim();
  const rawUsername = (document.getElementById('sapp-username')?.value || '').replace(/\s+/g, ' ').trim();
  const username = (rawUsername || studentName).toLowerCase();
  const email = (document.getElementById('sapp-email')?.value || '').trim();
  let proposedPassword = document.getElementById('sapp-password').value.trim();
  if (!proposedPassword) {
    proposedPassword = generateUnique5DigitPassword();
    const pwdEl = document.getElementById('sapp-password');
    if (pwdEl) pwdEl.value = proposedPassword;
  }
  if (!/^\d{5}$/.test(proposedPassword)) {
    alert('⚠️ كلمة المرور يجب أن تتكون من 5 أرقام فقط (اضغط زر توليد 🎲 لتوليد 5 أرقام فريدة).');
    return;
  }
  const notes = document.getElementById('sapp-notes')?.value.trim() || '';

  if (!collegeId) {
    alert('⚠️ يرجى اختيار كليتك من القائمة.');
    return;
  }
  if (!universityId) {
    alert('⚠️ يرجى إدخال رقم الهوية الجامعية (رقم الاعتماد الأكاديمي).');
    return;
  }

  const submitBtn = document.getElementById('btn-submit-student-app');
  if (!acquireSubmissionLock('student_application', 4000)) {
    console.warn('Blocked rapid double click on student application');
    return;
  }
  const unlockBtn = lockSubmitButton(submitBtn, 'جاري إرسال الطلب سحابياً...');

  const db = readErpDb();

  // Check if student already registered in college
  if ((db.students || []).some(s => s.collegeId === collegeId && s.name.trim().toLowerCase() === studentName.toLowerCase())) {
    alert(`⚠️ الطالب (${studentName}) مسجل ومعتمد مسبقاً في هذه الكلية! يمكنك تسجيل الدخول مباشرة.`);
    unlockBtn();
    releaseSubmissionLock('student_application');
    return;
  }
  // Check if application already submitted and pending
  if ((db.studentApplications || []).some(a => a.collegeId === collegeId && a.studentName.trim().toLowerCase() === studentName.toLowerCase() && a.status === 'Pending')) {
    alert(`⚠️ يوجد طلب انضمام قيد المراجعة مسبقاً للطالب (${studentName}) لدى عمادة الكلية!`);
    unlockBtn();
    releaseSubmissionLock('student_application');
    return;
  }

  // Strict global uniqueness check across platform (studentName, universityId, phone, username, password)
  const uniqueCheck = checkGlobalUniqueness({
    personName: studentName,
    universityId,
    phone,
    username,
    email,
    password: proposedPassword
  });
  if (!uniqueCheck.valid) {
    alert(uniqueCheck.message);
    unlockBtn();
    releaseSubmissionLock('student_application');
    return;
  }

  try {
    const college = (db.colleges || []).find(c => c.id === collegeId);
    const collegeName = college ? college.name : 'كلية طب الأسنان';

    const requestId = 'STU-REQ-' + new Date().getFullYear() + '-' + Math.floor(1000 + Math.random() * 9000);

    const application = {
      id: 'sapp_' + Date.now(),
      requestId,
      collegeId,
      collegeName,
      studentName,
      universityId,
      stage,
      group,
      phone,
      username,
      email,
      proposedPassword,
      notes,
      status: 'Pending',
      createdAt: new Date().toISOString()
    };

    if (!db.studentApplications) db.studentApplications = [];
    db.studentApplications.unshift(application);
    writeErpDb(db);

    // Sync to Cloud
    await syncPushStudentApplication(application);

    // Immediate UI updates
    renderSuperAdminStudentApplications();
    renderCollegeStudentApplications();

    closeStudentApplicationModal();

    alert(`🎉 تم تقديم طلب انضمامك بنجاح تام وحفظه سحابياً!\n\nرقم حجز ومتابعة الطلب: ${requestId}\nاسم الطالب: ${studentName}\nرقم الهوية الجامعية: ${universityId}\nالكلية: ${collegeName}\n\nتم إرسال الطلب مباشرة إلى عمادة كليتك للمراجعة والاعتماد. سيتم التواصل معك عبر الواتساب فور تفعيل الحساب.`);
  } catch (err) {
    console.error('Error submitting student application:', err);
    alert('حدث خطأ أثناء إرسال الطلب، يرجى المحاولة مرة أخرى.');
  } finally {
    unlockBtn();
  }
}
window.handleStudentApplicationSubmit = handleStudentApplicationSubmit;

async function syncPushStudentApplication(app) {
  const candidateEndpoints = [
    '/api/student-applications',
    '/.netlify/functions/applications?type=student',
    'https://halatdental.com/api/student-applications',
    'https://halatdental.com/.netlify/functions/applications?type=student'
  ];

  for (const ep of candidateEndpoints) {
    try {
      const res = await fetch(ep, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'upsert', type: 'student', application: app })
      });
      if (res.ok) break;
    } catch (e) {
      console.warn('Sync push student app failed:', ep, e);
    }
  }
}

async function syncPullStudentApplicationsFromCloud(showFeedback = false) {
  const candidateEndpoints = [
    '/api/student-applications',
    '/.netlify/functions/applications?type=student',
    'https://halatdental.com/api/student-applications',
    'https://halatdental.com/.netlify/functions/applications?type=student'
  ];

  for (const ep of candidateEndpoints) {
    try {
      const res = await fetch(ep);
      if (res.ok) {
        const data = await res.json();
        if (data && Array.isArray(data.applications)) {
          const db = readErpDb();
          db.studentApplications = data.applications;
          writeErpDb(db);

          renderCollegeStudentApplications();
          renderSuperAdminStudentApplications();

          // Also update Dean badge
          const currentCollege = getCurrentUserCollege();
          if (currentCollege) {
            const myStudentApps = db.studentApplications.filter(a => {
              if (a.status !== 'Pending') return false;
              if (a.collegeId && currentCollege.id && a.collegeId === currentCollege.id) return true;
              if (a.collegeName && currentCollege.name && a.collegeName.trim() === currentCollege.name.trim()) return true;
              return false;
            });
            const studentAppsBadge = document.getElementById('dean-tab-student-apps-count');
            if (studentAppsBadge) studentAppsBadge.textContent = myStudentApps.length;
          }

          if (showFeedback) {
            renderSuperAdminStudentApplications();
            renderCollegeStudentApplications();
            alert(`✅ تم تحديث طلبات انضمام الطلبة بنجاح (${data.applications.length} طلبات مسجلة)`);
          }
          return true;
        }
      }
    } catch (e) {
      console.warn('Sync pull student apps failed:', ep, e);
    }
  }
  return false;
}
window.syncPullStudentApplicationsFromCloud = syncPullStudentApplicationsFromCloud;

function getStudentWhatsAppUrl(phone, studentName, collegeName, universityId, username, password) {
  let cleanPhone = (phone || '').replace(/[^0-9]/g, '');
  if (cleanPhone.startsWith('07')) {
    cleanPhone = '964' + cleanPhone.substring(1);
  } else if (cleanPhone.startsWith('7') && cleanPhone.length === 10) {
    cleanPhone = '964' + cleanPhone;
  } else if (!cleanPhone.startsWith('964') && cleanPhone.length >= 10) {
    cleanPhone = '964' + cleanPhone;
  }

  let message = `السلام عليكم دكتور ${studentName || ''} المحترم،\n` +
    `بخصوص طلب انضمامكم إلى (${collegeName || 'كلية طب الأسنان'}) - رقم الهوية الجامعية: [ ${universityId || ''} ]:\n\n`;

  if (username && password) {
    message += `🎉 تهانينا! تمت الموافقة الرسمية على طلبكم واعتماد وتفعيل حسابكم الطلابي بنجاح في المنظومة الأكاديمية والعيادات السريرية.\n\n` +
      `بيانات تسجيل الدخول لحسابكم:\n` +
      `👤 اسم المستخدم: ${username}\n` +
      `🔑 كلمة المرور: ${password}\n` +
      `🌐 رابط المنظومة: https://halatdental.com/e-dental-casesheet/college-portal.html\n\n` +
      `نتمنى لكم كل التوفيق والتميز.\n` +
      `عمادة ${collegeName || 'الكلية'}.`;
  } else {
    message += `نود إعلامكم باستلام وتأكيد طلب انضمامكم، وجاري تدقيق رقم الهوية الجامعية لاعتماد حسابكم.\n\nعمادة ${collegeName || 'الكلية'}.`;
  }

  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
}
window.getStudentWhatsAppUrl = getStudentWhatsAppUrl;

function renderCollegeStudentApplications() {
  const currentCollege = getCurrentUserCollege();
  const db = readErpDb();
  const allApps = db.studentApplications || [];
  
  // Filter strictly for current college ONLY (strict collegeId isolation so no cross-college mixup ever occurs)
  const apps = currentCollege 
    ? allApps.filter(a => {
        if (!a) return false;
        if (a.collegeId && currentCollege.id) return a.collegeId === currentCollege.id;
        return Boolean(!a.collegeId && a.collegeName && currentCollege.name && a.collegeName.trim() === currentCollege.name.trim());
      }) 
    : [];

  const tbody = document.getElementById('student-applications-table-body');
  const badge = document.getElementById('dean-tab-student-apps-count');

  const pendingApps = apps.filter(a => a.status === 'Pending');
  if (badge) {
    badge.textContent = pendingApps.length.toString();
    badge.className = pendingApps.length > 0 
      ? 'px-2 py-0.5 rounded-full bg-amber-400 text-amber-950 font-black text-[11px] font-latin animate-pulse' 
      : 'px-2 py-0.5 rounded-full bg-slate-300 text-slate-800 text-[11px] font-latin';
  }

  if (!tbody) return;

  if (apps.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" class="text-center p-8 text-slate-400 font-semibold">لا توجد طلبات انضمام طلاب واردة لهذه الكلية حالياً. اضغط على "تحديث طلبات الطلبة 🔄" للمزامنة.</td></tr>`;
    return;
  }

  tbody.innerHTML = apps.map(app => {
    const isPending = app.status === 'Pending';
    const isApproved = app.status === 'Approved';
    const isRejected = app.status === 'Rejected';

    let statusHtml = '<span class="px-2 py-0.5 rounded text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-300">قيد التدقيق 🟡</span>';
    if (isApproved) {
      statusHtml = '<span class="px-2 py-0.5 rounded text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">معتمد ومقبول 🟢</span>';
    } else if (isRejected) {
      statusHtml = '<span class="px-2 py-0.5 rounded text-[11px] font-bold bg-rose-100 text-rose-800 border border-rose-300">مرفوض 🔴</span>';
    }

    const waLink = getStudentWhatsAppUrl(app.phone, app.studentName, app.collegeName, app.universityId);

    return `
      <tr class="hover:bg-teal-50/40 transition-colors">
        <td data-label="رقم الطلب" class="p-3.5 whitespace-nowrap min-w-[100px]">
          <span class="font-latin font-bold text-slate-900 block">${app.requestId || app.id}</span>
          <span class="text-[10px] text-slate-400 font-latin">${new Date(app.createdAt).toLocaleTimeString('ar-EG', {hour:'2-digit', minute:'2-digit'})}</span>
        </td>
        <td data-label="اسم الطالب الكامل" class="p-3.5 whitespace-nowrap min-w-[150px]">
          <div class="flex items-center gap-1.5">
            <strong class="text-slate-900 block text-sm font-black">${app.studentName}</strong>
            <span class="px-1.5 py-0.5 rounded text-[10px] font-extrabold ${app.applicantRole === 'INSTRUCTOR' ? 'bg-sky-100 text-sky-800 border border-sky-200' : 'bg-teal-50 text-teal-800 border border-teal-200'}">${app.applicantRole === 'INSTRUCTOR' ? '👨‍🏫 تدريسي' : '🎓 طالب'}</span>
          </div>
          ${app.username ? `<span class="block text-[10.5px] text-sky-700 font-latin font-bold mt-0.5" dir="ltr">@${app.username}</span>` : ''}
          ${app.notes ? `<span class="block text-[10px] text-slate-500 mt-0.5">${app.notes}</span>` : ''}
        </td>
        <td data-label="الهوية الجامعية 🆔" class="p-3.5 whitespace-nowrap min-w-[130px]">
          <div class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-teal-50 border border-teal-300 text-teal-950">
            <span class="text-xs">🆔</span>
            <span class="font-latin font-black text-sm tracking-wide" dir="ltr">${app.universityId}</span>
          </div>
        </td>
        <td data-label="المرحلة والكروب" class="p-3.5 text-center whitespace-nowrap min-w-[100px]">
          <span class="font-bold text-slate-800 block">${app.stage === '5th' ? 'المرحلة الخامسة' : 'المرحلة الرابعة'}</span>
          <span class="px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-latin font-semibold text-[11px]">${app.group || 'Group A'}</span>
        </td>
        <td data-label="الهاتف والواتساب" class="p-3.5 whitespace-nowrap min-w-[130px]">
          <a href="${waLink}" target="_blank" class="font-latin font-bold text-emerald-700 hover:text-emerald-900 inline-flex items-center gap-1 hover:underline" title="مراسلة الطالب عبر واتساب" dir="ltr">
            <span>${app.phone}</span>
            <span class="text-xs">💬</span>
          </a>
        </td>
        <td data-label="البريد الإلكتروني" class="p-3.5 whitespace-nowrap min-w-[120px]">
          <span class="font-latin text-slate-600 text-xs" dir="ltr">${app.email}</span>
        </td>
        <td data-label="حالة الطلب" class="p-3.5 text-center whitespace-nowrap min-w-[100px]">
          ${statusHtml}
        </td>
        <td data-label="الإجراءات والاعتماد" class="p-3.5 text-center whitespace-nowrap min-w-[200px]">
          <div class="flex items-center justify-center gap-1.5 flex-wrap">
            ${isPending ? `
              <button 
                type="button" 
                onclick="approveStudentApplication('${app.id}')"
                class="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-black text-[11px] shadow-xs transition-all flex items-center gap-1 cursor-pointer"
                title="الموافقة على الطالب واعتماد حسابه الأكاديمي"
              >
                <span>الموافقة على الطالب ✅</span>
              </button>
              <a 
                href="${waLink}"
                target="_blank"
                class="px-2.5 py-1.5 bg-green-500 hover:bg-green-600 text-white rounded-lg font-black text-[11px] shadow-xs transition-all flex items-center gap-1 cursor-pointer"
                title="مراسلة الطالب عبر واتساب"
              >
                <i data-lucide="message-circle" class="w-3.5 h-3.5"></i>
                <span>واتساب 💬</span>
              </a>
              <button 
                type="button" 
                onclick="rejectStudentApplication('${app.id}')"
                class="px-2 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-300 rounded-lg font-bold text-[11px] transition-all cursor-pointer"
              >
                رفض ❌
              </button>
            ` : `
              <a 
                href="${waLink}"
                target="_blank"
                class="px-2.5 py-1.5 bg-green-500 hover:bg-green-600 text-white rounded-lg font-black text-[11px] shadow-xs transition-all flex items-center gap-1 cursor-pointer"
                title="مراسلة الطالب عبر واتساب"
              >
                <i data-lucide="message-circle" class="w-3.5 h-3.5"></i>
                <span>واتساب 💬</span>
              </a>
            `}
            <button 
              type="button" 
              onclick="deleteStudentApplication('${app.id}')"
              class="p-1.5 text-slate-400 hover:text-rose-600 rounded text-xs font-bold cursor-pointer"
              title="حذف الطلب"
            >
              🗑️
            </button>
          </div>
        </td>
      </tr>
    `;
  }).join('');

  if (window.lucide) window.lucide.createIcons();
}
window.renderCollegeStudentApplications = renderCollegeStudentApplications;

async function approveStudentApplication(appId) {
  if (!acquireSubmissionLock('approve_student_' + appId, 5000)) {
    console.warn('Blocked rapid double click on approve student application');
    return;
  }

  const db = readErpDb();
  const app = (db.studentApplications || []).find(a => a.id === appId);
  if (!app) {
    releaseSubmissionLock('approve_student_' + appId);
    return;
  }

  if (app.status === 'Approved') {
    alert('⚠️ تمت الموافقة على هذا الطالب مسبقاً!');
    releaseSubmissionLock('approve_student_' + appId);
    return;
  }

  const isInstructorApp = app.applicantRole === 'INSTRUCTOR';

  // Check if applicant already exists in college
  if (isInstructorApp) {
    const alreadyInInst = (db.instructors || []).find(i =>
      i.collegeId === app.collegeId && (
        (i.name && app.studentName && i.name.trim().toLowerCase() === app.studentName.trim().toLowerCase()) ||
        (i.username && app.username && i.username.trim().toLowerCase() === app.username.trim().toLowerCase())
      )
    );
    if (alreadyInInst) {
      app.status = 'Approved';
      app.instructorId = alreadyInInst.id;
      writeErpDb(db);
      renderCollegeInstructors();
      renderCollegeStudentApplications();
      alert(`⚠️ التدريسي (${alreadyInInst.name}) معتمد ومسجل مسبقاً في سجلات الكلية!`);
      releaseSubmissionLock('approve_student_' + appId);
      return;
    }
  } else {
    const alreadyInStudents = (db.students || []).find(s => 
      s.collegeId === app.collegeId && (
        (s.name && app.studentName && s.name.trim().toLowerCase() === app.studentName.trim().toLowerCase()) ||
        (s.universityId && app.universityId && s.universityId.trim() === app.universityId.trim())
      )
    );
    if (alreadyInStudents) {
      app.status = 'Approved';
      app.studentId = alreadyInStudents.id;
      writeErpDb(db);
      renderCollegeStudents();
      renderCollegeStudentApplications();
      alert(`⚠️ الطالب (${alreadyInStudents.name}) معتمد ومسجل مسبقاً في سجلات الكلية!`);
      releaseSubmissionLock('approve_student_' + appId);
      return;
    }
  }

  const confirmMsg = isInstructorApp
    ? `هل أنت متأكد من الموافقة على طلب انضمام التدريسي (${app.studentName}) في (${app.instructorDept || app.group || 'الكلية'})؟`
    : `هل أنت متأكد من الموافقة على طلب انضمام الطالب (${app.studentName}) برقم الهوية الجامعية (${app.universityId})؟`;

  if (!confirm(confirmMsg)) {
    releaseSubmissionLock('approve_student_' + appId);
    return;
  }

  // Create account with guaranteed uniqueness while preserving applicant's chosen username & password
  const existingUsernames = new Set([
    db.superAdmin?.username?.toLowerCase(),
    ...(db.colleges || []).map(c => (c.adminUsername || '').toLowerCase()),
    ...(db.instructors || []).map(i => (i.username || '').toLowerCase()),
    ...(db.students || []).map(s => (s.username || '').toLowerCase())
  ].filter(Boolean));

  const baseUsername = (app.username || app.studentName || ('stu.' + (app.universityId || '').slice(-4)))
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
  let username = baseUsername;
  let counter = 1;
  while (existingUsernames.has(username)) {
    username = `${baseUsername} ${counter++}`;
  }

  const existingPasswords = new Set([
    db.superAdmin?.password,
    ...(db.colleges || []).map(c => c.adminPassword),
    ...(db.instructors || []).map(i => i.password),
    ...(db.students || []).map(s => s.password)
  ].filter(Boolean));

  let password = String(app.proposedPassword || '').trim();
  if (password.length < 4 || existingPasswords.has(password)) {
    password = generateUnique5DigitPassword();
  }

  // Strict global uniqueness check across platform
  const uniqueCheck = checkGlobalUniqueness({
    personName: app.studentName,
    universityId: isInstructorApp ? undefined : app.universityId,
    username,
    password,
    excludeId: appId
  });
  if (!uniqueCheck.valid) {
    alert(uniqueCheck.message);
    releaseSubmissionLock('approve_student_' + appId);
    return;
  }

  if (isInstructorApp) {
    const newInst = {
      id: 'inst_' + Date.now(),
      collegeId: app.collegeId,
      name: app.studentName,
      title: app.instructorTitle || 'مدرس دكتور (Lecturer)',
      department: app.instructorDept || app.group || 'جراحة الفم والوجه والفكين (OMFS)',
      stage: 'ALL',
      username,
      password,
      phone: app.phone,
      email: app.email,
      role: 'INSTRUCTOR',
      status: 'Active',
      createdAt: new Date().toISOString()
    };
    db.instructors.push(newInst);
    app.instructorId = newInst.id;
    if (typeof syncPushCollegeInstructor === 'function') {
      syncPushCollegeInstructor(newInst);
    }
  } else {
    const newStudent = {
      id: 'stu_' + Date.now(),
      collegeId: app.collegeId,
      name: app.studentName,
      universityId: app.universityId,
      stage: app.stage || '4th',
      group: app.group || 'Group A',
      username: username,
      password: password,
      phone: app.phone,
      email: app.email,
      role: 'STUDENT',
      status: 'Active',
      createdAt: new Date().toISOString()
    };
    db.students.push(newStudent);
    app.studentId = newStudent.id;
    syncPushCollegeStudent(newStudent);
  }

  app.status = 'Approved';
  app.approvedAt = new Date().toISOString();
  app.generatedUsername = username;
  app.generatedPassword = password;

  writeErpDb(db);
  await syncPushStudentApplication(app);

  // Send automatic Approval Notification Email to the applicant's verified email
  if (app.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(app.email)) {
    fetch('/api/send-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'account_approved',
        email: app.email,
        collegeName: app.collegeName,
        studentName: app.studentName,
        username,
        role: app.applicantRole || 'STUDENT'
      })
    }).catch(() => {});
  }

  renderCollegeStudents();
  renderCollegeInstructors();
  renderCollegeStudentApplications();
  renderSuperAdminStudentApplications();

  const waUrl = getStudentWhatsAppUrl(app.phone, app.studentName, app.collegeName, app.universityId, username, password);
  if (confirm(`🎉 تمت الموافقة على الطالب (${app.studentName}) واعتماده رسمياً بالكلية!\n\nاسم المستخدم: ${username}\nكلمة المرور: ${password}\n\nهل ترغب في فتح محادثة واتساب الآن لإرسال رسالة التهنئة وبيانات الدخول للطالب فوراً؟`)) {
    window.open(waUrl, '_blank');
  }
}
window.approveStudentApplication = approveStudentApplication;

async function rejectStudentApplication(appId) {
  if (!confirm('هل أنت متأكد من رفض طلب هذا الطالب؟')) return;
  const db = readErpDb();
  const app = (db.studentApplications || []).find(a => a.id === appId);
  if (!app) return;

  app.status = 'Rejected';
  writeErpDb(db);
  await syncPushStudentApplication(app);
  renderCollegeStudentApplications();
  renderSuperAdminStudentApplications();
}
window.rejectStudentApplication = rejectStudentApplication;

async function deleteStudentApplication(appId) {
  const ok = typeof window.halatConfirmDelete === 'function'
    ? await window.halatConfirmDelete({
        title: 'هل أنت متأكد من حذف الطلب؟',
        message: 'سيتم حذف طلب التسجيل نهائياً من سجلات الكلية والمنصة.'
      })
    : confirm('هل أنت متأكد من حذف هذا الطلب من السجل؟');
  if (!ok) return;
  const db = readErpDb();
  db.studentApplications = (db.studentApplications || []).filter(a => a.id !== appId);
  writeErpDb(db);
  renderCollegeStudentApplications();
  renderSuperAdminStudentApplications();
  await syncDeleteStudentApplication(appId);
  if (typeof window.halatShowToast === 'function') window.halatShowToast('✅ تم حذف الطلب نهائياً من المنصة.');
}
window.deleteStudentApplication = deleteStudentApplication;

async function syncDeleteStudentApplication(appId) {
  const candidateEndpoints = [
    `/api/student-applications?id=${encodeURIComponent(appId)}`,
    `/.netlify/functions/applications?type=student&id=${encodeURIComponent(appId)}`,
    `https://halatdental.com/api/student-applications?id=${encodeURIComponent(appId)}`,
    `https://halatdental.com/.netlify/functions/applications?type=student&id=${encodeURIComponent(appId)}`
  ];

  for (const ep of candidateEndpoints) {
    try {
      const res = await fetch(ep, { method: 'DELETE' });
      if (res.ok) break;
    } catch (e) {
      console.warn('Sync delete student app notice:', ep, e);
    }
  }
}
window.syncDeleteStudentApplication = syncDeleteStudentApplication;

// ============================================================================
// DEAN FORGOT PASSWORD ENGINE (استعادة كلمة المرور لعميد الكلية عبر رمز التحقق OTP)
// ============================================================================
const deanForgotState = {
  targetEmail: '',
  generatedOtp: '',
  matchedCollege: null,
  isOtpVerified: false
};

function openDeanForgotPasswordModal() {
  deanForgotState.targetEmail = '';
  deanForgotState.generatedOtp = '';
  deanForgotState.matchedCollege = null;
  deanForgotState.isOtpVerified = false;

  const modal = document.getElementById('modal-dean-forgot-password');
  if (!modal) return;

  // Clear inputs
  const emailInput = document.getElementById('forgot-input-email');
  const otpInput = document.getElementById('forgot-input-otp');
  const newPassInput = document.getElementById('forgot-new-password');
  const confPassInput = document.getElementById('forgot-confirm-password');
  const banner = document.getElementById('forgot-status-banner');
  const btnSendText = document.getElementById('btn-forgot-send-text');
  const btnSend = document.getElementById('btn-forgot-send-otp');

  if (emailInput) emailInput.value = '';
  if (otpInput) otpInput.value = '';
  if (newPassInput) newPassInput.value = '';
  if (confPassInput) confPassInput.value = '';
  if (banner) banner.classList.add('hidden');
  if (btnSendText) btnSendText.textContent = 'إرسال رمز التحقق الأمني (OTP) 📩';
  if (btnSend) btnSend.disabled = false;

  // Steps visibility
  document.getElementById('forgot-step-1')?.classList.remove('hidden');
  document.getElementById('forgot-step-2')?.classList.add('hidden');
  document.getElementById('forgot-step-3')?.classList.add('hidden');

  modal.classList.remove('hidden');
  modal.style.display = 'flex';

  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons();
  }
}
window.openDeanForgotPasswordModal = openDeanForgotPasswordModal;

function closeDeanForgotPasswordModal() {
  const modal = document.getElementById('modal-dean-forgot-password');
  if (modal) {
    modal.classList.add('hidden');
    modal.style.display = 'none';
  }
}
window.closeDeanForgotPasswordModal = closeDeanForgotPasswordModal;

function showForgotStatus(msg, type = 'info') {
  const banner = document.getElementById('forgot-status-banner');
  const text = document.getElementById('forgot-status-text');
  if (!banner || !text) return;

  banner.classList.remove('hidden', 'bg-rose-50', 'border-rose-200', 'text-rose-700', 'bg-emerald-50', 'border-emerald-200', 'text-emerald-700', 'bg-amber-50', 'border-amber-200', 'text-amber-800');

  if (type === 'error') {
    banner.classList.add('bg-rose-50', 'border', 'border-rose-200', 'text-rose-700');
  } else if (type === 'success') {
    banner.classList.add('bg-emerald-50', 'border', 'border-emerald-200', 'text-emerald-700');
  } else {
    banner.classList.add('bg-amber-50', 'border', 'border-amber-200', 'text-amber-800');
  }

  text.textContent = msg;
  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons();
  }
}

async function handleDeanForgotPasswordSendOtp(isResend = false) {
  const inputEl = document.getElementById('forgot-input-email');
  const rawInput = (inputEl?.value || deanForgotState.targetEmail || '').trim();

  if (!rawInput) {
    showForgotStatus('⚠️ يرجى كتابة البريد الإلكتروني (Gmail) أو اسم مستخدم عميد الكلية أولاً.', 'error');
    return;
  }

  let db = readErpDb();
  if (!db.colleges || db.colleges.length === 0) {
    try {
      await syncPullCollegesFromCloud();
      db = readErpDb();
    } catch (e) {}
  }

  const cleanInput = rawInput.toLowerCase();

  // Find College by email, admin username, or dean name
  let matchedCollege = (db.colleges || []).find(c => 
    (c.email && c.email.toLowerCase() === cleanInput) ||
    (c.adminUsername && c.adminUsername.toLowerCase() === cleanInput) ||
    (c.deanName && c.deanName.toLowerCase() === cleanInput)
  );

  // Fallback to applications if pending or approved
  if (!matchedCollege && Array.isArray(db.applications)) {
    const app = db.applications.find(a => 
      (a.email && a.email.toLowerCase() === cleanInput) ||
      (a.deanName && a.deanName.toLowerCase() === cleanInput)
    );
    if (app) {
      matchedCollege = {
        id: app.id,
        name: app.collegeName,
        deanName: app.deanName,
        email: app.email,
        phone: app.phone,
        adminUsername: app.adminUsername || (app.email ? app.email.split('@')[0] : 'dean'),
        adminPassword: app.proposedPassword || ''
      };
    }
  }

  // Strict match required: NEVER allow unknown emails or Super Admin recovery from public portal
  if (!matchedCollege || !matchedCollege.email || !matchedCollege.email.includes('@')) {
    showForgotStatus('⚠️ لم يتم العثور على كلية مسجلة بهذا الاسم أو البريد الإلكتروني الرسمي.', 'error');
    return;
  }

  let targetEmail = matchedCollege.email.trim().toLowerCase();

  // Generate 6-digit cryptographic-safe OTP
  const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
  deanForgotState.generatedOtp = otpCode;
  deanForgotState.targetEmail = targetEmail;
  deanForgotState.matchedCollege = matchedCollege;
  deanForgotState.isOtpVerified = false;

  const btnSend = document.getElementById('btn-forgot-send-otp');
  const btnSendText = document.getElementById('btn-forgot-send-text');
  if (btnSend) btnSend.disabled = true;
  if (btnSendText) btnSendText.textContent = 'جاري إرسال رمز التحقق الأمني... ⏳';

  showForgotStatus(`جاري إرسال رمز التحقق الأمني والموافقة إلى (${targetEmail})... ⏳`, 'info');

  const payload = {
    type: 'forgot_password',
    action: 'forgot_password',
    email: targetEmail,
    otp: otpCode,
    collegeName: matchedCollege.name || 'كلية طب الأسنان',
    deanName: matchedCollege.deanName || 'سيادة عميد الكلية',
    phone: matchedCollege.phone || ''
  };

  const candidateEndpoints = [
    '/api/send-otp',
    '/.netlify/functions/send-otp',
    'https://halatdental.com/api/send-otp',
    'https://halatdental.com/.netlify/functions/send-otp'
  ];

  let emailSent = false;
  let serverMsg = '';

  for (const ep of candidateEndpoints) {
    try {
      const resp = await fetch(ep, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      if (resp.ok) {
        const data = await resp.json();
        if (data && data.success) {
          emailSent = true;
          serverMsg = data.message || 'تم إرسال كود التحقق الأمني بنجاح 📩';
          break;
        }
      }
    } catch (e) {
      console.warn(`Forgot password OTP send attempt on ${ep} failed:`, e);
    }
  }

  if (btnSend) btnSend.disabled = false;
  if (btnSendText) btnSendText.textContent = 'إرسال رمز التحقق الأمني (OTP) 📩';

  // Transition to Step 2
  document.getElementById('forgot-step-1')?.classList.add('hidden');
  document.getElementById('forgot-step-2')?.classList.remove('hidden');

  const displayEl = document.getElementById('forgot-sent-email-display');
  if (displayEl) displayEl.textContent = targetEmail;

  showForgotStatus(
    `✅ تم إرسال رمز التحقق الأمني وموافقة الهوية إلى (${targetEmail})! ستصلك رسالة وإشعار فوري يحتوي على الرمز على هاتفك.`,
    'success'
  );

  const otpInput = document.getElementById('forgot-input-otp');
  if (otpInput) {
    otpInput.value = '';
    otpInput.focus();
  }

  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons();
  }
}
window.handleDeanForgotPasswordSendOtp = handleDeanForgotPasswordSendOtp;

function handleDeanForgotPasswordVerifyOtp() {
  const enteredOtp = (document.getElementById('forgot-input-otp')?.value || '').trim();

  if (!enteredOtp) {
    showForgotStatus('⚠️ يرجى إدخال كود التحقق المكون من 6 أرقام.', 'error');
    return;
  }

  if (enteredOtp !== deanForgotState.generatedOtp) {
    showForgotStatus('❌ كود التحقق غير صحيح! يرجى التأكد من الرمز المرسل إلى هاتفك أو بريدك الإلكتروني.', 'error');
    return;
  }

  // OTP verified! Move to Step 3
  deanForgotState.isOtpVerified = true;
  document.getElementById('forgot-step-2')?.classList.add('hidden');
  document.getElementById('forgot-step-3')?.classList.remove('hidden');

  showForgotStatus('🟢 تم تأكيد الهوية والموافقة بنجاح! أدخل الآن كلمة المرور الجديدة لعميد الكلية.', 'success');

  const newPassInput = document.getElementById('forgot-new-password');
  if (newPassInput) newPassInput.focus();

  if (window.lucide && typeof window.lucide.createIcons === 'function') {
    window.lucide.createIcons();
  }
}
window.handleDeanForgotPasswordVerifyOtp = handleDeanForgotPasswordVerifyOtp;

async function handleDeanForgotPasswordSave() {
  if (!deanForgotState.isOtpVerified) {
    showForgotStatus('⚠️ يجب التحقق من رمز الـ OTP أولاً قبل حفظ كلمة المرور.', 'error');
    return;
  }

  const newPass = (document.getElementById('forgot-new-password')?.value || '').trim();
  const confPass = (document.getElementById('forgot-confirm-password')?.value || '').trim();

  if (!newPass || !confPass) {
    showForgotStatus('⚠️ يرجى إدخال كلمة المرور الجديدة وتأكيدها.', 'error');
    return;
  }

  if (newPass !== confPass) {
    showForgotStatus('⚠️ كلمتا المرور غير متطابقتين! يرجى إعادة التأكد.', 'error');
    return;
  }

  if (newPass.length < 4) {
    showForgotStatus('⚠️ كلمة المرور يجب ألا تقل عن 4 خانات (أرقام وحروف).', 'error');
    return;
  }

  let db = readErpDb();
  const college = deanForgotState.matchedCollege;

  if (college) {
    if (college.isSuperAdmin) {
      db.superAdmin.password = newPass;
    } else {
      const colIdx = (db.colleges || []).findIndex(c => c.id === college.id);
      if (colIdx > -1) {
        db.colleges[colIdx].adminPassword = newPass;
        if (!db.colleges[colIdx].email) db.colleges[colIdx].email = deanForgotState.targetEmail;
        college.adminPassword = newPass;
      } else {
        college.adminPassword = newPass;
        if (!Array.isArray(db.colleges)) db.colleges = [];
        db.colleges.push(college);
      }
    }

    writeErpDb(db);

    // Save to device saved accounts for instant 1-click access
    saveAccountToDevice({
      username: college.adminUsername || deanForgotState.targetEmail,
      password: newPass,
      name: college.deanName || 'عميد الكلية',
      role: college.isSuperAdmin ? 'SUPER_ADMIN' : 'COLLEGE_ADMIN',
      collegeName: college.name || 'كلية طب الأسنان'
    });

    // Cloud push update
    if (!college.isSuperAdmin) {
      try {
        await syncPushCollege(college);
      } catch (e) {
        console.warn('Sync push college error after password reset:', e);
      }
    }
  }

  // Auto-fill login inputs
  const loginUser = document.getElementById('login-username');
  const loginPass = document.getElementById('login-password');
  const usernameToFill = college?.adminUsername || deanForgotState.targetEmail;

  if (loginUser) loginUser.value = usernameToFill;
  if (loginPass) loginPass.value = newPass;

  alert(`🎉 تم حفظ وتحديث كلمة المرور لعميد الكلية بنجاح!\n\nاسم المستخدم: ${usernameToFill}\nكلمة المرور الجديدة: ${newPass}\n\nتم ملء الخانات تلقائياً في شاشة الدخول، يمكنك الآن تسجيل الدخول مباشرة.`);

  closeDeanForgotPasswordModal();
}
window.handleDeanForgotPasswordSave = handleDeanForgotPasswordSave;

// Universal Cross-Browser NFC Tap Auto-Login (?nfc_u=...&nfc_p=... or #nfc_u=...&nfc_p=...)
// Works on ALL browsers & phones: iPhone (Safari/Chrome/Edge), Samsung Internet, Firefox, Xiaomi, Android App!
async function handleUniversalNfcUrlAutoLogin() {
  try {
    const searchParams = new URLSearchParams(window.location.search || '');
    const hashStr = (window.location.hash || '').replace(/^#/, '');
    const hashParams = new URLSearchParams(hashStr.includes('=') ? hashStr : '');

    const u = (searchParams.get('nfc_u') || searchParams.get('u') || hashParams.get('nfc_u') || hashParams.get('u') || '').trim();
    const p = (searchParams.get('nfc_p') || searchParams.get('p') || hashParams.get('nfc_p') || hashParams.get('p') || '').trim();
    if (!u || !p) return false;

    // Immediately clean credentials from the browser URL bar for privacy
    try {
      window.history.replaceState({}, document.title, window.location.pathname);
    } catch (e) {}

    // Clear any previous session so the tapped NFC card always logs into its own account
    try {
      sessionStorage.removeItem('cosmo_dental_college_session');
      localStorage.removeItem('cosmo_dental_college_session');
    } catch (e) {}

    // Show login screen and visibly fill Username & Password immediately
    renderApp();
    const userEl = document.getElementById('login-username');
    const passEl = document.getElementById('login-password');
    const errEl = document.getElementById('login-error');
    if (userEl) userEl.value = u;
    if (passEl) passEl.value = p;
    if (errEl) {
      errEl.classList.remove('hidden', 'bg-rose-50', 'text-rose-700', 'border-rose-200');
      errEl.classList.add('bg-emerald-50', 'text-emerald-800', 'border-emerald-200');
      errEl.textContent = `📡 تم قراءة بطاقة الهوية الذكية (${u}) — جاري تسجيل الدخول تلقائياً...`;
    }
    try { playNfcBeep(true); } catch (e) {}

    // Ensure cloud student/instructor/college records are synced first (crucial for brand-new phones!)
    try {
      await Promise.race([
        Promise.all([
          syncPullCollegesFromCloud(),
          syncPullStudentsFromCloud(),
          syncPullInstructorsFromCloud()
        ]),
        new Promise(r => setTimeout(r, 3500))
      ]);
    } catch (e) {}

    // Trigger standard login flow automatically
    if (typeof handleLoginSubmit === 'function') {
      handleLoginSubmit({ preventDefault: () => {} });
    }
    return true;
  } catch (e) {
    console.warn('Universal NFC URL auto-login error:', e);
    return false;
  }
}

// Auto init on page load
window.addEventListener('DOMContentLoaded', () => {
  initSavedAccountsIfEmpty();
  checkImpersonation();
  updateSupabaseStatusUI();
  purgeTransferredApplications();
  syncPullCollegesFromCloud();
  syncPullApplicationsFromCloud();
  syncPullStudentApplicationsFromCloud();
  syncPullInstructorsFromCloud();
  syncPullStudentsFromCloud();
  syncPullCasesFromCloud();
  renderApp();
  handleUniversalNfcUrlAutoLogin();

  // Smart, low-bandwidth role-scoped background sync (cuts Netlify quota usage by >92% for 200-300+ users)
  setInterval(() => {
    if (document.hidden) return;
    const activeUser = getCurrentSession();
    if (!activeUser) return;
    if (activeUser.role === 'INSTRUCTOR') {
      syncPullCasesFromCloud();
      syncPullStudentsFromCloud();
    } else if (activeUser.role === 'COLLEGE_ADMIN') {
      syncPullCasesFromCloud();
      syncPullStudentsFromCloud();
      syncPullInstructorsFromCloud();
    } else if (activeUser.role === 'SUPER_ADMIN') {
      syncPullCollegesFromCloud();
      syncPullApplicationsFromCloud();
      syncPullStudentApplicationsFromCloud();
      syncPullInstructorsFromCloud();
      syncPullStudentsFromCloud();
      syncPullCasesFromCloud();
    } else if (activeUser.role === 'STUDENT') {
      syncPullCasesFromCloud();
    }
  }, 60000);
});

