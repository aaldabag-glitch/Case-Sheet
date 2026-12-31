/**
 * Interactive MCQ Exam & Real-Time Proctoring System
 * Integrated with Dental College Academic ERP (Instructor & Student Portals)
 * Features:
 * 1. Instructor Metadata Form + Dynamic Scoring Calculator
 * 2. Smart 5-Option MCQs Parser (PDF via PDF.js & Plain Text)
 * 3. Real-Time Exam Broadcast (BroadcastChannel + Netlify Blobs Cloud Sync + Optional Supabase Realtime)
 * 4. Student Locked Portal -> Instant Unlock by Stage & Group
 * 5. Anti-Cheat 3-Second Visibility API Rule (Auto-Submit + Real-Time Instructor Alert)
 * 6. Instant Auto-Grader + Exam History, Analytics & Print Media Reports
 */

(function () {
  'use strict';

  const EXAMS_STORAGE_KEY = 'cosmo_dental_mcq_exams_v1';
  const SUBMISSIONS_STORAGE_KEY = 'cosmo_dental_mcq_submissions_v1';
  const ALERTS_STORAGE_KEY = 'cosmo_dental_mcq_alerts_v1';
  const REALTIME_CHANNEL_NAME = 'dental_erp_mcq_realtime_v1';

  const safeStore = window.safeStorage || {
    getItem(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    setItem(k, v) { try { localStorage.setItem(k, String(v)); } catch (e) {} }
  };

  function getSession() {
    if (typeof window.getCurrentSession === 'function') {
      return window.getCurrentSession();
    }
    try {
      const raw = sessionStorage.getItem('cosmo_dental_college_session') || localStorage.getItem('cosmo_dental_college_session');
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function playAlertTone(isUrgent = false) {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const now = ctx.currentTime;
      const freqs = isUrgent ? [880, 620, 880, 620] : [587.33, 740];
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = isUrgent ? 'sawtooth' : 'sine';
        osc.frequency.setValueAtTime(f, now + idx * 0.14);
        gain.gain.setValueAtTime(isUrgent ? 0.22 : 0.12, now + idx * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.001, now + (idx + 1) * 0.14);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.14);
        osc.stop(now + (idx + 1) * 0.14);
      });
    } catch (e) {}
  }

  // Universal Anti-Cheat Policy: Enforced UNIFORMLY on ALL devices (Phones, iPads, Tablets, Laptops) and ALL exams!
  const ANTI_CHEAT_GRACE_MS = 5000;
  function isAntiCheatEnforced() {
    return true;
  }
  function isStrictlyMobilePhone() {
    return true;
  }
  window.isStrictlyMobilePhone = isStrictlyMobilePhone;
  window.isAntiCheatEnforced = isAntiCheatEnforced;

  // ============================================================================
  // 1. LOCAL + CLOUD DATA & REAL-TIME SYNC ENGINE
  // ============================================================================
  const mcqState = window.mcqState = {
    exams: [],
    submissions: [],
    alerts: [],
    draftMeta: null,
    parsedQuestions: [],
    selectedStudentIds: new Set(),
    activeInstructorTab: 'clinical', // 'clinical' | 'mcq_builder' | 'exam_history'
    ledgerStageFilter: 'ALL', // 'ALL' | '4th' | '5th'
    ledgerTypeFilter: 'ALL', // 'ALL' | 'امتحان يومي' | 'كويز' | 'امتحان شهري' | 'امتحان نصف السنة' | 'امتحان نهائي'
    pollTimerId: null,
    broadcastChannel: null,
    supabaseChannel: null,
    studentExamSession: {
      exam: null,
      answers: {}, // { questionIndex: optionIndex (0..4) }
      startedAt: null,
      isSubmitted: false,
      isReviewingResult: false,
      isLockedByCheat: false,
      isVerifyingNfc: false,
      visibilityTimerId: null,
      leaveTimestamp: null,
      warningCount: 0,
      exitEvents: [],
      lastExitSeconds: 0,
      initialWindowWidth: 0,
      presenceDebounceId: null,
      isOutsideTab: false,
      nfcVerified: false
    }
  };

  function getMcqDeletedSet(key) {
    try {
      const arr = JSON.parse(safeStore.getItem(key) || '[]');
      return new Set(Array.isArray(arr) ? arr.map(String) : []);
    } catch (e) {
      return new Set();
    }
  }

  function addMcqDeletedId(key, id) {
    if (!id) return;
    try {
      const set = getMcqDeletedSet(key);
      set.add(String(id));
      safeStore.setItem(key, JSON.stringify(Array.from(set).slice(-300)));
    } catch (e) {}
  }

  function loadLocalMcqData() {
    try {
      const delExams = getMcqDeletedSet('mcq_deleted_exam_ids');
      const delSubs = getMcqDeletedSet('mcq_deleted_sub_ids');
      const ex = JSON.parse(safeStore.getItem(EXAMS_STORAGE_KEY) || '[]');
      const sub = JSON.parse(safeStore.getItem(SUBMISSIONS_STORAGE_KEY) || '[]');
      const al = JSON.parse(safeStore.getItem(ALERTS_STORAGE_KEY) || '[]');
      if (Array.isArray(ex)) mcqState.exams = ex.filter(x => x && !delExams.has(String(x.id)));
      if (Array.isArray(sub)) mcqState.submissions = sub.filter(x => x && !delSubs.has(String(x.id)) && !delExams.has(String(x.examId)));
      if (Array.isArray(al)) mcqState.alerts = al.filter(x => x && !delExams.has(String(x.examId)));
    } catch (e) {}
  }

  function saveLocalMcqData() {
    try {
      safeStore.setItem(EXAMS_STORAGE_KEY, JSON.stringify(mcqState.exams));
      safeStore.setItem(SUBMISSIONS_STORAGE_KEY, JSON.stringify(mcqState.submissions));
      safeStore.setItem(ALERTS_STORAGE_KEY, JSON.stringify(mcqState.alerts));
    } catch (e) {}
  }

  function mergeById(existingList, incomingList) {
    if (!Array.isArray(incomingList)) return existingList || [];
    const map = new Map();
    (existingList || []).forEach(item => {
      if (item && item.id) map.set(item.id, item);
    });
    incomingList.forEach(item => {
      if (item && item.id) {
        const prev = map.get(item.id);
        if (!prev || !prev.updatedAt || !item.updatedAt || item.updatedAt >= prev.updatedAt) {
          map.set(item.id, { ...(prev || {}), ...item });
        }
      }
    });
    return Array.from(map.values()).sort((a, b) => {
      const ta = new Date(a.activatedAt || a.createdAt || a.submittedAt || 0).getTime();
      const tb = new Date(b.activatedAt || b.createdAt || b.submittedAt || 0).getTime();
      return tb - ta;
    });
  }

  async function cloudFetchCollection(type) {
    const endpoints = type === 'exams'
      ? ['/api/exams', '/.netlify/functions/applications?type=exams', 'https://halatdental.com/api/exams']
      : type === 'exam_submissions'
        ? ['/api/exam-submissions', '/.netlify/functions/applications?type=exam_submissions', 'https://halatdental.com/api/exam-submissions']
        : ['/api/exam-alerts', '/.netlify/functions/applications?type=exam_alerts', 'https://halatdental.com/api/exam-alerts'];

    for (const ep of endpoints) {
      try {
        const res = await fetch(ep, { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (data && data.success && Array.isArray(data.items)) {
            return data.items;
          }
        }
      } catch (e) {}
    }
    return null;
  }

  async function cloudPushItem(type, item, options = {}) {
    const cleanItem = { ...item };
    delete cleanItem._pendingSync;
    const endpoints = type === 'exams'
      ? ['/api/exams', '/.netlify/functions/applications?type=exams', 'https://halatdental.com/api/exams']
      : type === 'exam_submissions'
        ? ['/api/exam-submissions', '/.netlify/functions/applications?type=exam_submissions', 'https://halatdental.com/api/exam-submissions']
        : ['/api/exam-alerts', '/.netlify/functions/applications?type=exam_alerts', 'https://halatdental.com/api/exam-alerts'];

    const bodyKey = type === 'exams' ? 'exam' : type === 'exam_submissions' ? 'submission' : 'alert';

    for (const ep of endpoints) {
      try {
        const res = await fetch(ep, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ type, action: 'upsert', [bodyKey]: cleanItem, item: cleanItem }),
          keepalive: Boolean(options.keepalive)
        });
        if (res.ok) {
          const data = await res.json();
          if (data && data.success) return data;
        }
      } catch (e) {}
    }
    return null;
  }

  async function cloudDeleteItem(type, id) {
    const endpoints = type === 'exams'
      ? ['/api/exams', '/.netlify/functions/applications?type=exams', 'https://halatdental.com/api/exams']
      : type === 'exam_submissions'
        ? ['/api/exam-submissions', '/.netlify/functions/applications?type=exam_submissions', 'https://halatdental.com/api/exam-submissions']
        : ['/api/exam-alerts', '/.netlify/functions/applications?type=exam_alerts', 'https://halatdental.com/api/exam-alerts'];

    for (const ep of endpoints) {
      try {
        const res = await fetch(ep, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ type, action: 'delete', id })
        });
        if (res.ok) return true;
      } catch (e) {}
    }
    return false;
  }

  function broadcastRealtimeEvent(eventType, payload) {
    const msg = { eventType, payload, ts: Date.now() };
    try {
      if (mcqState.broadcastChannel) {
        mcqState.broadcastChannel.postMessage(msg);
      }
    } catch (e) {}
    try {
      if (mcqState.supabaseChannel) {
        mcqState.supabaseChannel.send({
          type: 'broadcast',
          event: eventType,
          payload
        });
      }
    } catch (e) {}
  }

  function handleIncomingRealtimeMessage(eventType, payload) {
    let changed = false;
    if (eventType === 'EXAM_ACTIVATED' || eventType === 'EXAM_UPDATED' || eventType === 'EXAM_CLOSED') {
      if (payload && payload.id) {
        mcqState.exams = mergeById(mcqState.exams, [payload]);
        changed = true;
      }
    } else if (eventType === 'EXAM_SUBMITTED') {
      if (payload && payload.id) {
        mcqState.submissions = mergeById(mcqState.submissions, [payload]);
        changed = true;
      }
    } else if (eventType === 'CHEAT_ALERT') {
      if (payload && payload.id) {
        const exists = mcqState.alerts.some(a => a.id === payload.id);
        mcqState.alerts = mergeById(mcqState.alerts, [payload]);
        changed = true;
        const sess = getSession();
        if (!exists && sess && sess.role === 'INSTRUCTOR' && payload.collegeId === sess.collegeId) {
          playAlertTone(true);
        }
      }
    }

    if (changed) {
      saveLocalMcqData();
      refreshMcqUiForCurrentRole();
    }
  }

  async function syncMcqFromCloud(silent = true) {
    try {
      const [remoteExams, remoteSubs, remoteAlerts] = await Promise.all([
        cloudFetchCollection('exams'),
        cloudFetchCollection('exam_submissions'),
        cloudFetchCollection('exam_alerts')
      ]);

      let changed = false;
      const delExams = getMcqDeletedSet('mcq_deleted_exam_ids');
      const delSubs = getMcqDeletedSet('mcq_deleted_sub_ids');
      if (Array.isArray(remoteExams)) {
        const cleanRemoteExams = remoteExams.filter(e => e && !delExams.has(String(e.id)));
        const prevJson = JSON.stringify(mcqState.exams.map(e => e.id + ':' + e.status + ':' + (e.updatedAt || '')));
        mcqState.exams = mergeById(cleanRemoteExams, mcqState.exams.filter(e => e._pendingSync && !delExams.has(String(e.id))));
        const nextJson = JSON.stringify(mcqState.exams.map(e => e.id + ':' + e.status + ':' + (e.updatedAt || '')));
        if (prevJson !== nextJson) changed = true;
      }
      if (Array.isArray(remoteSubs)) {
        const cleanRemoteSubs = remoteSubs.filter(s => s && !delSubs.has(String(s.id)) && !delExams.has(String(s.examId)));
        const prevSig = JSON.stringify(mcqState.submissions.map(s => `${s.id}:${s.gradingStatus || ''}:${s.earnedScore}:${s.updatedAt || ''}`));
        const recentPendingSubs = mcqState.submissions.filter(s =>
          s._pendingSync &&
          !delSubs.has(String(s.id)) &&
          !delExams.has(String(s.examId)) &&
          s.submittedAt &&
          (Date.now() - new Date(s.submittedAt).getTime() < 20000)
        );
        mcqState.submissions = mergeById(cleanRemoteSubs, recentPendingSubs);
        const nextSig = JSON.stringify(mcqState.submissions.map(s => `${s.id}:${s.gradingStatus || ''}:${s.earnedScore}:${s.updatedAt || ''}`));
        if (prevSig !== nextSig) changed = true;
      }
      if (Array.isArray(remoteAlerts)) {
        const prevAlertIds = new Set(mcqState.alerts.map(a => a.id));
        const prevAlertSig = JSON.stringify(mcqState.alerts.map(a => `${a.id}:${a.liveState || ''}:${a.answeredCount || 0}:${a.updatedAt || a.createdAt || ''}`));
        mcqState.alerts = mergeById(remoteAlerts, mcqState.alerts.filter(a => a._pendingSync));
        const nextAlertSig = JSON.stringify(mcqState.alerts.map(a => `${a.id}:${a.liveState || ''}:${a.answeredCount || 0}:${a.updatedAt || a.createdAt || ''}`));
        const newUrgentAlerts = mcqState.alerts.filter(a => !prevAlertIds.has(a.id) && a.alertType !== 'PRESENCE');
        if (prevAlertSig !== nextAlertSig) {
          changed = true;
        }
        if (newUrgentAlerts.length > 0) {
          const sess = getSession();
          if (sess && sess.role === 'INSTRUCTOR') {
            const relevant = newUrgentAlerts.some(a => !a.collegeId || a.collegeId === sess.collegeId);
            if (relevant) playAlertTone(true);
          }
        }
      }

      if (changed || !silent) {
        saveLocalMcqData();
        refreshMcqUiForCurrentRole();
      }
    } catch (e) {
      if (!silent) console.warn('MCQ Cloud sync error:', e);
    }
  }

  function initRealtimeListeners() {
    loadLocalMcqData();

    if (typeof BroadcastChannel !== 'undefined' && !mcqState.broadcastChannel) {
      try {
        mcqState.broadcastChannel = new BroadcastChannel(REALTIME_CHANNEL_NAME);
        mcqState.broadcastChannel.onmessage = (event) => {
          if (event && event.data && event.data.eventType) {
            handleIncomingRealtimeMessage(event.data.eventType, event.data.payload);
          }
        };
      } catch (e) {}
    }

    try {
      if (typeof window.getErpSupabaseClient === 'function') {
        const sb = window.getErpSupabaseClient();
        if (sb && typeof sb.channel === 'function' && !mcqState.supabaseChannel) {
          const ch = sb.channel('dental-mcq-realtime');
          ['EXAM_ACTIVATED', 'EXAM_UPDATED', 'EXAM_CLOSED', 'EXAM_SUBMITTED', 'CHEAT_ALERT'].forEach(ev => {
            ch.on('broadcast', { event: ev }, (msg) => {
              handleIncomingRealtimeMessage(ev, msg.payload);
            });
          });
          ch.subscribe();
          mcqState.supabaseChannel = ch;
        }
      }
    } catch (e) {}

    if (mcqState.pollTimerId) clearInterval(mcqState.pollTimerId);
    let lastMcqPollAt = 0;
    mcqState.pollTimerId = setInterval(() => {
      if (document.hidden) return;
      const sess = getSession();
      if (!sess || (sess.role !== 'INSTRUCTOR' && sess.role !== 'STUDENT')) return;
      const hasLive = Array.isArray(mcqState.exams) && mcqState.exams.some((e) => e && (e.status === 'ACTIVE' || e.status === 'LIVE'));
      const minIntervalMs = hasLive ? 12000 : 45000;
      const now = Date.now();
      if (now - lastMcqPollAt < minIntervalMs) return;
      lastMcqPollAt = now;
      syncMcqFromCloud(true);
    }, 4000);

    if (mcqState.expirySweepTimerId) clearInterval(mcqState.expirySweepTimerId);
    mcqState.expirySweepTimerId = setInterval(sweepExpiredExams, 3000);

    syncMcqFromCloud(false).then(sweepExpiredExams).catch(() => {});
  }

  function refreshMcqUiForCurrentRole() {
    const sess = getSession();
    if (!sess) return;
    if (sess.role === 'INSTRUCTOR') {
      renderInstructorTargetStudentsChecklist();
      renderInstructorLiveMonitor();
      renderInstructorGradingPanel();
      renderInstructorExamHistory();
      if (typeof window.renderInstructorStudentsGradebook === 'function') {
        window.renderInstructorStudentsGradebook();
      }
    } else if (sess.role === 'STUDENT') {
      renderStudentExamGate();
      if (typeof window.renderStudentGradesHistory === 'function') {
        window.renderStudentGradesHistory();
      }
    }
  }

  // ============================================================================
  // 2. INSTRUCTOR DASHBOARD: TABS, METADATA FORM & DYNAMIC SCORING
  // ============================================================================
  function switchInstructorTab(tabName) {
    if (tabName === 'mcq') tabName = 'mcq_builder';
    if (tabName === 'history' || tabName === 'grading') tabName = 'exam_history';
    mcqState.activeInstructorTab = tabName;

    const legacyGradingPanel = document.getElementById('inst-panel-grading');
    if (legacyGradingPanel) legacyGradingPanel.classList.add('hidden');

    const tabs = [
      { id: 'clinical', btnId: 'inst-tab-btn-clinical', panelId: 'inst-panel-clinical' },
      { id: 'mcq_builder', btnId: 'inst-tab-btn-mcq', panelId: 'inst-panel-mcq' },
      { id: 'exam_history', btnId: 'inst-tab-btn-history', panelId: 'inst-panel-history' }
    ];

    tabs.forEach(t => {
      const btn = document.getElementById(t.btnId);
      const panel = document.getElementById(t.panelId);
      const isActive = t.id === tabName;
      if (panel) panel.classList.toggle('hidden', !isActive);
      if (btn) {
        if (isActive) {
          btn.className = 'px-2 sm:px-4 py-2.5 rounded-xl font-black text-[11px] sm:text-sm bg-gradient-to-l from-emerald-600 to-teal-600 text-white shadow-sm flex items-center justify-center gap-1.5 sm:gap-2 transition-all cursor-pointer text-center leading-tight';
        } else {
          btn.className = 'px-2 sm:px-4 py-2.5 rounded-xl font-bold text-[11px] sm:text-sm bg-white/90 hover:bg-white text-slate-700 border border-slate-200/80 flex items-center justify-center gap-1.5 sm:gap-2 transition-all cursor-pointer text-center leading-tight';
        }
      }
    });

    if (tabName === 'mcq_builder') {
      populateInstructorGroupOptions();
      recalculateMcqScores();
      renderInstructorTargetStudentsChecklist();
      renderInstructorLiveMonitor();
    } else if (tabName === 'exam_history') {
      renderInstructorExamHistory();
    } else if (tabName === 'clinical') {
      if (typeof window.renderInstructorStudentsGradebook === 'function') {
        window.renderInstructorStudentsGradebook();
      }
    }

    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  }
  window.switchInstructorTab = switchInstructorTab;

  function normalizeStageCode(val) {
    const s = String(val || '').trim().toLowerCase();
    if (!s || s === 'all' || s.includes('جميع')) return 'ALL';
    if (s === '4' || s.includes('4th') || s.includes('رابع') || s.includes('الرابعة')) return '4th';
    if (s === '5' || s.includes('5th') || s.includes('خامس') || s.includes('الخامسة')) return '5th';
    return s;
  }

  function normalizeGroupCode(val) {
    const s = String(val || '').trim().toLowerCase();
    if (!s || s === 'all' || s.includes('جميع')) return 'ALL';
    return s.replace(/^(group|section|شعبة|كروب|جروب)\s*[-:]?\s*/i, '').trim();
  }

  function getFilteredCollegeStudentsForExamTarget() {
    const sess = getSession();
    if (!sess) return [];
    let db = { students: [] };
    try {
      if (typeof window.readErpDb === 'function') db = window.readErpDb();
      else {
        const raw = safeStore.getItem('cosmo_dental_college_erp_v3');
        if (raw) db = JSON.parse(raw);
      }
    } catch (e) {}

    const stageCode = normalizeStageCode(document.getElementById('mcq-meta-stage')?.value || 'ALL');
    const groupSel = document.getElementById('mcq-meta-group')?.value || 'ALL';
    const customGroup = (document.getElementById('mcq-meta-custom-group')?.value || '').trim();
    const groupCode = normalizeGroupCode(groupSel === '__CUSTOM__' ? customGroup : groupSel);

    return (db.students || []).filter(s => {
      if (s.collegeId !== sess.collegeId) return false;
      const sStage = normalizeStageCode(s.stage);
      const sGroup = normalizeGroupCode(s.group);
      const stageMatch = stageCode === 'ALL' || sStage === stageCode;
      const groupMatch = groupCode === 'ALL' || sGroup === groupCode;
      return stageMatch && groupMatch;
    });
  }

  function renderInstructorTargetStudentsChecklist(autoSelectMatching = false) {
    const listEl = document.getElementById('mcq-strict-students-list');
    const countBadge = document.getElementById('mcq-selected-students-count-badge');
    if (!listEl) return;

    const matchingStudents = getFilteredCollegeStudentsForExamTarget();
    if (autoSelectMatching || mcqState.selectedStudentIds.size === 0) {
      mcqState.selectedStudentIds = new Set(matchingStudents.map(s => s.id));
    } else {
      // Keep only IDs that belong to current matching pool
      const validIds = new Set(matchingStudents.map(s => s.id));
      Array.from(mcqState.selectedStudentIds).forEach(id => {
        if (!validIds.has(id)) mcqState.selectedStudentIds.delete(id);
      });
    }

    const filterQ = (document.getElementById('mcq-student-filter-input')?.value || '').trim().toLowerCase();
    const visibleStudents = matchingStudents.filter(s => {
      if (!filterQ) return true;
      return (s.name || '').toLowerCase().includes(filterQ) || (s.username || '').toLowerCase().includes(filterQ);
    });

    if (countBadge) {
      countBadge.textContent = `تم تحديد ${mcqState.selectedStudentIds.size} من أصل ${matchingStudents.length} طالب`;
    }

    if (matchingStudents.length === 0) {
      listEl.innerHTML = `<div class="col-span-full p-3 text-center text-xs text-slate-400 font-bold">لا يوجد طلاب مسجلون في هذه المرحلة والكروب حالياً.</div>`;
      return;
    }

    listEl.innerHTML = visibleStudents.map(s => {
      const checked = mcqState.selectedStudentIds.has(s.id);
      return `
        <label class="flex items-center justify-between gap-2 p-2.5 rounded-xl border ${checked ? 'bg-teal-50 border-teal-500 text-teal-950' : 'bg-white border-slate-200 text-slate-600'} cursor-pointer transition-all">
          <div class="flex items-center gap-2 min-w-0">
            <input
              type="checkbox"
              ${checked ? 'checked' : ''}
              onchange="toggleExamStudentSelection('${escapeHtml(s.id)}', this.checked)"
              class="w-4 h-4 accent-teal-700 rounded shrink-0"
            >
            <div class="min-w-0">
              <strong class="block text-xs font-black truncate">${escapeHtml(s.name)}</strong>
              <span class="block text-[11px] font-latin font-bold text-teal-700 truncate" dir="ltr">@${escapeHtml(s.username)}</span>
            </div>
          </div>
          <div class="text-left shrink-0">
            <span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-latin text-[10px] font-bold block">${escapeHtml(s.stage)} • ${escapeHtml(s.group || '')}</span>
            ${s.nfcUid ? `<span class="text-[9px] font-latin font-black text-emerald-700 block mt-0.5">💳 NFC</span>` : ''}
          </div>
        </label>
      `;
    }).join('');
  }
  window.renderInstructorTargetStudentsChecklist = renderInstructorTargetStudentsChecklist;

  window.toggleExamStudentSelection = function (studentId, isChecked) {
    if (isChecked) mcqState.selectedStudentIds.add(studentId);
    else mcqState.selectedStudentIds.delete(studentId);
    renderInstructorTargetStudentsChecklist(false);
  };

  window.toggleSelectAllExamStudents = function (selectAll) {
    const matchingStudents = getFilteredCollegeStudentsForExamTarget();
    if (selectAll) {
      mcqState.selectedStudentIds = new Set(matchingStudents.map(s => s.id));
    } else {
      mcqState.selectedStudentIds.clear();
    }
    renderInstructorTargetStudentsChecklist(false);
  };

  function populateInstructorGroupOptions() {
    const sess = getSession();
    const groupSelect = document.getElementById('mcq-meta-group');
    const stageSelect = document.getElementById('mcq-meta-stage');
    if (!groupSelect || !sess) return;

    const currentGroupVal = groupSelect.value;
    let db = { students: [] };
    try {
      if (typeof window.readErpDb === 'function') db = window.readErpDb();
    } catch (e) {}

    const allCollegeStudents = (db.students || []).filter(s => s.collegeId === sess.collegeId);

    // 1. Dynamically show ONLY Stages that actually have registered students in this college
    if (stageSelect && allCollegeStudents.length > 0) {
      const prevStage = stageSelect.value;
      const registeredStageCodes = Array.from(new Set(allCollegeStudents.map(s => normalizeStageCode(s.stage)).filter(st => st === '4th' || st === '5th')));
      if (registeredStageCodes.length > 0) {
        let stHtml = '';
        if (registeredStageCodes.includes('4th')) {
          const c4 = allCollegeStudents.filter(s => normalizeStageCode(s.stage) === '4th').length;
          stHtml += `<option value="4th">المرحلة الرابعة (${c4} طالب)</option>`;
        }
        if (registeredStageCodes.includes('5th')) {
          const c5 = allCollegeStudents.filter(s => normalizeStageCode(s.stage) === '5th').length;
          stHtml += `<option value="5th">المرحلة الخامسة (${c5} طالب)</option>`;
        }
        if (registeredStageCodes.length > 1) {
          stHtml += `<option value="ALL">جميع المراحل (${allCollegeStudents.length} طالب)</option>`;
        }
        stageSelect.innerHTML = stHtml;
        if (prevStage && Array.from(stageSelect.options).some(o => o.value === prevStage)) {
          stageSelect.value = prevStage;
        }
      }
    }

    // 2. Dynamically show ONLY Groups/Sections actually registered in this college & selected stage
    const stageCode = normalizeStageCode(stageSelect ? stageSelect.value : 'ALL');
    const collegeStudents = allCollegeStudents.filter(s => stageCode === 'ALL' || normalizeStageCode(s.stage) === stageCode);
    const uniqueGroups = Array.from(new Set(collegeStudents.map(s => (s.group || '').trim()).filter(Boolean)));

    let html = `<option value="ALL">جميع الشعب المسجلة (${collegeStudents.length} طالب)</option>`;
    uniqueGroups.forEach(g => {
      const gCode = normalizeGroupCode(g);
      const count = collegeStudents.filter(s => normalizeGroupCode(s.group) === gCode).length;
      html += `<option value="${escapeHtml(g)}">${escapeHtml(g)} (${count} طالب)</option>`;
    });

    groupSelect.innerHTML = html;
    if (currentGroupVal && Array.from(groupSelect.options).some(o => o.value === currentGroupVal)) {
      groupSelect.value = currentGroupVal;
    } else if (uniqueGroups.length === 1) {
      groupSelect.value = uniqueGroups[0];
    }
    renderInstructorTargetStudentsChecklist(true);
  }
  window.populateInstructorGroupOptions = populateInstructorGroupOptions;

  function handleMcqGroupSelectChange() {
    const sel = document.getElementById('mcq-meta-group');
    const customWrap = document.getElementById('mcq-custom-group-wrap');
    if (!sel || !customWrap) return;
    customWrap.classList.toggle('hidden', sel.value !== '__CUSTOM__');
    renderInstructorTargetStudentsChecklist(true);
  }
  window.handleMcqGroupSelectChange = handleMcqGroupSelectChange;

  function handleMcqSubjectSelectChange() {
    const sel = document.getElementById('mcq-meta-subject');
    const customWrap = document.getElementById('mcq-custom-subject-wrap');
    if (!sel || !customWrap) return;
    customWrap.classList.toggle('hidden', sel.value !== '__CUSTOM__');
  }
  window.handleMcqSubjectSelectChange = handleMcqSubjectSelectChange;

  function recalculateMcqScores() {
    const numQEl = document.getElementById('mcq-meta-num-questions');
    const modeEl = document.querySelector('input[name="mcq-scoring-mode"]:checked');
    const valEl = document.getElementById('mcq-meta-score-value');
    const valLabelEl = document.getElementById('mcq-meta-score-value-label');
    const summaryEl = document.getElementById('mcq-score-calc-preview');

    if (!numQEl || !valEl || !summaryEl) return null;

    const numQuestions = Math.max(1, parseInt(numQEl.value || '10', 10) || 1);
    const mode = modeEl ? modeEl.value : 'per_question';
    const rawVal = parseFloat(valEl.value || '1');
    const safeVal = isNaN(rawVal) || rawVal <= 0 ? 1 : rawVal;

    if (valLabelEl) {
      valLabelEl.textContent = mode === 'per_question'
        ? 'الدرجة لكل سؤال (Points / Question) *'
        : 'الدرجة الكلية للامتحان (Total Exam Score) *';
    }

    let pointsPerQuestion = 1;
    let totalScore = numQuestions;

    if (mode === 'per_question') {
      pointsPerQuestion = Number(safeVal.toFixed(2));
      totalScore = Number((numQuestions * pointsPerQuestion).toFixed(2));
    } else {
      totalScore = Number(safeVal.toFixed(2));
      pointsPerQuestion = Number((totalScore / numQuestions).toFixed(3));
    }

    summaryEl.innerHTML = `
      <div class="flex flex-wrap items-center justify-center gap-2 text-xs sm:text-sm font-black text-teal-900">
        <span class="px-2.5 py-1 bg-white rounded-lg border border-teal-200 font-latin">${numQuestions} سؤال</span>
        <span>×</span>
        <span class="px-2.5 py-1 bg-white rounded-lg border border-teal-200 font-latin">${pointsPerQuestion} درجة للسؤال</span>
        <span>=</span>
        <span class="px-3 py-1 bg-emerald-600 text-white rounded-lg shadow-xs font-latin">${totalScore} درجة كلية</span>
      </div>
    `;

    return { numQuestions, mode, pointsPerQuestion, totalScore };
  }
  window.recalculateMcqScores = recalculateMcqScores;

  function confirmMcqMetadataStep(event) {
    if (event) event.preventDefault();

    const examType = (document.getElementById('mcq-meta-type')?.value || '').trim();
    const subjectSel = document.getElementById('mcq-meta-subject')?.value || '';
    const customSubj = (document.getElementById('mcq-meta-custom-subject')?.value || '').trim();
    const subject = subjectSel === '__CUSTOM__' ? customSubj : subjectSel;
    const stage = (document.getElementById('mcq-meta-stage')?.value || '').trim();
    const groupSel = document.getElementById('mcq-meta-group')?.value || '';
    const customGroup = (document.getElementById('mcq-meta-custom-group')?.value || '').trim();
    const group = groupSel === '__CUSTOM__' ? customGroup : groupSel;
    const durationMinutes = parseInt(document.getElementById('mcq-meta-duration')?.value, 10) || 30;

    const calc = recalculateMcqScores();

    if (!examType) return alert('⚠️ يرجى اختيار نوع الامتحان.');
    if (!subject) return alert('⚠️ يرجى اختيار أو كتابة اسم المادة.');
    if (!stage) return alert('⚠️ يرجى اختيار المرحلة الدراسية.');
    if (!group) return alert('⚠️ يرجى تحديد الجروب المستهدف.');
    if (!calc || calc.numQuestions < 1 || calc.totalScore <= 0) {
      return alert('⚠️ يرجى التأكد من صحة عدد الأسئلة والدرجات.');
    }

    const matchingStudents = getFilteredCollegeStudentsForExamTarget();
    const selectedStudents = matchingStudents.filter(s => mcqState.selectedStudentIds.has(s.id));
    if (matchingStudents.length > 0 && selectedStudents.length === 0) {
      return alert('⚠️ يرجى تحديد طالب واحد على الأقل من قائمة الطلاب المشمولين بالامتحان.');
    }

    mcqState.draftMeta = {
      examType,
      subject,
      stage,
      group,
      durationMinutes,
      allowedStudentIds: selectedStudents.map(s => s.id),
      allowedStudentUsernames: selectedStudents.map(s => (s.username || '').toLowerCase()),
      allowedStudentNames: selectedStudents.map(s => s.name),
      totalQuestions: calc.numQuestions,
      pointsPerQuestion: calc.pointsPerQuestion,
      totalScore: calc.totalScore,
      scoringMode: calc.mode
    };

    const step2Wrap = document.getElementById('mcq-step2-parser-section');
    const step1Badge = document.getElementById('mcq-step1-confirmed-badge');
    const step1Form = document.getElementById('mcq-step1-form');
    const step1EditBtn = document.getElementById('mcq-step1-edit-btn');
    if (step2Wrap) {
      step2Wrap.classList.remove('hidden');
      step2Wrap.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    if (step1Badge) {
      step1Badge.classList.remove('hidden');
      step1Badge.innerHTML = `✅ ${escapeHtml(subject)} • ${calc.numQuestions} أسئلة (${calc.totalScore} درجة) • ${durationMinutes} دقيقة • (${selectedStudents.length} طالب)`;
    }
    // Collapse step 1 into a compact summary so the page stays clean
    if (step1Form) step1Form.classList.add('hidden');
    if (step1EditBtn) step1EditBtn.classList.remove('hidden');

    updateActivateButtonVisibility();
  }
  window.confirmMcqMetadataStep = confirmMcqMetadataStep;

  function editMcqMetadataStep() {
    document.getElementById('mcq-step1-form')?.classList.remove('hidden');
    document.getElementById('mcq-step1-edit-btn')?.classList.add('hidden');
    document.getElementById('mcq-step1-confirmed-badge')?.classList.add('hidden');
  }
  window.editMcqMetadataStep = editMcqMetadataStep;

  // Start a brand-new exam draft after a broadcast (resets and re-opens step 1)
  function startNewMcqExamDraft() {
    mcqState.parsedQuestions = [];
    mcqState.draftMeta = null;
    document.getElementById('mcq-broadcast-result')?.classList.add('hidden');
    document.getElementById('mcq-step1-card')?.classList.remove('hidden');
    document.getElementById('mcq-step1-form')?.classList.remove('hidden');
    document.getElementById('mcq-step1-edit-btn')?.classList.add('hidden');
    document.getElementById('mcq-step1-confirmed-badge')?.classList.add('hidden');
    document.getElementById('mcq-step2-parser-section')?.classList.add('hidden');
    document.getElementById('mcq-activate-wrapper')?.classList.add('hidden');
    renderInstructorTargetStudentsChecklist();
    document.getElementById('mcq-step1-card')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  window.startNewMcqExamDraft = startNewMcqExamDraft;

  function showMcqBroadcastResult(exam, sending) {
    const box = document.getElementById('mcq-broadcast-result');
    if (!box) return;
    if (window.__mcqBroadcastCountdownId) { clearInterval(window.__mcqBroadcastCountdownId); window.__mcqBroadcastCountdownId = null; }
    const endsAtMs = new Date(exam.endsAt).getTime();
    const endClock = new Date(endsAtMs).toLocaleTimeString('ar-IQ', { hour: '2-digit', minute: '2-digit' });
    box.classList.remove('hidden');
    box.innerHTML = `
      <div class="rounded-2xl sm:rounded-3xl p-5 sm:p-6 bg-gradient-to-br from-emerald-50 via-teal-50 to-sky-50 border-2 border-emerald-300 text-center space-y-3">
        <div class="text-4xl">${sending ? '⏳' : '✅'}</div>
        <h3 class="text-base sm:text-lg font-black text-emerald-900">${sending ? 'جاري بث الامتحان للطلبة...' : 'تم بث الامتحان للطلبة'}</h3>
        <p class="text-xs sm:text-sm font-bold text-slate-700">${escapeHtml(exam.subject)} • ${escapeHtml(exam.examType)} • ${exam.totalQuestions} سؤال • ${exam.totalScore} درجة</p>
        <div class="inline-flex flex-wrap items-center justify-center gap-2 text-xs font-black">
          <span class="px-3 py-1.5 rounded-xl bg-white border border-emerald-200 text-emerald-900">⏱ المدة: ${exam.durationMinutes} دقيقة</span>
          <span class="px-3 py-1.5 rounded-xl bg-white border border-amber-200 text-amber-900">ينتهي تلقائياً الساعة ${endClock}</span>
          <span class="px-3 py-1.5 rounded-xl bg-slate-900 text-white font-latin" id="mcq-broadcast-countdown">--:--</span>
        </div>
        <div class="flex flex-col sm:flex-row items-center justify-center gap-2 pt-1">
          <button type="button" id="mcq-broadcast-primary-btn" onclick="syncMcqFromCloud(true); renderInstructorLiveMonitor(); document.getElementById('mcq-live-monitor-container')?.scrollIntoView({behavior:'smooth',block:'start'})" class="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-black cursor-pointer">📡 مراقبة الامتحان مباشرة</button>
          <button type="button" onclick="startNewMcqExamDraft()" class="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-white hover:bg-slate-100 text-slate-800 border border-slate-300 text-xs font-black cursor-pointer">➕ إنشاء امتحان جديد</button>
        </div>
      </div>
    `;
    const tick = () => {
      const el = document.getElementById('mcq-broadcast-countdown');
      if (!el) { clearInterval(window.__mcqBroadcastCountdownId); window.__mcqBroadcastCountdownId = null; return; }
      const left = Math.max(0, endsAtMs - Date.now());
      const s = Math.floor(left / 1000);
      el.textContent = left <= 0 ? 'انتهى الامتحان' : `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
      if (left <= 0) {
        clearInterval(window.__mcqBroadcastCountdownId);
        window.__mcqBroadcastCountdownId = null;
        const primaryBtn = document.getElementById('mcq-broadcast-primary-btn');
        if (primaryBtn) {
          primaryBtn.textContent = '📊 عرض درجات الامتحان في السجل';
          primaryBtn.setAttribute('onclick', "switchInstructorTab('exam_history')");
        }
        renderInstructorLiveMonitor();
      }
    };
    tick();
    window.__mcqBroadcastCountdownId = setInterval(tick, 1000);
  }

  // ============================================================================
  // 3. SMART 5-OPTION MCQs PARSER (PDF & TEXT AREA)
  // ============================================================================
  async function handleMcqPdfUpload(inputEl) {
    const file = inputEl?.files?.[0];
    if (!file) return;

    const statusEl = document.getElementById('mcq-pdf-status');
    const textarea = document.getElementById('mcq-raw-text');

    if (file.type === 'text/plain' || file.name.toLowerCase().endsWith('.txt')) {
      const txt = await file.text();
      if (textarea) textarea.value = txt;
      if (statusEl) statusEl.textContent = `✅ تم تحميل الملف النصي (${file.name}) بنجاح.`;
      parseAndRenderMcqPreview();
      return;
    }

    if (statusEl) {
      statusEl.className = 'text-xs font-bold text-sky-700 mt-1.5';
      statusEl.textContent = `⏳ جاري استخراج النصوص من ملف PDF (${file.name})...`;
    }

    try {
      if (!window.pdfjsLib) {
        throw new Error('مكتبة قراءة PDF غير محملة.');
      }
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'js/pdf.worker.min.js';

      const arrayBuffer = await file.arrayBuffer();
      const pdf = await window.pdfjsLib.getDocument({ data: arrayBuffer }).promise;
      let fullText = '';

      for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
        const page = await pdf.getPage(pageNum);
        const textContent = await page.getTextContent();

        let lastY = null;
        let pageLines = [];
        let currentLine = '';

        textContent.items.forEach(item => {
          const y = item.transform ? Math.round(item.transform[5]) : null;
          if (lastY !== null && y !== null && Math.abs(y - lastY) > 4) {
            if (currentLine.trim()) pageLines.push(currentLine.trim());
            currentLine = item.str;
          } else {
            currentLine += (currentLine && !currentLine.endsWith(' ') && !item.str.startsWith(' ') ? ' ' : '') + item.str;
          }
          if (y !== null) lastY = y;
        });
        if (currentLine.trim()) pageLines.push(currentLine.trim());

        fullText += pageLines.join('\n') + '\n\n';
      }

      if (textarea) textarea.value = fullText.trim();
      if (statusEl) {
        statusEl.className = 'text-xs font-bold text-emerald-700 mt-1.5';
        statusEl.textContent = `✅ تم استخراج النص من ${pdf.numPages} صفحة بنجاح! جاري تحليل الأسئلة...`;
      }

      parseAndRenderMcqPreview();
    } catch (err) {
      console.error('PDF extract error:', err);
      if (statusEl) {
        statusEl.className = 'text-xs font-bold text-rose-600 mt-1.5';
        statusEl.textContent = `⚠️ تعذر قراءة ملف PDF: ${err.message}. يمكنك نسخ النص ولصقه مباشرة في المربع أدناه.`;
      }
    }
  }
  window.handleMcqPdfUpload = handleMcqPdfUpload;

  function insertSampleMcqText() {
    const textarea = document.getElementById('mcq-raw-text');
    if (!textarea) return;
    textarea.value = `1. Which nerve is most commonly injured during surgical removal of an impacted mandibular third molar?
A) Lingual nerve and Inferior alveolar nerve
B) Buccal nerve only
C) Mental nerve solely
D) Hypoglossal nerve
E) Facial nerve main trunk
Answer: A

2. What is the gold standard radiographic view for evaluating maxillary sinus pathology prior to implant placement?
A) Periapical radiograph
B) Bitewing radiograph
C) Cone Beam Computed Tomography (CBCT)
D) Occlusal radiograph
E) Lateral cephalogram
Answer: C

3. Which suture material is classified as synthetic absorbable braided?
A) Black silk
B) Nylon (Ethilon)
C) Polyglactin 910 (Vicryl)
D) Stainless steel
E) Plain catgut
Answer: C

4. During an acute anaphylactic emergency in the dental clinic, what is the first-line drug of choice and route?
A) Hydrocortisone IV 100mg
B) Chlorpheniramine IM 10mg
C) Epinephrine 1:1000 IM (0.3-0.5 mg)
D) Salbutamol inhaler
E) Diazepam IV 5mg
Answer: C

5. What is the maximum recommended dose of Lidocaine 2% with epinephrine 1:100,000 for a healthy 70 kg adult?
A) 100 mg
B) 200 mg
C) 300 mg
D) 500 mg
E) 750 mg
Answer: D`;
    parseAndRenderMcqPreview();
  }
  window.insertSampleMcqText = insertSampleMcqText;

  function parseMcqQuestionsAlgorithm(rawText) {
    if (!rawText || !rawText.trim()) return [];

    const letterToIdx = {
      'a': 0, 'أ': 0, 'ا': 0, '1': 0,
      'b': 1, 'ب': 1, '2': 1,
      'c': 2, 'ج': 2, 'ت': 2, '3': 2,
      'd': 3, 'د': 3, 'ث': 3, '4': 3,
      'e': 4, 'ه': 4, 'هـ': 4, '5': 4
    };

    const lines = rawText.replace(/\r/g, '').split('\n').map(l => l.trim()).filter(Boolean);

    const answerKeyMap = {};
    const sequentialAnswerKey = [];
    const filteredLines = [];
    let inAnswerKeySection = false;
    const inlineAnswerKeySplitRegex = /(?:مفتاح\s*الإجابات(?:\s*الصحيحة|\s*النموذجية)?|الإجابات\s*(?:الصحيحة|النموذجية)|Correct\s*Answers?|Answer\s*Key|Answers?)\s*(?:\([^)]*\))?\s*[:：]/i;

    const parseAnswerKeyChunk = (chunkText) => {
      if (!chunkText) return;
      // 1. Check numbered format: 1. C, 2-B, 3: A
      const numberedMatches = [...chunkText.matchAll(/(\d+)\s*[-.):\s]\s*\(?([a-eA-Eأبجده]|هـ)\)?/g)];
      if (numberedMatches.length > 0) {
        numberedMatches.forEach(m => {
          const qNum = parseInt(m[1], 10);
          const ch = m[2].toLowerCase();
          if (letterToIdx[ch] !== undefined) answerKeyMap[qNum] = letterToIdx[ch];
        });
        return;
      }
      // 2. Unnumbered format like: "C (Upper straight forceps No. 1) B (Wedge) C (No. 18R) ..."
      // Remove parenthesized explanations so inner words/numbers don't interfere
      const strippedParens = chunkText.replace(/\([^)]*\)/g, ' ');
      const letterTokens = [...strippedParens.matchAll(/(?:^|[\s,;،\-|])([A-Ea-eأبجده]|هـ)(?=$|[\s,;،\-|.])/g)];
      letterTokens.forEach(m => {
        const ch = m[1].toLowerCase();
        if (letterToIdx[ch] !== undefined) {
          sequentialAnswerKey.push(letterToIdx[ch]);
        }
      });
    };

    for (const line of lines) {
      if (inAnswerKeySection) {
        parseAnswerKeyChunk(line);
        continue;
      }
      if (/^(answer\s*key|answers|key|مفتاح\s*الإجابات(?:\s*الصحيحة|\s*النموذجية)?|الإجابات\s*(?:الصحيحة|النموذجية))\s*(?:\([^)]*\))?\s*[:：]?$/i.test(line)) {
        inAnswerKeySection = true;
        continue;
      }
      const splitMatch = line.match(inlineAnswerKeySplitRegex);
      if (splitMatch && typeof splitMatch.index === 'number') {
        const beforePart = line.slice(0, splitMatch.index).trim();
        const afterPart = line.slice(splitMatch.index + splitMatch[0].length).trim();
        if (beforePart) filteredLines.push(beforePart);
        parseAnswerKeyChunk(afterPart);
        inAnswerKeySection = true;
        continue;
      }
      filteredLines.push(line);
    }

    const questionStartRegex = /^(?:(?:Q(?:uestion)?|س(?:ؤال)?)\s*#?\s*\d+\s*[:.)\-]|(\d+)\s*[.):\-](?!\d))\s*(.*)$/i;
    const optionRegex = /^(?:\(?([A-Ea-e]|[أبجده]|هـ)\)?\s*[.):\-ـ]+)\s*(.+)$/;
    const answerLineRegex = /^(?:Answer|Ans|Correct(?:\s*Answer)?|Key|الإجابة(?:\s*الصحيحة)?|الجواب(?:\s*الصحيح)?)\s*[:：\-]?\s*\(?([A-Ea-e]|[أبجده]|هـ|[1-5])\)?\.?/i;

    const questions = [];
    let currentQ = null;

    const pushCurrent = () => {
      if (!currentQ) return;
      if (currentQ.text && currentQ.options.length >= 2) {
        while (currentQ.options.length < 5) {
          currentQ.options.push('');
        }
        if (currentQ.options.length > 5) {
          currentQ.options = currentQ.options.slice(0, 5);
        }
        const qIdx = questions.length;
        if (currentQ.correctIndex === -1 && currentQ.qNumber && answerKeyMap[currentQ.qNumber] !== undefined) {
          currentQ.correctIndex = answerKeyMap[currentQ.qNumber];
        }
        if (currentQ.correctIndex === -1 && sequentialAnswerKey[qIdx] !== undefined) {
          currentQ.correctIndex = sequentialAnswerKey[qIdx];
        }
        if (currentQ.correctIndex < 0 || currentQ.correctIndex >= 5) {
          currentQ.correctIndex = 0;
        }
        questions.push({
          id: 'q_' + (questions.length + 1) + '_' + Date.now(),
          text: currentQ.text.trim(),
          options: currentQ.options,
          correctIndex: currentQ.correctIndex
        });
      }
    };

    for (const line of filteredLines) {
      const ansMatch = line.match(answerLineRegex);
      if (ansMatch && currentQ) {
        const ch = ansMatch[1].toLowerCase();
        if (letterToIdx[ch] !== undefined) {
          currentQ.correctIndex = letterToIdx[ch];
        }
        continue;
      }

      const optMatch = line.match(optionRegex);
      if (optMatch && currentQ) {
        const optLetter = optMatch[1].toLowerCase();
        let optText = optMatch[2].trim();
        let isMarkedCorrect = false;

        if (/(\*\s*$|\(correct\)|\[correct\]|\(صح\)|✓|✔)/i.test(optText) || /^\*/.test(optText)) {
          isMarkedCorrect = true;
          optText = optText.replace(/^\*+|\*+$|\(correct\)|\[correct\]|\(صح\)|✓|✔/gi, '').trim();
        }

        const slotIdx = letterToIdx[optLetter];
        if (slotIdx !== undefined && slotIdx < 5) {
          while (currentQ.options.length <= slotIdx) currentQ.options.push('');
          currentQ.options[slotIdx] = optText;
          if (isMarkedCorrect) currentQ.correctIndex = slotIdx;
        } else {
          currentQ.options.push(optText);
          if (isMarkedCorrect) currentQ.correctIndex = currentQ.options.length - 1;
        }
        continue;
      }

      const qMatch = line.match(questionStartRegex);
      if (qMatch) {
        pushCurrent();
        const numMatch = line.match(/\d+/);
        const qNum = numMatch ? parseInt(numMatch[0], 10) : (questions.length + 1);
        const qText = line.replace(/^(?:(?:Q(?:uestion)?|س(?:ؤال)?)\s*#?\s*\d+\s*[:.)\-]|\d+\s*[.):\-])\s*/i, '').trim();
        currentQ = {
          qNumber: qNum,
          text: qText,
          options: [],
          correctIndex: -1
        };
        continue;
      }

      if (currentQ) {
        if (currentQ.options.length === 0) {
          currentQ.text += (currentQ.text ? ' ' : '') + line;
        } else {
          const lastIdx = currentQ.options.length - 1;
          currentQ.options[lastIdx] += ' ' + line;
        }
      }
    }

    pushCurrent();
    return questions;
  }
  window.parseMcqQuestionsAlgorithm = parseMcqQuestionsAlgorithm;

  function parseAndRenderMcqPreview() {
    const rawText = document.getElementById('mcq-raw-text')?.value || '';
    const parsed = parseMcqQuestionsAlgorithm(rawText);
    mcqState.parsedQuestions = parsed;
    renderParsedQuestionsList();
    updateActivateButtonVisibility();
  }
  window.parseAndRenderMcqPreview = parseAndRenderMcqPreview;

  function renderParsedQuestionsList() {
    const container = document.getElementById('mcq-parsed-preview-list');
    const summaryBar = document.getElementById('mcq-parsed-summary-bar');
    if (!container) return;

    const list = mcqState.parsedQuestions || [];
    const letters = ['A', 'B', 'C', 'D', 'E'];

    if (summaryBar) {
      const targetCount = mcqState.draftMeta?.totalQuestions || 0;
      const isMatch = targetCount > 0 && list.length === targetCount;
      summaryBar.classList.remove('hidden');
      summaryBar.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border ${isMatch ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-amber-50 border-amber-200 text-amber-900'} text-xs font-bold">
          <span>📋 الأسئلة المستخرجة للمراجعة: <strong class="font-latin text-sm">${list.length}</strong> ${targetCount ? `(المطلوب في التفاصيل: <strong class="font-latin">${targetCount}</strong>)` : ''}</span>
          <div class="flex items-center gap-2">
            ${(!isMatch && list.length > 0 && mcqState.draftMeta) ? `<button type="button" onclick="syncMetaQuestionsCountToParsed()" class="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-[11px] font-bold cursor-pointer">ضبط العدد لـ (${list.length}) سؤال 🔄</button>` : ''}
            <button type="button" onclick="addEmptyParsedQuestion()" class="px-2.5 py-1 bg-teal-700 hover:bg-teal-800 text-white rounded-lg text-[11px] font-bold cursor-pointer">+ إضافة سؤال يدوياً</button>
          </div>
        </div>
      `;
    }

    if (list.length === 0) {
      container.innerHTML = `<div class="text-center p-6 bg-slate-50 border border-dashed border-slate-300 rounded-2xl text-xs text-slate-500 font-semibold">لم يتم استخراج أسئلة بعد. قم برفع ملف PDF أو الصق نص الأسئلة ثم اضغط "تحليل واستخراج الأسئلة تلقائياً".</div>`;
      return;
    }

    container.innerHTML = list.map((q, qIdx) => `
      <div class="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3">
        <div class="flex items-start justify-between gap-2">
          <div class="flex-1">
            <label class="text-[11px] font-black text-teal-800 block mb-1">السؤال رقم (${qIdx + 1})</label>
            <input type="text" value="${escapeHtml(q.text)}" onchange="updateParsedQuestionText(${qIdx}, this.value)" class="w-full p-2 bg-slate-50 border border-slate-200 focus:border-teal-600 rounded-xl text-xs sm:text-sm font-bold text-slate-900">
          </div>
          <button type="button" onclick="deleteParsedQuestion(${qIdx})" class="px-2 py-1 text-rose-600 hover:bg-rose-50 rounded-lg text-xs font-bold cursor-pointer" title="حذف السؤال">🗑️</button>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          ${letters.map((ltr, oIdx) => {
            const isCorrect = q.correctIndex === oIdx;
            const optVal = (q.options && q.options[oIdx]) ? q.options[oIdx] : '';
            return `
              <div class="flex items-center gap-2 p-2 rounded-xl border ${isCorrect ? 'bg-emerald-50 border-emerald-400 ring-1 ring-emerald-400/40' : 'bg-slate-50 border-slate-200'}">
                <input type="radio" name="parsed-correct-${qIdx}" ${isCorrect ? 'checked' : ''} onchange="setParsedCorrectOption(${qIdx}, ${oIdx})" title="تحديد كإجابة صحيحة" class="w-4 h-4 accent-emerald-600 cursor-pointer shrink-0">
                <span class="w-6 h-6 rounded-lg ${isCorrect ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-700'} font-latin font-black text-xs flex items-center justify-center shrink-0">${ltr}</span>
                <input type="text" value="${escapeHtml(optVal)}" placeholder="الخيار ${ltr}..." onchange="updateParsedOptionText(${qIdx}, ${oIdx}, this.value)" class="flex-1 bg-transparent text-xs font-semibold text-slate-800 focus:outline-none">
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `).join('');
  }

  window.syncMetaQuestionsCountToParsed = function () {
    const count = mcqState.parsedQuestions.length;
    if (!count) return;
    const numEl = document.getElementById('mcq-meta-num-questions');
    if (numEl) numEl.value = count;
    const calc = recalculateMcqScores();
    if (mcqState.draftMeta && calc) {
      mcqState.draftMeta.totalQuestions = calc.numQuestions;
      mcqState.draftMeta.pointsPerQuestion = calc.pointsPerQuestion;
      mcqState.draftMeta.totalScore = calc.totalScore;
      confirmMcqMetadataStep();
    }
    renderParsedQuestionsList();
  };

  window.addEmptyParsedQuestion = function () {
    mcqState.parsedQuestions.push({
      id: 'q_' + Date.now(),
      text: 'سؤال جديد...',
      options: ['الخيار A', 'الخيار B', 'الخيار C', 'الخيار D', 'الخيار E'],
      correctIndex: 0
    });
    renderParsedQuestionsList();
    updateActivateButtonVisibility();
  };

  window.updateParsedQuestionText = function (qIdx, val) {
    if (mcqState.parsedQuestions[qIdx]) mcqState.parsedQuestions[qIdx].text = val;
  };
  window.updateParsedOptionText = function (qIdx, oIdx, val) {
    if (mcqState.parsedQuestions[qIdx]) mcqState.parsedQuestions[qIdx].options[oIdx] = val;
  };
  window.setParsedCorrectOption = function (qIdx, oIdx) {
    if (mcqState.parsedQuestions[qIdx]) {
      mcqState.parsedQuestions[qIdx].correctIndex = oIdx;
      renderParsedQuestionsList();
    }
  };
  window.deleteParsedQuestion = function (qIdx) {
    mcqState.parsedQuestions.splice(qIdx, 1);
    renderParsedQuestionsList();
    updateActivateButtonVisibility();
  };

  function updateActivateButtonVisibility() {
    const activateWrap = document.getElementById('mcq-activate-wrapper');
    const activateBtn = document.getElementById('btn-activate-mcq-exam');
    const ready = !!(mcqState.draftMeta && mcqState.parsedQuestions && mcqState.parsedQuestions.length > 0);
    if (activateWrap) activateWrap.classList.toggle('hidden', !ready);
    if (activateBtn) activateBtn.disabled = !ready;
  }

  // ============================================================================
  // QUESTION BANK & PREVIOUS EXAMS ARCHIVE MANAGER
  // ============================================================================
  let selectedBankQuestionsMap = new Map();

  function openPreviousExamsQuestionBankModal() {
    const sess = getSession();
    if (!sess) return;
    const listEl = document.getElementById('previous-exams-bank-list');
    const modal = document.getElementById('modal-previous-exams-bank');
    if (!listEl || !modal) return;

    selectedBankQuestionsMap.clear();
    updateBankImportButtonState();

    const exams = (mcqState.exams || []).filter(e => 
      e.questions && e.questions.length > 0 &&
      (e.instructorId === sess.id || e.collegeId === sess.collegeId)
    );

    if (exams.length === 0) {
      listEl.innerHTML = `
        <div class="text-center p-8 text-slate-400 text-xs font-semibold">
          لا توجد امتحانات سابقة محفوظة في النظام بعد. عند تفعيل أي امتحان تُحفظ أسئلته في الأرشيف تلقائياً.
        </div>
      `;
    } else {
      listEl.innerHTML = exams.map((exam, eIdx) => {
        const createdDate = exam.createdAt ? new Date(exam.createdAt).toLocaleDateString('ar-IQ', {
          year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
        }) : 'تاريخ سابق';

        return `
          <div class="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 hover:border-indigo-300 transition-all space-y-2.5">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h4 class="font-black text-slate-900 text-xs sm:text-sm flex items-center gap-1.5">
                  <span>${escapeHtml(exam.subject)}</span>
                  <span class="px-2 py-0.5 rounded-md bg-indigo-100 text-indigo-900 text-[10px] font-bold">${escapeHtml(exam.examType || 'امتحان')}</span>
                </h4>
                <div class="text-[11px] text-slate-500 font-semibold mt-0.5 flex items-center gap-2">
                  <span>📅 ${createdDate}</span>
                  <span>•</span>
                  <span>المرحلة: ${exam.stage || 'عام'}</span>
                  <span>•</span>
                  <span class="font-latin font-bold text-indigo-700">${exam.questions.length} أسئلة</span>
                </div>
              </div>
              <div class="flex items-center gap-1.5 shrink-0">
                <button type="button" onclick="importAllQuestionsFromExam(${eIdx})" class="px-3 py-1.5 bg-indigo-700 hover:bg-indigo-800 text-white rounded-xl text-xs font-bold shadow-xs cursor-pointer">
                  استيراد الكل (${exam.questions.length})
                </button>
                <button type="button" onclick="toggleExamQuestionsAccordion(${eIdx})" class="px-2.5 py-1.5 bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 rounded-xl text-xs font-bold cursor-pointer">
                  عرض الأسئلة ▾
                </button>
              </div>
            </div>

            <!-- Questions Checklist Accordion -->
            <div id="bank-exam-questions-${eIdx}" class="hidden pt-2 border-t border-slate-200/80 space-y-1.5 max-h-56 overflow-y-auto custom-scrollbar">
              ${exam.questions.map((q, qIdx) => `
                <label class="flex items-start gap-2 p-2 rounded-lg bg-white border border-slate-200 hover:bg-indigo-50/50 cursor-pointer text-xs">
                  <input type="checkbox" onchange="toggleBankQuestionSelection(${eIdx}, ${qIdx}, this.checked)" class="w-4 h-4 mt-0.5 accent-indigo-700 shrink-0">
                  <div class="flex-1 leading-relaxed">
                    <strong class="text-slate-800 block">${qIdx + 1}. ${escapeHtml(q.text)}</strong>
                    <span class="text-[10px] text-slate-500 block">الإجابة: ${escapeHtml(q.options?.[q.correctIndex] || 'الخيار ' + (q.correctIndex + 1))}</span>
                  </div>
                </label>
              `).join('')}
            </div>
          </div>
        `;
      }).join('');
    }

    modal.classList.remove('hidden');
    if (window.lucide) window.lucide.createIcons();
  }
  window.openPreviousExamsQuestionBankModal = openPreviousExamsQuestionBankModal;

  function closePreviousExamsQuestionBankModal() {
    const modal = document.getElementById('modal-previous-exams-bank');
    if (modal) modal.classList.add('hidden');
  }
  window.closePreviousExamsQuestionBankModal = closePreviousExamsQuestionBankModal;

  function toggleExamQuestionsAccordion(eIdx) {
    const box = document.getElementById(`bank-exam-questions-${eIdx}`);
    if (box) box.classList.toggle('hidden');
  }
  window.toggleExamQuestionsAccordion = toggleExamQuestionsAccordion;

  function toggleBankQuestionSelection(eIdx, qIdx, isChecked) {
    const sess = getSession();
    const exams = (mcqState.exams || []).filter(e => 
      e.questions && e.questions.length > 0 &&
      (e.instructorId === sess?.id || e.collegeId === sess?.collegeId)
    );
    const q = exams[eIdx]?.questions?.[qIdx];
    if (!q) return;

    const key = `${eIdx}_${qIdx}`;
    if (isChecked) {
      selectedBankQuestionsMap.set(key, q);
    } else {
      selectedBankQuestionsMap.delete(key);
    }
    updateBankImportButtonState();
  }
  window.toggleBankQuestionSelection = toggleBankQuestionSelection;

  function updateBankImportButtonState() {
    const btn = document.getElementById('btn-import-bank-questions');
    const summary = document.getElementById('bank-selected-summary');
    const count = selectedBankQuestionsMap.size;
    if (btn) btn.disabled = count === 0;
    if (summary) summary.textContent = count > 0 ? `تم تحديد ${count} أسئلة` : '';
  }

  function importAllQuestionsFromExam(eIdx) {
    const sess = getSession();
    const exams = (mcqState.exams || []).filter(e => 
      e.questions && e.questions.length > 0 &&
      (e.instructorId === sess?.id || e.collegeId === sess?.collegeId)
    );
    const targetExam = exams[eIdx];
    if (!targetExam) return;

    const cloned = targetExam.questions.map((q, idx) => ({
      id: 'q_' + (idx + 1) + '_' + Date.now(),
      text: q.text,
      options: [...(q.options || [])],
      correctIndex: q.correctIndex
    }));

    mcqState.parsedQuestions = cloned;
    renderParsedQuestionsList();
    syncMetaQuestionsCountToParsed();
    updateActivateButtonVisibility();
    closePreviousExamsQuestionBankModal();
  }
  window.importAllQuestionsFromExam = importAllQuestionsFromExam;

  function confirmImportSelectedBankQuestions() {
    if (selectedBankQuestionsMap.size === 0) return;

    const selectedList = Array.from(selectedBankQuestionsMap.values());
    const cloned = selectedList.map((q, idx) => ({
      id: 'q_' + (idx + 1) + '_' + Date.now(),
      text: q.text,
      options: [...(q.options || [])],
      correctIndex: q.correctIndex
    }));

    mcqState.parsedQuestions = (mcqState.parsedQuestions || []).concat(cloned);
    renderParsedQuestionsList();
    syncMetaQuestionsCountToParsed();
    updateActivateButtonVisibility();
    closePreviousExamsQuestionBankModal();
  }
  window.confirmImportSelectedBankQuestions = confirmImportSelectedBankQuestions;

  // ============================================================================
  // 4. REAL-TIME EXAM ACTIVATION & LIVE PROCTORING MONITOR (INSTRUCTOR)
  // ============================================================================
  async function activateAndBroadcastExam() {
    const sess = getSession();
    if (!sess || sess.role !== 'INSTRUCTOR') {
      return alert('⚠️ هذه الصلاحية خاصة بالتدريسي فقط.');
    }
    if (!mcqState.draftMeta || mcqState.parsedQuestions.length === 0) {
      return alert('⚠️ يرجى إكمال تفاصيل الامتحان واستخراج الأسئلة أولاً.');
    }

    const meta = mcqState.draftMeta;
    const finalQuestions = mcqState.parsedQuestions.map((q, idx) => ({
      id: q.id || `q_${idx + 1}`,
      text: q.text,
      options: q.options.map(o => o || '-'),
      correctIndex: q.correctIndex
    }));

    const actualCount = finalQuestions.length;
    let pointsPerQ = meta.pointsPerQuestion;
    let totalScore = meta.totalScore;
    if (meta.scoringMode === 'per_question') {
      totalScore = Number((actualCount * pointsPerQ).toFixed(2));
    } else {
      pointsPerQ = Number((totalScore / actualCount).toFixed(3));
    }

    const nowIso = new Date().toISOString();
    const durationMinutes = meta.durationMinutes || 30;
    const endsAt = new Date(Date.now() + durationMinutes * 60000).toISOString();

    const newExam = {
      id: 'exam_' + Date.now(),
      collegeId: sess.collegeId,
      collegeName: sess.collegeName || 'كلية طب الأسنان',
      instructorId: sess.id,
      instructorName: sess.name,
      examType: meta.examType,
      subject: meta.subject,
      stage: meta.stage,
      group: meta.group,
      durationMinutes: durationMinutes,
      endsAt: endsAt,
      allowedStudentIds: Array.isArray(meta.allowedStudentIds) ? meta.allowedStudentIds : [],
      allowedStudentUsernames: Array.isArray(meta.allowedStudentUsernames) ? meta.allowedStudentUsernames : [],
      allowedStudentNames: Array.isArray(meta.allowedStudentNames) ? meta.allowedStudentNames : [],
      totalQuestions: actualCount,
      pointsPerQuestion: pointsPerQ,
      totalScore: totalScore,
      questions: finalQuestions,
      status: 'ACTIVE',
      activatedAt: nowIso,
      createdAt: nowIso,
      updatedAt: nowIso
    };

    mcqState.exams.unshift(newExam);
    saveLocalMcqData();
    broadcastRealtimeEvent('EXAM_ACTIVATED', newExam);

    // Hide the broadcast button + whole builder IMMEDIATELY (also blocks a double-click from publishing twice)
    const btn = document.getElementById('btn-activate-mcq-exam');
    if (btn) btn.disabled = true;
    document.getElementById('mcq-activate-wrapper')?.classList.add('hidden');
    document.getElementById('mcq-step1-card')?.classList.add('hidden');
    document.getElementById('mcq-step2-parser-section')?.classList.add('hidden');
    showMcqBroadcastResult(newExam, true);

    // Clear the draft now so a second click hits the "complete details first" guard
    mcqState.parsedQuestions = [];
    mcqState.draftMeta = null;

    await cloudPushItem('exams', newExam);

    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<i data-lucide="send" class="w-4 h-4"></i><span>تفعيل الامتحان وبثه للطلبة</span>';
      if (window.lucide) window.lucide.createIcons();
    }
    showMcqBroadcastResult(newExam, false);

    // Reset the builder fields
    mcqState.parsedQuestions = [];
    mcqState.draftMeta = null;
    const rawTextEl = document.getElementById('mcq-raw-text');
    const previewListEl = document.getElementById('mcq-parsed-preview-list');
    const summaryBarEl = document.getElementById('mcq-parsed-summary-bar');
    const activateWrapEl = document.getElementById('mcq-activate-wrapper');
    const step2SectionEl = document.getElementById('mcq-step2-parser-section');
    const pdfUploadEl = document.getElementById('mcq-pdf-upload');
    if (rawTextEl) rawTextEl.value = '';
    if (previewListEl) previewListEl.innerHTML = '';
    if (summaryBarEl) { summaryBarEl.innerHTML = ''; summaryBarEl.classList.add('hidden'); }
    if (activateWrapEl) activateWrapEl.classList.add('hidden');
    if (step2SectionEl) step2SectionEl.classList.add('hidden');
    if (pdfUploadEl) pdfUploadEl.value = '';

    renderInstructorLiveMonitor();
    renderInstructorGradingPanel();
    renderInstructorExamHistory();

    document.getElementById('mcq-broadcast-result')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  window.activateAndBroadcastExam = activateAndBroadcastExam;

  // ============================================================================
  // AUTO-CLOSE: an exam ends exactly when its time is up (for everyone)
  // ============================================================================
  const examExpirySeen = new Set();
  const examExpiryInFlight = new Set();

  function isExamTimeExpired(exam) {
    if (!exam || !exam.endsAt) return false;
    const t = new Date(exam.endsAt).getTime();
    return Number.isFinite(t) && Date.now() >= t;
  }

  async function sweepExpiredExams() {
    const sess = getSession();
    let needsRefresh = false;
    for (const exam of mcqState.exams) {
      if (exam.status !== 'ACTIVE' || !isExamTimeExpired(exam)) continue;
      if (!examExpirySeen.has(exam.id)) { examExpirySeen.add(exam.id); needsRefresh = true; }

      const isOwner = sess && sess.role === 'INSTRUCTOR' && exam.collegeId === sess.collegeId && exam.instructorId === sess.id;
      if (!isOwner || examExpiryInFlight.has(exam.id)) continue;

      examExpiryInFlight.add(exam.id);
      exam.status = 'COMPLETED';
      exam.autoClosed = true;
      exam.closedAt = exam.endsAt;
      exam.updatedAt = new Date().toISOString();
      saveLocalMcqData();
      broadcastRealtimeEvent('EXAM_CLOSED', exam);
      try { await cloudPushItem('exams', exam); } catch (e) {}
      examExpiryInFlight.delete(exam.id);
      needsRefresh = true;
    }
    if (needsRefresh) refreshMcqUiForCurrentRole();
  }

  async function closeActiveExam(examId) {
    const exam = mcqState.exams.find(e => e.id === examId);
    if (!exam) return;
    if (!confirm(`هل تريد إنهاء وإغلاق امتحان (${exam.subject}) لجميع الطلاب وأرشفته في السجل؟`)) return;

    exam.status = 'COMPLETED';
    exam.closedAt = new Date().toISOString();
    exam.updatedAt = exam.closedAt;

    saveLocalMcqData();
    broadcastRealtimeEvent('EXAM_CLOSED', exam);
    await cloudPushItem('exams', exam);

    renderInstructorLiveMonitor();
    renderInstructorExamHistory();
  }
  window.closeActiveExam = closeActiveExam;

  function getTargetStudentsRosterForExam(exam) {
    let allStudents = [];
    try {
      if (typeof window.readErpDb === 'function') {
        allStudents = window.readErpDb().students || [];
      } else {
        const raw = safeStore.getItem('cosmo_dental_college_erp_v3');
        if (raw) allStudents = (JSON.parse(raw).students) || [];
      }
    } catch (e) {}

    const collegeStudents = allStudents.filter(s => !exam.collegeId || s.collegeId === exam.collegeId);
    const hasIdFilter = Array.isArray(exam.allowedStudentIds) && exam.allowedStudentIds.length > 0;
    const hasUserFilter = Array.isArray(exam.allowedStudentUsernames) && exam.allowedStudentUsernames.length > 0;

    if (hasIdFilter || hasUserFilter) {
      const lowerUsers = (exam.allowedStudentUsernames || []).map(u => String(u).toLowerCase());
      return collegeStudents.filter(s =>
        (hasIdFilter && exam.allowedStudentIds.includes(s.id)) ||
        (hasUserFilter && s.username && lowerUsers.includes(String(s.username).toLowerCase()))
      );
    }

    const exStage = (exam.stage || 'ALL').trim().toLowerCase();
    const exGroup = (exam.group || 'ALL').trim().toLowerCase();
    return collegeStudents.filter(s => {
      const st = (s.stage || '').trim().toLowerCase();
      const gr = (s.group || '').trim().toLowerCase();
      const stageOk = exStage === 'all' || !exStage || st === exStage;
      const groupOk = exGroup === 'all' || !exGroup || gr === exGroup;
      return stageOk && groupOk;
    });
  }

  function renderInstructorLiveMonitor() {
    const sess = getSession();
    const container = document.getElementById('mcq-live-monitor-container');
    if (!container || !sess || sess.role !== 'INSTRUCTOR') return;

    const activeExams = mcqState.exams.filter(e =>
      e.collegeId === sess.collegeId &&
      e.instructorId === sess.id &&
      e.status === 'ACTIVE' &&
      !isExamTimeExpired(e)
    );

    if (activeExams.length === 0) {
      container.innerHTML = `
        <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-500 font-semibold text-center">
          📡 لا يوجد امتحان قيد البث المباشر حالياً. عند تفعيل أي امتحان ستظهر هنا لوحة المراقبة الحية (الحضور والغياب، حالات الخروج بالثواني، والدرجات الحية والتصحيح).
        </div>
      `;
      return;
    }

    container.innerHTML = activeExams.map(exam => {
      const examSubs = mcqState.submissions.filter(s => s.examId === exam.id);
      const examAllAlerts = mcqState.alerts.filter(a => a.examId === exam.id);
      const presenceMap = new Map();
      const exitLogs = [];

      examAllAlerts.forEach(a => {
        if (a.alertType === 'PRESENCE' && a.studentId) {
          const prev = presenceMap.get(a.studentId);
          if (!prev || new Date(a.updatedAt || a.createdAt || 0) >= new Date(prev.updatedAt || prev.createdAt || 0)) {
            presenceMap.set(a.studentId, a);
          }
        } else {
          exitLogs.push(a);
        }
      });

      const subByStudentId = new Map();
      examSubs.forEach(s => {
        if (s.studentId) subByStudentId.set(s.studentId, s);
      });

      const targetRoster = getTargetStudentsRosterForExam(exam);
      const presentNotSubmitted = [];
      const absentStudents = [];

      targetRoster.forEach(st => {
        const sub = subByStudentId.get(st.id);
        const pres = presenceMap.get(st.id);
        if (!sub && pres) {
          presentNotSubmitted.push({ student: st, pres });
        } else if (!sub && !pres) {
          absentStudents.push(st);
        }
      });

      // Also include any live student not matched in local roster cache
      presenceMap.forEach((pres, stId) => {
        if (!subByStudentId.has(stId) && !presentNotSubmitted.some(x => x.student.id === stId)) {
          presentNotSubmitted.push({
            student: { id: stId, name: pres.studentName || 'طالب', username: pres.username || '', stage: pres.stage || '', group: pres.group || '' },
            pres
          });
        }
      });

      // Build unified live Exit & Violation Monitor rows (students who left / returned within 5s / locked >5s)
      const leaverStudents = [];
      presenceMap.forEach((pres, stId) => {
        const hasExit = (pres.totalExits && pres.totalExits > 0) ||
          pres.liveState === 'LEFT_SCREEN' ||
          pres.liveState === 'RETURNED_IN_TIME' ||
          pres.liveState === 'LOCKED_VIOLATION';
        if (hasExit) {
          leaverStudents.push({ pres, sub: subByStudentId.get(stId) || null });
        }
      });
      // Include submitted students with exit violations who may not have presence doc
      examSubs.forEach(s => {
        const hadExit = (s.exitEvents && s.exitEvents.length > 0) ||
          s.terminationReason === 'CHEATING_TERMINATED' ||
          s.terminationReason === 'CHEATING_LOCKED_NFC_VERIFIED';
        if (hadExit && !leaverStudents.some(x => (x.pres && x.pres.studentId === s.studentId) || (x.sub && x.sub.studentId === s.studentId))) {
          leaverStudents.push({ pres: null, sub: s });
        }
      });

      const pendingReviewCount = examSubs.filter(s => s.gradingStatus === 'PENDING_REVIEW').length;
      const isolatedUsernames = Array.isArray(exam.allowedStudentUsernames) && exam.allowedStudentUsernames.length > 0
        ? exam.allowedStudentUsernames.map(u => `@${u}`).join(' ، ')
        : 'جميع طلاب المرحلة والكروب المحددين';

      return `
        <div class="rounded-2xl border-2 border-emerald-500 bg-gradient-to-br from-emerald-50/70 via-white to-teal-50/40 p-4 sm:p-5 space-y-4 shadow-lg shadow-emerald-600/10">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-emerald-200/70 pb-3">
            <div class="flex items-center gap-2.5">
              <span class="w-3 h-3 rounded-full bg-emerald-500 animate-ping"></span>
              <div>
                <h4 class="text-sm sm:text-base font-black text-emerald-950">بث مباشر مفعّل: ${escapeHtml(exam.subject)} (${escapeHtml(exam.examType)})</h4>
                <p class="text-xs font-bold text-teal-800">المستهدفون: المرحلة ${escapeHtml(exam.stage)} • جروب ${escapeHtml(exam.group)} • ${exam.totalQuestions} سؤال • الدرجة الكلية: ${exam.totalScore}</p>
                <p class="text-[11px] font-bold text-slate-600 mt-0.5">🔒 المشمولون بالامتحان: <span class="font-latin text-teal-900" dir="ltr">${escapeHtml(isolatedUsernames)}</span></p>
              </div>
            </div>
            <div class="flex flex-wrap items-center gap-2 shrink-0">
              ${pendingReviewCount > 0 ? `
                <button type="button" onclick="switchInstructorTab('grading')" class="px-3.5 py-2 bg-gradient-to-l from-sky-600 to-emerald-600 hover:from-sky-700 hover:to-emerald-700 text-white rounded-xl font-black text-xs shadow-sm cursor-pointer">
                  ✏️ تصحيح الأسئلة (${pendingReviewCount} بانتظار التصحيح)
                </button>
              ` : ''}
              <button type="button" onclick="closeActiveExam('${exam.id}')" class="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-black text-xs shadow-sm cursor-pointer">
                ⏹️ إنهاء وإغلاق الامتحان
              </button>
            </div>
          </div>

          <!-- 4 Live KPI Cards -->
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
            <div class="bg-white p-3 rounded-xl border border-emerald-200">
              <span class="text-[11px] font-bold text-emerald-700 block">الحاضرون الآن بالامتحان</span>
              <span class="text-lg font-black text-emerald-800 font-latin">${presentNotSubmitted.length}</span>
            </div>
            <div class="bg-white p-3 rounded-xl border border-amber-200">
              <span class="text-[11px] font-bold text-amber-700 block">الغائبون (المو حاضرين)</span>
              <span class="text-lg font-black text-amber-800 font-latin">${absentStudents.length}</span>
            </div>
            <div class="bg-white p-3 rounded-xl border border-teal-200">
              <span class="text-[11px] font-bold text-teal-700 block">المسلّمون (بانتظار التصحيح)</span>
              <span class="text-lg font-black text-teal-900 font-latin">${examSubs.length} <span class="text-xs text-amber-600">(${pendingReviewCount})</span></span>
            </div>
            <div class="bg-white p-3 rounded-xl border ${leaverStudents.length > 0 ? 'border-rose-400 bg-rose-50' : 'border-slate-200'}">
              <span class="text-[11px] font-bold ${leaverStudents.length > 0 ? 'text-rose-700' : 'text-slate-500'} block">حالات الخروج والغش (5ث)</span>
              <span class="text-lg font-black ${leaverStudents.length > 0 ? 'text-rose-700' : 'text-slate-700'} font-latin">${leaverStudents.length}</span>
            </div>
          </div>

          <!-- SECTION 1: LIVE EXIT & 5-SECOND ANTI-CHEAT MONITOR -->
          <div class="space-y-2">
            <h5 class="text-xs font-black text-rose-800 flex items-center gap-1.5">
              <span>🚨 مراقبة الخروج المباشر (تطبق على جميع الأجهزة — مهلة 5 ثوانٍ)</span>
            </h5>
            ${leaverStudents.length === 0 ? `
              <div class="p-3 rounded-xl bg-white/90 border border-slate-200 text-xs text-slate-500 font-semibold">
                ✅ جميع الطلبة داخل شاشة الامتحان الكاملة — لم تُرصد أي محاولة خروج حتى الآن.
              </div>
            ` : `
              <div class="overflow-x-auto rounded-xl border border-rose-200 bg-white">
                <table class="w-full text-right text-xs">
                  <thead class="bg-rose-50 text-rose-900 font-black border-b border-rose-200">
                    <tr>
                      <th class="p-2.5">اسم الطالب</th>
                      <th class="p-2.5 text-center">مدة الخروج</th>
                      <th class="p-2.5 text-center">الحالة اللحظية</th>
                      <th class="p-2.5 text-center">المجاب حالياً</th>
                      <th class="p-2.5 text-center">الدرجة الحالية</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-rose-100">
                    ${leaverStudents.map(({ pres, sub }) => {
                      const name = pres?.studentName || sub?.studentName || 'طالب';
                      const group = pres?.group || sub?.group || '';
                      const state = sub ? 'SUBMITTED_AFTER_EXIT' : (pres?.liveState || 'LEFT_SCREEN');
                      const exitSec = Number(pres?.lastExitSeconds ?? sub?.exitDurationSeconds ?? 0).toFixed(1);
                      const exitsCount = pres?.totalExits || (sub?.exitEvents?.length) || 1;
                      const ansCount = sub ? (sub.answeredCount ?? Object.keys(sub.answers || {}).length) : (pres?.answeredCount || 0);
                      const curScore = sub ? sub.earnedScore : (pres?.currentAutoScore ?? 0);

                      let badgeHtml = '';
                      if (state === 'LEFT_SCREEN') {
                        badgeHtml = '<span class="px-2 py-0.5 rounded-full bg-rose-600 text-white text-[10px] font-black animate-pulse">🔴 خارج الشاشة الآن</span>';
                      } else if (state === 'RETURNED_IN_TIME') {
                        badgeHtml = '<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-black">🟡 عاد خلال 5 ثوانٍ</span>';
                      } else if (state === 'LOCKED_VIOLATION') {
                        badgeHtml = '<span class="px-2 py-0.5 rounded-full bg-rose-100 text-rose-900 border border-rose-400 text-[10px] font-black">⛔ تجاوز 5ث — موقوف بانتظار NFC</span>';
                      } else {
                        badgeHtml = '<span class="px-2 py-0.5 rounded-full bg-purple-100 text-purple-900 border border-purple-300 text-[10px] font-black">🚨 تم الإرسال بـ NFC بعد المخالفة</span>';
                      }

                      return `
                        <tr class="hover:bg-rose-50/40">
                          <td class="p-2.5 font-bold text-slate-900">${escapeHtml(name)} <span class="text-[10px] text-slate-400">(${escapeHtml(group)})</span></td>
                          <td class="p-2.5 text-center font-black text-rose-700 font-latin" dir="ltr">${exitSec}s <span class="text-[10px] text-slate-500">(${exitsCount}×)</span></td>
                          <td class="p-2.5 text-center">${badgeHtml}</td>
                          <td class="p-2.5 text-center font-bold font-latin" dir="ltr">${ansCount} / ${exam.totalQuestions}</td>
                          <td class="p-2.5 text-center font-black text-teal-800 font-latin" dir="ltr">${curScore} / ${exam.totalScore}</td>
                        </tr>
                      `;
                    }).join('')}
                  </tbody>
                </table>
              </div>
            `}
          </div>

          <!-- SECTION 2: LIVE PRESENT vs ABSENT STUDENTS ROSTER -->
          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div class="rounded-xl border border-emerald-200 bg-white p-3 space-y-2">
              <div class="flex items-center justify-between border-b border-emerald-100 pb-1.5">
                <h5 class="text-xs font-black text-emerald-900">🟢 الحاضرون في الامتحان الآن (${presentNotSubmitted.length})</h5>
                <span class="text-[10px] font-bold text-emerald-600">تحديث لحظي</span>
              </div>
              ${presentNotSubmitted.length === 0 ? `
                <p class="text-[11px] text-slate-400 font-semibold text-center py-2">لا يوجد طلاب قيد الحل حالياً.</p>
              ` : `
                <div class="space-y-1.5 max-h-44 overflow-y-auto custom-scrollbar">
                  ${presentNotSubmitted.map(({ student, pres }) => `
                    <div class="p-2 rounded-lg bg-emerald-50/60 border border-emerald-100 flex items-center justify-between gap-2 text-xs">
                      <span class="font-bold text-slate-900">${escapeHtml(student.name)}</span>
                      <span class="font-latin text-[11px] font-black text-teal-800" dir="ltr">أجاب: ${pres.answeredCount || 0}/${exam.totalQuestions} • الدرجة: ${pres.currentAutoScore ?? 0}/${exam.totalScore}</span>
                    </div>
                  `).join('')}
                </div>
              `}
            </div>

            <div class="rounded-xl border border-amber-200 bg-white p-3 space-y-2">
              <div class="flex items-center justify-between border-b border-amber-100 pb-1.5">
                <h5 class="text-xs font-black text-amber-900">🔴 الغائبون / المو حاضرين للامتحان (${absentStudents.length})</h5>
                <span class="text-[10px] font-bold text-amber-600">لم يدخلوا بعد</span>
              </div>
              ${absentStudents.length === 0 ? `
                <p class="text-[11px] text-emerald-600 font-bold text-center py-2">✅ جميع الطلبة المشمولين حضروا الامتحان.</p>
              ` : `
                <div class="flex flex-wrap gap-1.5 max-h-44 overflow-y-auto custom-scrollbar">
                  ${absentStudents.map(st => `
                    <span class="px-2.5 py-1 rounded-lg bg-amber-50 border border-amber-200 text-amber-950 text-[11px] font-bold">
                      ${escapeHtml(st.name)} ${st.username ? `<span class="text-[10px] text-amber-700 font-latin">(@${escapeHtml(st.username)})</span>` : ''}
                    </span>
                  `).join('')}
                </div>
              `}
            </div>
          </div>

          <!-- SECTION 3: SUBMITTED PAPERS FOR INSTRUCTOR REVIEW & GRADING -->
          <div class="space-y-2">
            <h5 class="text-xs font-black text-slate-800">📝 إجابات الطلبة المسلّمة (للمراجعة والتصحيح وإتمام الدرجة):</h5>
            ${examSubs.length === 0 ? `
              <div class="p-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-400 font-semibold text-center">
                لم يسلّم أي طالب ورقته بعد.
              </div>
            ` : `
              <div class="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                <table class="w-full text-right text-xs">
                  <thead class="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                    <tr>
                      <th class="p-2.5">اسم الطالب</th>
                      <th class="p-2.5 text-center">المجاب</th>
                      <th class="p-2.5 text-center">الدرجة</th>
                      <th class="p-2.5 text-center">طريقة التسليم</th>
                      <th class="p-2.5 text-center">حالة التصحيح</th>
                      <th class="p-2.5 text-center">إجراءات التدريسي</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-100">
                    ${examSubs.map(s => {
                      const isPending = s.gradingStatus === 'PENDING_REVIEW';
                      const wasExit = s.terminationReason === 'CHEATING_TERMINATED' || s.terminationReason === 'CHEATING_LOCKED_NFC_VERIFIED';
                      const answeredCnt = s.answeredCount != null ? s.answeredCount : Object.keys(s.answers || {}).length;
                      return `
                        <tr class="${isPending ? 'bg-amber-50/40' : ''}">
                          <td class="p-2.5 font-bold text-slate-900">
                            ${escapeHtml(s.studentName)}
                            <span class="text-[10px] text-slate-400 block">${escapeHtml(s.stage || '')} • ${escapeHtml(s.group || '')}</span>
                          </td>
                          <td class="p-2.5 text-center font-latin font-bold" dir="ltr">${answeredCnt} / ${s.totalQuestions}</td>
                          <td class="p-2.5 text-center font-black ${isPending ? 'text-amber-700' : 'text-emerald-700'}">
                            <span class="font-latin" dir="ltr">${s.earnedScore} / ${s.totalScore}</span>
                          </td>
                          <td class="p-2.5 text-center">
                            <span class="px-2 py-0.5 rounded text-[10px] font-bold ${wasExit ? 'bg-rose-100 text-rose-800 border border-rose-300' : 'bg-emerald-100 text-emerald-800'}">
                              ${wasExit ? `🚨 خروج > 5ث (${Number(s.exitDurationSeconds || 5).toFixed(0)}ث • NFC)` : '✅ تسليم مكتمل (NFC)'}
                            </span>
                          </td>
                          <td class="p-2.5 text-center">
                            <span class="px-2 py-0.5 rounded-full text-[10px] font-black ${isPending ? 'bg-amber-100 text-amber-900 border border-amber-300' : 'bg-emerald-100 text-emerald-800 border border-emerald-300'}">
                              ${isPending ? '⏳ بانتظار التصحيح' : '✅ تم الاعتماد للطالب'}
                            </span>
                          </td>
                          <td class="p-2.5 text-center whitespace-nowrap">
                            <div class="flex items-center justify-center gap-1.5">
                              <button type="button" onclick="openInstructorGradingModal('${s.id}')" class="px-2.5 py-1.5 ${isPending ? 'bg-teal-700 hover:bg-teal-800 text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300'} rounded-lg text-[10px] font-black cursor-pointer">
                                ${isPending ? '✏️ مراجعة وتصحيح' : '👁️ عرض/تعديل'}
                              </button>
                              <button type="button" onclick="resetStudentExamAttempt('${s.id}')" class="px-2 py-1.5 bg-sky-50 hover:bg-sky-600 hover:text-white text-sky-800 border border-sky-200 rounded-lg text-[10px] font-bold cursor-pointer" title="السماح بإعادة المحاولة">
                                🔄
                              </button>
                            </div>
                          </td>
                        </tr>
                      `;
                    }).join('')}
                  </tbody>
                </table>
              </div>
            `}
          </div>
        </div>
      `;
    }).join('');
  }

  // ============================================================================
  // 5. STUDENT PORTAL: STRICT ISOLATION GATE, NFC CARD VERIFY & MOBILE ANTI-CHEAT
  // ============================================================================
  function getMatchingActiveExamForStudent(student) {
    if (!student) return null;
    const studentStage = normalizeStageCode(student.stage);
    const studentGroup = normalizeGroupCode(student.group);
    const studentUsername = (student.username || '').trim().toLowerCase();

    return mcqState.exams.find(ex => {
      if (ex.status !== 'ACTIVE' || isExamTimeExpired(ex)) return false;
      // 1. Strict College Isolation
      if (ex.collegeId !== student.collegeId) return false;

      // 2. Strict Stage (4th vs 5th) & Group/Section Isolation
      const exStage = normalizeStageCode(ex.stage);
      const exGroup = normalizeGroupCode(ex.group);
      const stageMatch = exStage === 'ALL' || exStage === studentStage;
      const groupMatch = exGroup === 'ALL' || exGroup === studentGroup;
      if (!stageMatch || !groupMatch) return false;

      // 3. Strict Student User/Name Isolation (if instructor specified allowed students)
      const hasIdFilter = Array.isArray(ex.allowedStudentIds) && ex.allowedStudentIds.length > 0;
      const hasUserFilter = Array.isArray(ex.allowedStudentUsernames) && ex.allowedStudentUsernames.length > 0;
      if (hasIdFilter || hasUserFilter) {
        const idAllowed = hasIdFilter && ex.allowedStudentIds.includes(student.id);
        const userAllowed = hasUserFilter && ex.allowedStudentUsernames.map(u => String(u).toLowerCase()).includes(studentUsername);
        if (!idAllowed && !userAllowed) return false;
      }

      return true;
    }) || null;
  }
  window.getMatchingActiveExamForStudent = getMatchingActiveExamForStudent;

  function renderStudentExamGate() {
    const sess = getSession();
    if (!sess || sess.role !== 'STUDENT') return;

    const btn = document.getElementById('btn-student-take-exam');
    const statusBadge = document.getElementById('student-exam-gate-status');
    const metaText = document.getElementById('student-exam-gate-meta');
    if (!btn) return;

    const activeExam = getMatchingActiveExamForStudent(sess);
    if (!activeExam) {
      btn.disabled = true;
      btn.className = 'w-full sm:w-auto px-5 py-3 rounded-xl font-black text-xs sm:text-sm bg-slate-200 text-slate-500 border border-slate-300 cursor-not-allowed flex items-center justify-center gap-2 transition-all';
      btn.innerHTML = '<span>🔒</span><span>إجراء الامتحان (معطّل بانتظار التفعيل)</span>';
      if (statusBadge) {
        statusBadge.className = 'px-2.5 py-1 rounded-full text-[11px] font-bold bg-slate-100 text-slate-600 border border-slate-200';
        statusBadge.textContent = 'لا يوجد امتحان مفعّل حالياً';
      }
      if (metaText) {
        metaText.textContent = `سيتم تفعيل الزر تلقائياً بمجرد قيام التدريسي ببث الامتحان للمرحلة (${sess.stage || '-'}) وجروب (${sess.group || '-'}).`;
      }
      return;
    }

    const existingSub = mcqState.submissions.find(s => s.examId === activeExam.id && s.studentId === sess.id);
    if (existingSub) {
      const isPending = existingSub.gradingStatus === 'PENDING_REVIEW';
      const wasExit = existingSub.terminationReason === 'CHEATING_TERMINATED' || existingSub.terminationReason === 'CHEATING_LOCKED_NFC_VERIFIED';

      if (isPending) {
        btn.disabled = true;
        btn.onclick = null;
        btn.className = 'w-full sm:w-auto px-5 py-3 rounded-xl font-black text-xs sm:text-sm bg-amber-100 text-amber-900 border border-amber-300 cursor-default flex items-center justify-center gap-2';
        btn.innerHTML = `<span>⏳</span><span>تم التسليم بـ NFC — بانتظار تصحيح التدريسي</span>`;
        if (statusBadge) {
          statusBadge.className = 'px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-300';
          statusBadge.textContent = wasExit ? 'تم الإرسال بعد مخالفة الخروج — قيد التصحيح' : 'قيد مراجعة وتصحيح التدريسي';
        }
        if (metaText) {
          metaText.textContent = `${activeExam.subject} (${activeExam.examType}) — ستظهر لك درجتك النهائية وتفاصيل الأخطاء فور اعتماد التدريسي للتصحيح.`;
        }
      } else {
        btn.disabled = false;
        btn.onclick = () => openStudentExamReviewModal(existingSub.id);
        btn.className = 'w-full sm:w-auto px-5 py-3 rounded-xl font-black text-xs sm:text-sm bg-emerald-100 hover:bg-emerald-200 text-emerald-900 border border-emerald-300 cursor-pointer flex items-center justify-center gap-2 transition-all';
        btn.innerHTML = `<span>✅</span><span>تم اعتماد الدرجة: ${existingSub.earnedScore} / ${existingSub.totalScore} • عرض الأخطاء 🔍</span>`;
        if (statusBadge) {
          statusBadge.className = 'px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300';
          statusBadge.textContent = wasExit ? 'تم التصحيح (خروج > 5ث)' : 'تم اعتماد الدرجة النهائية';
        }
        if (metaText) {
          metaText.textContent = `${activeExam.subject} (${activeExam.examType}) — اضغط على الزر أعلاه لعرض ورقتك الامتحانية ومعرفة الأخطاء والإجابات الصحيحة.`;
        }
      }
      return;
    }

    btn.disabled = false;
    btn.onclick = startStudentInteractiveExam;
    btn.className = 'w-full sm:w-auto px-6 py-3.5 rounded-xl font-black text-xs sm:text-sm bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white shadow-lg shadow-emerald-600/30 ring-2 ring-emerald-400/50 cursor-pointer flex items-center justify-center gap-2 transition-all';
    btn.innerHTML = `<span>🚀</span><span>إجراء الامتحان الآن: ${escapeHtml(activeExam.subject)}</span>`;
    if (statusBadge) {
      statusBadge.className = 'px-2.5 py-1 rounded-full text-[11px] font-black bg-emerald-500 text-white shadow-xs';
      statusBadge.textContent = '🟢 مفعّل الآن (مباشر)';
    }
    if (metaText) {
      metaText.textContent = `${activeExam.examType} • ${activeExam.totalQuestions} أسئلة • الدرجة الكلية: ${activeExam.totalScore} (${activeExam.pointsPerQuestion} درجة لكل سؤال) • المشرف: د. ${activeExam.instructorName}`;
    }
  }
  window.renderStudentExamGate = renderStudentExamGate;

  // Clean Automatic NFC Exam Identity Verification Modal (No manual inputs or extra buttons — pure phone back tap!)
  let activeExamNfcAbort = null;
  function closeStudentExamNfcModal() {
    if (activeExamNfcAbort) {
      try { activeExamNfcAbort.abort(); } catch (e) {}
      activeExamNfcAbort = null;
    }
    const m = document.getElementById('modal-student-exam-nfc-verify');
    if (m) m.classList.add('hidden');
    if (mcqState.studentExamSession) {
      mcqState.studentExamSession.isVerifyingNfc = false;
      mcqState.studentExamSession.armedAt = Date.now() + 800;
    }
  }
  window.closeStudentExamNfcModal = closeStudentExamNfcModal;

  function verifyStudentNfcCard(purpose = 'START', sess, exam, onVerifiedCallback) {
    if (mcqState.studentExamSession) {
      mcqState.studentExamSession.isVerifyingNfc = true;
    }
    let db = { students: [] };
    try {
      if (typeof window.readErpDb === 'function') db = window.readErpDb();
      else {
        const raw = safeStore.getItem('cosmo_dental_college_erp_v3');
        if (raw) db = JSON.parse(raw);
      }
    } catch (e) {}

    const studentRecord = (db.students || []).find(s => s.id === sess.id || (s.username && sess.username && s.username.toLowerCase() === sess.username.toLowerCase()));
    const expectedUid = (studentRecord?.nfcUid || sess.nfcUid || '').trim().toUpperCase();

    if (activeExamNfcAbort) {
      try { activeExamNfcAbort.abort(); } catch (e) {}
      activeExamNfcAbort = null;
    }

    let modal = document.getElementById('modal-student-exam-nfc-verify');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'modal-student-exam-nfc-verify';
      modal.className = 'fixed inset-0 z-[99999] bg-slate-950/70 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto transition-all';
      document.body.appendChild(modal);
    } else if (modal.parentElement !== document.body) {
      document.body.appendChild(modal);
    }

    const hasWebNfc = typeof window !== 'undefined' && 'NDEFReader' in window;
    const isSubmit = (purpose === 'SUBMIT');
    const isViolation = (purpose === 'VIOLATION_SUBMIT');
    const modalHeading = isViolation
      ? 'توثيق الهوية بالبطاقة الذكية (إرسال إجابات الخروج)'
      : isSubmit
        ? 'تسليم الامتحان بالبطاقة الذكية'
        : 'بدء الامتحان بالبطاقة الذكية';

    modal.innerHTML = `
      <div class="bg-white rounded-t-[32px] sm:rounded-3xl p-6 sm:p-7 max-w-sm w-full shadow-2xl border border-slate-100 text-center space-y-4 my-0 sm:my-auto animate-in slide-in-from-bottom sm:zoom-in-95 duration-200">
        <div class="w-10 h-1 bg-slate-200 rounded-full mx-auto -mt-1 sm:hidden"></div>

        <!-- Premium 3D Floating NFC Card-to-Phone Animation -->
        <div id="exam-nfc-sheet-icon" class="relative py-1 flex items-center justify-center cursor-pointer transition-transform active:scale-95" title="انقر لتمرير الكارت تجريبياً">
          <div class="emt-nfc-glow-ring absolute w-36 h-36 rounded-full border-2 ${isViolation ? 'border-rose-400/60' : 'border-emerald-400/50'} pointer-events-none"></div>
          <img src="assets/nfc-tap-3d.png" alt="NFC" class="emt-nfc-3d-img w-44 h-44 object-contain relative z-10 select-none pointer-events-none">
        </div>

        <div class="space-y-1">
          <h3 id="exam-nfc-sheet-title" class="text-base sm:text-lg font-black text-slate-900">ضع كارت NFC في ظهر الهاتف</h3>
          <p id="exam-nfc-sheet-subtitle" class="text-[11px] font-bold text-slate-500">${modalHeading}</p>
        </div>

        <div id="exam-nfc-verify-msg" class="text-xs font-bold text-center min-h-[1.25rem] text-emerald-700">
          <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200">
            <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
            <span>جاهز للمسح</span>
          </span>
        </div>

        <div class="pt-1">
          <button type="button" onclick="closeStudentExamNfcModal()" class="w-full py-3 bg-slate-100 hover:bg-slate-200 active:bg-slate-300 text-slate-700 rounded-2xl font-bold text-xs transition-colors cursor-pointer">
            إلغاء
          </button>
        </div>
      </div>
    `;

    modal.classList.remove('hidden');

    let verifiedOnce = false;
    const handleCardDetected = (rawUid, cardData = {}) => {
      if (verifiedOnce) return;
      const scannedUid = String(rawUid || '').trim().toUpperCase();
      const msg = document.getElementById('exam-nfc-verify-msg');
      const icon = document.getElementById('exam-nfc-sheet-icon');
      const title = document.getElementById('exam-nfc-sheet-title');

      const matchesNfc = typeof window.matchesNfcUid === 'function' 
        ? window.matchesNfcUid 
        : (a, b) => String(a || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase() === String(b || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();

      const otherStudent = (db.students || []).find(s => s.id !== sess.id && s.nfcUid && matchesNfc(s.nfcUid, scannedUid));
      if (otherStudent) {
        playAlertTone(true);
        if (msg) {
          msg.className = 'text-xs font-bold text-center text-rose-600';
          msg.textContent = 'هذه البطاقة تعود لطالب آخر!';
        }
        return;
      }

      let isExpected = false;
      if (cardData && cardData.username && sess.username && cardData.username.toLowerCase() === sess.username.toLowerCase()) {
        isExpected = true;
      } else if (!expectedUid || matchesNfc(expectedUid, scannedUid)) {
        isExpected = true;
      }

      if (!isExpected) {
        playAlertTone(true);
        if (msg) {
          msg.className = 'text-xs font-bold text-center text-rose-600';
          msg.textContent = 'البطاقة غير مطابقة لبطاقة هويتك المسجلة';
        }
        return;
      }

      verifiedOnce = true;
      playAlertTone(false);
      if ('vibrate' in navigator) {
        try { navigator.vibrate([40, 50, 40]); } catch (e) {}
      }

      if (icon) {
        icon.className = 'w-20 h-20 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-xl shadow-emerald-600/30 relative z-10 transition-all duration-300 scale-105';
        icon.innerHTML = `<svg class="w-10 h-10 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>`;
      }
      if (title) title.textContent = (isSubmit || isViolation) ? 'تم توثيق الهوية بنجاح' : 'تم التحقق من الهوية';
      if (msg) {
        msg.className = 'text-xs font-bold text-center text-emerald-600';
        msg.textContent = (isSubmit || isViolation) ? 'جاري إرسال إجاباتك إلى التدريسي للمراجعة...' : 'جاري فتح الامتحان...';
      }

      setTimeout(() => {
        closeStudentExamNfcModal();
        onVerifiedCallback(scannedUid || expectedUid || 'NFC-VERIFIED');
      }, 200);
    };

    // Attach click listener on icon as fallback
    const sheetIcon = document.getElementById('exam-nfc-sheet-icon');
    if (sheetIcon) {
      sheetIcon.onclick = () => {
        handleCardDetected(expectedUid || 'NFC-DEV-TOUCH', { username: sess.username });
      };
    }

    // Start Web NFC hardware scan SYNCHRONOUSLY inside user gesture on Phone
    if (hasWebNfc) {
      try {
        activeExamNfcAbort = new AbortController();
        const ndef = new window.NDEFReader();
        ndef.scan({ signal: activeExamNfcAbort.signal }).then(() => {
          ndef.onreading = (event) => {
            let uid = event.serialNumber ? ('NFC-' + String(event.serialNumber).trim().toUpperCase()) : '';
            let cardData = { rawUid: uid, username: '', password: '' };

            if (event.message && Array.isArray(event.message.records)) {
              for (const rec of event.message.records) {
                try {
                  let text = '';
                  if (rec.data) {
                    text = new TextDecoder(rec.encoding || 'utf-8').decode(rec.data).trim();
                  }
                  if (!text) continue;

                  // 1. Direct URL record (?nfc_u=...&nfc_p=...)
                  if (text.includes('nfc_u=') || text.includes('u=')) {
                    const uMatch = text.match(/[?&](?:nfc_u|u)=([^&]+)/);
                    if (uMatch) cardData.username = decodeURIComponent(uMatch[1]);
                  }
                  // 2. Direct JSON payload ({ "u": "...", "p": "..." })
                  if (text.startsWith('{') && text.endsWith('}')) {
                    const json = JSON.parse(text);
                    if (json.u || json.username) cardData.username = json.u || json.username;
                    if (json.uid && !uid) uid = json.uid;
                  }
                  // 3. DENTAL_AUTH string format
                  if (text.includes('DENTAL_AUTH') || text.includes('USER:')) {
                    const uMatch = text.match(/(?:u=|USER:)([^&|\s]+)/i);
                    const uidMatch = text.match(/(?:uid=|UID:)([^&|\s]+)/i);
                    if (uMatch) cardData.username = uMatch[1];
                    if (uidMatch && !uid) uid = uidMatch[1];
                  }
                  if (!uid && text.toUpperCase().startsWith('NFC-')) {
                    uid = text.toUpperCase();
                  }
                } catch (e) {}
              }
            }
            handleCardDetected(uid || expectedUid || 'NFC-CARD', cardData);
          };
          ndef.onreadingerror = () => {
            handleCardDetected(expectedUid || 'NFC-CARD', { username: sess.username });
          };
        }).catch(() => {});
      } catch (e) {}
    }
  }

  function verifyStudentNfcCardBeforeExam(sess, exam, onVerifiedCallback) {
    return verifyStudentNfcCard('START', sess, exam, onVerifiedCallback);
  }
  window.verifyStudentNfcCard = verifyStudentNfcCard;
  window.verifyStudentNfcCardBeforeExam = verifyStudentNfcCardBeforeExam;

  function startStudentInteractiveExam() {
    const sess = getSession();
    if (!sess || sess.role !== 'STUDENT') return;
    const exam = getMatchingActiveExamForStudent(sess);
    if (!exam) {
      return alert('⚠️ عذراً، لا يوجد امتحان مفعّل حالياً لحسابك.');
    }

    const existingSub = mcqState.submissions.find(s => s.examId === exam.id && s.studentId === sess.id);
    if (existingSub) {
      if (existingSub.gradingStatus === 'PENDING_REVIEW') {
        return alert('لقد قمت بتسليم هذا الامتحان مسبقاً بانتظار تصحيح واعتماد الدرجة من قبل التدريسي.');
      }
      openStudentExamReviewModal(existingSub.id);
      return;
    }

    // Request notification permission softly if available so OS can alert student on exit attempt
    try {
      if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
        Notification.requestPermission().catch(() => {});
      }
    } catch (e) {}

    // Mandatory Pre-Exam Security & No-Screenshot Warning before ANY question is shown!
    showPreExamSecurityWarningModal(exam, function () {
      // Arm OS-level screenshot lock IMMEDIATELY before questions even appear
      setNativeExamSecureMode(true);
      verifyStudentNfcCardBeforeExam(sess, exam, function (verifiedNfcUid) {
        launchVerifiedStudentExamSession(sess, exam, verifiedNfcUid);
      });
    });
  }

  function showPreExamSecurityWarningModal(exam, onProceed) {
    try {
      const prev = document.getElementById('halat-pre-exam-warning-modal');
      if (prev) prev.remove();
      const overlay = document.createElement('div');
      overlay.id = 'halat-pre-exam-warning-modal';
      overlay.setAttribute('dir', 'rtl');
      overlay.style.cssText = 'position:fixed;inset:0;z-index:100048;background:rgba(2,6,23,0.72);backdrop-filter:blur(6px);display:flex;align-items:center;justify-content:center;padding:16px;';
      overlay.innerHTML = `
        <div style="width:100%;max-width:400px;background:#ffffff;border:1.5px solid #fecdd3;border-radius:26px;overflow:hidden;box-shadow:0 24px 60px -12px rgba(2,6,23,0.55);font-family:'Cairo','Inter',sans-serif;text-align:center;">
          <div style="padding:18px 20px;background:linear-gradient(135deg,#be123c 0%,#9f1239 100%);color:#fff;">
            <div style="width:48px;height:48px;border-radius:16px;background:rgba(255,255,255,0.2);display:flex;align-items:center;justify-content:center;margin:0 auto 8px;font-size:24px;">🛡️</div>
            <div style="font-size:16px;font-weight:900;">تنبيه أمني هام قبل بدء الامتحان</div>
            <div style="font-size:11.5px;font-weight:700;opacity:0.92;margin-top:3px;">${escapeHtml(exam?.subject || 'الامتحان الإلكتروني')}</div>
          </div>
          <div style="padding:18px 20px 20px;text-align:right;display:flex;flex-direction:column;gap:10px;">
            <div style="padding:11px 12px;border-radius:14px;background:#fff1f2;border:1px solid #fecdd3;font-size:12.5px;font-weight:800;color:#9f1239;line-height:1.7;">
              📸 <strong>ممنوع منعاً باتاً أخذ لقطة شاشة (Screenshot)</strong> أو تسجيل الشاشة أثناء الامتحان وأثناء عرض النتيجة والأخطاء.
            </div>
            <div style="padding:10px 12px;border-radius:14px;background:#f8fafc;border:1px solid #e2e8f0;font-size:12px;font-weight:700;color:#334155;line-height:1.75;">
              • يُحظر الخروج من التطبيق أو تقسيم الشاشة أو الرسم على الآيباد والتابلت.<br>
              • سيتم تفعيل حماية منع التصوير تلقائياً الآن، وأي محاولة مخالفة تُبلّغ التدريسي فوراً.
            </div>
            <div style="display:grid;grid-template-columns:1fr;gap:8px;margin-top:4px;">
              <button type="button" id="halat-pre-exam-agree" style="padding:12px;border-radius:14px;border:none;background:linear-gradient(135deg,#059669,#0d9488);color:#fff;font-family:inherit;font-size:13.5px;font-weight:900;cursor:pointer;box-shadow:0 8px 20px -6px rgba(5,150,105,0.45);">
                أوافق — تفعيل الحماية وبدء الامتحان ✓
              </button>
              <button type="button" id="halat-pre-exam-cancel" style="padding:10px;border-radius:12px;border:1px solid #cbd5e1;background:#f8fafc;color:#475569;font-family:inherit;font-size:12.5px;font-weight:800;cursor:pointer;">
                إلغاء
              </button>
            </div>
          </div>
        </div>
      `;
      overlay.querySelector('#halat-pre-exam-agree')?.addEventListener('click', () => {
        overlay.remove();
        if (typeof onProceed === 'function') onProceed();
      });
      overlay.querySelector('#halat-pre-exam-cancel')?.addEventListener('click', () => {
        overlay.remove();
      });
      document.body.appendChild(overlay);
    } catch (e) {
      if (typeof onProceed === 'function') onProceed();
    }
  }

  function computeStudentCurrentScore(exam, answers) {
    if (!exam || !Array.isArray(exam.questions)) {
      return { answeredCount: 0, correctCount: 0, currentAutoScore: 0 };
    }
    const ansObj = answers || {};
    let answeredCount = 0;
    let correctCount = 0;
    exam.questions.forEach((q, idx) => {
      if (ansObj[idx] !== undefined && ansObj[idx] !== null) {
        answeredCount += 1;
        if (ansObj[idx] === q.correctIndex) correctCount += 1;
      }
    });
    const currentAutoScore = Number((correctCount * (exam.pointsPerQuestion || 0)).toFixed(2));
    return { answeredCount, correctCount, currentAutoScore };
  }

  function pushStudentLivePresence(liveState, extra = {}, keepalive = false) {
    const sExam = mcqState.studentExamSession;
    if (!sExam || !sExam.exam) return;
    const sess = getSession();
    if (!sess) return;
    const exam = sExam.exam;
    const stats = computeStudentCurrentScore(exam, sExam.answers);

    const presenceRecord = {
      id: 'presence_' + exam.id + '_' + sess.id,
      examId: exam.id,
      collegeId: exam.collegeId,
      instructorId: exam.instructorId,
      studentId: sess.id,
      studentName: sess.name || 'طالب',
      username: sess.username || '',
      stage: sess.stage || exam.stage || '',
      group: sess.group || exam.group || '',
      alertType: 'PRESENCE',
      liveState: liveState || 'IN_EXAM',
      answeredCount: stats.answeredCount,
      correctCount: stats.correctCount,
      totalQuestions: exam.totalQuestions,
      currentAutoScore: stats.currentAutoScore,
      totalScore: exam.totalScore,
      totalExits: sExam.warningCount || 0,
      lastExitSeconds: extra.lastExitSeconds != null ? extra.lastExitSeconds : (sExam.lastExitSeconds || 0),
      message: extra.message || '',
      createdAt: sExam.startedAt || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      _pendingSync: true
    };

    mcqState.alerts = mergeById(mcqState.alerts, [presenceRecord]);
    saveLocalMcqData();
    broadcastRealtimeEvent('CHEAT_ALERT', presenceRecord);
    cloudPushItem('exam_alerts', presenceRecord, { keepalive }).then(() => {
      presenceRecord._pendingSync = false;
      saveLocalMcqData();
    });
  }

  function setNativeExamSecureMode(enabled) {
    // Hide floating Settings/Back buttons during active exam & result review so they never overlap the exam header
    try {
      const fab = document.getElementById('emt-settings-fab');
      const backFab = document.getElementById('emt-back-fab');
      if (enabled) {
        if (fab) fab.style.setProperty('display', 'none', 'important');
        if (backFab) backFab.style.setProperty('display', 'none', 'important');
      } else {
        if (typeof window.syncHalatSettingsFabVisibility === 'function') {
          window.syncHalatSettingsFabVisibility();
        } else if (fab) {
          fab.style.removeProperty('display');
        }
        if (backFab) backFab.style.removeProperty('display');
      }
    } catch (e) {}
    try {
      if (window.AndroidNativeNfc && typeof window.AndroidNativeNfc.setExamSecureMode === 'function') {
        window.AndroidNativeNfc.setExamSecureMode(Boolean(enabled));
      }
    } catch (e) {}
    try {
      if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.halatExamGuard) {
        window.webkit.messageHandlers.halatExamGuard.postMessage({ examActive: Boolean(enabled) });
      }
    } catch (e) {}
  }

  function vibrateExamWarning(pattern = [180, 90, 180]) {
    try {
      if (navigator.vibrate) navigator.vibrate(pattern);
    } catch (e) {}
  }

  function isTabletOrIpadDevice() {
    const ua = navigator.userAgent || '';
    const isIpad = /iPad/i.test(ua) || (/Macintosh/i.test(ua) && navigator.maxTouchPoints > 1);
    const isAndroidTablet = /Android/i.test(ua) && !/Mobile/i.test(ua);
    const hasTouch = (navigator.maxTouchPoints || 0) > 0 || 'ontouchstart' in window;
    const minDim = Math.min(window.screen?.width || window.innerWidth || 0, window.screen?.height || window.innerHeight || 0);
    return isIpad || isAndroidTablet || (hasTouch && minDim >= 580);
  }

  function showExamGuardModal(opts = {}) {
    let modal = document.getElementById('stu-exam-guard-modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'stu-exam-guard-modal';
      modal.className = 'hidden fixed inset-0 z-[100020] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4';
      modal.style.display = 'none';
      modal.setAttribute('dir', 'rtl');
      modal.innerHTML = `
        <div class="bg-white rounded-3xl max-w-sm w-full shadow-2xl border border-slate-200 overflow-hidden text-center">
          <div id="stu-guard-header" class="px-5 py-4 text-white flex flex-col items-center gap-1.5 bg-rose-600">
            <div id="stu-guard-icon" class="text-3xl">⚠️</div>
            <h4 id="stu-guard-title" class="text-base font-black">تحذير أمني</h4>
            <span id="stu-guard-badge" class="hidden px-2.5 py-0.5 rounded-full bg-white/20 text-[11px] font-bold"></span>
          </div>
          <div class="p-5 space-y-4">
            <p id="stu-guard-message" class="text-xs sm:text-sm font-bold text-slate-700 leading-relaxed"></p>
            <div class="flex flex-col gap-2">
              <button type="button" id="stu-guard-primary-btn" class="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black cursor-pointer">فهمت ✓</button>
              <button type="button" id="stu-guard-secondary-btn" class="hidden w-full py-2.5 px-4 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"></button>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(modal);
    }
    const hdr = document.getElementById('stu-guard-header');
    const ico = document.getElementById('stu-guard-icon');
    const title = document.getElementById('stu-guard-title');
    const msg = document.getElementById('stu-guard-message');
    const badge = document.getElementById('stu-guard-badge');
    const primaryBtn = document.getElementById('stu-guard-primary-btn');
    const secondaryBtn = document.getElementById('stu-guard-secondary-btn');

    const tone = opts.tone || 'danger'; // 'danger' | 'warn'
    if (hdr) {
      hdr.className = `px-5 py-4 text-white flex flex-col items-center gap-1.5 ${tone === 'warn' ? 'bg-amber-600' : 'bg-rose-600'}`;
    }
    if (ico) ico.textContent = opts.icon || '⚠️';
    if (title) title.textContent = opts.title || 'تحذير أمني أثناء الامتحان';
    if (msg) msg.textContent = opts.message || '';

    if (badge) {
      if (opts.badgeText) {
        badge.textContent = opts.badgeText;
        badge.classList.remove('hidden');
      } else {
        badge.classList.add('hidden');
      }
    }

    if (primaryBtn) {
      primaryBtn.textContent = opts.primaryText || 'العودة لإكمال الامتحان ✓';
      primaryBtn.onclick = () => {
        dismissExamGuardModal();
        if (typeof opts.onPrimary === 'function') opts.onPrimary();
      };
    }

    if (secondaryBtn) {
      if (opts.secondaryText && typeof opts.onSecondary === 'function') {
        secondaryBtn.textContent = opts.secondaryText;
        secondaryBtn.classList.remove('hidden');
        secondaryBtn.onclick = () => {
          dismissExamGuardModal();
          opts.onSecondary();
        };
      } else {
        secondaryBtn.classList.add('hidden');
        secondaryBtn.onclick = null;
      }
    }

    modal.classList.remove('hidden');
    modal.style.display = 'flex';
  }

  function dismissExamGuardModal() {
    const modal = document.getElementById('stu-exam-guard-modal');
    if (modal) {
      modal.classList.add('hidden');
      modal.style.display = 'none';
    }
    const shell = document.getElementById('stu-exam-shell');
    if (shell) shell.style.filter = '';
    const resCard = document.getElementById('stu-exam-result-card');
    if (resCard) resCard.style.filter = '';
  }
  window.dismissExamGuardModal = dismissExamGuardModal;

  function enterExamFullscreenMode() {
    setNativeExamSecureMode(true);
    try {
      const el = document.documentElement;
      if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
      else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
      else if (el.msRequestFullscreen) el.msRequestFullscreen();
    } catch (e) {}
    try { document.body.style.overflow = 'hidden'; } catch (e) {}
  }

  function exitExamFullscreenMode() {
    setNativeExamSecureMode(false);
    dismissExamGuardModal();
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      } else if (document.webkitFullscreenElement && document.webkitExitFullscreen) {
        document.webkitExitFullscreen();
      }
    } catch (e) {}
    try { document.body.style.overflow = ''; } catch (e) {}
  }

  function launchVerifiedStudentExamSession(sess, exam, verifiedNfcUid) {
    if (mcqState.studentExamSession?.timerIntervalId) {
      clearInterval(mcqState.studentExamSession.timerIntervalId);
    }

    const durationMinutes = exam.durationMinutes || 30;
    const endsAtMs = exam.endsAt ? new Date(exam.endsAt).getTime() : (Date.now() + durationMinutes * 60000);

    mcqState.studentExamSession = {
      exam,
      answers: {},
      startedAt: new Date().toISOString(),
      armedAt: Date.now() + 1500,
      isSubmitted: false,
      isReviewingResult: false,
      isLockedByCheat: false,
      isVerifyingNfc: false,
      visibilityTimerId: null,
      timerIntervalId: null,
      presenceDebounceId: null,
      leaveTimestamp: null,
      warningCount: 0,
      drawingViolationCount: 0,
      screenshotViolationCount: 0,
      splitScreenViolationCount: 0,
      lastDrawAlertAt: 0,
      lastScreenshotAlertAt: 0,
      lastSplitAlertAt: 0,
      exitEvents: [],
      lastExitSeconds: 0,
      initialWindowWidth: window.innerWidth || screen.availWidth || 0,
      initialWindowHeight: window.innerHeight || screen.availHeight || 0,
      isOutsideTab: false,
      nfcVerified: true,
      nfcUid: verifiedNfcUid || ''
    };

    const modal = document.getElementById('modal-student-mcq-exam');
    if (!modal) return;
    if (modal.parentElement !== document.body) {
      document.body.appendChild(modal);
    }

    const hSubj = document.getElementById('stu-exam-header-subject');
    const hType = document.getElementById('stu-exam-header-type');
    const hTotal = document.getElementById('stu-exam-header-total');
    const hPerQ = document.getElementById('stu-exam-header-perq');
    const hMeta = document.getElementById('stu-exam-header-student');

    if (hSubj) hSubj.textContent = exam.subject;
    if (hType) hType.textContent = exam.examType;
    if (hTotal) hTotal.textContent = `${exam.totalScore} درجة`;
    if (hPerQ) hPerQ.textContent = `${exam.pointsPerQuestion} درجة / سؤال`;
    if (hMeta) {
      hMeta.textContent = `${sess.name} • المرحلة ${sess.stage} • ${sess.group || ''}`;
    }

    const warnBanner = document.getElementById('stu-exam-cheat-warning');
    const lockOverlay = document.getElementById('stu-exam-violation-lock');
    const resultBox = document.getElementById('stu-exam-result-card');
    const bodyBox = document.getElementById('stu-exam-questions-body');
    const footerBox = document.getElementById('stu-exam-footer-actions');
    const examHeaderBar = document.querySelector('#stu-exam-shell > div:first-child') || document.querySelector('#modal-student-mcq-exam > div > div:first-child');

    if (examHeaderBar) examHeaderBar.classList.remove('hidden');
    if (warnBanner) warnBanner.classList.add('hidden');
    if (lockOverlay) lockOverlay.classList.add('hidden');
    if (resultBox) resultBox.classList.add('hidden');
    if (bodyBox) bodyBox.classList.remove('hidden');
    if (footerBox) footerBox.classList.remove('hidden');

    renderStudentExamQuestions();

    modal.classList.remove('hidden');
    modal.style.display = 'flex';

    enterExamFullscreenMode();
    attachVisibilityAntiCheatListeners();
    pushStudentLivePresence('IN_EXAM', { message: 'دخل الامتحان الآن' });

    // Start Live Exam Countdown Timer
    function updateCountdownTimer() {
      const sExam = mcqState.studentExamSession;
      if (!sExam || sExam.isSubmitted) return;

      const now = Date.now();
      const remainingMs = Math.max(0, endsAtMs - now);
      const totalSec = Math.floor(remainingMs / 1000);
      const mins = Math.floor(totalSec / 60);
      const secs = totalSec % 60;
      const formatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

      const timerText = document.getElementById('stu-exam-timer-text');
      const timerBox = document.getElementById('stu-exam-countdown-box');
      if (timerText) timerText.textContent = formatted;

      if (timerBox) {
        if (totalSec <= 120) {
          timerBox.className = 'px-3 py-1 rounded-xl bg-rose-500/20 text-rose-300 border border-rose-400/40 text-xs font-black font-latin flex items-center gap-1.5 animate-pulse';
        } else {
          timerBox.className = 'px-3 py-1 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-400/30 text-xs font-black font-latin flex items-center gap-1.5';
        }
      }

      if (remainingMs <= 0) {
        if (sExam.timerIntervalId) {
          clearInterval(sExam.timerIntervalId);
          sExam.timerIntervalId = null;
        }
        submitStudentMcqExam(true, 'TIME_EXPIRED');
      }
    }

    updateCountdownTimer();
    mcqState.studentExamSession.timerIntervalId = setInterval(updateCountdownTimer, 1000);
  }
  window.startStudentInteractiveExam = startStudentInteractiveExam;

  function renderStudentExamQuestions() {
    const bodyBox = document.getElementById('stu-exam-questions-body');
    const sExam = mcqState.studentExamSession;
    if (!bodyBox || !sExam.exam) return;

    const letters = ['A', 'B', 'C', 'D', 'E'];
    bodyBox.innerHTML = sExam.exam.questions.map((q, qIdx) => {
      const selected = sExam.answers[qIdx];
      return `
        <div class="p-4 sm:p-5 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3">
          <div class="flex items-start gap-2.5">
            <span class="w-7 h-7 rounded-lg bg-teal-700 text-white font-latin font-black text-xs flex items-center justify-center shrink-0 mt-0.5">${qIdx + 1}</span>
            <p class="text-sm sm:text-base font-bold text-slate-900 leading-relaxed" dir="auto">${escapeHtml(q.text)}</p>
          </div>
          <div class="space-y-2 pr-0 sm:pr-9">
            ${q.options.map((opt, oIdx) => {
              if (!opt && oIdx >= 4) return '';
              const isChecked = selected === oIdx;
              return `
                <label class="flex items-center gap-3 p-3 rounded-xl border ${isChecked ? 'bg-teal-50 border-teal-500 ring-1 ring-teal-500/30' : 'bg-slate-50 hover:bg-slate-100 border-slate-200'} cursor-pointer transition-all">
                  <input type="radio" name="stu-ans-${qIdx}" ${isChecked ? 'checked' : ''} onchange="selectStudentAnswer(${qIdx}, ${oIdx})" class="w-4 h-4 accent-teal-700 shrink-0">
                  <span class="w-6 h-6 rounded-lg ${isChecked ? 'bg-teal-700 text-white' : 'bg-white border border-slate-300 text-slate-700'} font-latin font-black text-xs flex items-center justify-center shrink-0">${letters[oIdx]}</span>
                  <span class="text-xs sm:text-sm font-semibold text-slate-800 flex-1" dir="auto">${escapeHtml(opt)}</span>
                </label>
              `;
            }).join('')}
          </div>
        </div>
      `;
    }).join('');

    updateStudentAnsweredCounter();
  }

  window.selectStudentAnswer = function (qIdx, oIdx) {
    const sExam = mcqState.studentExamSession;
    if (!sExam || sExam.isSubmitted || sExam.isLockedByCheat) return;
    sExam.answers[qIdx] = oIdx;
    renderStudentExamQuestions();
    if (sExam.presenceDebounceId) clearTimeout(sExam.presenceDebounceId);
    sExam.presenceDebounceId = setTimeout(() => {
      pushStudentLivePresence(sExam.isOutsideTab ? 'LEFT_SCREEN' : 'IN_EXAM');
    }, 1200);
  };

  function updateStudentAnsweredCounter() {
    const el = document.getElementById('stu-exam-answered-counter');
    const sExam = mcqState.studentExamSession;
    if (!el || !sExam.exam) return;
    const answeredCount = Object.keys(sExam.answers).length;
    el.textContent = `تمت الإجابة على ${answeredCount} من أصل ${sExam.exam.totalQuestions} سؤال`;
  }

  function triggerDeviceExitWarningNotification(titleText, bodyText) {
    playAlertTone(true);
    try { if (navigator.vibrate) navigator.vibrate([400, 120, 400, 120, 400]); } catch (e) {}
    try {
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        new Notification(titleText, { body: bodyText, requireInteraction: true });
      }
    } catch (e) {}
  }

  function sendImmediateAttemptAlert(reasonText, alertType = 'ATTEMPT_EXIT') {
    const sExam = mcqState.studentExamSession;
    if (!sExam.exam || sExam.isSubmitted) return;
    const sess = getSession();
    const exam = sExam.exam;
    const stats = computeStudentCurrentScore(exam, sExam.answers);

    const alertObj = {
      id: 'alert_ev_' + Date.now() + '_' + Math.floor(Math.random() * 1000),
      examId: exam.id,
      collegeId: exam.collegeId,
      instructorId: exam.instructorId,
      studentId: sess?.id || '',
      studentName: sess?.name || 'طالب',
      stage: sess?.stage || '',
      group: sess?.group || '',
      alertType,
      answeredCount: stats.answeredCount,
      currentAutoScore: stats.currentAutoScore,
      message: `الطالب (${sess?.name || 'طالب'} - @${sess?.username || ''}): ${reasonText}`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      _pendingSync: true
    };
    mcqState.alerts.unshift(alertObj);
    saveLocalMcqData();
    broadcastRealtimeEvent('CHEAT_ALERT', alertObj);
    cloudPushItem('exam_alerts', alertObj, { keepalive: true }).then(() => {
      alertObj._pendingSync = false;
      saveLocalMcqData();
    });
  }

  function lockExamDueToCheatViolation(elapsedSeconds) {
    const sExam = mcqState.studentExamSession;
    if (!sExam || !sExam.exam || sExam.isSubmitted || sExam.isLockedByCheat) return;

    sExam.isLockedByCheat = true;
    sExam.isOutsideTab = false;
    const secNum = Number(Math.max(5.1, elapsedSeconds || 5.1).toFixed(1));
    sExam.lastExitSeconds = secNum;
    sExam.exitEvents = sExam.exitEvents || [];
    sExam.exitEvents.push({
      at: new Date().toISOString(),
      durationSeconds: secNum,
      exceededGrace: true
    });

    if (sExam.visibilityTimerId) {
      clearInterval(sExam.visibilityTimerId);
      sExam.visibilityTimerId = null;
    }

    const stats = computeStudentCurrentScore(sExam.exam, sExam.answers);
    triggerDeviceExitWarningNotification(
      '⛔ تم إيقاف الامتحان!',
      `تجاوزت مهلة الخروج المسموحة (${secNum} ثانية). عد للتطبيق ومرّر بطاقة الـ NFC لإرسال إجاباتك المجمدة للتدريسي.`
    );

    pushStudentLivePresence('LOCKED_VIOLATION', {
      lastExitSeconds: secNum,
      message: `تجاوز 5 ثوانٍ (${secNum}ث) — تم إيقاف الإجابات بانتظار توثيق NFC`
    }, true);

    sendImmediateAttemptAlert(
      `غادر شاشة الامتحان لمدة ${secNum} ثانية (> 5 ثوانٍ) وتم إيقاف الإجابات وتجميدها بانتظار توثيق NFC — جاوب ${stats.answeredCount}/${sExam.exam.totalQuestions} (الدرجة الحالية: ${stats.currentAutoScore}/${sExam.exam.totalScore})`,
      'VIOLATION_LOCKED'
    );

    // Freeze UI & Show Mandatory NFC Verification Lock Screen
    const bodyBox = document.getElementById('stu-exam-questions-body');
    const footerBox = document.getElementById('stu-exam-footer-actions');
    const warnBanner = document.getElementById('stu-exam-cheat-warning');
    const lockOverlay = document.getElementById('stu-exam-violation-lock');
    const lockDetails = document.getElementById('stu-exam-violation-lock-details');

    if (bodyBox) bodyBox.classList.add('hidden');
    if (footerBox) footerBox.classList.add('hidden');
    if (warnBanner) warnBanner.classList.add('hidden');
    if (lockDetails) {
      lockDetails.textContent = `تم رصد مغادرتك للامتحان لمدة (${secNum} ثانية) متجاوزاً مهلة الـ 5 ثوانٍ. تم إيقاف جميع الأسئلة وتجميد إجاباتك الحالية فقط (${stats.answeredCount} من ${sExam.exam.totalQuestions} سؤال) وإبلاغ التدريسي مباشرة.`;
    }
    if (lockOverlay) {
      lockOverlay.classList.remove('hidden');
    }
  }

  window.verifyViolationExitWithNfc = function () {
    const sExam = mcqState.studentExamSession;
    if (!sExam || !sExam.exam || sExam.isSubmitted) return;
    const sess = getSession();
    verifyStudentNfcCard('VIOLATION_SUBMIT', sess, sExam.exam, function (verifiedNfcUid) {
      finalizeAndProcessStudentSubmission(true, 'CHEATING_LOCKED_NFC_VERIFIED', verifiedNfcUid);
    });
  };

  function handleVisibilityOrBlurLeave(triggerSource = 'مغادرة شاشة الامتحان') {
    const sExam = mcqState.studentExamSession;
    if (!sExam || !sExam.exam || sExam.isSubmitted || sExam.isLockedByCheat || sExam.isVerifyingNfc || sExam.isOutsideTab) return;
    if (sExam.armedAt && Date.now() < sExam.armedAt) return;

    sExam.isOutsideTab = true;
    sExam.leaveTimestamp = Date.now();
    sExam.warningCount += 1;

    triggerDeviceExitWarningNotification(
      '⚠️ تنبيه هام: ممنوع الخروج من الامتحان!',
      'دير بالك! عد إلى تطبيق حالات خلال 5 ثوانٍ وإلا سيتوقف الامتحان وتتجمد إجاباتك فوراً!'
    );

    const stats = computeStudentCurrentScore(sExam.exam, sExam.answers);
    pushStudentLivePresence('LEFT_SCREEN', {
      lastExitSeconds: 0,
      message: `${triggerSource} (محاولة #${sExam.warningCount})`
    }, true);

    sendImmediateAttemptAlert(
      `${triggerSource} (تحذير #${sExam.warningCount}) — بدأ عداد المهلة 5 ثوانٍ • جاوب ${stats.answeredCount}/${sExam.exam.totalQuestions} (الدرجة الحالية: ${stats.currentAutoScore}/${sExam.exam.totalScore})`,
      'ATTEMPT_EXIT'
    );

    const warnBanner = document.getElementById('stu-exam-cheat-warning');
    const warnText = document.getElementById('stu-exam-cheat-warning-text');
    if (warnBanner && warnText) {
      warnBanner.classList.remove('hidden', 'bg-amber-50', 'border-amber-300', 'text-amber-900');
      warnBanner.classList.add('bg-rose-50', 'border-rose-400', 'text-rose-950');
      warnText.textContent = '🚨 تحذير أمني صارم: ممنوع الخروج من التطبيق أو فتح نوافذ خارجية! تم إبلاغ التدريسي مباشرة — عد خلال 5 ثوانٍ وإلا سيتوقف الامتحان فوراً!';
    }

    if (sExam.visibilityTimerId) clearInterval(sExam.visibilityTimerId);
    // Wall-clock checker every 250ms (resilient against iOS/Android background timer throttling)
    sExam.visibilityTimerId = setInterval(() => {
      if (!sExam.isOutsideTab || sExam.isSubmitted || sExam.isLockedByCheat) {
        clearInterval(sExam.visibilityTimerId);
        sExam.visibilityTimerId = null;
        return;
      }
      const elapsedMs = Date.now() - (sExam.leaveTimestamp || Date.now());
      if (elapsedMs >= ANTI_CHEAT_GRACE_MS) {
        lockExamDueToCheatViolation(elapsedMs / 1000);
      }
    }, 250);
  }

  function lockExamDueToCustomCheatViolation(titleText, detailText, instructorAlertMsg) {
    const sExam = mcqState.studentExamSession;
    if (!sExam || !sExam.exam || sExam.isSubmitted || sExam.isLockedByCheat) return;

    sExam.isLockedByCheat = true;
    sExam.isOutsideTab = false;
    if (sExam.visibilityTimerId) {
      clearInterval(sExam.visibilityTimerId);
      sExam.visibilityTimerId = null;
    }

    dismissExamGuardModal();
    vibrateExamWarning([300, 120, 300, 120, 300]);
    playAlertTone(true);

    const stats = computeStudentCurrentScore(sExam.exam, sExam.answers);
    triggerDeviceExitWarningNotification(titleText, detailText);
    pushStudentLivePresence('LOCKED_VIOLATION', {
      lastExitSeconds: sExam.lastExitSeconds || 0,
      message: instructorAlertMsg
    }, true);
    sendImmediateAttemptAlert(
      `${instructorAlertMsg} — تم إيقاف وتجميد الامتحان (جاوب ${stats.answeredCount}/${sExam.exam.totalQuestions} • الدرجة الحالية: ${stats.currentAutoScore}/${sExam.exam.totalScore})`,
      'VIOLATION_LOCKED'
    );

    const bodyBox = document.getElementById('stu-exam-questions-body');
    const footerBox = document.getElementById('stu-exam-footer-actions');
    const warnBanner = document.getElementById('stu-exam-cheat-warning');
    const lockOverlay = document.getElementById('stu-exam-violation-lock');
    const lockTitle = document.getElementById('stu-exam-violation-lock-title');
    const lockDetails = document.getElementById('stu-exam-violation-lock-details');

    if (bodyBox) bodyBox.classList.add('hidden');
    if (footerBox) footerBox.classList.add('hidden');
    if (warnBanner) warnBanner.classList.add('hidden');
    if (lockTitle) lockTitle.textContent = titleText;
    if (lockDetails) lockDetails.textContent = detailText;
    if (lockOverlay) lockOverlay.classList.remove('hidden');
  }

  function handleTabletDrawingCheat(sourceLabel = 'رسم على الشاشة / استخدام قلم على الآيباد أو التابلت') {
    const sExam = mcqState.studentExamSession;
    if (!sExam || !sExam.exam || sExam.isSubmitted || sExam.isLockedByCheat || sExam.isVerifyingNfc) return;
    if (sExam.armedAt && Date.now() < sExam.armedAt) return;
    if (Date.now() - (sExam.lastDrawAlertAt || 0) < 1800) return;

    sExam.lastDrawAlertAt = Date.now();
    sExam.drawingViolationCount = (sExam.drawingViolationCount || 0) + 1;
    sExam.warningCount = (sExam.warningCount || 0) + 1;
    sExam.exitEvents = sExam.exitEvents || [];
    sExam.exitEvents.push({
      at: new Date().toISOString(),
      type: 'DRAWING_CHEAT',
      detail: sourceLabel,
      durationSeconds: 0,
      exceededGrace: sExam.drawingViolationCount >= 2
    });

    vibrateExamWarning([220, 90, 220]);
    playAlertTone(true);
    triggerDeviceExitWarningNotification(
      '🚨 تحذير غش: ممنوع الرسم على الشاشة!',
      'أي رسم أو كتابة أو استخدام قلم على شاشة الآيباد أو التابلت أثناء الامتحان يُعدّ محاولة غش وتم إبلاغ التدريسي فوراً.'
    );

    const stats = computeStudentCurrentScore(sExam.exam, sExam.answers);
    pushStudentLivePresence('LEFT_SCREEN', {
      lastExitSeconds: 0,
      message: `🚨 غش: ${sourceLabel} (#${sExam.drawingViolationCount})`
    }, true);
    sendImmediateAttemptAlert(
      `🚨 محاولة غش (${sourceLabel}) — المحاولة #${sExam.drawingViolationCount} • جاوب ${stats.answeredCount}/${sExam.exam.totalQuestions}`,
      'CHEAT_DRAWING'
    );

    const warnBanner = document.getElementById('stu-exam-cheat-warning');
    const warnText = document.getElementById('stu-exam-cheat-warning-text');
    if (warnBanner && warnText) {
      warnBanner.classList.remove('hidden', 'bg-amber-50', 'border-amber-300', 'text-amber-900');
      warnBanner.classList.add('bg-rose-50', 'border-rose-400', 'text-rose-950');
      warnText.textContent = `🚨 تحذير غش (#${sExam.drawingViolationCount}): يُمنع تماماً الرسم أو استخدام القلم أو الملاحظات السريعة على شاشة الآيباد أو التابلت أثناء الامتحان! تم إبلاغ التدريسي فوراً.`;
    }

    if (sExam.drawingViolationCount >= 2) {
      lockExamDueToCustomCheatViolation(
        '⛔ تم إيقاف الامتحان — تكرار الرسم على الشاشة',
        `تم رصد تكرار محاولة الرسم / استخدام القلم على الشاشة (${sExam.drawingViolationCount} مرات) أثناء الامتحان، مما يُعد مخالفة غش صريحة. تم تجميد الإجابات وإبلاغ التدريسي فوراً.`,
        `🚨 إيقاف بسبب تكرار الرسم/القلم على الآيباد أو التابلت (${sExam.drawingViolationCount} مرات)`
      );
      return;
    }

    showExamGuardModal({
      tone: 'danger',
      icon: '✏️',
      title: 'تحذير غش: ممنوع الرسم على الشاشة!',
      message: 'أي رسم أو استخدام قلم (Apple Pencil / S-Pen) أو فتح ملاحظات على شاشة الآيباد أو التابلت أثناء الامتحان يُعدّ غشاً! تم إبلاغ التدريسي الآن، وتكرارها سيوقف الامتحان فوراً.',
      badgeText: `مخالفة رسم رقم ${sExam.drawingViolationCount} — التحذير الأخير`,
      primaryText: 'فهمت — العودة للامتحان فوراً ✓'
    });
  }

  function handleScreenshotAttempt(sourceLabel = 'محاولة أخذ لقطة شاشة (Screenshot)') {
    const sExam = mcqState.studentExamSession;
    const isExamOrResultProtected = Boolean(
      sExam && sExam.exam && (
        (!sExam.isSubmitted && !sExam.isLockedByCheat && !sExam.isVerifyingNfc) ||
        sExam.isReviewingResult
      )
    );
    if (!isExamOrResultProtected) return;
    if (Date.now() - (sExam.lastScreenshotAlertAt || 0) < 1500) return;

    sExam.lastScreenshotAlertAt = Date.now();
    sExam.screenshotViolationCount = (sExam.screenshotViolationCount || 0) + 1;
    sExam.warningCount = (sExam.warningCount || 0) + 1;
    sExam.exitEvents = sExam.exitEvents || [];
    sExam.exitEvents.push({
      at: new Date().toISOString(),
      type: 'SCREENSHOT_ATTEMPT',
      detail: sExam.isReviewingResult ? `${sourceLabel} (أثناء مراجعة الأسئلة والنتيجة)` : sourceLabel,
      durationSeconds: 0,
      exceededGrace: false
    });

    // Instantly blur exam & result review screen to protect exam questions
    const shell = document.getElementById('stu-exam-shell') || document.getElementById('stu-exam-result-card');
    if (shell) shell.style.filter = 'blur(18px)';

    vibrateExamWarning([250, 80, 250]);
    playAlertTone(true);
    triggerDeviceExitWarningNotification(
      '📸 ممنوع أخذ لقطة شاشة للأسئلة!',
      'يُمنع منعاً باتاً تصوير شاشة الامتحان أو شاشة مراجعة الأسئلة، وقد تم إبلاغ التدريسي فوراً.'
    );

    const stats = computeStudentCurrentScore(sExam.exam, sExam.answers);
    if (!sExam.isReviewingResult) {
      pushStudentLivePresence('LEFT_SCREEN', {
        lastExitSeconds: 0,
        message: `📸 ${sourceLabel} (#${sExam.screenshotViolationCount})`
      }, true);
    }
    sendImmediateAttemptAlert(
      `📸 ${sourceLabel}${sExam.isReviewingResult ? ' (أثناء عرض النتيجة والأسئلة)' : ''} (المحاولة #${sExam.screenshotViolationCount}) — جاوب ${stats.answeredCount}/${sExam.exam.totalQuestions}`,
      'CHEAT_SCREENSHOT'
    );

    const warnBanner = document.getElementById('stu-exam-cheat-warning');
    const warnText = document.getElementById('stu-exam-cheat-warning-text');
    if (warnBanner && warnText && !sExam.isReviewingResult) {
      warnBanner.classList.remove('hidden', 'bg-amber-50', 'border-amber-300', 'text-amber-900');
      warnBanner.classList.add('bg-rose-50', 'border-rose-400', 'text-rose-950');
      warnText.textContent = `📸 تحذير صارم (#${sExam.screenshotViolationCount}): يُمنع أخذ لقطة شاشة (Screenshot) أو تسجيل الشاشة أثناء الامتحان! تم تسجيل المحاولة وإبلاغ التدريسي.`;
    }

    showExamGuardModal({
      tone: 'danger',
      icon: '📸',
      title: sExam.isReviewingResult ? 'ممنوع تصوير أسئلة الامتحان والنتيجة!' : 'ممنوع أخذ لقطة شاشة أثناء الامتحان!',
      message: 'تم رصد محاولة تصوير أو تسجيل الشاشة. يُمنع منعاً باتاً التقاط صور لأسئلة الامتحان أو مراجعة الإجابات، وقد تم إشعار التدريسي فوراً.',
      badgeText: `حماية صارمة ضد السكرين #${sExam.screenshotViolationCount}`,
      primaryText: sExam.isReviewingResult ? 'فهمت — العودة للنتيجة ✓' : 'فهمت — العودة للامتحان ✓'
    });
  }
  window.__onNativeScreenshotAttempt = function (src) {
    handleScreenshotAttempt(src === 'iOS_SCREEN_RECORDING' ? 'تشغيل تسجيل الشاشة أثناء الامتحان' : 'محاولة أخذ لقطة شاشة (Screenshot)');
  };

  function handleSplitScreenAttempt(sourceLabel = 'محاولة تقسيم الشاشة / فتح نافذة جانبية') {
    const sExam = mcqState.studentExamSession;
    if (!sExam || !sExam.exam || sExam.isSubmitted || sExam.isLockedByCheat || sExam.isVerifyingNfc) return;
    if (sExam.armedAt && Date.now() < sExam.armedAt) return;
    if (Date.now() - (sExam.lastSplitAlertAt || 0) < 2000) return;

    sExam.lastSplitAlertAt = Date.now();
    sExam.splitScreenViolationCount = (sExam.splitScreenViolationCount || 0) + 1;

    vibrateExamWarning([200, 90, 200]);
    playAlertTone(true);
    triggerDeviceExitWarningNotification(
      '📱 ممنوع تقسيم الشاشة أثناء الامتحان!',
      'أغلق النافذة الجانبية وأعد التطبيق لوضع ملء الشاشة فوراً خلال 5 ثوانٍ وإلا سيتوقف الامتحان!'
    );

    showExamGuardModal({
      tone: 'danger',
      icon: '📱',
      title: 'ممنوع تقسيم الشاشة أثناء الامتحان!',
      message: 'تم رصد محاولة تقسيم الشاشة أو فتح تطبيق جانبي. يرجى إغلاق النافذة الثانية والعودة لوضع ملء الشاشة فوراً خلال 5 ثوانٍ وإلا سيتوقف الامتحان تلقائياً.',
      badgeText: `تحذير تقسيم شاشة #${sExam.splitScreenViolationCount} — تم إبلاغ التدريسي`,
      primaryText: 'عدت لوضع ملء الشاشة ✓'
    });

    handleVisibilityOrBlurLeave(sourceLabel);
  }
  window.__onNativeSplitScreenAttempt = function () {
    handleSplitScreenAttempt('محاولة تقسيم الشاشة (Split Screen)');
  };

  // Pointer & Touch Drawing Detector (Stylus/Apple Pencil/S-Pen + Tablet Screen Drawing & Corner Quick-Note)
  let _examStroke = null;

  function onExamPointerDown(e) {
    const sExam = mcqState.studentExamSession;
    if (!sExam || !sExam.exam || sExam.isSubmitted || sExam.isLockedByCheat || sExam.isVerifyingNfc) return;
    if (sExam.armedAt && Date.now() < sExam.armedAt) return;

    // 1. ANY Stylus / Apple Pencil / S-Pen touch during exam is immediately flagged as drawing/cheating!
    if (e.pointerType === 'pen') {
      e.preventDefault();
      handleTabletDrawingCheat('استخدام قلم رسم إلكتروني (Apple Pencil / S-Pen) على الشاشة');
      return;
    }

    // 2. Track stroke geometry on iPad / Tablet for corner Quick-Note & drawing gestures
    if (isTabletOrIpadDevice() && e.pointerType === 'touch') {
      const vw = window.innerWidth || 1024;
      const vh = window.innerHeight || 768;
      const nearBottomCorner = e.clientY > vh - 75 && (e.clientX < 85 || e.clientX > vw - 85);
      _examStroke = {
        id: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        maxDx: 0,
        maxDy: 0,
        nearBottomCorner,
        startedAt: Date.now()
      };
    }
  }

  function onExamPointerMove(e) {
    const sExam = mcqState.studentExamSession;
    if (!sExam || !sExam.exam || sExam.isSubmitted || sExam.isLockedByCheat || sExam.isVerifyingNfc) return;
    if (e.pointerType === 'pen') {
      e.preventDefault();
      handleTabletDrawingCheat('الرسم بقلم إلكتروني على شاشة الآيباد أو التابلت');
      return;
    }
    if (_examStroke && e.pointerId === _examStroke.id) {
      const dx = Math.abs(e.clientX - _examStroke.startX);
      const dy = Math.abs(e.clientY - _examStroke.startY);
      if (dx > _examStroke.maxDx) _examStroke.maxDx = dx;
      if (dy > _examStroke.maxDy) _examStroke.maxDy = dy;

      // Corner Quick-Note / Screenshot Markup inward diagonal swipe on iPad/Tablet
      if (_examStroke.nearBottomCorner && dx > 35 && dy > 35) {
        _examStroke = null;
        handleTabletDrawingCheat('سحب من زاوية الآيباد/التابلت لفتح ملاحظات أو رسم لقطة شاشة');
        return;
      }

      // Sustained horizontal/diagonal drawing stroke across screen on iPad/Tablet (not vertical scroll)
      if (dx > 75 && dx > dy * 1.25) {
        _examStroke = null;
        handleTabletDrawingCheat('حركة رسم/تخطيط على شاشة الآيباد أو التابلت');
      }
    }
  }

  function onExamPointerUp(e) {
    if (_examStroke && e.pointerId === _examStroke.id) {
      _examStroke = null;
    }
  }

  function onExamTouchStartGuard(e) {
    const sExam = mcqState.studentExamSession;
    const isProtected = Boolean(sExam && sExam.exam && ((!sExam.isSubmitted && !sExam.isLockedByCheat && !sExam.isVerifyingNfc) || sExam.isReviewingResult));
    if (!isProtected) return;
    // 3-finger screenshot / annotation gesture on Android phones, tablets, and iPads
    if (e.touches && e.touches.length >= 3) {
      e.preventDefault();
      handleScreenshotAttempt('محاولة لقطة شاشة أو إيماءة بثلاث أصابع');
    }
  }

  function onExamScreenshotKeyDown(e) {
    const sExam = mcqState.studentExamSession;
    const isProtected = Boolean(sExam && sExam.exam && ((!sExam.isSubmitted && !sExam.isLockedByCheat) || sExam.isReviewingResult));
    if (!isProtected) return;
    const key = (e.key || '').toLowerCase();
    const isPrintScreen = key === 'printscreen' || e.keyCode === 44;
    const isMacShot = e.metaKey && e.shiftKey && ['3', '4', '5', 's'].includes(key);
    const isWinShot = (e.ctrlKey || e.metaKey) && e.shiftKey && key === 's';
    if (isPrintScreen || isMacShot || isWinShot) {
      e.preventDefault();
      handleScreenshotAttempt('محاولة أخذ لقطة شاشة عبر اختصار لوحة المفاتيح');
    }
  }

  function showExitWarningBeforeLeave() {
    const sExam = mcqState.studentExamSession;
    if (!sExam || !sExam.exam || sExam.isSubmitted) return;
    if (sExam.isLockedByCheat) {
      window.verifyViolationExitWithNfc();
      return;
    }
    vibrateExamWarning([140, 70, 140]);
    playAlertTone(false);
    showExamGuardModal({
      tone: 'warn',
      icon: '🚪',
      title: 'تنبيه: أنت داخل امتحان فعّال!',
      message: 'لا يُسمح بالخروج المباشر من الامتحان قبل تسليم إجاباتك. إذا أردت إكمال الأسئلة اضغط «العودة لإكمال الامتحان»، أو يمكنك تسليم إجاباتك الآن عبر بطاقة NFC.',
      badgeText: 'ممنوع الخروج المباشر قبل التسليم',
      primaryText: 'العودة لإكمال الامتحان ✓',
      secondaryText: 'تسليم الإجابات وإنهاء الامتحان 📡',
      onSecondary: () => {
        submitStudentMcqExam(false, 'NORMAL_SUBMIT');
      }
    });
  }
  window.__onNativeExamBackAttempt = showExitWarningBeforeLeave;

  function onExamPopStateBlock() {
    const sExam = mcqState.studentExamSession;
    if (!sExam || !sExam.exam || sExam.isSubmitted || sExam.isLockedByCheat) return;
    try {
      window.history.pushState({ examLocked: true }, document.title, window.location.href);
    } catch (e) {}
    sExam.warningCount += 1;
    vibrateExamWarning([160, 80, 160]);
    triggerDeviceExitWarningNotification(
      '⛔ تنبيه: ممنوع الخروج من الامتحان!',
      'لا يمكنك الخروج المباشر قبل تسليم إجاباتك!'
    );
    pushStudentLivePresence('RETURNED_IN_TIME', {
      lastExitSeconds: 0.5,
      message: `حاول الضغط على زر الرجوع (تحذير #${sExam.warningCount})`
    });
    sendImmediateAttemptAlert(`حاول الضغط على زر الرجوع للخروج من الامتحان وتم تحذيره ومنعه (تحذير #${sExam.warningCount})`);

    const warnBanner = document.getElementById('stu-exam-cheat-warning');
    const warnText = document.getElementById('stu-exam-cheat-warning-text');
    if (warnBanner && warnText) {
      warnBanner.classList.remove('hidden', 'bg-amber-50', 'border-amber-300', 'text-amber-900');
      warnBanner.classList.add('bg-rose-50', 'border-rose-400', 'text-rose-950');
      warnText.textContent = `⛔ تنبيه: يُمنع الخروج المباشر من الامتحان أو الرجوع للخلف — تم منع المحاولة وإبلاغ التدريسي (تحذير #${sExam.warningCount}).`;
    }
    showExitWarningBeforeLeave();
  }

  function handleVisibilityOrFocusReturn() {
    const sExam = mcqState.studentExamSession;
    if (!sExam || !sExam.exam || sExam.isSubmitted || sExam.isLockedByCheat || !sExam.isOutsideTab) return;

    const elapsedMs = Date.now() - (sExam.leaveTimestamp || Date.now());
    const elapsedSec = Number((elapsedMs / 1000).toFixed(1));

    if (sExam.visibilityTimerId) {
      clearInterval(sExam.visibilityTimerId);
      sExam.visibilityTimerId = null;
    }

    // If student was away > 5 seconds (even if mobile OS paused JS timers while backgrounded!) -> LOCK IMMEDIATELY!
    if (elapsedMs >= ANTI_CHEAT_GRACE_MS) {
      lockExamDueToCheatViolation(elapsedSec);
      return;
    }

    // Returned within the 5-second grace window -> record exact seconds & alert instructor
    sExam.isOutsideTab = false;
    sExam.lastExitSeconds = elapsedSec;
    sExam.exitEvents = sExam.exitEvents || [];
    sExam.exitEvents.push({
      at: new Date().toISOString(),
      durationSeconds: elapsedSec,
      exceededGrace: false
    });

    pushStudentLivePresence('RETURNED_IN_TIME', {
      lastExitSeconds: elapsedSec,
      message: `عاد للامتحان خلال ${elapsedSec} ثانية (ضمن مهلة 5 ثوانٍ)`
    });

    const warnBanner = document.getElementById('stu-exam-cheat-warning');
    const warnText = document.getElementById('stu-exam-cheat-warning-text');
    if (warnBanner && warnText) {
      warnBanner.classList.remove('hidden', 'bg-rose-50', 'border-rose-400', 'text-rose-950');
      warnBanner.classList.add('bg-amber-50', 'border-amber-400', 'text-amber-950');
      warnText.textContent = `⚠️ تحذير (${sExam.warningCount}): خرجت من الامتحان لمدة ${elapsedSec} ثانية وعدت قبل انتهاء الـ 5 ثوانٍ — تم إبلاغ التدريسي بهذه المحاولة! الخروج لأكثر من 5 ثوانٍ يوقف الامتحان نهائياً.`;
    }
  }

  function onDocumentVisibilityChange() {
    if (document.hidden) {
      handleVisibilityOrBlurLeave('مغادرة التطبيق / تبديل الشاشة');
    } else {
      handleVisibilityOrFocusReturn();
    }
  }

  function onWindowBlur() {
    // Catches split-screen, floating notes, Slide Over on iPad, multi-window overlays!
    handleVisibilityOrBlurLeave('فقدان التركيز / فتح نافذة خارجية أو ملاحظات');
  }

  function onWindowFocus() {
    if (!document.hidden) {
      handleVisibilityOrFocusReturn();
    }
  }

  function onWindowPageHide() {
    handleVisibilityOrBlurLeave('إخفاء أو تصغير التطبيق');
  }

  function onExamSplitScreenResize() {
    const sExam = mcqState.studentExamSession;
    if (!sExam || !sExam.exam || sExam.isSubmitted || sExam.isLockedByCheat || sExam.isVerifyingNfc) return;
    if (sExam.armedAt && Date.now() < sExam.armedAt) return;
    const initW = sExam.initialWindowWidth || 0;
    const initH = sExam.initialWindowHeight || 0;
    const curW = window.innerWidth || 0;
    const curH = window.innerHeight || 0;
    const activeTag = (document.activeElement?.tagName || '').toLowerCase();
    const isTyping = activeTag === 'input' || activeTag === 'textarea';
    const isWidthSplit = initW > 300 && curW > 0 && curW < initW * 0.82;
    const isHeightSplit = !isTyping && initH > 480 && curH > 0 && curH < initH * 0.70;
    if (isWidthSplit || isHeightSplit) {
      handleSplitScreenAttempt('محاولة تقسيم الشاشة / فتح نافذة جانبية');
    }
  }

  function onExamBeforeUnload(e) {
    const sExam = mcqState.studentExamSession;
    if (sExam && sExam.exam && !sExam.isSubmitted) {
      e.preventDefault();
      e.returnValue = 'تنبيه: ممنوع الخروج من الامتحان قبل التسليم!';
      return e.returnValue;
    }
  }

  function onBlockExamCopyContext(e) {
    const sExam = mcqState.studentExamSession;
    if (sExam && sExam.exam && (!sExam.isSubmitted || sExam.isReviewingResult)) {
      e.preventDefault();
    }
  }

  function attachVisibilityAntiCheatListeners() {
    detachVisibilityAntiCheatListeners();
    try {
      for (let i = 0; i < 5; i++) {
        window.history.pushState({ examLocked: true }, document.title, window.location.href);
      }
    } catch (e) {}
    document.addEventListener('visibilitychange', onDocumentVisibilityChange);
    window.addEventListener('blur', onWindowBlur);
    window.addEventListener('focus', onWindowFocus);
    window.addEventListener('pagehide', onWindowPageHide);
    window.addEventListener('resize', onExamSplitScreenResize);
    window.addEventListener('popstate', onExamPopStateBlock);
    window.addEventListener('beforeunload', onExamBeforeUnload);
    window.addEventListener('keydown', onExamScreenshotKeyDown, true);
    document.addEventListener('pointerdown', onExamPointerDown, { passive: false, capture: true });
    document.addEventListener('pointermove', onExamPointerMove, { passive: false, capture: true });
    document.addEventListener('pointerup', onExamPointerUp, true);
    document.addEventListener('touchstart', onExamTouchStartGuard, { passive: false, capture: true });
    document.addEventListener('contextmenu', onBlockExamCopyContext);
    document.addEventListener('copy', onBlockExamCopyContext);
    document.addEventListener('cut', onBlockExamCopyContext);
    document.addEventListener('paste', onBlockExamCopyContext);
  }

  function detachVisibilityAntiCheatListeners() {
    document.removeEventListener('visibilitychange', onDocumentVisibilityChange);
    window.removeEventListener('blur', onWindowBlur);
    window.removeEventListener('focus', onWindowFocus);
    window.removeEventListener('pagehide', onWindowPageHide);
    window.removeEventListener('resize', onExamSplitScreenResize);
    window.removeEventListener('popstate', onExamPopStateBlock);
    window.removeEventListener('beforeunload', onExamBeforeUnload);
    window.removeEventListener('keydown', onExamScreenshotKeyDown, true);
    document.removeEventListener('pointerdown', onExamPointerDown, true);
    document.removeEventListener('pointermove', onExamPointerMove, true);
    document.removeEventListener('pointerup', onExamPointerUp, true);
    document.removeEventListener('touchstart', onExamTouchStartGuard, true);
    document.removeEventListener('contextmenu', onBlockExamCopyContext);
    document.removeEventListener('copy', onBlockExamCopyContext);
    document.removeEventListener('cut', onBlockExamCopyContext);
    document.removeEventListener('paste', onBlockExamCopyContext);
    _examStroke = null;
    const sExam = mcqState.studentExamSession;
    if (sExam.visibilityTimerId) {
      clearInterval(sExam.visibilityTimerId);
      sExam.visibilityTimerId = null;
    }
    if (sExam.presenceDebounceId) {
      clearTimeout(sExam.presenceDebounceId);
      sExam.presenceDebounceId = null;
    }
  }

  async function resetStudentExamAttempt(submissionId) {
    if (!submissionId) return;
    const ok = typeof window.halatConfirmDelete === 'function'
      ? await window.halatConfirmDelete({
          title: 'هل أنت متأكد من حذف المحاولة؟',
          message: 'سيتم حذف إجابة ودرجة الطالب نهائياً من المنصة والسماح له بإعادة الامتحان.'
        })
      : confirm('هل تريد حذف هذه المحاولة والسماح للطالب بالدخول للامتحان مجدداً؟');
    if (!ok) return;

    addMcqDeletedId('mcq_deleted_sub_ids', submissionId);
    mcqState.submissions = mcqState.submissions.filter(s => s.id !== submissionId);
    saveLocalMcqData();

    renderInstructorLiveMonitor();
    renderInstructorGradingPanel();
    renderInstructorExamHistory();
    if (typeof window.renderInstructorStudentsGradebook === 'function') window.renderInstructorStudentsGradebook();

    await cloudDeleteItem('exam_submissions', submissionId);
    if (typeof window.halatShowToast === 'function') window.halatShowToast('✅ تم حذف المحاولة نهائياً من المنصة بالكامل.');
  }
  window.resetStudentExamAttempt = resetStudentExamAttempt;

  async function triggerCheatForcedTermination() {
    lockExamDueToCheatViolation(5.1);
  }

  function showCalmActionConfirm({ title, message, confirmText = 'تأكيد', cancelText = 'إلغاء' }) {
    return new Promise((resolve) => {
      try {
        const prev = document.getElementById('halat-calm-confirm-modal');
        if (prev) prev.remove();
        const overlay = document.createElement('div');
        overlay.id = 'halat-calm-confirm-modal';
        overlay.setAttribute('dir', 'rtl');
        overlay.style.cssText = 'position:fixed;inset:0;z-index:100045;background:rgba(15,23,42,0.58);backdrop-filter:blur(5px);display:flex;align-items:center;justify-content:center;padding:16px;';
        overlay.innerHTML = `
          <div style="width:100%;max-width:380px;background:#ffffff;border:1px solid #e2e8f0;border-radius:24px;overflow:hidden;box-shadow:0 24px 50px -12px rgba(15,23,42,0.35);text-align:center;">
            <div style="padding:18px 20px;background:linear-gradient(135deg,#0f766e 0%,#059669 100%);color:#fff;">
              <img src="assets/emtihanati-logo.png?v=20261210" alt="حالات" style="width:44px;height:44px;border-radius:14px;background:#fff;padding:3px;margin:0 auto 8px;display:block;object-fit:cover;">
              <div style="font-size:15px;font-weight:900;">${escapeHtml(title || 'تأكيد الإجراء')}</div>
            </div>
            <div style="padding:18px 20px 20px;">
              <p style="margin:0 0 18px;font-size:13px;font-weight:700;color:#475569;line-height:1.8;white-space:pre-line;">${escapeHtml(message || '')}</p>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">
                <button type="button" id="halat-calm-confirm-ok" style="padding:11px 12px;border-radius:13px;border:none;background:#059669;color:#fff;font-size:13px;font-weight:900;cursor:pointer;">${escapeHtml(confirmText)}</button>
                <button type="button" id="halat-calm-confirm-cancel" style="padding:11px 12px;border-radius:13px;border:1.5px solid #cbd5e1;background:#f8fafc;color:#334155;font-size:13px;font-weight:800;cursor:pointer;">${escapeHtml(cancelText)}</button>
              </div>
            </div>
          </div>
        `;
        const finish = (v) => { overlay.remove(); resolve(v); };
        overlay.querySelector('#halat-calm-confirm-ok')?.addEventListener('click', () => finish(true));
        overlay.querySelector('#halat-calm-confirm-cancel')?.addEventListener('click', () => finish(false));
        overlay.addEventListener('click', (e) => { if (e.target === overlay) finish(false); });
        document.body.appendChild(overlay);
      } catch (e) {
        resolve(confirm(message || title || 'هل أنت متأكد؟'));
      }
    });
  }

  async function submitStudentMcqExam(isForced = false, terminationReason = 'NORMAL_SUBMIT') {
    const sExam = mcqState.studentExamSession;
    if (!sExam.exam || sExam.isSubmitted) return;

    if (sExam.isLockedByCheat) {
      window.verifyViolationExitWithNfc();
      return;
    }

    if (!isForced) {
      const answeredCount = Object.keys(sExam.answers).length;
      if (answeredCount < sExam.exam.totalQuestions) {
        const proceed = await showCalmActionConfirm({
          title: 'تأكيد تسليم الامتحان',
          message: `لقد أجبت على ${answeredCount} من أصل ${sExam.exam.totalQuestions} سؤال.\nهل أنت متأكد من تسليم الامتحان وحساب درجتك الآن؟`,
          confirmText: 'نعم، سلّم الامتحان ✓',
          cancelText: 'العودة للأسئلة'
        });
        if (!proceed) return;
      }

      // Mandatory NFC verification on exam submission as well:
      const sess = getSession();
      verifyStudentNfcCard('SUBMIT', sess, sExam.exam, function (verifiedNfcUid) {
        finalizeAndProcessStudentSubmission(false, terminationReason, verifiedNfcUid);
      });
      return;
    }

    // Forced submission (e.g., exam time expired)
    await finalizeAndProcessStudentSubmission(true, terminationReason, 'TIME_EXPIRED_AUTO');
  }

  async function finalizeAndProcessStudentSubmission(isForced, terminationReason, verifiedNfcUid) {
    const sExam = mcqState.studentExamSession;
    if (!sExam.exam || sExam.isSubmitted) return;

    if (sExam.timerIntervalId) {
      clearInterval(sExam.timerIntervalId);
      sExam.timerIntervalId = null;
    }

    sExam.isSubmitted = true;
    // CRITICAL: Keep screenshot/recording/copy lock ACTIVE during spinner & one-time Q&A result review until student taps OK!
    sExam.isReviewingResult = true;
    setNativeExamSecureMode(true);

    const bodyBox = document.getElementById('stu-exam-questions-body');
    const footerBox = document.getElementById('stu-exam-footer-actions');
    const resultBox = document.getElementById('stu-exam-result-card');
    const warnBanner = document.getElementById('stu-exam-cheat-warning');
    const lockOverlay = document.getElementById('stu-exam-violation-lock');
    const examHeaderBar = document.querySelector('#stu-exam-shell > div:first-child') || document.querySelector('#modal-student-mcq-exam > div > div:first-child');

    if (examHeaderBar) examHeaderBar.classList.add('hidden');
    if (bodyBox) bodyBox.classList.add('hidden');
    if (footerBox) footerBox.classList.add('hidden');
    if (warnBanner) warnBanner.classList.add('hidden');
    if (lockOverlay) lockOverlay.classList.add('hidden');

    // Step 1: Calm branded loading spinner while auto-grading & syncing
    if (resultBox) {
      resultBox.classList.remove('hidden');
      resultBox.innerHTML = `
        <div class="min-h-[60vh] flex flex-col items-center justify-center text-center p-6 space-y-5 select-none" dir="rtl">
          <div class="relative w-24 h-24 flex items-center justify-center">
            <div class="absolute inset-0 rounded-full border-4 border-emerald-100 border-t-emerald-600 animate-spin"></div>
            <img src="assets/emtihanati-logo.png?v=20261210" alt="شعار حالات" class="w-16 h-16 rounded-full object-cover bg-white p-1 shadow-sm">
          </div>
          <div class="space-y-1.5">
            <h4 class="text-base sm:text-lg font-black text-slate-900">جاري تصحيح إجاباتك وحساب الدرجة...</h4>
            <p class="text-xs text-slate-500 font-semibold">يرجى الانتظار لحظات، يتم تجهيز نتيجتك وإرسالها إلى التدريسي</p>
          </div>
        </div>
      `;
    }

    const spinnerMinWait = new Promise(r => setTimeout(r, 1100));

    const sess = getSession();
    const exam = sExam.exam;
    const nowIso = new Date().toISOString();

    let correctCount = 0;
    let answeredCount = 0;
    const questionGrades = {};
    (exam.questions || []).forEach((q, idx) => {
      const selected = sExam.answers[idx];
      const hasAnswer = selected !== undefined && selected !== null;
      if (hasAnswer) answeredCount += 1;
      const isCorrect = hasAnswer && selected === q.correctIndex;
      if (isCorrect) correctCount += 1;
      questionGrades[idx] = {
        selectedOption: hasAnswer ? selected : null,
        correctOption: q.correctIndex,
        isCorrect,
        pointsAwarded: isCorrect ? Number(exam.pointsPerQuestion || 0) : 0
      };
    });

    const wrongCount = Math.max(0, (exam.totalQuestions || (exam.questions || []).length) - correctCount);
    const autoEarnedScore = Number((correctCount * Number(exam.pointsPerQuestion || 0)).toFixed(2));
    const percentage = exam.totalScore > 0 ? Math.round((autoEarnedScore / exam.totalScore) * 100) : 0;

    const submission = {
      id: 'sub_' + exam.id + '_' + (sess?.id || Date.now()),
      examId: exam.id,
      collegeId: exam.collegeId,
      instructorId: exam.instructorId,
      instructorName: exam.instructorName || '',
      subject: exam.subject,
      examTitle: exam.subject,
      examType: exam.examType || 'امتحان يومي',
      studentId: sess?.id || 'unknown',
      studentName: sess?.name || 'طالب',
      studentUsername: sess?.username || '',
      stage: sess?.stage || exam.stage,
      group: sess?.group || exam.group,
      answers: { ...sExam.answers },
      questionGrades,
      answeredCount,
      correctCount,
      wrongCount,
      totalQuestions: exam.totalQuestions || (exam.questions || []).length,
      autoEarnedScore,
      earnedScore: autoEarnedScore,
      totalScore: exam.totalScore,
      percentage,
      gradingStatus: 'APPROVED', // Auto-graded immediately from instructor's answer key!
      approvedBy: 'التصحيح التلقائي',
      approvedAt: nowIso,
      instructorNote: '',
      terminationReason,
      exitDurationSeconds: sExam.lastExitSeconds || 0,
      exitEvents: Array.isArray(sExam.exitEvents) ? sExam.exitEvents : [],
      warningCount: sExam.warningCount || 0,
      nfcSubmissionUid: verifiedNfcUid || 'VERIFIED',
      submittedAt: nowIso,
      updatedAt: nowIso
    };

    mcqState.submissions = mergeById(mcqState.submissions, [{ ...submission, _pendingSync: true }]);
    saveLocalMcqData();
    broadcastRealtimeEvent('EXAM_SUBMITTED', submission);

    // Update live presence to SUBMITTED
    pushStudentLivePresence('SUBMITTED', {
      lastExitSeconds: sExam.lastExitSeconds || 0,
      message: terminationReason === 'CHEATING_LOCKED_NFC_VERIFIED' ? 'سُلّم بـ NFC بعد مخالفة' : `تم التسليم (${autoEarnedScore}/${exam.totalScore})`
    });

    await Promise.all([
      spinnerMinWait,
      cloudPushItem('exam_submissions', submission).catch(() => {})
    ]);

    mcqState.submissions = mergeById(mcqState.submissions, [submission]);
    saveLocalMcqData();

    // Step 2: Calm, modern, branded Result & One-Time Q&A Review (Screenshot LOCKED until OK!)
    if (resultBox) {
      const letters = ['A', 'B', 'C', 'D', 'E'];
      const scoreTone = percentage >= 75
        ? { ring: 'border-emerald-200 bg-emerald-50/70', text: 'text-emerald-700', badge: 'bg-emerald-100 text-emerald-800', label: 'أداء ممتاز' }
        : percentage >= 50
          ? { ring: 'border-sky-200 bg-sky-50/70', text: 'text-sky-700', badge: 'bg-sky-100 text-sky-800', label: 'ناجح' }
          : { ring: 'border-rose-200 bg-rose-50/70', text: 'text-rose-700', badge: 'bg-rose-100 text-rose-800', label: 'يحتاج مراجعة' };

      const questionsHtml = (exam.questions || []).map((q, qIdx) => {
        const sel = sExam.answers[qIdx];
        const hasAns = sel !== undefined && sel !== null;
        const isCorrect = hasAns && sel === q.correctIndex;
        const stuText = hasAns && q.options[sel] !== undefined ? `${letters[sel]}) ${q.options[sel]}` : 'لم تتم الإجابة';
        const corText = q.options[q.correctIndex] !== undefined ? `${letters[q.correctIndex]}) ${q.options[q.correctIndex]}` : '-';

        return `
          <div class="p-4 rounded-2xl bg-white border ${isCorrect ? 'border-emerald-200/90' : 'border-rose-200/90'} shadow-xs space-y-2.5">
            <div class="flex items-start justify-between gap-2.5">
              <div class="flex items-start gap-2 min-w-0">
                <span class="w-6 h-6 rounded-lg ${isCorrect ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'} font-latin font-black text-[11px] flex items-center justify-center shrink-0 mt-0.5">${qIdx + 1}</span>
                <p class="text-xs sm:text-sm font-bold text-slate-800 leading-relaxed" dir="auto">${escapeHtml(q.text)}</p>
              </div>
              <span class="px-2.5 py-0.5 rounded-full text-[10.5px] font-black shrink-0 ${isCorrect ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-rose-50 text-rose-700 border border-rose-200'}">
                ${isCorrect ? '✓ صح' : '✕ خطأ'}
              </span>
            </div>

            <div class="grid grid-cols-1 ${isCorrect ? '' : 'sm:grid-cols-2'} gap-2 text-xs">
              <div class="p-2.5 rounded-xl ${isCorrect ? 'bg-emerald-50/70 border border-emerald-200/70 text-emerald-950' : 'bg-rose-50/70 border border-rose-200/70 text-rose-950'}">
                <span class="text-[10px] font-bold opacity-70 block mb-0.5">إجابتك:</span>
                <strong class="font-bold" dir="auto">${escapeHtml(stuText)}</strong>
              </div>
              ${!isCorrect ? `
                <div class="p-2.5 rounded-xl bg-teal-50/70 border border-teal-200/80 text-teal-950">
                  <span class="text-[10px] font-bold text-teal-700 block mb-0.5">الإجابة الصحيحة:</span>
                  <strong class="font-bold" dir="auto">${escapeHtml(corText)}</strong>
                </div>
              ` : ''}
            </div>
          </div>
        `;
      }).join('');

      resultBox.innerHTML = `
        <div class="max-w-3xl mx-auto space-y-5 pb-6 select-none" dir="rtl" style="-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;">
          <!-- Branded Calm Header -->
          <div class="p-5 sm:p-6 rounded-3xl bg-gradient-to-l from-slate-50 via-white to-emerald-50/60 border border-slate-200/90 shadow-xs space-y-4">
            <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div class="flex items-center gap-3">
                <img src="assets/emtihanati-logo.png?v=20261210" alt="حالات" class="w-12 h-12 rounded-2xl border border-emerald-200 bg-white p-0.5 object-cover shadow-xs shrink-0">
                <div>
                  <span class="text-[10.5px] font-black text-emerald-700 block">منظومة حالات • نتيجة الامتحان الفورية</span>
                  <h4 class="text-base sm:text-lg font-black text-slate-900">${escapeHtml(exam.subject)}</h4>
                  <p class="text-[11px] font-semibold text-slate-500">${escapeHtml(exam.examType || 'امتحان')} • المشرف: ${escapeHtml(exam.instructorName || 'التدريسي')}</p>
                </div>
              </div>
              <span class="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-900 text-white text-[10.5px] font-bold self-start sm:self-center">
                <span>🔒</span>
                <span>ممنوع تصوير الشاشة</span>
              </span>
            </div>

            <!-- Calm Score Summary Strip -->
            <div class="grid grid-cols-3 gap-2.5">
              <div class="p-3.5 rounded-2xl border ${scoreTone.ring} text-center">
                <span class="text-[10.5px] font-bold text-slate-500 block">درجتك النهائية</span>
                <span class="text-xl sm:text-2xl font-black font-latin ${scoreTone.text} block mt-0.5">${autoEarnedScore} / ${exam.totalScore}</span>
                <span class="inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-black ${scoreTone.badge}">${percentage}% • ${scoreTone.label}</span>
              </div>
              <div class="p-3.5 rounded-2xl bg-white border border-emerald-200/80 text-center flex flex-col justify-center">
                <span class="text-[10.5px] font-bold text-slate-500 block">إجابات صحيحة</span>
                <span class="text-xl sm:text-2xl font-black font-latin text-emerald-600 mt-0.5">${correctCount}</span>
              </div>
              <div class="p-3.5 rounded-2xl bg-white border border-rose-200/80 text-center flex flex-col justify-center">
                <span class="text-[10.5px] font-bold text-slate-500 block">أخطاء</span>
                <span class="text-xl sm:text-2xl font-black font-latin text-rose-600 mt-0.5">${wrongCount}</span>
              </div>
            </div>
          </div>

          <!-- Questions & Mistakes One-Time Review -->
          <div class="space-y-2.5">
            <div class="flex items-center justify-between px-1">
              <h5 class="text-xs sm:text-sm font-black text-slate-800">مراجعة الأسئلة والأجوبة الصحيحة (عرض لمرة واحدة فقط)</h5>
              <span class="text-[11px] font-bold text-slate-400 font-latin">${(exam.questions || []).length} سؤال</span>
            </div>
            <div class="space-y-2.5">
              ${questionsHtml}
            </div>
          </div>

          <!-- One-Time Notice & Prominent OK Button -->
          <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-center space-y-3">
            <p class="text-[11px] sm:text-xs font-semibold text-slate-600 leading-relaxed">
              تم إرسال درجتك وتفاصيل إجاباتك إلى التدريسي تلقائياً. بعد الضغط على <strong>«حسناً (OK)»</strong> ستُغلق الأسئلة نهائياً وسيظهر في سجل امتحاناتك السابقة اسم الامتحان، النوع، التاريخ والوقت، المشرف والدرجة فقط.
            </p>
            <button
              type="button"
              id="btn-stu-exam-result-ok"
              onclick="closeStudentMcqExamModal()"
              class="w-full sm:w-auto px-10 py-3.5 bg-gradient-to-l from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 active:scale-[0.99] text-white rounded-2xl font-black text-sm shadow-md shadow-emerald-600/20 cursor-pointer transition-all"
            >
              حسناً (OK) ✓
            </button>
          </div>
        </div>
      `;
    }

    renderStudentExamGate();
    if (typeof window.renderStudentGradesHistory === 'function') {
      window.renderStudentGradesHistory();
    }
  }
  window.submitStudentMcqExam = submitStudentMcqExam;
  window.finalizeAndProcessStudentSubmission = finalizeAndProcessStudentSubmission;

  function closeStudentMcqExamModal() {
    const sExam = mcqState.studentExamSession;
    if (sExam.exam && !sExam.isSubmitted) {
      if (sExam.isLockedByCheat) {
        window.verifyViolationExitWithNfc();
        return;
      }
      showExitWarningBeforeLeave();
      return;
    }
    if (sExam.timerIntervalId) {
      clearInterval(sExam.timerIntervalId);
      sExam.timerIntervalId = null;
    }
    // End one-time result review, wipe questions from DOM, and release screenshot lock ONLY NOW!
    sExam.isReviewingResult = false;
    const shell = document.getElementById('stu-exam-shell');
    if (shell) shell.style.filter = '';
    const resultBox = document.getElementById('stu-exam-result-card');
    if (resultBox) {
      resultBox.style.filter = '';
      resultBox.innerHTML = '';
      resultBox.classList.add('hidden');
    }
    const examHeaderBar = document.querySelector('#stu-exam-shell > div:first-child') || document.querySelector('#modal-student-mcq-exam > div > div:first-child');
    if (examHeaderBar) examHeaderBar.classList.remove('hidden');
    detachVisibilityAntiCheatListeners();
    exitExamFullscreenMode();
    const modal = document.getElementById('modal-student-mcq-exam');
    if (modal) {
      modal.classList.add('hidden');
      modal.style.display = 'none';
    }
    renderStudentExamGate();
    if (typeof window.renderStudentGradesHistory === 'function') {
      window.renderStudentGradesHistory();
    }
  }
  window.closeStudentMcqExamModal = closeStudentMcqExamModal;

  // ============================================================================
  // 6. SIMPLE SEPARATED INSTRUCTOR EXAM GRADES LEDGER (EXAMS ONLY)
  // ============================================================================
  function matchesLedgerExamType(rawType, filterType) {
    if (!filterType || filterType === 'ALL') return true;
    const t = String(rawType || '').trim().toLowerCase();
    const f = String(filterType || '').trim().toLowerCase();
    if (t === f) return true;
    if (f.includes('كويز') || f.includes('quiz')) return t.includes('كويز') || t.includes('quiz');
    if (f.includes('يومي')) return t.includes('يومي') || t.includes('daily');
    if (f.includes('شهري')) return t.includes('شهري') || t.includes('monthly');
    if (f.includes('نصف')) return t.includes('نصف') || t.includes('فصلي') || t.includes('مد') || t.includes('mid');
    if (f.includes('نهائي') || f.includes('نهاية')) return t.includes('نهائي') || t.includes('نهاية') || t.includes('فاينل') || t.includes('final');
    return t.includes(f);
  }

  function getLedgerTypeFriendlyLabel(filterType) {
    if (!filterType || filterType === 'ALL') return 'الامتحانات';
    if (filterType.includes('كويز')) return 'الكويزات';
    if (filterType.includes('يومي')) return 'الامتحانات اليومية';
    if (filterType.includes('شهري')) return 'الامتحانات الشهرية';
    if (filterType.includes('نصف')) return 'نصف السنة';
    if (filterType.includes('نهائي')) return 'نهاية السنة';
    return filterType;
  }

  function getLedgerStageFriendlyLabel(stage) {
    if (stage === '4th') return 'المرحلة الرابعة';
    if (stage === '5th') return 'المرحلة الخامسة';
    return 'جميع المراحل';
  }

  window.setInstExamLedgerStage = function (stage) {
    mcqState.ledgerStageFilter = stage || 'ALL';
    document.querySelectorAll('.inst-ledger-stage-btn').forEach((btn) => {
      const active = btn.getAttribute('data-ledger-stage') === mcqState.ledgerStageFilter;
      btn.className = active
        ? 'inst-ledger-stage-btn px-3 py-1.5 rounded-xl text-xs font-black bg-emerald-600 text-white cursor-pointer'
        : 'inst-ledger-stage-btn px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer';
    });
    renderInstructorExamHistory();
  };

  window.setInstExamLedgerType = function (type) {
    mcqState.ledgerTypeFilter = type || 'ALL';
    document.querySelectorAll('.inst-ledger-type-btn').forEach((btn) => {
      const active = btn.getAttribute('data-ledger-type') === mcqState.ledgerTypeFilter;
      btn.className = active
        ? 'inst-ledger-type-btn px-3 py-1.5 rounded-xl text-xs font-black bg-slate-900 text-white cursor-pointer'
        : 'inst-ledger-type-btn px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-100 text-slate-700 hover:bg-slate-200 cursor-pointer';
    });
    renderInstructorExamHistory();
  };

  function getFilteredInstructorExamLedgerData() {
    const sess = getSession();
    if (!sess) return { exams: [], students: [], subMap: new Map(), matchingSubs: [], stageFilter: 'ALL', typeFilter: 'ALL' };

    const stageFilter = mcqState.ledgerStageFilter || 'ALL';
    const typeFilter = mcqState.ledgerTypeFilter || 'ALL';
    const searchVal = (document.getElementById('inst-exam-ledger-search')?.value || '').trim().toLowerCase();
    const groupSelect = document.getElementById('inst-exam-ledger-group');
    const selectedGroup = groupSelect ? groupSelect.value : 'ALL';

    const myExams = mcqState.exams
      .filter(e => e && e.collegeId === sess.collegeId && e.instructorId === sess.id)
      .sort((a, b) => new Date(a.createdAt || 0) - new Date(b.createdAt || 0));

    const filteredExams = myExams.filter((exam) => {
      if (stageFilter !== 'ALL') {
        const exStage = normalizeStageCode(exam.stage);
        if (exStage !== 'ALL' && exStage !== stageFilter) return false;
      }
      if (!matchesLedgerExamType(exam.examType, typeFilter)) return false;
      return true;
    });

    const filteredExamIds = new Set(filteredExams.map(e => e.id));
    const examById = new Map(filteredExams.map(e => [e.id, e]));

    // Build student list from college ERP DB + any students present in submissions
    let erpStudentsList = [];
    try {
      if (typeof window.readErpDb === 'function') {
        erpStudentsList = window.readErpDb()?.students || [];
      } else {
        const rawDb = safeStore.getItem('cosmo_dental_college_erp_v3');
        if (rawDb) erpStudentsList = JSON.parse(rawDb)?.students || [];
      }
    } catch (e) {}
    const collegeStudents = Array.isArray(erpStudentsList)
      ? erpStudentsList.filter(st => st && st.collegeId === sess.collegeId)
      : [];

    const studentMap = new Map();
    collegeStudents.forEach((st) => {
      studentMap.set(String(st.id), {
        id: st.id,
        name: st.name || 'طالب',
        username: st.username || '',
        stage: normalizeStageCode(st.stage),
        group: st.group || 'A'
      });
    });

    mcqState.submissions.forEach((s) => {
      if (!s || !filteredExamIds.has(s.examId)) return;
      const key = String(s.studentId || s.studentUsername || s.studentName);
      if (!studentMap.has(key)) {
        studentMap.set(key, {
          id: s.studentId || key,
          name: s.studentName || 'طالب',
          username: s.studentUsername || '',
          stage: normalizeStageCode(s.stage || examById.get(s.examId)?.stage),
          group: s.group || examById.get(s.examId)?.group || 'A'
        });
      }
    });

    const allStudents = Array.from(studentMap.values());

    // Populate group dropdown dynamically
    if (groupSelect) {
      const groups = Array.from(new Set(allStudents.map(st => st.group).filter(Boolean))).sort();
      const prevVal = selectedGroup || 'ALL';
      groupSelect.innerHTML = `<option value="ALL">جميع الكروبات</option>` +
        groups.map(g => `<option value="${escapeHtml(g)}" ${prevVal === g ? 'selected' : ''}>كروب ${escapeHtml(g)}</option>`).join('');
    }

    const activeGroup = groupSelect ? groupSelect.value : 'ALL';
    const filteredStudents = allStudents.filter((st) => {
      if (stageFilter !== 'ALL' && st.stage !== 'ALL' && st.stage !== stageFilter) return false;
      if (activeGroup !== 'ALL' && normalizeGroupCode(st.group) !== normalizeGroupCode(activeGroup)) return false;
      if (searchVal) {
        const hay = `${st.name} ${st.username} ${st.group}`.toLowerCase();
        if (!hay.includes(searchVal)) return false;
      }
      return true;
    }).sort((a, b) => {
      if (a.stage !== b.stage) return a.stage.localeCompare(b.stage);
      if (a.group !== b.group) return String(a.group).localeCompare(String(b.group));
      return String(a.name).localeCompare(String(b.name), 'ar');
    });

    const filteredStudentIds = new Set(filteredStudents.map(st => String(st.id)));
    const filteredStudentUsernames = new Set(filteredStudents.map(st => String(st.username || '').toLowerCase()).filter(Boolean));

    const subMap = new Map(); // key: `${studentKey}::${examId}` -> submission
    const matchingSubs = [];
    mcqState.submissions.forEach((s) => {
      if (!s || !filteredExamIds.has(s.examId)) return;
      const stId = String(s.studentId || '');
      const stUser = String(s.studentUsername || '').toLowerCase();
      const matchesStudent = filteredStudentIds.has(stId) || (stUser && filteredStudentUsernames.has(stUser));
      if (matchesStudent) matchingSubs.push(s);
      if (stId) subMap.set(`${stId}::${s.examId}`, s);
      if (stUser) subMap.set(`u:${stUser}::${s.examId}`, s);
    });

    return { exams: filteredExams, students: filteredStudents, subMap, matchingSubs, stageFilter, typeFilter };
  }

  function renderInstructorExamHistory() {
    const sess = getSession();
    const tbody = document.getElementById('mcq-history-tbody');
    const thead = document.getElementById('inst-exam-ledger-thead');
    const pillsBox = document.getElementById('inst-exam-ledger-pills');
    const fwdLabel = document.getElementById('btn-forward-filtered-label');
    const printHeaderMeta = document.getElementById('mcq-print-header-meta');
    if (!tbody || !sess || sess.role !== 'INSTRUCTOR') return;

    const { exams, students, subMap, matchingSubs, stageFilter, typeFilter } = getFilteredInstructorExamLedgerData();

    if (printHeaderMeta) {
      printHeaderMeta.textContent = `${sess.collegeName || 'كلية طب الأسنان'} • التدريسي: د. ${sess.name} • ${getLedgerStageFriendlyLabel(stageFilter)} • ${getLedgerTypeFriendlyLabel(typeFilter)}`;
    }

    if (fwdLabel) {
      const typeLbl = getLedgerTypeFriendlyLabel(typeFilter);
      const stgLbl = stageFilter === '4th' ? ' (الرابعة)' : stageFilter === '5th' ? ' (الخامسة)' : '';
      fwdLabel.textContent = `رفع درجات ${typeLbl}${stgLbl} للعمادة (${matchingSubs.length})`;
    }

    // Compact exam chips with quick delete button
    if (pillsBox) {
      if (exams.length === 0) {
        pillsBox.innerHTML = `<span class="text-[11px] font-semibold text-slate-400">لا توجد امتحانات ضمن هذا التصنيف حالياً.</span>`;
      } else {
        pillsBox.innerHTML = exams.map((ex) => {
          const exSubs = mcqState.submissions.filter(s => s && s.examId === ex.id);
          const allForwarded = exSubs.length > 0 && exSubs.every(s => s.forwardedToDean);
          return `
            <div class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white border border-slate-200 text-[11px] font-bold text-slate-700 shadow-2xs">
              <span class="text-slate-900 font-black">${escapeHtml(ex.subject)}</span>
              <span class="text-[10px] text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-md">${escapeHtml(ex.examType || 'امتحان')}</span>
              <span class="text-[10px] font-latin text-slate-500">(${exSubs.length})</span>
              ${allForwarded ? '<span class="text-[10px] text-emerald-600" title="مرفوعة للعمادة">✅</span>' : ''}
              <button type="button" onclick="deleteExamPermanently('${ex.id}')" class="w-5 h-5 rounded-md hover:bg-rose-100 text-rose-600 font-black text-[11px] flex items-center justify-center cursor-pointer" title="حذف هذا الامتحان نهائياً">✕</button>
            </div>
          `;
        }).join('');
      }
    }

    // Table Header: Students x Filtered Exams ONLY
    if (thead) {
      const examCols = exams.map((ex) => `
        <th class="px-2.5 py-2.5 text-center whitespace-nowrap min-w-[115px] border-b border-l border-slate-200/80">
          <div class="font-black text-slate-900 text-[11.5px] truncate max-w-[130px] mx-auto" title="${escapeHtml(ex.subject)}">${escapeHtml(ex.subject)}</div>
          <div class="text-[9.5px] font-bold text-emerald-700">${escapeHtml(ex.examType || '')} • /${ex.totalScore}</div>
        </th>
      `).join('');

      thead.innerHTML = `
        <tr>
          <th class="px-3 py-2.5 sticky right-0 bg-slate-50 z-10 border-b border-l border-slate-200 shadow-[-4px_0_8px_-4px_rgba(15,23,42,0.08)] whitespace-nowrap min-w-[130px] max-w-[165px]">اسم الطالب</th>
          <th class="px-2.5 py-2.5 text-center whitespace-nowrap border-b border-slate-200">المرحلة</th>
          <th class="px-2.5 py-2.5 text-center whitespace-nowrap border-b border-l border-slate-200">الكروب</th>
          ${exams.length > 0 ? examCols : '<th class="px-2.5 py-2.5 text-center border-b border-slate-200">الامتحانات</th>'}
          ${exams.length > 1 ? '<th class="px-2.5 py-2.5 text-center whitespace-nowrap bg-emerald-50/60 text-emerald-900 border-b border-slate-200">المجموع</th>' : ''}
        </tr>
      `;
    }

    const totalCols = 3 + Math.max(1, exams.length) + (exams.length > 1 ? 1 : 0);

    if (exams.length === 0) {
      tbody.innerHTML = `<tr><td colspan="${totalCols}" class="text-center p-8 text-slate-400 font-semibold text-xs">لا توجد امتحانات مسجلة في (${getLedgerStageFriendlyLabel(stageFilter)} • ${getLedgerTypeFriendlyLabel(typeFilter)}) حتى الآن.</td></tr>`;
      return;
    }

    if (students.length === 0) {
      tbody.innerHTML = `<tr><td colspan="${totalCols}" class="text-center p-8 text-slate-400 font-semibold text-xs">لا يوجد طلاب مطابقون لخيارات البحث أو المرحلة المختارة.</td></tr>`;
      return;
    }

    tbody.innerHTML = students.map((st, idx) => {
      const stageBadge = st.stage === '4th'
        ? '<span class="px-2 py-0.5 rounded-lg bg-sky-50 text-sky-800 font-bold text-[10.5px]">الرابعة</span>'
        : st.stage === '5th'
          ? '<span class="px-2 py-0.5 rounded-lg bg-emerald-50 text-emerald-800 font-bold text-[10.5px]">الخامسة</span>'
          : `<span class="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 font-bold text-[10.5px]">${escapeHtml(st.stage || '-')}</span>`;

      let sumEarned = 0;
      let sumTotal = 0;
      let takenCount = 0;

      const cells = exams.map((ex) => {
        const sub = subMap.get(`${String(st.id)}::${ex.id}`) ||
          (st.username ? subMap.get(`u:${String(st.username).toLowerCase()}::${ex.id}`) : null);

        if (!sub) {
          return `<td class="px-2.5 py-2.5 text-center text-slate-300 font-bold border-b border-l border-slate-100 whitespace-nowrap align-middle">—</td>`;
        }

        const earned = Number(sub.earnedScore ?? sub.autoEarnedScore ?? 0);
        const total = Number(sub.totalScore || ex.totalScore || 10);
        const pct = total > 0 ? Math.round((earned / total) * 100) : 0;
        sumEarned += earned;
        sumTotal += total;
        takenCount += 1;

        const tone = pct >= 70
          ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border-emerald-200'
          : pct >= 50
            ? 'bg-amber-50 hover:bg-amber-100 text-amber-800 border-amber-200'
            : 'bg-rose-50 hover:bg-rose-100 text-rose-800 border-rose-200';

        const hasWrong = Number(sub.totalQuestions || 0) > Number(sub.correctCount || 0);
        return `
          <td class="px-2 py-2 text-center border-b border-l border-slate-100 whitespace-nowrap align-middle">
            <button
              type="button"
              onclick="openStudentExamReviewModal('${sub.id}')"
              dir="ltr"
              class="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl border ${tone} font-latin font-black text-[11.5px] cursor-pointer transition-all"
              title="اضغط لعرض إجابات وأخطاء الطالب"
            >
              <span>${earned}/${total}</span>
              ${sub.forwardedToDean ? '<span class="text-[9.5px]" title="مرفوعة للعمادة">✅</span>' : ''}
              ${hasWrong ? '<span class="text-[9px] opacity-70">🔍</span>' : ''}
            </button>
          </td>
        `;
      }).join('');

      const sumCell = exams.length > 1
        ? `<td class="px-2.5 py-2.5 text-center font-latin font-black text-emerald-800 bg-emerald-50/30 border-b border-slate-100 whitespace-nowrap align-middle"><span dir="ltr">${takenCount > 0 ? `${Number(sumEarned.toFixed(2))} / ${Number(sumTotal.toFixed(2))}` : '—'}</span></td>`
        : '';

      return `
        <tr class="group hover:bg-slate-50/80 transition-colors">
          <td class="px-3 py-2.5 sticky right-0 bg-white group-hover:bg-slate-50 z-10 border-b border-l border-slate-200/80 shadow-[-4px_0_8px_-4px_rgba(15,23,42,0.06)] whitespace-nowrap align-middle max-w-[165px]">
            <div class="flex items-center gap-2 min-w-0">
              <span class="text-[10.5px] font-latin font-bold text-slate-400 w-4 shrink-0 text-center">${idx + 1}</span>
              <span class="font-black text-slate-900 text-xs truncate" title="${escapeHtml(st.name)}">${escapeHtml(st.name)}</span>
            </div>
          </td>
          <td class="px-2.5 py-2.5 text-center border-b border-slate-100 whitespace-nowrap align-middle">${stageBadge}</td>
          <td class="px-2.5 py-2.5 text-center border-b border-l border-slate-200/80 whitespace-nowrap align-middle"><span class="px-2 py-0.5 rounded-lg bg-slate-100 text-slate-700 font-bold text-[10.5px]">${escapeHtml(st.group || '-')}</span></td>
          ${cells}
          ${sumCell}
        </tr>
      `;
    }).join('');
  }
  window.renderInstructorExamHistory = renderInstructorExamHistory;

  window.forwardFilteredExamGradesToDean = async function () {
    const sess = getSession();
    if (!sess || sess.role !== 'INSTRUCTOR') return;
    const { exams, matchingSubs, stageFilter, typeFilter } = getFilteredInstructorExamLedgerData();
    const typeLbl = getLedgerTypeFriendlyLabel(typeFilter);
    const stageLbl = getLedgerStageFriendlyLabel(stageFilter);

    if (matchingSubs.length === 0) {
      if (typeof window.halatShowToast === 'function') {
        window.halatShowToast(`⚠️ لا توجد درجات طلاب في (${typeLbl} — ${stageLbl}) للرفع حالياً.`);
      }
      return;
    }

    const ok = await showCalmActionConfirm({
      title: `رفع درجات ${typeLbl} للعمادة`,
      message: `سيتم رفع درجات (${typeLbl} • ${stageLbl}) وعددها (${matchingSubs.length}) درجة إلى عمادة الكلية فوراً.\nهل تريد المتابعة؟`,
      confirmText: 'نعم، ارفع للعمادة 📤',
      cancelText: 'إلغاء'
    });
    if (!ok) return;

    const examMap = new Map(exams.map(e => [e.id, e]));
    const nowIso = new Date().toISOString();
    matchingSubs.forEach((s) => {
      const ex = examMap.get(s.examId) || {};
      s.gradingStatus = 'APPROVED';
      s.forwardedToDean = true;
      s.forwardedAt = nowIso;
      s.forwardedBy = sess.name || '';
      s.instructorName = s.instructorName || ex.instructorName || sess.name || '';
      s.subject = s.subject || ex.subject || '';
      s.examType = s.examType || ex.examType || 'امتحان يومي';
      s.collegeId = s.collegeId || sess.collegeId;
      s.updatedAt = nowIso;
    });

    saveLocalMcqData();
    await Promise.all(matchingSubs.map(s => cloudPushItem('exam_submissions', s).catch(() => {})));
    renderInstructorExamHistory();

    if (typeof window.halatShowToast === 'function') {
      window.halatShowToast(`✅ تم رفع درجات ${typeLbl} (${matchingSubs.length} درجة) إلى عمادة الكلية بنجاح.`);
    }
  };

  window.exportFilteredExamGradesCsv = function () {
    const { exams, students, subMap, stageFilter, typeFilter } = getFilteredInstructorExamLedgerData();
    if (exams.length === 0 || students.length === 0) {
      if (typeof window.halatShowToast === 'function') {
        window.halatShowToast('⚠️ لا توجد درجات مطابقة للتصدير حالياً.');
      }
      return;
    }
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const headers = ['#', 'اسم الطالب', 'المرحلة', 'الكروب', ...exams.map(ex => `${ex.subject} (${ex.examType || ''}) /${ex.totalScore}`)];
    const lines = [headers.map(esc).join(',')];

    students.forEach((st, idx) => {
      const row = [
        idx + 1,
        st.name,
        st.stage === '4th' ? 'الرابعة' : st.stage === '5th' ? 'الخامسة' : st.stage,
        st.group || '-'
      ];
      exams.forEach((ex) => {
        const sub = subMap.get(`${String(st.id)}::${ex.id}`) ||
          (st.username ? subMap.get(`u:${String(st.username).toLowerCase()}::${ex.id}`) : null);
        row.push(sub ? `${sub.earnedScore ?? sub.autoEarnedScore ?? 0}/${sub.totalScore || ex.totalScore}` : '-');
      });
      lines.push(row.map(esc).join(','));
    });

    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `درجات_${getLedgerTypeFriendlyLabel(typeFilter)}_${stageFilter}_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  async function deleteExamPermanently(examId) {
    const exam = mcqState.exams.find(e => e.id === examId);
    if (!exam) return;
    const ok = typeof window.halatConfirmDelete === 'function'
      ? await window.halatConfirmDelete({
          title: 'هل أنت متأكد من حذف الامتحان؟',
          message: `الامتحان: ${exam.subject} (${exam.examType})\n\nسيتم حذفه مع جميع أوراق ودرجات الطلبة التابعة له نهائياً من المنصة بالكامل.`
        })
      : confirm(`هل أنت متأكد من حذف امتحان (${exam.subject}) نهائياً من المنصة بالكامل؟`);
    if (!ok) return;

    const childSubs = mcqState.submissions.filter(s => s && s.examId === examId);
    const childAlerts = mcqState.alerts.filter(a => a && a.examId === examId);

    addMcqDeletedId('mcq_deleted_exam_ids', examId);
    childSubs.forEach(s => addMcqDeletedId('mcq_deleted_sub_ids', s.id));

    mcqState.exams = mcqState.exams.filter(e => e.id !== examId);
    mcqState.submissions = mcqState.submissions.filter(s => s.examId !== examId);
    mcqState.alerts = mcqState.alerts.filter(a => a.examId !== examId);
    saveLocalMcqData();

    renderInstructorLiveMonitor();
    renderInstructorGradingPanel();
    renderInstructorExamHistory();
    if (typeof window.renderInstructorStudentsGradebook === 'function') window.renderInstructorStudentsGradebook();

    await Promise.all([
      cloudDeleteItem('exams', examId),
      ...childSubs.map(s => cloudDeleteItem('exam_submissions', s.id)),
      ...childAlerts.map(a => cloudDeleteItem('exam_alerts', a.id))
    ]);

    if (typeof window.halatShowToast === 'function') window.halatShowToast('✅ تم حذف الامتحان وجميع درجاته نهائياً من المنصة بالكامل.');
  }
  window.deleteExamPermanently = deleteExamPermanently;

  let activeDetailsContext = null;

  function buildMcqDetailsTextReport(exam, subs) {
    const sess = getSession();
    const dateStr = new Date(exam.createdAt || Date.now()).toLocaleDateString('ar-EG');
    const avgScore = subs.length > 0
      ? (subs.reduce((acc, s) => acc + Number(s.earnedScore || 0), 0) / subs.length).toFixed(2)
      : '0';
    const avgPct = (subs.length > 0 && exam.totalScore > 0)
      ? Math.round((Number(avgScore) / exam.totalScore) * 100)
      : 0;

    const lines = [
      `تقرير درجات امتحان: ${exam.subject} (${exam.examType})`,
      `الكلية: ${sess?.collegeName || 'كلية طب الأسنان'} | التدريسي: د. ${exam.instructorName || sess?.name || '-'}`,
      `المرحلة والكروب: ${exam.stage} • ${exam.group} | التاريخ: ${dateStr}`,
      `الدرجة الكلية: ${exam.totalScore} (${exam.totalQuestions} أسئلة) | المشاركون: ${subs.length} | المعدل: ${avgScore} / ${exam.totalScore} (${avgPct}%)`,
      `----------------------------------------`
    ];

    if (subs.length === 0) {
      lines.push('لا توجد مشاركات مسجلة حتى الآن.');
    } else {
      subs.forEach((s, idx) => {
        const statusTxt = s.terminationReason === 'CHEATING_TERMINATED' ? 'إغلاق قسري (>3ث)' : 'نظامي';
        lines.push(`${idx + 1}. ${s.studentName} (${s.stage} • ${s.group}) — الدرجة: ${s.earnedScore}/${s.totalScore} (${s.percentage}%) — الصحيحة: ${s.correctCount}/${s.totalQuestions} — الحالة: ${statusTxt}`);
      });
    }
    return lines.join('\n');
  }

  function buildMcqDetailsTsvReport(exam, subs) {
    const header = ['#', 'اسم الطالب', 'المرحلة', 'الكروب', 'الإجابات الصحيحة', 'عدد الأسئلة', 'الدرجة المستحقة', 'الدرجة الكلية', 'النسبة المئوية', 'الحالة الأمنية'].join('\t');
    const rows = subs.map((s, idx) => [
      idx + 1,
      s.studentName || '',
      s.stage || '',
      s.group || '',
      s.correctCount ?? 0,
      s.totalQuestions ?? exam.totalQuestions,
      s.earnedScore ?? 0,
      s.totalScore ?? exam.totalScore,
      `${s.percentage ?? 0}%`,
      s.terminationReason === 'CHEATING_TERMINATED' ? 'إغلاق قسري (>3 ثوانٍ)' : 'نظامي'
    ].join('\t'));
    return [header, ...rows].join('\n');
  }

  function showDetailsActionToast(msg, isError = false) {
    const el = document.getElementById('mcq-details-action-toast');
    if (!el) return;
    el.className = `text-xs font-black min-h-[1rem] ${isError ? 'text-rose-700' : 'text-emerald-700'}`;
    el.textContent = msg;
    clearTimeout(el._toastTimer);
    el._toastTimer = setTimeout(() => {
      if (el.textContent === msg) el.textContent = '';
    }, 4000);
  }

  window.switchMcqDetailsCopyMode = function (mode) {
    if (!activeDetailsContext) return;
    const { exam, subs } = activeDetailsContext;
    const ta = document.getElementById('mcq-details-copy-textarea');
    const btnText = document.getElementById('btn-copy-mode-text');
    const btnTsv = document.getElementById('btn-copy-mode-tsv');
    if (!ta) return;

    const isTsv = mode === 'tsv';
    ta.value = isTsv ? buildMcqDetailsTsvReport(exam, subs) : buildMcqDetailsTextReport(exam, subs);
    ta.dir = isTsv ? 'rtl' : 'rtl';

    if (btnText && btnTsv) {
      btnText.className = !isTsv
        ? 'px-2.5 py-1 rounded-lg text-[11px] font-black bg-teal-700 text-white cursor-pointer'
        : 'px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white text-slate-600 border border-slate-200 cursor-pointer';
      btnTsv.className = isTsv
        ? 'px-2.5 py-1 rounded-lg text-[11px] font-black bg-sky-700 text-white cursor-pointer'
        : 'px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white text-slate-600 border border-slate-200 cursor-pointer';
    }
  };

  window.copyMcqDetailsReport = async function (mode = 'text') {
    if (!activeDetailsContext) return;
    const { exam, subs } = activeDetailsContext;
    if (subs.length === 0 && mode === 'tsv') {
      return showDetailsActionToast('⚠️ لا توجد درجات طلاب لنسخها بعد.', true);
    }

    window.switchMcqDetailsCopyMode(mode);
    const content = mode === 'tsv'
      ? buildMcqDetailsTsvReport(exam, subs)
      : buildMcqDetailsTextReport(exam, subs);

    let copied = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(content);
        copied = true;
      }
    } catch (e) {}

    if (!copied) {
      const ta = document.getElementById('mcq-details-copy-textarea');
      if (ta) {
        ta.focus();
        ta.select();
        ta.setSelectionRange(0, ta.value.length);
        try {
          copied = document.execCommand('copy');
        } catch (e) {}
      }
    }

    if (copied) {
      showDetailsActionToast(
        mode === 'tsv'
          ? '✅ تم نسخ جدول الدرجات (جاهز للصق مباشرة في Excel / Sheets)!'
          : '✅ تم نسخ التقرير والدرجات بنجاح (جاهز للإرسال واللصق)!'
      );
    } else {
      showDetailsActionToast('ℹ️ تم تحديد النص في المربع أدناه — اضغط Ctrl+C للنسخ.');
    }
  };

  window.downloadMcqDetailsCsv = function () {
    if (!activeDetailsContext) return;
    const { exam, subs } = activeDetailsContext;
    if (subs.length === 0) {
      return showDetailsActionToast('⚠️ لا توجد درجات لتصديرها حتى الآن.', true);
    }
    const csvEscape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const headers = ['#', 'اسم الطالب', 'المرحلة', 'الكروب', 'الإجابات الصحيحة', 'عدد الأسئلة', 'الدرجة المستحقة', 'الدرجة الكلية', 'النسبة المئوية', 'الحالة الأمنية'];
    const lines = [headers.map(csvEscape).join(',')];
    subs.forEach((s, idx) => {
      lines.push([
        idx + 1,
        s.studentName || '',
        s.stage || '',
        s.group || '',
        s.correctCount ?? 0,
        s.totalQuestions ?? exam.totalQuestions,
        s.earnedScore ?? 0,
        s.totalScore ?? exam.totalScore,
        `${s.percentage ?? 0}%`,
        s.terminationReason === 'CHEATING_TERMINATED' ? 'إغلاق قسري (>3 ثوانٍ)' : 'نظامي'
      ].map(csvEscape).join(','));
    });

    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const safeSubject = (exam.subject || 'exam').replace(/[\\/:*?"<>|]/g, '_');
    a.download = `تقرير_درجات_${safeSubject}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showDetailsActionToast('✅ تم تنزيل ملف CSV (Excel) بنجاح.');
  };

  window.shareMcqDetailsReport = async function () {
    if (!activeDetailsContext) return;
    const { exam, subs } = activeDetailsContext;
    const reportText = buildMcqDetailsTextReport(exam, subs);

    const shareBar = document.getElementById('mcq-details-share-bar');
    if (shareBar) {
      shareBar.classList.toggle('hidden');
    }

    if (navigator.share) {
      try {
        await navigator.share({
          title: `تقرير درجات: ${exam.subject}`,
          text: reportText
        });
        showDetailsActionToast('✅ تمت مشاركة التقرير بنجاح.');
      } catch (e) {
        // User cancelled or desktop browser chose quick-share bar
      }
    }
  };

  window.printMcqDetailsReport = function () {
    if (!activeDetailsContext) return;
    document.body.classList.add('printing-mcq-details');
    const cleanup = () => {
      document.body.classList.remove('printing-mcq-details');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
    setTimeout(cleanup, 1500);
  };

  window.openExamHistoryDetailsModal = function (examId) {
    const exam = mcqState.exams.find(e => e.id === examId);
    if (!exam) return;
    const sess = getSession();
    const subs = mcqState.submissions.filter(s => s.examId === examId);
    activeDetailsContext = { exam, subs };

    const bodyEl = document.getElementById('mcq-history-details-body');
    const titleEl = document.getElementById('mcq-history-details-title');
    const printTitleEl = document.getElementById('mcq-details-print-title');
    const printMetaEl = document.getElementById('mcq-details-print-meta');
    const modal = document.getElementById('modal-mcq-history-details');
    if (!modal || !bodyEl) return;
    if (modal.parentElement !== document.body) {
      document.body.appendChild(modal);
    }

    const avgScore = subs.length > 0
      ? (subs.reduce((acc, s) => acc + Number(s.earnedScore || 0), 0) / subs.length).toFixed(2)
      : '0';
    const avgPct = (subs.length > 0 && exam.totalScore > 0)
      ? Math.round((Number(avgScore) / exam.totalScore) * 100)
      : 0;
    const examDate = new Date(exam.createdAt || Date.now()).toLocaleDateString('ar-EG');

    if (titleEl) {
      titleEl.textContent = `تفاصيل نتائج: ${exam.subject} (${exam.examType}) — ${exam.totalScore} درجة`;
    }
    if (printTitleEl) {
      printTitleEl.textContent = `تقرير نتائج: ${exam.subject} (${exam.examType})`;
    }
    if (printMetaEl) {
      printMetaEl.textContent = `${sess?.collegeName || 'كلية طب الأسنان'} • التدريسي: د. ${exam.instructorName || sess?.name || '-'} • المرحلة ${exam.stage} (${exam.group}) • التاريخ: ${examDate} • عدد الطلبة: ${subs.length}`;
    }

    const reportText = buildMcqDetailsTextReport(exam, subs);
    const encodedReport = encodeURIComponent(reportText);
    const encodedSubject = encodeURIComponent(`تقرير درجات: ${exam.subject} (${exam.examType})`);

    const summaryBarHtml = `
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
        <div class="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
          <span class="text-[11px] font-bold text-slate-500 block">عدد المشاركين</span>
          <strong class="text-sm font-black font-latin text-slate-900">${subs.length}</strong>
        </div>
        <div class="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
          <span class="text-[11px] font-bold text-slate-500 block">الدرجة الكلية</span>
          <strong class="text-sm font-black font-latin text-teal-800">${exam.totalScore} (${exam.totalQuestions}س)</strong>
        </div>
        <div class="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
          <span class="text-[11px] font-bold text-slate-500 block">متوسط الدرجات</span>
          <strong class="text-sm font-black font-latin text-emerald-700">${avgScore} (${avgPct}%)</strong>
        </div>
        <div class="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
          <span class="text-[11px] font-bold text-slate-500 block">الفئة المستهدفة</span>
          <strong class="text-xs font-black text-sky-900">مرحلة ${escapeHtml(exam.stage)} • ${escapeHtml(exam.group)}</strong>
        </div>
      </div>
    `;

    const pendingSubsCount = subs.filter(s => s.gradingStatus === 'PENDING_REVIEW').length;
    const bulkApproveHtml = pendingSubsCount > 0 ? `
      <div class="p-3 rounded-xl bg-amber-50 border border-amber-300 flex flex-wrap items-center justify-between gap-2 no-print">
        <span class="text-xs font-black text-amber-950">⏳ يوجد ${pendingSubsCount} ورقة طالب بانتظار التصحيح الفردي وإرسال الدرجة لكل طالب على حدة.</span>
        <button type="button" onclick="closeExamHistoryDetailsModal(); switchInstructorTab('grading');" class="px-3.5 py-2 rounded-xl bg-gradient-to-l from-sky-600 to-emerald-600 text-white text-xs font-black cursor-pointer">
          ✏️ فتح صفحة تصحيح الأسئلة
        </button>
      </div>
    ` : '';

    const tableHtml = subs.length === 0
      ? `<p class="text-center p-6 text-slate-500 text-xs font-bold rounded-xl border border-slate-200 bg-slate-50">لم يشارك أي طالب في هذا الامتحان حتى الآن.</p>`
      : `
        <div class="overflow-x-auto rounded-xl border border-slate-200 select-text">
          <table class="w-full text-right text-xs border-collapse">
            <thead class="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
              <tr>
                <th class="p-3 text-center w-10">#</th>
                <th class="p-3">اسم الطالب</th>
                <th class="p-3 text-center">المجاب / الصحيح</th>
                <th class="p-3 text-center">الدرجة المستحقة</th>
                <th class="p-3 text-center">الحالة الأمنية (5ث)</th>
                <th class="p-3 text-center">حالة التصحيح</th>
                <th class="p-3 text-center no-print">التصحيح والمراجعة</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-200 bg-white">
              ${subs.map((s, idx) => {
                const isPending = s.gradingStatus === 'PENDING_REVIEW';
                const wasExit = s.terminationReason === 'CHEATING_TERMINATED' || s.terminationReason === 'CHEATING_LOCKED_NFC_VERIFIED';
                const answeredCnt = s.answeredCount != null ? s.answeredCount : Object.keys(s.answers || {}).length;
                return `
                <tr class="hover:bg-slate-50/70 ${isPending ? 'bg-amber-50/35' : ''}">
                  <td class="p-3 text-center font-bold text-slate-500"><span class="font-latin" dir="ltr">${idx + 1}</span></td>
                  <td class="p-3 font-bold text-slate-900 select-all">
                    ${escapeHtml(s.studentName)}
                    <span class="text-[10px] text-slate-400 block">${escapeHtml(s.stage || '')} • ${escapeHtml(s.group || '')}</span>
                  </td>
                  <td class="p-3 text-center"><span class="font-latin" dir="ltr">أجاب ${answeredCnt} • صح ${s.correctCount}/${s.totalQuestions}</span></td>
                  <td class="p-3 text-center font-black ${isPending ? 'text-amber-700' : 'text-emerald-700'} select-all"><span class="font-latin" dir="ltr">${s.earnedScore} / ${s.totalScore} (${s.percentage}%)</span></td>
                  <td class="p-3 text-center whitespace-nowrap">
                    <span class="px-2 py-0.5 rounded text-[10px] font-bold ${wasExit ? 'bg-rose-100 text-rose-800 border border-rose-300' : 'bg-emerald-100 text-emerald-800'}">
                      ${wasExit ? `🚨 خروج > 5ث (${Number(s.exitDurationSeconds || 5).toFixed(0)}ث • NFC)` : '✅ تسليم مكتمل (NFC)'}
                    </span>
                  </td>
                  <td class="p-3 text-center whitespace-nowrap">
                    <span class="px-2 py-0.5 rounded-full text-[10px] font-black ${isPending ? 'bg-amber-100 text-amber-900 border border-amber-300' : 'bg-emerald-100 text-emerald-800 border border-emerald-300'}">
                      ${isPending ? '⏳ بانتظار الاعتماد' : '✅ معتمد للطالب'}
                    </span>
                  </td>
                  <td class="p-3 text-center whitespace-nowrap no-print">
                    <button type="button" onclick="openInstructorGradingModal('${s.id}')" class="px-2.5 py-1.5 rounded-lg text-[11px] font-black cursor-pointer ${isPending ? 'bg-teal-700 hover:bg-teal-800 text-white' : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300'}">
                      ${isPending ? '✏️ مراجعة وتصحيح' : '👁️ عرض/تعديل'}
                    </button>
                  </td>
                </tr>
              `;
              }).join('')}
            </tbody>
          </table>
        </div>
      `;

    const letters = ['A', 'B', 'C', 'D', 'E'];
    const questionsArchiveHtml = `
      <details class="rounded-2xl border border-slate-200 bg-white overflow-hidden no-print">
        <summary class="p-3.5 bg-slate-50 hover:bg-slate-100 cursor-pointer text-xs font-black text-slate-800 flex items-center justify-between">
          <span>📚 عرض جميع أسئلة الامتحان والإجابات النموذجية (${(exam.questions || []).length} سؤال)</span>
          <span class="text-teal-700">اضغط للفتح ▾</span>
        </summary>
        <div class="p-4 space-y-3 max-h-80 overflow-y-auto custom-scrollbar divide-y divide-slate-100">
          ${(exam.questions || []).map((q, qIdx) => `
            <div class="pt-2.5 first:pt-0 space-y-1.5 text-xs">
              <p class="font-black text-slate-900" dir="auto">${qIdx + 1}. ${escapeHtml(q.text)}</p>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-1 pr-3">
                ${(q.options || []).map((opt, oIdx) => {
                  if (!opt && oIdx >= 4) return '';
                  const isAns = oIdx === q.correctIndex;
                  return `<div class="px-2.5 py-1 rounded-lg ${isAns ? 'bg-emerald-50 border border-emerald-300 text-emerald-900 font-black' : 'text-slate-600 font-semibold'}" dir="auto">${letters[oIdx]}) ${escapeHtml(opt)} ${isAns ? '✅' : ''}</div>`;
                }).join('')}
              </div>
            </div>
          `).join('')}
        </div>
      </details>
    `;

    const copyAndSendBoxHtml = `
      <div class="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5 no-print">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="text-xs font-black text-slate-800 flex items-center gap-1.5">
            <span>📝</span><span>مربع نسخ الدرجات والتقرير (اضغط للتحديد أو النسخ الفوري):</span>
          </span>
          <div class="flex items-center gap-1.5">
            <button type="button" id="btn-copy-mode-text" onclick="switchMcqDetailsCopyMode('text')" class="px-2.5 py-1 rounded-lg text-[11px] font-black bg-teal-700 text-white cursor-pointer">
              تقرير نصي للإرسال
            </button>
            <button type="button" id="btn-copy-mode-tsv" onclick="switchMcqDetailsCopyMode('tsv')" class="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-white text-slate-600 border border-slate-200 cursor-pointer">
              أعمدة Excel (TSV)
            </button>
          </div>
        </div>
        <textarea id="mcq-details-copy-textarea" readonly rows="4" onclick="this.select()" class="w-full p-2.5 rounded-xl border border-slate-300 bg-white text-[11px] sm:text-xs font-semibold text-slate-800 leading-relaxed select-all focus:outline-none focus:ring-2 focus:ring-teal-500 custom-scrollbar">${escapeHtml(reportText)}</textarea>
        <div id="mcq-details-share-bar" class="hidden pt-2 border-t border-slate-200 flex flex-wrap items-center gap-2">
          <span class="text-[11px] font-black text-slate-700">إرسال مباشر عبر:</span>
          <a href="https://wa.me/?text=${encodedReport}" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-black inline-flex items-center gap-1">
            <span>💬</span><span>واتساب (WhatsApp)</span>
          </a>
          <a href="https://t.me/share/url?url=${encodeURIComponent(window.location.href)}&text=${encodedReport}" target="_blank" rel="noopener noreferrer" class="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-black inline-flex items-center gap-1">
            <span>✈️</span><span>تيليجرام (Telegram)</span>
          </a>
          <a href="mailto:?subject=${encodedSubject}&body=${encodedReport}" class="px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-800 text-white text-[11px] font-black inline-flex items-center gap-1">
            <span>✉️</span><span>البريد الإلكتروني</span>
          </a>
        </div>
      </div>
    `;

    bodyEl.innerHTML = summaryBarHtml + bulkApproveHtml + tableHtml + questionsArchiveHtml + copyAndSendBoxHtml;
    showDetailsActionToast('');
    modal.classList.remove('hidden');
  };

  // ============================================================================
  // 6B. DEDICATED INSTRUCTOR "تصحيح الأسئلة" PANEL & PER-STUDENT GRADING MODAL
  // ============================================================================
  let instructorGradingStatusFilter = 'PENDING'; // 'PENDING' | 'APPROVED' | 'ALL'

  function setInstructorGradingStatusFilter(filter) {
    instructorGradingStatusFilter = filter || 'PENDING';
    ['PENDING', 'APPROVED', 'ALL'].forEach(f => {
      const btn = document.getElementById('grading-filter-btn-' + f.toLowerCase());
      if (!btn) return;
      if (f === instructorGradingStatusFilter) {
        btn.className = 'px-3 py-1.5 rounded-lg text-[11px] font-black bg-sky-600 text-white cursor-pointer transition-all';
      } else {
        btn.className = 'px-3 py-1.5 rounded-lg text-[11px] font-bold text-sky-800 hover:bg-white cursor-pointer transition-all';
      }
    });
    renderInstructorGradingPanel();
  }
  window.setInstructorGradingStatusFilter = setInstructorGradingStatusFilter;

  function getInstructorOwnSubmissions() {
    const sess = getSession();
    if (!sess || sess.role !== 'INSTRUCTOR') return [];
    const myExamIds = new Set(
      mcqState.exams
        .filter(e => e.collegeId === sess.collegeId && e.instructorId === sess.id)
        .map(e => e.id)
    );
    return mcqState.submissions
      .filter(s => myExamIds.has(s.examId) || (s.collegeId === sess.collegeId && s.instructorId === sess.id))
      .sort((a, b) => new Date(b.submittedAt || 0).getTime() - new Date(a.submittedAt || 0).getTime());
  }

  function renderInstructorGradingPanel() {
    const sess = getSession();
    if (!sess || sess.role !== 'INSTRUCTOR') return;

    const allMySubs = getInstructorOwnSubmissions();
    const pendingAll = allMySubs.filter(s => s.gradingStatus === 'PENDING_REVIEW');
    const approvedAll = allMySubs.filter(s => s.gradingStatus !== 'PENDING_REVIEW');

    // Update pending badge on top "تصحيح الأسئلة" tab button
    const tabBadge = document.getElementById('inst-grading-pending-badge');
    if (tabBadge) {
      if (pendingAll.length > 0) {
        tabBadge.textContent = String(pendingAll.length);
        tabBadge.classList.remove('hidden');
      } else {
        tabBadge.classList.add('hidden');
      }
    }

    const listEl = document.getElementById('inst-grading-papers-list');
    const summaryEl = document.getElementById('inst-grading-summary-bar');
    const examSelect = document.getElementById('inst-grading-exam-filter');
    if (!listEl) return;

    // Populate exam dropdown without losing current selection
    const myExams = mcqState.exams.filter(e => e.collegeId === sess.collegeId && e.instructorId === sess.id);
    const currentExamFilter = examSelect ? examSelect.value : 'ALL';
    if (examSelect) {
      const opts = ['<option value="ALL">جميع الامتحانات (' + allMySubs.length + ' ورقة)</option>'].concat(
        myExams.map(ex => {
          const exSubs = allMySubs.filter(s => s.examId === ex.id);
          const exPend = exSubs.filter(s => s.gradingStatus === 'PENDING_REVIEW').length;
          return `<option value="${ex.id}" ${currentExamFilter === ex.id ? 'selected' : ''}>${escapeHtml(ex.subject)} (${escapeHtml(ex.examType)}) — ${exPend} بانتظار / ${exSubs.length} إجمالي</option>`;
        })
      );
      examSelect.innerHTML = opts.join('');
    }

    let filtered = currentExamFilter && currentExamFilter !== 'ALL'
      ? allMySubs.filter(s => s.examId === currentExamFilter)
      : allMySubs;

    const scopedPending = filtered.filter(s => s.gradingStatus === 'PENDING_REVIEW').length;
    const scopedApproved = filtered.length - scopedPending;

    if (summaryEl) {
      summaryEl.innerHTML = `
        <div class="p-3 rounded-2xl bg-amber-50 border border-amber-200">
          <span class="text-[11px] font-bold text-amber-800 block">بانتظار التصحيح والإرسال</span>
          <strong class="text-xl font-black font-latin text-amber-900">${scopedPending}</strong>
        </div>
        <div class="p-3 rounded-2xl bg-emerald-50 border border-emerald-200">
          <span class="text-[11px] font-bold text-emerald-800 block">تم تصحيحها وإرسالها للطلبة</span>
          <strong class="text-xl font-black font-latin text-emerald-800">${scopedApproved}</strong>
        </div>
        <div class="p-3 rounded-2xl bg-sky-50 border border-sky-200">
          <span class="text-[11px] font-bold text-sky-800 block">إجمالي أوراق الطلبة</span>
          <strong class="text-xl font-black font-latin text-sky-900">${filtered.length}</strong>
        </div>
      `;
    }

    if (instructorGradingStatusFilter === 'PENDING') {
      filtered = filtered.filter(s => s.gradingStatus === 'PENDING_REVIEW');
    } else if (instructorGradingStatusFilter === 'APPROVED') {
      filtered = filtered.filter(s => s.gradingStatus !== 'PENDING_REVIEW');
    }

    if (filtered.length === 0) {
      listEl.innerHTML = `
        <div class="p-8 rounded-2xl bg-sky-50/50 border border-sky-200/70 text-center space-y-1.5">
          <p class="text-sm font-black text-sky-900">
            ${instructorGradingStatusFilter === 'PENDING' ? '✅ لا توجد أوراق بانتظار التصحيح حالياً' : 'لا توجد أوراق طلبة ضمن هذا الفلتر'}
          </p>
          <p class="text-xs font-semibold text-slate-500">
            عند قيام أي طالب بتسليم الامتحان وتوثيقه ببطاقة NFC ستظهر ورقته هنا مباشرة لتصحيحها وإرسال الدرجة وعرض الأخطاء له.
          </p>
        </div>
      `;
      return;
    }

    listEl.innerHTML = filtered.map(s => {
      const isPending = s.gradingStatus === 'PENDING_REVIEW';
      const wasExit = s.terminationReason === 'CHEATING_TERMINATED' || s.terminationReason === 'CHEATING_LOCKED_NFC_VERIFIED';
      const answeredCnt = s.answeredCount != null ? s.answeredCount : Object.keys(s.answers || {}).length;
      const dateStr = s.submittedAt ? new Date(s.submittedAt).toLocaleString('ar-IQ', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-';

      return `
        <div class="p-4 rounded-2xl bg-white border-2 ${isPending ? 'border-amber-300 shadow-sm shadow-amber-500/10' : 'border-emerald-200'} flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all hover:border-sky-400">
          <div class="space-y-1 min-w-0">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="text-sm sm:text-base font-black text-slate-900">${escapeHtml(s.studentName)}</span>
              <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 text-sky-800 border border-sky-200">
                مرحلة ${escapeHtml(s.stage || '-')} • ${escapeHtml(s.group || '-')}
              </span>
              <span class="px-2 py-0.5 rounded-full text-[10px] font-black ${wasExit ? 'bg-rose-100 text-rose-800 border border-rose-300' : 'bg-emerald-50 text-emerald-800 border border-emerald-200'}">
                ${wasExit ? `🚨 خروج > 5ث (${Number(s.exitDurationSeconds || 5).toFixed(1)}ث • NFC)` : '✅ تسليم مكتمل (NFC)'}
              </span>
            </div>
            <p class="text-xs font-bold text-slate-600">
              ${escapeHtml(s.subject || 'امتحان')} (${escapeHtml(s.examType || '')}) • أجاب على <strong class="font-latin text-sky-800">${answeredCnt} / ${s.totalQuestions}</strong> سؤال • <span class="font-latin text-slate-400">${dateStr}</span>
            </p>
            <div class="flex items-center gap-2 flex-wrap pt-0.5">
              ${isPending
                ? `<span class="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-amber-100 text-amber-900 border border-amber-300">⏳ بانتظار التصحيح (لم تُرسل للطالب بعد)</span>`
                : `<span class="px-2.5 py-0.5 rounded-full text-[11px] font-black bg-emerald-100 text-emerald-800 border border-emerald-300">✅ أُرسلت للطالب — الدرجة المعتمدة: <span class="font-latin">${s.earnedScore} / ${s.totalScore} (${s.percentage}%)</span></span>`
              }
            </div>
          </div>

          <div class="flex items-center gap-2 shrink-0">
            <button type="button" onclick="openInstructorGradingModal('${s.id}')" class="w-full sm:w-auto px-4 py-2.5 rounded-xl font-black text-xs cursor-pointer transition-all shadow-sm flex items-center justify-center gap-1.5 ${isPending ? 'bg-gradient-to-l from-sky-600 to-emerald-600 hover:from-sky-700 hover:to-emerald-700 text-white' : 'bg-sky-50 hover:bg-sky-100 text-sky-900 border border-sky-200'}">
              <span>${isPending ? '✏️ تصحيح الأسئلة وإرسال الدرجة للطالب' : '👁️ عرض / تعديل درجة هذا الطالب'}</span>
            </button>
          </div>
        </div>
      `;
    }).join('');
  }
  window.renderInstructorGradingPanel = renderInstructorGradingPanel;

  let activeGradingDraft = null;

  function openInstructorGradingModal(submissionId) {
    const sub = mcqState.submissions.find(s => s.id === submissionId);
    if (!sub) return alert('⚠️ لم يتم العثور على ورقة الطالب.');
    const exam = mcqState.exams.find(e => e.id === sub.examId);
    if (!exam) return alert('⚠️ لم يتم العثور على أسئلة الامتحان المرتبط بهذه الورقة.');

    const letters = ['A', 'B', 'C', 'D', 'E'];
    const pointsPerQ = Number(exam.pointsPerQuestion || (exam.totalQuestions ? (exam.totalScore / exam.totalQuestions) : 1));
    const qGrades = {};
    const isFreshPending = sub.gradingStatus === 'PENDING_REVIEW' && (!sub.questionGrades || Object.keys(sub.questionGrades).length === 0);
    (exam.questions || []).forEach((q, idx) => {
      const prev = sub.questionGrades && sub.questionGrades[idx];
      const sel = sub.answers && sub.answers[idx] !== undefined && sub.answers[idx] !== null ? sub.answers[idx] : null;
      const isCorrect = prev ? Boolean(prev.isCorrect) : (isFreshPending ? null : (sel !== null && sel === q.correctIndex));
      qGrades[idx] = {
        selectedOption: sel,
        correctOption: q.correctIndex,
        isCorrect,
        pointsAwarded: prev && prev.pointsAwarded != null ? Number(prev.pointsAwarded) : (isCorrect === true ? pointsPerQ : 0)
      };
    });

    activeGradingDraft = {
      submissionId: sub.id,
      examId: exam.id,
      pointsPerQ,
      totalScore: Number(exam.totalScore || 0),
      questionGrades: qGrades
    };

    let modal = document.getElementById('modal-instructor-grade-review');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'modal-instructor-grade-review';
      modal.className = 'fixed inset-0 z-[100000] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto';
      document.body.appendChild(modal);
    }

    const wasExit = sub.terminationReason === 'CHEATING_TERMINATED' || sub.terminationReason === 'CHEATING_LOCKED_NFC_VERIFIED';
    const answeredCnt = sub.answeredCount != null ? sub.answeredCount : Object.keys(sub.answers || {}).length;

    const renderModalBody = () => {
      const allMarks = Object.values(activeGradingDraft.questionGrades);
      const correctNow = allMarks.filter(g => g.isCorrect === true).length;
      const gradedCount = allMarks.filter(g => g.isCorrect === true || g.isCorrect === false).length;
      const calcScore = Number(Math.min(activeGradingDraft.totalScore, correctNow * activeGradingDraft.pointsPerQ).toFixed(2));

      modal.innerHTML = `
        <div class="bg-white rounded-2xl sm:rounded-3xl max-w-4xl w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh] my-auto">
          <div class="bg-gradient-to-r from-slate-900 via-teal-950 to-sky-950 text-white p-4 sm:p-5 flex items-start justify-between gap-3 shrink-0">
            <div>
              <span class="px-2.5 py-0.5 rounded-lg text-[11px] font-black ${wasExit ? 'bg-rose-500/30 text-rose-100 border border-rose-400/40' : 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40'}">
                ${wasExit ? `🚨 خروج من الامتحان > 5ث (${Number(sub.exitDurationSeconds || 5).toFixed(1)} ثانية • موثق بـ NFC)` : '✅ تسليم مكتمل نظامي (موثق بـ NFC)'}
              </span>
              <h3 class="text-base sm:text-lg font-black mt-1.5">مراجعة وتصحيح ورقة الطالب: ${escapeHtml(sub.studentName)}</h3>
              <p class="text-xs text-slate-300 font-semibold">${escapeHtml(exam.subject)} (${escapeHtml(exam.examType)}) • أجاب على ${answeredCnt} من ${exam.totalQuestions} سؤال</p>
            </div>
            <button type="button" onclick="closeInstructorGradingModal()" class="text-slate-300 hover:text-white text-2xl font-bold leading-none cursor-pointer">&times;</button>
          </div>

          <div class="p-4 sm:p-5 overflow-y-auto custom-scrollbar space-y-3 flex-1 bg-slate-50">
            ${(exam.questions || []).map((q, qIdx) => {
              const g = activeGradingDraft.questionGrades[qIdx];
              const sel = g.selectedOption;
              const stuOptText = sel !== null && q.options[sel] !== undefined ? `${letters[sel]}) ${q.options[sel]}` : 'لم يُجب الطالب على هذا السؤال (متروك)';
              const corOptText = q.options[q.correctIndex] !== undefined ? `${letters[q.correctIndex]}) ${q.options[q.correctIndex]}` : '-';
              return `
                <div class="p-4 rounded-2xl bg-white border-2 ${g.isCorrect === true ? 'border-emerald-300' : g.isCorrect === false ? 'border-rose-200' : 'border-slate-200'} space-y-2.5 shadow-2xs">
                  <div class="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <p class="text-xs sm:text-sm font-black text-slate-900 flex-1" dir="auto">${qIdx + 1}. ${escapeHtml(q.text)}</p>
                    <div class="flex items-center gap-1.5 shrink-0">
                      <button type="button" onclick="setInstructorQuestionMark(${qIdx}, true)" class="px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer transition-all ${g.isCorrect === true ? 'bg-emerald-600 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-emerald-50'}">
                        ✅ صح
                      </button>
                      <button type="button" onclick="setInstructorQuestionMark(${qIdx}, false)" class="px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer transition-all ${g.isCorrect === false ? 'bg-rose-600 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-rose-50'}">
                        ❌ غلط
                      </button>
                    </div>
                  </div>
                  <div class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                    <div class="p-2.5 rounded-xl ${sel === null ? 'bg-amber-50 border border-amber-200 text-amber-900' : g.isCorrect === true ? 'bg-emerald-50 border border-emerald-200 text-emerald-900' : g.isCorrect === false ? 'bg-rose-50 border border-rose-200 text-rose-900' : 'bg-slate-50 border border-slate-200 text-slate-800'}">
                      <span class="text-[10px] font-bold opacity-75 block">إجابة الطالب المختارة:</span>
                      <strong dir="auto">${escapeHtml(stuOptText)}</strong>
                    </div>
                    <div class="p-2.5 rounded-xl bg-sky-50 border border-sky-200 text-sky-950">
                      <span class="text-[10px] font-bold text-sky-700 block">الإجابة النموذجية الصحيحة:</span>
                      <strong dir="auto">${escapeHtml(corOptText)}</strong>
                    </div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>

          <div class="p-4 bg-white border-t border-slate-200 space-y-3 shrink-0">
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
              <div>
                <label class="block text-xs font-black text-slate-700 mb-1">الدرجة النهائية للطالب (من ${exam.totalScore}):</label>
                <input type="number" step="0.25" min="0" max="${exam.totalScore}" id="instructor-final-grade-input" value="${calcScore}" class="w-full p-2.5 rounded-xl border-2 border-teal-500 bg-teal-50/40 font-latin font-black text-base text-teal-900 text-center focus:outline-none">
              </div>
              <div class="sm:col-span-2">
                <label class="block text-xs font-black text-slate-700 mb-1">ملاحظة التدريسي للطالب (اختياري):</label>
                <input type="text" id="instructor-grade-note-input" value="${escapeHtml(sub.instructorNote || '')}" placeholder="مثال: أحسنت، راجع موضوع التخدير الموضعي..." class="w-full p-2.5 rounded-xl border border-slate-300 text-xs font-semibold text-slate-800 focus:outline-none focus:border-teal-500">
              </div>
            </div>
            <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span class="text-xs font-bold text-slate-500">الإجابات الصحيحة المعتمدة: <strong class="font-latin text-emerald-700">${correctNow} / ${exam.totalQuestions}</strong></span>
              <div class="flex flex-wrap items-center gap-2">
                <button type="button" onclick="closeInstructorGradingModal()" class="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer">
                  إغلاق
                </button>
                <button type="button" onclick="finalizeAndApproveStudentGrade(false)" class="px-5 py-2.5 rounded-xl bg-gradient-to-l from-sky-600 to-emerald-600 hover:from-sky-700 hover:to-emerald-700 text-white text-xs sm:text-sm font-black shadow-lg cursor-pointer">
                  📤 إرسال الدرجة وعرض الأخطاء لهذا الطالب
                </button>
                ${getInstructorOwnSubmissions().some(x => x.gradingStatus === 'PENDING_REVIEW' && x.id !== sub.id) ? `
                  <button type="button" onclick="finalizeAndApproveStudentGrade(true)" class="px-5 py-2.5 rounded-xl bg-sky-800 hover:bg-sky-900 text-white text-xs sm:text-sm font-black shadow-lg cursor-pointer">
                    📤 إرسال لهذا الطالب والانتقال للتالي ⬅️
                  </button>
                ` : ''}
              </div>
            </div>
          </div>
        </div>
      `;
    };

    window._rerenderInstructorGradingModal = renderModalBody;
    renderModalBody();
    modal.classList.remove('hidden');
  }
  window.openInstructorGradingModal = openInstructorGradingModal;

  window.setInstructorQuestionMark = function (qIdx, isCorrect) {
    if (!activeGradingDraft || !activeGradingDraft.questionGrades[qIdx]) return;
    activeGradingDraft.questionGrades[qIdx].isCorrect = Boolean(isCorrect);
    activeGradingDraft.questionGrades[qIdx].pointsAwarded = isCorrect ? activeGradingDraft.pointsPerQ : 0;
    if (typeof window._rerenderInstructorGradingModal === 'function') {
      window._rerenderInstructorGradingModal();
    }
  };

  window.closeInstructorGradingModal = function () {
    const m = document.getElementById('modal-instructor-grade-review');
    if (m) m.classList.add('hidden');
    activeGradingDraft = null;
  };

  async function finalizeAndApproveStudentGrade(moveToNext = false) {
    if (!activeGradingDraft) return;
    const sub = mcqState.submissions.find(s => s.id === activeGradingDraft.submissionId);
    if (!sub) return;

    const gradeInput = document.getElementById('instructor-final-grade-input');
    const noteInput = document.getElementById('instructor-grade-note-input');
    const finalScore = Math.max(0, Math.min(Number(sub.totalScore || 100), Number(gradeInput?.value ?? sub.earnedScore)));
    const correctCount = Object.values(activeGradingDraft.questionGrades).filter(g => g.isCorrect).length;
    const percentage = sub.totalScore > 0 ? Math.round((finalScore / sub.totalScore) * 100) : 0;
    const sess = getSession();

    const updatedSub = {
      ...sub,
      questionGrades: { ...activeGradingDraft.questionGrades },
      correctCount,
      earnedScore: Number(finalScore.toFixed(2)),
      percentage,
      gradingStatus: 'APPROVED',
      instructorNote: (noteInput?.value || '').trim(),
      approvedBy: sess?.name || 'التدريسي',
      approvedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    mcqState.submissions = mergeById(mcqState.submissions, [{ ...updatedSub, _pendingSync: true }]);
    saveLocalMcqData();
    broadcastRealtimeEvent('EXAM_SUBMITTED', updatedSub);

    await cloudPushItem('exam_submissions', updatedSub);
    mcqState.submissions = mergeById(mcqState.submissions, [updatedSub]);
    saveLocalMcqData();

    closeInstructorGradingModal();
    renderInstructorLiveMonitor();
    renderInstructorGradingPanel();
    renderInstructorExamHistory();
    if (activeDetailsContext && activeDetailsContext.exam && activeDetailsContext.exam.id === updatedSub.examId) {
      openExamHistoryDetailsModal(updatedSub.examId);
    }

    if (moveToNext) {
      const nextPending = getInstructorOwnSubmissions().find(x => x.gradingStatus === 'PENDING_REVIEW');
      if (nextPending) {
        openInstructorGradingModal(nextPending.id);
        return;
      }
    }
    alert(`✅ تم تصحيح ورقة الطالب (${updatedSub.studentName}) وإرسال الدرجة (${updatedSub.earnedScore} / ${updatedSub.totalScore}) مع عرض أخطائه بنجاح!`);
  }
  window.finalizeAndApproveStudentGrade = finalizeAndApproveStudentGrade;

  async function approveAllPendingExamSubmissions(examId) {
    const pending = mcqState.submissions.filter(s => s.examId === examId && s.gradingStatus === 'PENDING_REVIEW');
    if (pending.length === 0) return alert('جميع أوراق هذا الامتحان معتمدة مسبقاً.');
    if (!confirm(`هل تريد اعتماد وإرسال الدرجات المحسوبة لجميع الأوراق المعلقة (${pending.length} طالب) دفعة واحدة؟`)) return;

    const sess = getSession();
    const nowIso = new Date().toISOString();
    const updatedList = pending.map(s => ({
      ...s,
      gradingStatus: 'APPROVED',
      approvedBy: sess?.name || 'التدريسي',
      approvedAt: nowIso,
      updatedAt: nowIso
    }));

    mcqState.submissions = mergeById(mcqState.submissions, updatedList);
    saveLocalMcqData();

    await Promise.all(updatedList.map(u => cloudPushItem('exam_submissions', u)));

    renderInstructorLiveMonitor();
    renderInstructorExamHistory();
    if (activeDetailsContext && activeDetailsContext.exam && activeDetailsContext.exam.id === examId) {
      openExamHistoryDetailsModal(examId);
    }
    alert(`✅ تم اعتماد وإرسال درجات (${updatedList.length}) طالب بنجاح!`);
  }
  window.approveAllPendingExamSubmissions = approveAllPendingExamSubmissions;

  function openStudentExamReviewModal(submissionId, onlyWrong = false) {
    const sess = getSession();
    // STRICT SECURITY: Students can NEVER reopen exam questions after closing the one-time result screen!
    if (!sess || sess.role === 'STUDENT') {
      if (typeof window.halatShowToast === 'function') {
        window.halatShowToast('🔒 أسئلة الامتحان محمية ولا يمكن إعادة فتحها بعد الإغلاق.');
      }
      return;
    }

    const sub = mcqState.submissions.find(s => s.id === submissionId);
    if (!sub) return;
    const exam = mcqState.exams.find(e => e.id === sub.examId);
    const letters = ['A', 'B', 'C', 'D', 'E'];

    let modal = document.getElementById('modal-student-exam-review');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'modal-student-exam-review';
      modal.className = 'fixed inset-0 z-[100000] bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto';
      modal.addEventListener('click', (e) => { if (e.target === modal) modal.classList.add('hidden'); });
      document.body.appendChild(modal);
    }

    const questionsList = exam && Array.isArray(exam.questions) ? exam.questions : [];
    const items = questionsList.map((q, qIdx) => {
      const g = sub.questionGrades && sub.questionGrades[qIdx];
      const sel = sub.answers && sub.answers[qIdx] !== undefined && sub.answers[qIdx] !== null ? sub.answers[qIdx] : null;
      const isCorrect = g ? Boolean(g.isCorrect) : (sel !== null && sel === q.correctIndex);
      return { q, qIdx, sel, isCorrect };
    });

    const wrongItems = items.filter(it => !it.isCorrect);
    const visibleItems = onlyWrong ? wrongItems : items;
    const earned = sub.earnedScore ?? sub.autoEarnedScore ?? 0;
    const total = sub.totalScore ?? exam?.totalScore ?? 10;

    modal.innerHTML = `
      <div class="bg-white rounded-3xl max-w-3xl w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh] my-auto" dir="rtl">
        <div class="bg-gradient-to-l from-slate-900 via-teal-900 to-emerald-900 text-white p-4 sm:p-5 flex items-start justify-between gap-3 shrink-0">
          <div class="flex items-center gap-3">
            <img src="assets/emtihanati-logo.png?v=20261210" alt="حالات" class="w-10 h-10 rounded-xl bg-white p-0.5 object-cover shrink-0">
            <div>
              <h3 class="text-sm sm:text-base font-black">${escapeHtml(sub.studentName || 'الطالب')} — ${escapeHtml(sub.subject || exam?.subject || 'الامتحان')}</h3>
              <p class="text-[11px] text-slate-200 font-semibold mt-0.5">
                ${escapeHtml(sub.examType || exam?.examType || '')} • الدرجة: <strong class="font-latin text-emerald-300">${earned} / ${total} (${sub.percentage || 0}%)</strong> • صحيحة: ${sub.correctCount ?? 0} • أخطاء: ${wrongItems.length}
              </p>
            </div>
          </div>
          <button type="button" onclick="document.getElementById('modal-student-exam-review')?.classList.add('hidden')" class="w-8 h-8 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xl font-bold leading-none cursor-pointer shrink-0">&times;</button>
        </div>

        <div class="px-4 py-2.5 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2 flex-wrap shrink-0">
          <div class="flex items-center gap-1.5">
            <button type="button" onclick="openStudentExamReviewModal('${sub.id}', false)" class="px-3 py-1 rounded-xl text-xs font-black cursor-pointer ${!onlyWrong ? 'bg-slate-900 text-white' : 'bg-white text-slate-700 border border-slate-200'}">جميع الأسئلة (${items.length})</button>
            <button type="button" onclick="openStudentExamReviewModal('${sub.id}', true)" class="px-3 py-1 rounded-xl text-xs font-black cursor-pointer ${onlyWrong ? 'bg-rose-600 text-white' : 'bg-white text-rose-700 border border-rose-200'}">الأخطاء فقط (${wrongItems.length})</button>
          </div>
          <button type="button" onclick="document.getElementById('modal-student-exam-review')?.classList.add('hidden'); resetStudentExamAttempt('${sub.id}');" class="px-3 py-1 rounded-xl bg-rose-50 hover:bg-rose-600 hover:text-white text-rose-700 border border-rose-200 text-xs font-bold cursor-pointer transition-colors">
            🗑️ حذف المحاولة
          </button>
        </div>

        <div class="p-4 sm:p-5 overflow-y-auto custom-scrollbar space-y-2.5 flex-1 bg-slate-50/70">
          ${visibleItems.length === 0 ? `
            <div class="p-8 rounded-2xl bg-white border border-slate-200 text-center text-xs font-bold text-emerald-700">
              ${onlyWrong ? '✅ ممتاز! لا توجد أخطاء لهذا الطالب في هذا الامتحان.' : `تم تسجيل الدرجة (${earned} / ${total}) بنجاح.`}
            </div>
          ` : visibleItems.map(({ q, qIdx, sel, isCorrect }) => {
            const stuText = sel !== null && q.options[sel] !== undefined ? `${letters[sel]}) ${q.options[sel]}` : 'لم يجب على السؤال';
            const corText = q.options[q.correctIndex] !== undefined ? `${letters[q.correctIndex]}) ${q.options[q.correctIndex]}` : '-';

            return `
              <div class="p-3.5 rounded-2xl bg-white border ${isCorrect ? 'border-emerald-200' : 'border-rose-200'} space-y-2">
                <div class="flex items-start justify-between gap-2">
                  <p class="text-xs sm:text-sm font-bold text-slate-900" dir="auto">${qIdx + 1}. ${escapeHtml(q.text)}</p>
                  <span class="px-2.5 py-0.5 rounded-full text-[10.5px] font-black shrink-0 ${isCorrect ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}">
                    ${isCorrect ? '✓ صح' : '✕ خطأ'}
                  </span>
                </div>
                <div class="grid grid-cols-1 ${isCorrect ? '' : 'sm:grid-cols-2'} gap-2 text-xs">
                  <div class="p-2.5 rounded-xl ${isCorrect ? 'bg-emerald-50/70 border border-emerald-200/70 text-emerald-950' : 'bg-rose-50/70 border border-rose-200/70 text-rose-950'}">
                    <span class="text-[10px] font-bold opacity-75 block">إجابة الطالب:</span>
                    <strong dir="auto">${escapeHtml(stuText)}</strong>
                  </div>
                  ${!isCorrect ? `
                    <div class="p-2.5 rounded-xl bg-teal-50/70 border border-teal-200/80 text-teal-950">
                      <span class="text-[10px] font-bold text-teal-700 block">الإجابة الصحيحة:</span>
                      <strong dir="auto">${escapeHtml(corText)}</strong>
                    </div>
                  ` : ''}
                </div>
              </div>
            `;
          }).join('')}
        </div>

        <div class="p-3.5 bg-white border-t border-slate-200 text-center shrink-0">
          <button type="button" onclick="document.getElementById('modal-student-exam-review')?.classList.add('hidden')" class="px-7 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-black cursor-pointer">
            إغلاق
          </button>
        </div>
      </div>
    `;
    modal.classList.remove('hidden');
  }
  window.openStudentExamReviewModal = openStudentExamReviewModal;

  window.closeExamHistoryDetailsModal = function () {
    document.getElementById('modal-mcq-history-details')?.classList.add('hidden');
  };

  function printMcqHistoryReport() {
    document.body.classList.remove('printing-mcq-details');
    document.body.classList.add('printing-mcq-history');
    const cleanup = () => {
      document.body.classList.remove('printing-mcq-history');
      window.removeEventListener('afterprint', cleanup);
    };
    window.addEventListener('afterprint', cleanup);
    window.print();
    setTimeout(cleanup, 1500);
  }
  window.printMcqHistoryReport = printMcqHistoryReport;

  // ============================================================================
  // 6.5 ACTIVE EXAM ANTI-CHEAT SHIELD (Blocks Copy, Right-Click, Print, DevTools)
  // ============================================================================
  function isStudentExamActivelyRunning() {
    const s = mcqState.studentExamSession;
    const modal = document.getElementById('modal-student-mcq-exam') || document.getElementById('modal-student-live-exam') || document.getElementById('student-mcq-exam-modal');
    const isModalVisible = Boolean(modal && !modal.classList.contains('hidden'));
    return Boolean(s && s.exam && (!s.isSubmitted || s.isReviewingResult) && isModalVisible);
  }

  function installExamAntiCheatListeners() {
    document.addEventListener('contextmenu', (e) => {
      if (isStudentExamActivelyRunning()) e.preventDefault();
    });
    ['copy', 'cut', 'paste', 'selectstart'].forEach((evt) => {
      document.addEventListener(evt, (e) => {
        if (isStudentExamActivelyRunning()) e.preventDefault();
      });
    });
    document.addEventListener('keydown', (e) => {
      if (!isStudentExamActivelyRunning()) return;
      const k = (e.key || '').toLowerCase();
      if (
        k === 'f12' ||
        (e.ctrlKey && e.shiftKey && ['i', 'j', 'c'].includes(k)) ||
        (e.ctrlKey && ['u', 'p', 'c', 'a', 's'].includes(k))
      ) {
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);
  }

  // ============================================================================
  // 6.8 INSTRUCTOR ALL-GRADES LEDGER, SEND ALL TO DEAN & DEAN EXCEL EXPORT MODAL
  // ============================================================================
  function classifyExamTypeBucket(rawType) {
    const t = String(rawType || '').trim().toLowerCase();
    if (t.includes('كويز') || t.includes('quiz')) return 'QUIZ';
    if (t.includes('نصف') || t.includes('فصلي') || t.includes('مد') || t.includes('mid')) return 'MIDTERM';
    if (t.includes('نهائي') || t.includes('فاينل') || t.includes('final')) return 'FINAL';
    return 'DAILY';
  }

  function examBucketLabel(bucket) {
    const map = { ALL: 'جميع الأنواع', DAILY: 'امتحان يومي', QUIZ: 'كويز (Quiz)', MIDTERM: 'نصف السنة / فصلي', FINAL: 'امتحان نهائي' };
    return map[bucket] || 'امتحان يومي';
  }

  function buildGradesCsvAndDownload(rows, filenamePrefix) {
    if (!rows || rows.length === 0) {
      alert('⚠️ لا توجد درجات مطابقة لهذا التصنيف للتصدير.');
      return;
    }
    let csv = '\uFEFFاسم الطالب,المرحلة,الشعبة/الكروب,المادة,نوع الامتحان,الدرجة الممنوحة,الدرجة الكلية,النسبة %,التدريسي,التاريخ\n';
    rows.forEach((r) => {
      const pct = r.totalScore ? Math.round((Number(r.earnedScore || 0) / Number(r.totalScore)) * 100) : 0;
      const dt = r.approvedAt || r.submittedAt ? new Date(r.approvedAt || r.submittedAt).toLocaleDateString('ar-EG') : '';
      csv += `"${(r.studentName || '').replace(/"/g, '""')}","${r.stage || ''}","${r.group || ''}","${(r.subject || '').replace(/"/g, '""')}","${(r.examType || '').replace(/"/g, '""')}","${r.earnedScore}","${r.totalScore}","${pct}%","${(r.instructorName || r.forwardedBy || '').replace(/"/g, '""')}","${dt}"\n`;
    });
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${filenamePrefix}_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function forwardAllInstructorExamGradesToDean() {
    const sess = getSession();
    if (!sess || sess.role !== 'INSTRUCTOR') return;
    const ownExams = mcqState.exams.filter(e => e.collegeId === sess.collegeId && e.instructorId === sess.id);
    const ownExamIds = new Set(ownExams.map(e => e.id));
    const examMap = new Map(ownExams.map(e => [e.id, e]));

    const approvedSubs = mcqState.submissions.filter(s =>
      ownExamIds.has(s.examId) && s.gradingStatus === 'APPROVED'
    );
    if (approvedSubs.length === 0) {
      return alert('⚠️ لا توجد درجات مصحّحة ومعتمدة جاهزة للإرسال إلى العمادة بعد.\nيرجى تصحيح أوراق الطلاب وإرسال درجاتهم أولاً.');
    }
    if (!confirm(`📤 هل تريد إرسال جميع الدرجات المعتمدة (${approvedSubs.length} درجة) إلى عمادة الكلية الآن؟`)) return;

    const nowIso = new Date().toISOString();
    approvedSubs.forEach((s) => {
      const ex = examMap.get(s.examId) || {};
      s.forwardedToDean = true;
      s.forwardedAt = nowIso;
      s.forwardedBy = sess.name || '';
      s.instructorName = s.instructorName || sess.name || '';
      s.subject = s.subject || ex.subject || '';
      s.examType = s.examType || ex.examType || 'امتحان يومي';
      s.collegeId = s.collegeId || sess.collegeId;
    });
    saveLocalMcqData();
    await Promise.all(approvedSubs.map(s => cloudPushItem('exam_submissions', s)));
    renderInstructorExamHistory();
    if (typeof window.halatShowToast === 'function') {
      window.halatShowToast(`✅ تم إرسال جميع الدرجات المعتمدة (${approvedSubs.length} درجة) بنجاح إلى عمادة الكلية!`);
    }
  }
  window.forwardAllInstructorExamGradesToDean = forwardAllInstructorExamGradesToDean;

  function openGradesLedgerModal(mode) {
    const sess = getSession();
    if (!sess) return;
    const isDean = (mode === 'DEAN');
    let activeBucket = 'ALL';

    let modal = document.getElementById('modal-unified-exam-grades');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'modal-unified-exam-grades';
      modal.className = 'fixed inset-0 z-[100001] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto';
      modal.addEventListener('click', (e) => { if (e.target === modal) modal.remove(); });
      document.body.appendChild(modal);
    }

    function getRows() {
      const examMap = new Map(mcqState.exams.map(e => [e.id, e]));
      return mcqState.submissions
        .filter((s) => {
          const ex = examMap.get(s.examId);
          const colId = s.collegeId || ex?.collegeId;
          if (colId !== sess.collegeId) return false;
          if (s.gradingStatus !== 'APPROVED') return false;
          if (isDean) return Boolean(s.forwardedToDean);
          return !ex || ex.instructorId === sess.id;
        })
        .map((s) => {
          const ex = examMap.get(s.examId) || {};
          return {
            ...s,
            subject: s.subject || ex.subject || 'مادة دراسية',
            examType: s.examType || ex.examType || 'امتحان يومي',
            instructorName: s.instructorName || ex.instructorName || s.forwardedBy || '-',
            totalScore: s.totalScore || ex.totalScore || 10,
            bucket: classifyExamTypeBucket(s.examType || ex.examType)
          };
        })
        .sort((a, b) => new Date(b.approvedAt || b.submittedAt || 0) - new Date(a.approvedAt || a.submittedAt || 0));
    }

    function renderLedger() {
      const allRows = getRows();
      const filtered = activeBucket === 'ALL' ? allRows : allRows.filter(r => r.bucket === activeBucket);
      const buckets = ['ALL', 'DAILY', 'QUIZ', 'MIDTERM', 'FINAL'];

      modal.innerHTML = `
        <div class="bg-white rounded-2xl sm:rounded-3xl max-w-5xl w-full shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh] my-auto" dir="rtl">
          <div class="bg-gradient-to-r from-emerald-700 via-teal-700 to-sky-700 text-white p-4 sm:p-5 flex items-center justify-between gap-3 shrink-0">
            <div>
              <h3 class="text-base sm:text-lg font-black">${isDean ? '📊 كشف درجات الامتحانات الرسمية المرسلة للعمادة' : '📊 كشف جميع درجات طلابي المعتمدة'}</h3>
              <p class="text-xs text-white/85 font-semibold mt-0.5">${isDean ? 'مرتّبة حسب نوع الامتحان (يومي / كويز / نصف السنة / نهائي) وجاهزة للتصدير إلى Excel' : 'يمكنك معاينة جميع درجات طلابك وإرسالها دفعة واحدة إلى عمادة الكلية'}</p>
            </div>
            <button type="button" id="ledger-close-btn" class="w-9 h-9 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xl font-black cursor-pointer">&times;</button>
          </div>

          <!-- Exam Type Filter Tabs + Actions -->
          <div class="p-3 sm:p-4 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div class="flex items-center gap-1.5 flex-wrap">
              ${buckets.map((b) => {
                const cnt = b === 'ALL' ? allRows.length : allRows.filter(r => r.bucket === b).length;
                const active = activeBucket === b;
                return `<button type="button" data-bucket="${b}" class="ledger-bucket-btn px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer transition-all ${active ? 'bg-teal-700 text-white shadow-xs' : 'bg-white text-slate-700 border border-slate-200 hover:border-teal-400'}">${examBucketLabel(b)} (${cnt})</button>`;
              }).join('')}
            </div>

            <div class="flex items-center gap-2 flex-wrap">
              ${!isDean ? `<button type="button" id="ledger-send-dean-btn" class="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black cursor-pointer shadow-xs">📤 إرسال الكل للعمادة</button>` : ''}
              <button type="button" id="ledger-export-excel-btn" class="px-4 py-2 rounded-xl bg-sky-700 hover:bg-sky-800 text-white text-xs font-black cursor-pointer shadow-xs">📥 تصدير إكسل (Excel)</button>
            </div>
          </div>

          <!-- Table -->
          <div class="p-3 sm:p-4 overflow-y-auto flex-1">
            ${filtered.length === 0
              ? `<div class="p-10 text-center text-slate-400 font-bold text-sm">${isDean ? 'لا توجد درجات امتحانات مرسلة من التدريسيين في هذا التصنيف بعد.' : 'لا توجد درجات معتمدة في هذا التصنيف بعد.'}</div>`
              : `<div class="overflow-x-auto rounded-2xl border border-slate-200">
                  <table class="w-full text-right text-xs">
                    <thead class="bg-slate-100 text-slate-700 font-black border-b border-slate-200">
                      <tr>
                        <th class="p-3">الطالب</th>
                        <th class="p-3">المرحلة والشعبة</th>
                        <th class="p-3">المادة</th>
                        <th class="p-3">نوع الامتحان</th>
                        <th class="p-3 text-center">الدرجة</th>
                        <th class="p-3">التدريسي</th>
                        <th class="p-3">التاريخ</th>
                        ${!isDean ? '<th class="p-3 text-center">حالة العمادة</th>' : ''}
                      </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-200 bg-white">
                      ${filtered.map(r => `
                        <tr class="hover:bg-slate-50">
                          <td class="p-3 font-black text-slate-900">${escapeHtml(r.studentName)}</td>
                          <td class="p-3 font-semibold text-slate-700">${escapeHtml(r.stage || '-')} • ${escapeHtml(r.group || '-')}</td>
                          <td class="p-3 font-bold text-teal-800">${escapeHtml(r.subject)}</td>
                          <td class="p-3"><span class="px-2 py-0.5 rounded-lg bg-sky-50 border border-sky-200 text-sky-900 font-bold text-[11px]">${escapeHtml(r.examType)}</span></td>
                          <td class="p-3 text-center"><span class="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-900 font-latin font-black">${r.earnedScore} / ${r.totalScore}</span></td>
                          <td class="p-3 font-semibold text-slate-700">${escapeHtml(r.instructorName)}</td>
                          <td class="p-3 font-latin text-slate-500 text-[11px]">${r.approvedAt || r.submittedAt ? new Date(r.approvedAt || r.submittedAt).toLocaleDateString('ar-EG') : '-'}</td>
                          ${!isDean ? `<td class="p-3 text-center">${r.forwardedToDean ? '<span class="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px]">مرفوعة ✅</span>' : '<span class="px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold text-[10px]">جاهزة للرفع</span>'}</td>` : ''}
                        </tr>
                      `).join('')}
                    </tbody>
                  </table>
                </div>`
            }
          </div>
        </div>
      `;

      modal.querySelector('#ledger-close-btn')?.addEventListener('click', () => modal.remove());
      modal.querySelectorAll('.ledger-bucket-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeBucket = btn.dataset.bucket;
          renderLedger();
        });
      });
      modal.querySelector('#ledger-export-excel-btn')?.addEventListener('click', () => {
        buildGradesCsvAndDownload(filtered, `درجات_${examBucketLabel(activeBucket).replace(/\s+/g, '_')}`);
      });
      modal.querySelector('#ledger-send-dean-btn')?.addEventListener('click', async () => {
        await forwardAllInstructorExamGradesToDean();
        renderLedger();
      });
    }

    syncMcqFromCloud(true).finally(renderLedger);
    renderLedger();
  }

  window.openInstructorAllGradesModal = function () { openGradesLedgerModal('INSTRUCTOR'); };
  window.openDeanExamGradesModal = function () { openGradesLedgerModal('DEAN'); };

  // ============================================================================
  // 7. INITIALIZATION HOOKS
  // ============================================================================
  window.McqExamSystem = {
    init: initRealtimeListeners,
    sync: syncMcqFromCloud,
    refreshUI: refreshMcqUiForCurrentRole,
    sweepExpiredExams,
    isExamTimeExpired,
    switchInstructorTab,
    parseMcqQuestionsAlgorithm,
    normalizeStageCode,
    normalizeGroupCode,
    getMatchingActiveExamForStudent
  };

  document.addEventListener('DOMContentLoaded', () => {
    installExamAntiCheatListeners();
    initRealtimeListeners();
    recalculateMcqScores();
    populateInstructorGroupOptions();
    refreshMcqUiForCurrentRole();
  });
})();
