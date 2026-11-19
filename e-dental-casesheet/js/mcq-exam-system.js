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
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = isUrgent ? 'sawtooth' : 'sine';
      osc.frequency.setValueAtTime(isUrgent ? 740 : 587.33, ctx.currentTime);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + (isUrgent ? 0.35 : 0.2));
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + (isUrgent ? 0.36 : 0.22));
    } catch (e) {}
  }

  // ============================================================================
  // 1. LOCAL + CLOUD DATA & REAL-TIME SYNC ENGINE
  // ============================================================================
  const mcqState = {
    exams: [],
    submissions: [],
    alerts: [],
    draftMeta: null,
    parsedQuestions: [],
    activeInstructorTab: 'clinical', // 'clinical' | 'mcq_builder' | 'exam_history'
    pollTimerId: null,
    broadcastChannel: null,
    supabaseChannel: null,
    lanGateway: {
      online: false,
      port: 3000,
      primaryIp: safeStore.getItem('edental_lan_custom_ip') || '192.168.1.37',
      customIp: safeStore.getItem('edental_lan_custom_ip') || '',
      interfaces: [],
      liveStudents: [],
      pendingSyncCount: 0,
      cloudOnline: false,
      lastCloudSyncAt: null
    },
    studentExamSession: {
      exam: null,
      answers: {}, // { questionIndex: optionIndex (0..4) }
      startedAt: null,
      isSubmitted: false,
      visibilityTimerId: null,
      leaveTimestamp: null,
      warningCount: 0,
      isOutsideTab: false
    }
  };

  // ============================================================================
  // 1B. 100% OFFLINE PURE-JS ISO/IEC 18004 QR CODE SVG GENERATOR (FOR LAN LINKS)
  // ============================================================================
  const QR_VERSIONS_L = [
    null,
    { v: 1, size: 21, total: 26, data: 19, ec: 7, align: [] },
    { v: 2, size: 25, total: 44, data: 34, ec: 10, align: [6, 18] },
    { v: 3, size: 29, total: 70, data: 55, ec: 15, align: [6, 22] },
    { v: 4, size: 33, total: 100, data: 80, ec: 20, align: [6, 26] },
    { v: 5, size: 37, total: 134, data: 108, ec: 26, align: [6, 30] },
    { v: 6, size: 41, total: 172, data: 136, ec: 18, blocks: 2, align: [6, 34] }
  ];

  function qrGfTables() {
    const exp = new Uint8Array(512);
    const log = new Uint8Array(256);
    let x = 1;
    for (let i = 0; i < 255; i++) {
      exp[i] = x;
      log[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) exp[i] = exp[i - 255];
    return { exp, log };
  }
  const QR_GF = qrGfTables();

  function qrRsEncode(dataBytes, ecLen) {
    const { exp, log } = QR_GF;
    let gen = new Uint8Array([1]);
    for (let i = 0; i < ecLen; i++) {
      const next = new Uint8Array(gen.length + 1);
      for (let j = 0; j < gen.length; j++) {
        next[j] ^= gen[j];
        next[j + 1] ^= exp[log[gen[j]] + i];
      }
      gen = next;
    }
    const msg = new Uint8Array(dataBytes.length + ecLen);
    msg.set(dataBytes, 0);
    for (let i = 0; i < dataBytes.length; i++) {
      const coef = msg[i];
      if (coef !== 0) {
        const l = log[coef];
        for (let j = 0; j < gen.length; j++) {
          msg[i + j] ^= exp[l + log[gen[j]]];
        }
      }
    }
    return msg.slice(dataBytes.length);
  }

  function generateOfflineQrSvg(text, pixelSize = 168) {
    try {
      const bytes = Array.from(new TextEncoder().encode(String(text || '')));
      let cfg = QR_VERSIONS_L[3];
      for (let v = 1; v <= 5; v++) {
        if (bytes.length + 2 <= QR_VERSIONS_L[v].data) {
          cfg = QR_VERSIONS_L[v];
          break;
        }
      }
      if (bytes.length + 2 > cfg.data) {
        cfg = QR_VERSIONS_L[5];
      }
      const maxLen = cfg.data - 2;
      const payload = bytes.slice(0, maxLen);

      const bits = [];
      const pushBits = (val, len) => {
        for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
      };
      pushBits(0b0100, 4); // Byte mode
      pushBits(payload.length, 8);
      payload.forEach(b => pushBits(b, 8));
      const maxBits = cfg.data * 8;
      pushBits(0, Math.min(4, maxBits - bits.length));
      while (bits.length % 8 !== 0) bits.push(0);

      const dataCodewords = new Uint8Array(cfg.data);
      for (let i = 0; i < bits.length / 8; i++) {
        let b = 0;
        for (let j = 0; j < 8; j++) b = (b << 1) | bits[i * 8 + j];
        dataCodewords[i] = b;
      }
      const pads = [0xec, 0x11];
      for (let i = bits.length / 8, p = 0; i < cfg.data; i++, p ^= 1) {
        dataCodewords[i] = pads[p];
      }

      const ecCodewords = qrRsEncode(dataCodewords, cfg.ec);
      const allCodewords = new Uint8Array(cfg.data + cfg.ec);
      allCodewords.set(dataCodewords, 0);
      allCodewords.set(ecCodewords, cfg.data);

      const size = cfg.size;
      const mat = Array.from({ length: size }, () => new Int8Array(size).fill(-1));
      const isFunc = Array.from({ length: size }, () => new Uint8Array(size));

      const setMod = (r, c, val, func = true) => {
        if (r < 0 || r >= size || c < 0 || c >= size) return;
        mat[r][c] = val ? 1 : 0;
        if (func) isFunc[r][c] = 1;
      };

      const drawFinder = (r0, c0) => {
        for (let dr = -1; dr <= 7; dr++) {
          for (let dc = -1; dc <= 7; dc++) {
            const onBorder = (dr >= 0 && dr <= 6 && (dc === 0 || dc === 6)) || (dc >= 0 && dc <= 6 && (dr === 0 || dr === 6));
            const inCore = dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4;
            setMod(r0 + dr, c0 + dc, onBorder || inCore, true);
          }
        }
      };
      drawFinder(0, 0);
      drawFinder(0, size - 7);
      drawFinder(size - 7, 0);

      for (let i = 8; i < size - 8; i++) {
        setMod(6, i, i % 2 === 0, true);
        setMod(i, 6, i % 2 === 0, true);
      }

      if (cfg.align.length > 1) {
        const c = cfg.align[1];
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const dark = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
            setMod(c + dr, c + dc, dark, true);
          }
        }
      }

      // Reserve format info & dark module
      for (let i = 0; i < 9; i++) {
        if (!isFunc[8][i]) setMod(8, i, 0, true);
        if (!isFunc[i][8]) setMod(i, 8, 0, true);
      }
      for (let i = 0; i < 8; i++) {
        if (!isFunc[8][size - 1 - i]) setMod(8, size - 1 - i, 0, true);
        if (!isFunc[size - 1 - i][8]) setMod(size - 1 - i, 8, 0, true);
      }
      setMod(size - 8, 8, 1, true);

      // Place data bits with Mask 0: (r + c) % 2 === 0
      let bitIdx = 0;
      const totalBits = allCodewords.length * 8;
      let upward = true;
      for (let right = size - 1; right >= 1; right -= 2) {
        if (right === 6) right = 5;
        for (let vert = 0; vert < size; vert++) {
          const r = upward ? (size - 1 - vert) : vert;
          for (let j = 0; j < 2; j++) {
            const c = right - j;
            if (!isFunc[r][c]) {
              let bit = 0;
              if (bitIdx < totalBits) {
                bit = (allCodewords[bitIdx >> 3] >> (7 - (bitIdx & 7))) & 1;
                bitIdx++;
              }
              if ((r + c) % 2 === 0) bit ^= 1;
              mat[r][c] = bit;
            }
          }
        }
        upward = !upward;
      }

      // Format info for Level L (01) + Mask 0 (000) -> 0x77c4
      const fmt = 0x77c4;
      const fmtCoords1 = [
        [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8],
        [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]
      ];
      for (let i = 0; i < 15; i++) {
        const b = (fmt >> i) & 1;
        const [r1, c1] = fmtCoords1[i];
        mat[r1][c1] = b;
        if (i < 8) mat[8][size - 1 - i] = b;
        else mat[size - 15 + i][8] = b;
      }

      const quiet = 2;
      const full = size + quiet * 2;
      let paths = '';
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (mat[r][c] === 1) {
            paths += `M${c + quiet},${r + quiet}h1v1h-1z`;
          }
        }
      }
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${full} ${full}" width="${pixelSize}" height="${pixelSize}" shape-rendering="crispEdges" class="rounded-xl bg-white p-1 border border-slate-200 shadow-xs"><rect width="100%" height="100%" fill="#ffffff"/><path d="${paths}" fill="#0f172a"/></svg>`;
    } catch (e) {
      return `<div class="p-4 text-xs text-rose-700 font-bold">QR Error</div>`;
    }
  }
  window.generateOfflineQrSvg = generateOfflineQrSvg;

  function loadLocalMcqData() {
    try {
      const ex = JSON.parse(safeStore.getItem(EXAMS_STORAGE_KEY) || '[]');
      const sub = JSON.parse(safeStore.getItem(SUBMISSIONS_STORAGE_KEY) || '[]');
      const al = JSON.parse(safeStore.getItem(ALERTS_STORAGE_KEY) || '[]');
      if (Array.isArray(ex)) mcqState.exams = ex;
      if (Array.isArray(sub)) mcqState.submissions = sub;
      if (Array.isArray(al)) mcqState.alerts = al;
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

  function getLocalGatewayCandidates(apiPath) {
    const list = [];
    const locHost = window.location.hostname || '';
    const isLocalOrigin = locHost === 'localhost' || locHost === '127.0.0.1' || /^192\.168\.|^10\.|^172\.(1[6-9]|2\d|3[01])\./.test(locHost);
    if (isLocalOrigin) {
      list.push(apiPath);
    }
    list.push('http://localhost:3000' + apiPath);
    return list;
  }

  async function fetchLanGatewayInfo() {
    const candidates = getLocalGatewayCandidates('/api/lan/info');
    for (const url of candidates) {
      try {
        const res = await fetch(url, { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (data && data.success && data.mode === 'LOCAL_LAN_GATEWAY') {
            mcqState.lanGateway.online = true;
            mcqState.lanGateway.port = data.port || 3000;
            mcqState.lanGateway.interfaces = Array.isArray(data.interfaces) ? data.interfaces : [];
            if (!mcqState.lanGateway.customIp && data.primaryIp) {
              mcqState.lanGateway.primaryIp = data.primaryIp;
            }
            mcqState.lanGateway.liveStudents = Array.isArray(data.liveStudents) ? data.liveStudents : [];
            mcqState.lanGateway.pendingSyncCount = data.pendingSyncCount || 0;
            mcqState.lanGateway.cloudOnline = Boolean(data.cloudOnline);
            mcqState.lanGateway.lastCloudSyncAt = data.lastCloudSyncAt || null;
            return true;
          }
        }
      } catch (e) {}
    }
    mcqState.lanGateway.online = false;
    return false;
  }

  async function cloudFetchCollection(type) {
    const relPath = type === 'exams' ? '/api/exams' : (type === 'exam_submissions' ? '/api/exam-submissions' : '/api/exam-alerts');
    const netlifyFuncPath = type === 'exams'
      ? '/.netlify/functions/applications?type=exams'
      : type === 'exam_submissions'
        ? '/.netlify/functions/applications?type=exam_submissions'
        : '/.netlify/functions/applications?type=exam_alerts';

    const localUrls = getLocalGatewayCandidates(relPath);
    const cloudUrls = [relPath, netlifyFuncPath, 'https://dental-casesheet-erp.netlify.app' + relPath];

    let mergedItems = null;

    // 1. Poll Local Laptop LAN Router Gateway first (instant on offline Wi-Fi router!)
    for (const ep of localUrls) {
      try {
        const res = await fetch(ep, { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (data && data.success && Array.isArray(data.items)) {
            mergedItems = mergeById(mergedItems || [], data.items);
            break;
          }
        }
      } catch (e) {}
    }

    // 2. Also poll Cloud Database (when internet/hotspot is connected) and merge
    for (const ep of cloudUrls) {
      if (localUrls.includes(ep) && mergedItems !== null) continue;
      try {
        const res = await fetch(ep, { cache: 'no-store' });
        if (res.ok) {
          const data = await res.json();
          if (data && data.success && Array.isArray(data.items)) {
            mergedItems = mergeById(mergedItems || [], data.items);
            break;
          }
        }
      } catch (e) {}
    }

    return mergedItems;
  }

  async function cloudPushItem(type, item) {
    const cleanItem = { ...item };
    delete cleanItem._pendingSync;
    const relPath = type === 'exams' ? '/api/exams' : (type === 'exam_submissions' ? '/api/exam-submissions' : '/api/exam-alerts');
    const bodyKey = type === 'exams' ? 'exam' : type === 'exam_submissions' ? 'submission' : 'alert';
    const payloadStr = JSON.stringify({ type, action: 'upsert', [bodyKey]: cleanItem, item: cleanItem });

    let anySuccess = null;

    // 1. Always push to Local Laptop LAN Server so students on the offline Wi-Fi router receive it immediately
    for (const localEp of getLocalGatewayCandidates(relPath)) {
      try {
        const res = await fetch(localEp, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payloadStr
        });
        if (res.ok) {
          const data = await res.json();
          if (data && data.success) {
            anySuccess = data;
            break;
          }
        }
      } catch (e) {}
    }

    // 2. Push to Cloud Database (via Hotspot / Internet)
    const cloudEndpoints = [
      relPath,
      `/.netlify/functions/applications?type=${type}`,
      `https://dental-casesheet-erp.netlify.app${relPath}`
    ];
    for (const ep of cloudEndpoints) {
      try {
        const res = await fetch(ep, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payloadStr
        });
        if (res.ok) {
          const data = await res.json();
          if (data && data.success) {
            anySuccess = data;
            break;
          }
        }
      } catch (e) {}
    }
    return anySuccess;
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
      const prevLanJson = JSON.stringify(mcqState.lanGateway.liveStudents.map(s => s.key + ':' + s.status + ':' + s.answeredCount + ':' + s.warningsCount));
      const prevLanOnline = mcqState.lanGateway.online;
      await fetchLanGatewayInfo();
      const nextLanJson = JSON.stringify(mcqState.lanGateway.liveStudents.map(s => s.key + ':' + s.status + ':' + s.answeredCount + ':' + s.warningsCount));

      const [remoteExams, remoteSubs, remoteAlerts] = await Promise.all([
        cloudFetchCollection('exams'),
        cloudFetchCollection('exam_submissions'),
        cloudFetchCollection('exam_alerts')
      ]);

      let changed = (prevLanJson !== nextLanJson) || (prevLanOnline !== mcqState.lanGateway.online);
      if (Array.isArray(remoteExams)) {
        const prevJson = JSON.stringify(mcqState.exams.map(e => e.id + ':' + e.status + ':' + (e.lanCode || '') + ':' + (e.updatedAt || '')));
        mcqState.exams = mergeById(remoteExams, mcqState.exams.filter(e => e._pendingSync));
        const nextJson = JSON.stringify(mcqState.exams.map(e => e.id + ':' + e.status + ':' + (e.lanCode || '') + ':' + (e.updatedAt || '')));
        if (prevJson !== nextJson) changed = true;
      }
      if (Array.isArray(remoteSubs)) {
        const prevLen = mcqState.submissions.length;
        const recentPendingSubs = mcqState.submissions.filter(s =>
          s._pendingSync &&
          s.submittedAt &&
          (Date.now() - new Date(s.submittedAt).getTime() < 15000)
        );
        mcqState.submissions = mergeById(remoteSubs, recentPendingSubs);
        if (mcqState.submissions.length !== prevLen) changed = true;
      }
      if (Array.isArray(remoteAlerts)) {
        const prevAlertIds = new Set(mcqState.alerts.map(a => a.id));
        mcqState.alerts = mergeById(remoteAlerts, mcqState.alerts.filter(a => a._pendingSync));
        const newAlerts = mcqState.alerts.filter(a => !prevAlertIds.has(a.id));
        if (newAlerts.length > 0) {
          changed = true;
          const sess = getSession();
          if (sess && sess.role === 'INSTRUCTOR') {
            const relevant = newAlerts.some(a => !a.collegeId || a.collegeId === sess.collegeId);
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
    mcqState.pollTimerId = setInterval(() => {
      const sess = getSession();
      if (sess && (sess.role === 'INSTRUCTOR' || sess.role === 'STUDENT')) {
        syncMcqFromCloud(true);
      }
    }, 2500);

    syncMcqFromCloud(false);
  }

  function refreshMcqUiForCurrentRole() {
    const sess = getSession();
    if (!sess) return;
    if (sess.role === 'INSTRUCTOR') {
      renderInstructorLanRouterHub();
      renderInstructorLiveMonitor();
      renderInstructorExamHistory();
    } else if (sess.role === 'STUDENT') {
      renderStudentExamGate();
    }
  }

  // ============================================================================
  // 2. INSTRUCTOR DASHBOARD: TABS, METADATA FORM & DYNAMIC SCORING
  // ============================================================================
  function switchInstructorTab(tabName) {
    if (tabName === 'mcq') tabName = 'mcq_builder';
    if (tabName === 'history') tabName = 'exam_history';
    mcqState.activeInstructorTab = tabName;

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
          btn.className = 'px-4 py-2.5 rounded-xl font-black text-xs sm:text-sm bg-teal-700 text-white shadow-md shadow-teal-700/20 flex items-center gap-2 transition-all cursor-pointer shrink-0';
        } else {
          btn.className = 'px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm bg-slate-100 hover:bg-slate-200 text-slate-700 flex items-center gap-2 transition-all cursor-pointer shrink-0';
        }
      }
    });

    if (tabName === 'mcq_builder') {
      populateInstructorGroupOptions();
      recalculateMcqScores();
      renderInstructorLanRouterHub();
      renderInstructorLiveMonitor();
    } else if (tabName === 'exam_history') {
      renderInstructorExamHistory();
    }

    if (window.lucide && typeof window.lucide.createIcons === 'function') {
      window.lucide.createIcons();
    }
  }
  window.switchInstructorTab = switchInstructorTab;

  function populateInstructorGroupOptions() {
    const sess = getSession();
    const groupSelect = document.getElementById('mcq-meta-group');
    const stageSelect = document.getElementById('mcq-meta-stage');
    if (!groupSelect || !sess) return;

    const currentVal = groupSelect.value;
    let db = { students: [] };
    try {
      if (typeof window.readErpDb === 'function') db = window.readErpDb();
    } catch (e) {}

    const stageVal = stageSelect ? stageSelect.value : 'ALL';
    const collegeStudents = (db.students || []).filter(s => s.collegeId === sess.collegeId && (stageVal === 'ALL' || !stageVal || s.stage === stageVal));
    const uniqueGroups = Array.from(new Set(collegeStudents.map(s => (s.group || '').trim()).filter(Boolean)));

    const defaultGroups = ['A4', 'Group A', 'Group B', 'Group C'];
    const allGroups = Array.from(new Set([...uniqueGroups, ...defaultGroups]));

    let html = `<option value="ALL">جميع الكروبات (All Groups)</option>`;
    allGroups.forEach(g => {
      const count = collegeStudents.filter(s => (s.group || '').trim().toLowerCase() === g.toLowerCase()).length;
      const suffix = count > 0 ? ` (${count} طالب مسجل)` : '';
      html += `<option value="${escapeHtml(g)}">${escapeHtml(g)}${suffix}</option>`;
    });
    html += `<option value="__CUSTOM__">✏️ كتابة اسم جروب مخصص...</option>`;

    groupSelect.innerHTML = html;
    if (currentVal && Array.from(groupSelect.options).some(o => o.value === currentVal)) {
      groupSelect.value = currentVal;
    } else if (uniqueGroups.length > 0) {
      groupSelect.value = uniqueGroups[0];
    }
  }
  window.populateInstructorGroupOptions = populateInstructorGroupOptions;

  function handleMcqGroupSelectChange() {
    const sel = document.getElementById('mcq-meta-group');
    const customWrap = document.getElementById('mcq-custom-group-wrap');
    if (!sel || !customWrap) return;
    customWrap.classList.toggle('hidden', sel.value !== '__CUSTOM__');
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

    const calc = recalculateMcqScores();

    if (!examType) return alert('⚠️ يرجى اختيار نوع الامتحان.');
    if (!subject) return alert('⚠️ يرجى اختيار أو كتابة اسم المادة.');
    if (!stage) return alert('⚠️ يرجى اختيار المرحلة الدراسية.');
    if (!group) return alert('⚠️ يرجى تحديد الجروب المستهدف.');
    if (!calc || calc.numQuestions < 1 || calc.totalScore <= 0) {
      return alert('⚠️ يرجى التأكد من صحة عدد الأسئلة والدرجات.');
    }

    mcqState.draftMeta = {
      examType,
      subject,
      stage,
      group,
      totalQuestions: calc.numQuestions,
      pointsPerQuestion: calc.pointsPerQuestion,
      totalScore: calc.totalScore,
      scoringMode: calc.mode
    };

    const step2Wrap = document.getElementById('mcq-step2-parser-section');
    const step1Badge = document.getElementById('mcq-step1-confirmed-badge');
    if (step2Wrap) {
      step2Wrap.classList.remove('hidden');
      step2Wrap.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    if (step1Badge) {
      step1Badge.classList.remove('hidden');
      step1Badge.innerHTML = `✅ معتمد: ${escapeHtml(subject)} (${escapeHtml(examType)}) • مرحلة ${stage === 'ALL' ? 'الكل' : stage} • جروب ${escapeHtml(group)} • ${calc.totalQuestions} أسئلة (${calc.totalScore} درجة)`;
    }

    updateActivateButtonVisibility();
  }
  window.confirmMcqMetadataStep = confirmMcqMetadataStep;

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
    const lanShortCode = 'Q' + Math.floor(100 + Math.random() * 900);
    const newExam = {
      id: 'exam_' + Date.now(),
      lanCode: lanShortCode,
      collegeId: sess.collegeId,
      collegeName: sess.collegeName || 'كلية طب الأسنان',
      instructorId: sess.id,
      instructorName: sess.name,
      examType: meta.examType,
      subject: meta.subject,
      stage: meta.stage,
      group: meta.group,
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

    const btn = document.getElementById('btn-activate-mcq-exam');
    if (btn) {
      btn.disabled = true;
      btn.innerHTML = '<span>⏳ جاري البث وتوليد رابط اللوكل...</span>';
    }

    await cloudPushItem('exams', newExam);

    if (btn) {
      btn.disabled = false;
      btn.innerHTML = '<i data-lucide="radio" class="w-5 h-5"></i><span>🚀 تفعيل الامتحان وبثه للطلبة لحظياً</span>';
      if (window.lucide) window.lucide.createIcons();
    }

    renderInstructorLanRouterHub();
    renderInstructorLiveMonitor();
    renderInstructorExamHistory();
    const lanLinks = getExamLocalRouterLinks(newExam);
    alert(`📡 تم تفعيل الامتحان وتوليد رابط اللوكل (LAN) بنجاح!\n\nالمادة: ${newExam.subject}\nرابط اللوكل المختصر للطلاب على شبكة الواي فاي:\n${lanLinks.shortUrl}\n\nيمكن للطلاب الآن مسح كود QR أو فتح رابط اللوكل من الهواتف والآيباد للإجابة والرفع عبر الراوتر إلى لابتوبك مباشرة.`);
  }
  window.activateAndBroadcastExam = activateAndBroadcastExam;

  function getActiveLanHostAndPort() {
    const gw = mcqState.lanGateway;
    const ip = (gw.customIp && gw.customIp.trim()) || gw.primaryIp || '192.168.1.37';
    const port = gw.port || 3000;
    return { ip, port, host: `${ip}:${port}` };
  }

  function getExamLocalRouterLinks(exam) {
    const { host } = getActiveLanHostAndPort();
    const code = exam?.lanCode || ('E' + String(exam?.id || '100').slice(-3));
    const shortUrl = `http://${host}/exam/${code}`;
    const fullUrl = `http://${host}/e-dental-casesheet/lan-exam.html?examId=${encodeURIComponent(exam?.id || '')}&code=${encodeURIComponent(code)}`;
    return { code, shortUrl, fullUrl, host };
  }

  window.setCustomLanRouterIp = function (ipValue) {
    const cleaned = String(ipValue || '').trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '').replace(/:\d+$/, '');
    mcqState.lanGateway.customIp = cleaned;
    if (cleaned) {
      mcqState.lanGateway.primaryIp = cleaned;
      safeStore.setItem('edental_lan_custom_ip', cleaned);
    } else {
      safeStore.setItem('edental_lan_custom_ip', '');
      fetchLanGatewayInfo();
    }
    renderInstructorLanRouterHub();
    renderInstructorLiveMonitor();
  };

  window.regenerateExamLanLink = async function (examId) {
    const exam = mcqState.exams.find(e => e.id === examId);
    if (!exam) return;
    exam.lanCode = 'Q' + Math.floor(100 + Math.random() * 900);
    exam.updatedAt = new Date().toISOString();
    saveLocalMcqData();
    await cloudPushItem('exams', exam);
    renderInstructorLanRouterHub();
    renderInstructorLiveMonitor();
    const links = getExamLocalRouterLinks(exam);
    alert(`🔄 تم توليد رابط لوكل جديد للامتحان بنجاح!\n\nالرابط المختصر الجديد:\n${links.shortUrl}\n\nالرابط الكامل:\n${links.fullUrl}`);
  };

  window.copyExamLanLink = async function (urlText, label = 'رابط اللوكل') {
    let copied = false;
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(urlText);
        copied = true;
      }
    } catch (e) {}
    if (!copied) {
      const ta = document.createElement('textarea');
      ta.value = urlText;
      document.body.appendChild(ta);
      ta.select();
      try { copied = document.execCommand('copy'); } catch (e) {}
      document.body.removeChild(ta);
    }
    alert(copied ? `✅ تم نسخ ${label} بنجاح:\n${urlText}\n\nجاهز للإرسال عبر التليجرام أو كتابته في بطاقة NFC!` : `انسخ الرابط يدوياً:\n${urlText}`);
  };

  window.openLanQrProjectorModal = function (examId) {
    const exam = mcqState.exams.find(e => e.id === examId);
    if (!exam) return;
    const links = getExamLocalRouterLinks(exam);
    const qrSvg = generateOfflineQrSvg(links.shortUrl, 310);

    let modal = document.getElementById('modal-lan-qr-projector');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'modal-lan-qr-projector';
      modal.className = 'fixed inset-0 z-[99999] bg-slate-900/85 backdrop-blur-md flex items-center justify-center p-4';
      document.body.appendChild(modal);
    }
    modal.innerHTML = `
      <div class="bg-white rounded-3xl p-6 max-w-lg w-full text-center space-y-4 shadow-2xl border-2 border-teal-500">
        <div class="flex items-center justify-between border-b border-slate-100 pb-3">
          <span class="px-3 py-1 rounded-full bg-teal-100 text-teal-900 text-xs font-black">📡 باركود ورابط شبكة الواي فاي المحلية (LAN)</span>
          <button type="button" onclick="document.getElementById('modal-lan-qr-projector').classList.add('hidden')" class="text-slate-400 hover:text-slate-700 text-2xl font-bold cursor-pointer">&times;</button>
        </div>
        <div>
          <h3 class="text-lg font-black text-slate-900">${escapeHtml(exam.subject)} (${escapeHtml(exam.examType)})</h3>
          <p class="text-xs font-bold text-slate-500 mt-1">المرحلة ${escapeHtml(exam.stage)} • الكروب ${escapeHtml(exam.group)} • امسح الباركود بكاميرا الهاتف أو الآيباد بعد الاتصال براوتر القاعة</p>
        </div>
        <div class="flex justify-center py-2">${qrSvg}</div>
        <div class="p-3 rounded-2xl bg-slate-900 text-emerald-300 font-latin font-black text-sm sm:text-base select-all break-all" dir="ltr">
          ${escapeHtml(links.shortUrl)}
        </div>
        <div class="flex flex-wrap items-center justify-center gap-2 pt-1">
          <button type="button" onclick="copyExamLanLink('${escapeHtml(links.shortUrl)}', 'رابط اللوكل المختصر')" class="px-4 py-2.5 bg-teal-700 hover:bg-teal-800 text-white rounded-xl font-black text-xs cursor-pointer">
            📋 نسخ الرابط المختصر
          </button>
          <button type="button" onclick="document.getElementById('modal-lan-qr-projector').classList.add('hidden')" class="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold text-xs cursor-pointer">
            إغلاق
          </button>
        </div>
      </div>
    `;
    modal.classList.remove('hidden');
  };

  window.instructorForcePullStudentExam = async function (examId, studentId, studentName) {
    if (!confirm(`⚠️ هل تريد سحب ورقة الطالب (${studentName}) قسرياً الآن وتصحيح إجاباته الحالية فوراً؟`)) return;
    const candidates = getLocalGatewayCandidates('/api/lan/force-pull');
    for (const url of candidates) {
      try {
        const res = await fetch(url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ examId, studentId })
        });
        if (res.ok) break;
      } catch (e) {}
    }
    await syncMcqFromCloud(false);
    alert(`🛑 تم إرسال أمر السحب القسري وتصحيح ورقة الطالب (${studentName}) بنجاح.`);
  };

  window.manualSyncLanToCloud = async function () {
    const btn = document.getElementById('btn-lan-manual-cloud-sync');
    if (btn) {
      btn.disabled = true;
      btn.textContent = '⏳ جاري رفع الدرجات للسحابة عبر الهوت سبوت...';
    }
    try {
      for (const url of getLocalGatewayCandidates('/api/lan/sync-cloud')) {
        try {
          await fetch(url, { method: 'POST' });
          break;
        } catch (e) {}
      }
      // Also push all local exams, submissions & alerts from browser memory directly to Cloud Database
      for (const ex of mcqState.exams) {
        await cloudPushItem('exams', ex);
      }
      for (const sub of mcqState.submissions) {
        await cloudPushItem('exam_submissions', sub);
      }
      for (const al of mcqState.alerts) {
        await cloudPushItem('exam_alerts', al);
      }
      await syncMcqFromCloud(false);
      alert('☁️✅ تمت معالجة ورفع جميع الأسئلة ودرجات الطلاب وإشعارات المراقبة من اللابتوب إلى قاعدة البيانات السحابية بنجاح!');
    } finally {
      if (btn) {
        btn.disabled = false;
        btn.textContent = '☁️ معالجة ورفع درجات اللوكل إلى السحابة الآن';
      }
    }
  };

  function renderInstructorLanRouterHub() {
    const sess = getSession();
    const hubEl = document.getElementById('mcq-lan-router-hub-container');
    if (!hubEl || !sess || sess.role !== 'INSTRUCTOR') return;

    const gw = mcqState.lanGateway;
    const { ip, port, host } = getActiveLanHostAndPort();
    const defaultShortUrl = `http://${host}/exam`;

    // Prevent wiping input while typing custom IP
    const activeInput = document.activeElement;
    if (activeInput && activeInput.id === 'lan-custom-ip-input') return;

    const ifaceButtons = (gw.interfaces || []).map(net => {
      const isSelected = net.ip === ip;
      return `
        <button type="button" onclick="setCustomLanRouterIp('${escapeHtml(net.ip)}')" class="px-2.5 py-1 rounded-lg text-[11px] font-black font-latin cursor-pointer transition-all ${isSelected ? 'bg-teal-700 text-white shadow-xs' : 'bg-white text-slate-700 border border-slate-300 hover:bg-slate-100'}">
          ${escapeHtml(net.interface)}: ${escapeHtml(net.ip)}
        </button>
      `;
    }).join('');

    hubEl.innerHTML = `
      <div class="rounded-2xl sm:rounded-3xl border-2 border-teal-600/80 bg-gradient-to-r from-slate-900 via-teal-950 to-slate-900 text-white p-4 sm:p-5 space-y-3.5 shadow-xl">
        <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-white/10 pb-3">
          <div class="flex items-start sm:items-center gap-2.5">
            <div class="w-10 h-10 rounded-2xl bg-teal-500/20 border border-teal-400/40 flex items-center justify-center text-xl shrink-0">
              📡
            </div>
            <div>
              <div class="flex items-center gap-2 flex-wrap">
                <h3 class="text-sm sm:text-base font-black text-white">بوابة شبكة الواي فاي المحلية للامتحانات (Local Wi-Fi Router / LAN Hub)</h3>
                <span class="px-2.5 py-0.5 rounded-full text-[11px] font-black ${gw.online ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40' : 'bg-amber-500/20 text-amber-200 border border-amber-400/40'}">
                  ${gw.online ? '🟢 سيرفر اللابتوب المحلي متصل وشغال' : '🟡 وضع رابط اللوكل المباشر'}
                </span>
              </div>
              <p class="text-[11px] sm:text-xs text-slate-300 font-semibold mt-0.5">
                يتصل الطلاب براوتر القاعة (بدون إنترنت) ويدخلون عبر رابط اللوكل أو QR من الهاتف/الآيباد، وتُرفع إجاباتهم عبر الراوتر إلى لابتوبك ثم تُعالج وتُرفع للسحابة عبر الهوت سبوت.
              </p>
            </div>
          </div>
          <button
            type="button"
            id="btn-lan-manual-cloud-sync"
            onclick="manualSyncLanToCloud()"
            class="px-3.5 py-2 bg-gradient-to-r from-sky-500 to-teal-500 hover:from-sky-600 hover:to-teal-600 text-white rounded-xl font-black text-xs shadow-md cursor-pointer shrink-0"
          >
            ☁️ معالجة ورفع درجات اللوكل إلى السحابة الآن
          </button>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center bg-white/5 p-3 rounded-2xl border border-white/10">
          <div class="lg:col-span-5 space-y-1.5">
            <label class="block text-[11px] font-bold text-teal-200">عنوان IP اللابتوب على راوتر الواي فاي (اختر الشبكة أو عدّله):</label>
            <div class="flex items-center gap-1.5">
              <input
                type="text"
                id="lan-custom-ip-input"
                value="${escapeHtml(ip)}"
                onchange="setCustomLanRouterIp(this.value)"
                placeholder="مثال: 192.168.1.37"
                dir="ltr"
                class="w-40 px-3 py-1.5 rounded-xl bg-slate-950/90 border border-teal-400/40 text-emerald-300 font-latin font-black text-xs focus:outline-none"
              >
              <span class="text-xs font-latin font-bold text-slate-400">:${port}</span>
              <button type="button" onclick="setCustomLanRouterIp(document.getElementById('lan-custom-ip-input').value)" class="px-3 py-1.5 bg-teal-600 hover:bg-teal-500 text-white rounded-xl text-xs font-black cursor-pointer">
                تحديث الرابط
              </button>
            </div>
            ${ifaceButtons ? `<div class="flex flex-wrap gap-1.5 pt-1">${ifaceButtons}</div>` : ''}
          </div>

          <div class="lg:col-span-7 space-y-1.5">
            <span class="block text-[11px] font-bold text-teal-200">رابط اللوكل العام لبوابة امتحان الطلاب (داخل شبكة الواي فاي بدون نت):</span>
            <div class="flex flex-wrap items-center gap-2">
              <code class="flex-1 px-3 py-2 rounded-xl bg-slate-950/90 border border-white/15 text-emerald-300 font-latin font-black text-xs sm:text-sm select-all" dir="ltr">
                ${escapeHtml(defaultShortUrl)}
              </code>
              <button type="button" onclick="copyExamLanLink('${escapeHtml(defaultShortUrl)}', 'رابط اللوكل العام')" class="px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-black text-xs cursor-pointer">
                📋 نسخ رابط اللوكل
              </button>
              <a href="https://t.me/share/url?url=${encodeURIComponent(defaultShortUrl)}&text=${encodeURIComponent('رابط دخول الامتحان المحلي عبر شبكة الواي فاي (افتح الرابط بعد الاتصال براوتر القاعة):')}" target="_blank" rel="noopener noreferrer" class="px-3 py-2 bg-sky-600 hover:bg-sky-500 text-white rounded-xl font-black text-xs inline-flex items-center gap-1">
                <span>✈️</span><span>تليجرام</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    `;
  }
  window.renderInstructorLanRouterHub = renderInstructorLanRouterHub;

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

  function renderInstructorLiveMonitor() {
    const sess = getSession();
    const container = document.getElementById('mcq-live-monitor-container');
    if (!container || !sess || sess.role !== 'INSTRUCTOR') return;

    const activeExams = mcqState.exams.filter(e =>
      e.collegeId === sess.collegeId &&
      e.instructorId === sess.id &&
      e.status === 'ACTIVE'
    );

    if (activeExams.length === 0) {
      container.innerHTML = `
        <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-500 font-semibold text-center">
          📡 لا يوجد امتحان قيد البث المباشر حالياً. عند تفعيل أي امتحان ستظهر هنا لوحة المراقبة الحية وتنبيهات الـ Visibility API فورياً.
        </div>
      `;
      return;
    }

    container.innerHTML = activeExams.map(exam => {
      const examSubs = mcqState.submissions.filter(s => s.examId === exam.id);
      const examAlerts = mcqState.alerts.filter(a => a.examId === exam.id);
      const liveExamStudents = (mcqState.lanGateway.liveStudents || []).filter(s => s.examId === exam.id);
      const lanLinks = getExamLocalRouterLinks(exam);
      const qrSvgHtml = generateOfflineQrSvg(lanLinks.shortUrl, 136);
      const avg = examSubs.length
        ? (examSubs.reduce((acc, s) => acc + Number(s.earnedScore || 0), 0) / examSubs.length).toFixed(2)
        : '0.00';

      return `
        <div class="rounded-2xl border-2 border-emerald-500 bg-gradient-to-br from-emerald-50/70 via-white to-teal-50/40 p-4 sm:p-5 space-y-4 shadow-lg shadow-emerald-600/10">
          <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-emerald-200/70 pb-3">
            <div class="flex items-center gap-2.5">
              <span class="w-3 h-3 rounded-full bg-emerald-500 animate-ping"></span>
              <div>
                <h4 class="text-sm sm:text-base font-black text-emerald-950">بث مباشر مفعّل: ${escapeHtml(exam.subject)} (${escapeHtml(exam.examType)})</h4>
                <p class="text-xs font-bold text-teal-800">المستهدفون: المرحلة ${escapeHtml(exam.stage)} • جروب ${escapeHtml(exam.group)} • الدرجة الكلية: ${exam.totalScore}</p>
              </div>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <button type="button" onclick="regenerateExamLanLink('${exam.id}')" class="px-3.5 py-2 bg-teal-700 hover:bg-teal-800 text-white rounded-xl font-black text-xs shadow-sm cursor-pointer">
                🔄 توليد رابط لوكل جديد
              </button>
              <button type="button" onclick="closeActiveExam('${exam.id}')" class="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-black text-xs shadow-sm cursor-pointer shrink-0">
                ⏹️ إنهاء وإغلاق الامتحان
              </button>
            </div>
          </div>

          <!-- Local Wi-Fi Router Link & Offline QR Box for this Active Exam -->
          <div class="p-3.5 sm:p-4 rounded-2xl bg-slate-900 text-white border border-teal-500/40 flex flex-col md:flex-row items-center justify-between gap-4">
            <div class="flex-1 space-y-2 w-full">
              <div class="flex items-center gap-2 flex-wrap">
                <span class="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-[11px] font-black">
                  📡 رابط اللوكل المخصص للطلاب (بدون إنترنت على الراوتر)
                </span>
                <span class="px-2 py-0.5 rounded bg-white/10 text-teal-200 font-latin text-[11px] font-black">
                  Code: ${escapeHtml(lanLinks.code)}
                </span>
              </div>
              <div class="space-y-1">
                <span class="text-[11px] text-slate-300 font-bold block">1. الرابط المختصر السريع (تليجرام / QR / NFC):</span>
                <div class="flex flex-wrap items-center gap-2">
                  <code class="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-teal-400/40 text-emerald-300 font-latin font-black text-xs sm:text-sm select-all break-all" dir="ltr">${escapeHtml(lanLinks.shortUrl)}</code>
                  <button type="button" onclick="copyExamLanLink('${escapeHtml(lanLinks.shortUrl)}', 'رابط اللوكل المختصر')" class="px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-black text-xs cursor-pointer">
                    📋 نسخ الرابط
                  </button>
                  <button type="button" onclick="openLanQrProjectorModal('${exam.id}')" class="px-3 py-2 bg-teal-600 hover:bg-teal-500 text-white rounded-xl font-black text-xs cursor-pointer">
                    🔍 تكبير QR للقاعة
                  </button>
                  <a href="https://t.me/share/url?url=${encodeURIComponent(lanLinks.shortUrl)}&text=${encodeURIComponent(`امتحان: ${exam.subject} (${exam.examType}) — افتح رابط اللوكل بعد الاتصال بشبكة الواي فاي:`)}" target="_blank" rel="noopener noreferrer" class="px-3 py-2 bg-sky-600 hover:bg-sky-500 text-white rounded-xl font-black text-xs inline-flex items-center gap-1">
                    <span>✈️</span><span>تليجرام</span>
                  </a>
                </div>
              </div>
              <div class="text-[11px] text-slate-400 font-semibold flex flex-wrap items-center gap-2">
                <span>الرابط المباشر الكامل:</span>
                <code class="text-sky-300 font-latin select-all break-all" dir="ltr">${escapeHtml(lanLinks.fullUrl)}</code>
              </div>
            </div>
            <div class="shrink-0 flex flex-col items-center gap-1.5 cursor-pointer" onclick="openLanQrProjectorModal('${exam.id}')" title="اضغط لتكبير الباركود">
              ${qrSvgHtml}
              <span class="text-[10px] font-black text-teal-200">📱 امسح من الهاتف / الآيباد</span>
            </div>
          </div>

          <div class="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
            <div class="bg-white p-3 rounded-xl border border-slate-200">
              <span class="text-[11px] font-bold text-slate-500 block">متصلون الآن (هاتف/آيباد)</span>
              <span class="text-lg font-black text-sky-700 font-latin">${liveExamStudents.length}</span>
            </div>
            <div class="bg-white p-3 rounded-xl border border-slate-200">
              <span class="text-[11px] font-bold text-slate-500 block">الطلبة المسلّمون</span>
              <span class="text-lg font-black text-teal-800 font-latin">${examSubs.length}</span>
            </div>
            <div class="bg-white p-3 rounded-xl border border-slate-200">
              <span class="text-[11px] font-bold text-slate-500 block">معدل الدرجات</span>
              <span class="text-lg font-black text-emerald-700 font-latin">${avg} / ${exam.totalScore}</span>
            </div>
            <div class="bg-white p-3 rounded-xl border ${examAlerts.length > 0 ? 'border-rose-400 bg-rose-50' : 'border-slate-200'}">
              <span class="text-[11px] font-bold ${examAlerts.length > 0 ? 'text-rose-700' : 'text-slate-500'} block">تنبيهات الخروج (الهاتف/الآيباد)</span>
              <span class="text-lg font-black ${examAlerts.length > 0 ? 'text-rose-700' : 'text-slate-700'} font-latin">${examAlerts.length}</span>
            </div>
          </div>

          <!-- Live Mobile/iPad Students Connected over Local Wi-Fi Router Radar -->
          <div class="space-y-2">
            <h5 class="text-xs font-black text-teal-900 flex items-center justify-between">
              <span>📱 رادار الطلاب المتصلين حالياً عبر الراوتر (الهواتف والآيباد لحظياً)</span>
              <span class="text-[11px] font-bold text-slate-500">تحديث تلقائي كل ثانيتين</span>
            </h5>
            ${liveExamStudents.length === 0 ? `
              <div class="p-3 rounded-xl bg-white/80 border border-slate-200 text-xs text-slate-500 font-semibold">
                ⏳ بانتظار دخول الطلاب عبر رابط اللوكل (${escapeHtml(lanLinks.shortUrl)}) من هواتفهم أو الآيباد...
              </div>
            ` : `
              <div class="overflow-x-auto rounded-xl border border-slate-200 bg-white">
                <table class="w-full text-right text-xs">
                  <thead class="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                    <tr>
                      <th class="p-2.5">اسم الطالب</th>
                      <th class="p-2.5 text-center">الجهاز</th>
                      <th class="p-2.5 text-center">التقدم بالأسئلة</th>
                      <th class="p-2.5 text-center">الحالة الأمنية على الهاتف/الآيباد</th>
                      <th class="p-2.5 text-center">تحكم التدريسي</th>
                    </tr>
                  </thead>
                  <tbody class="divide-y divide-slate-100">
                    ${liveExamStudents.map(stu => {
                      const isWarn = stu.status === 'WARNING_ATTEMPT_EXIT' || (stu.warningsCount > 0 && stu.status !== 'SUBMITTED');
                      const isTerm = stu.status === 'CHEATING_TERMINATED' || stu.status === 'FORCE_PULL_PENDING';
                      const isSub = stu.status === 'SUBMITTED';
                      return `
                        <tr class="${isWarn ? 'bg-rose-50/70' : ''}">
                          <td class="p-2.5 font-bold text-slate-900">
                            ${escapeHtml(stu.studentName)}
                            <span class="text-[10px] text-slate-500 font-latin">(${escapeHtml(stu.stage || '')} • ${escapeHtml(stu.group || '')})</span>
                          </td>
                          <td class="p-2.5 text-center font-bold text-slate-700">${escapeHtml(stu.deviceType || '📱 هاتف')}</td>
                          <td class="p-2.5 text-center font-black text-teal-800"><span class="font-latin" dir="ltr">${stu.answeredCount || 0} / ${stu.totalQuestions || exam.totalQuestions}</span></td>
                          <td class="p-2.5 text-center">
                            <span class="px-2.5 py-1 rounded-full text-[10px] font-black ${
                              isTerm ? 'bg-rose-600 text-white' :
                              isWarn ? 'bg-amber-100 text-rose-900 border border-rose-400' :
                              isSub ? 'bg-emerald-100 text-emerald-800' :
                              'bg-sky-100 text-sky-900'
                            }">
                              ${
                                isTerm ? '🚨 سُحبت الورقة قسرياً' :
                                isWarn ? `⚠️ حاول الخروج من الامتحان! (تحذيرات: ${stu.warningsCount || 1})` :
                                isSub ? '✅ أتم الرفع والتسليم' :
                                '🟢 داخل شاشة الامتحان الآن'
                              }
                            </span>
                            ${stu.lastEvent ? `<div class="text-[10px] text-slate-500 mt-0.5">${escapeHtml(stu.lastEvent)}</div>` : ''}
                          </td>
                          <td class="p-2.5 text-center">
                            ${(!isSub && !isTerm) ? `
                              <button type="button" onclick="instructorForcePullStudentExam('${exam.id}', '${escapeHtml(stu.studentId)}', '${escapeHtml(stu.studentName)}')" class="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-[10px] font-black cursor-pointer">
                                🛑 سحب الورقة قسرياً
                              </button>
                            ` : `<span class="text-[10px] text-slate-400 font-bold">مكتمل</span>`}
                          </td>
                        </tr>
                      `;
                    }).join('')}
                  </tbody>
                </table>
              </div>
            `}
          </div>

          <div class="space-y-2">
            <h5 class="text-xs font-black text-rose-800 flex items-center gap-1.5">
              <span>🛡️ إشعارات المراقبة اللحظية المزدوجة (تنبيهات الخروج من الهاتف/الآيباد والـ Visibility API)</span>
            </h5>
            ${examAlerts.length === 0 ? `
              <div class="p-3 rounded-xl bg-white/80 border border-slate-200 text-xs text-slate-500 font-semibold">
                ✅ لم يتم رصد أي محاولة خروج من شاشة الامتحان حتى الآن.
              </div>
            ` : `
              <div class="space-y-1.5 max-h-48 overflow-y-auto custom-scrollbar">
                ${examAlerts.map(al => `
                  <div class="p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-950 text-xs font-bold flex items-center justify-between gap-2">
                    <span>🚨 ${escapeHtml(al.message)}</span>
                    <span class="text-[10px] font-latin text-rose-700 shrink-0">${new Date(al.createdAt).toLocaleTimeString('ar-EG')}</span>
                  </div>
                `).join('')}
              </div>
            `}
          </div>

          ${examSubs.length > 0 ? `
            <div class="overflow-x-auto rounded-xl border border-slate-200 bg-white">
              <table class="w-full text-right text-xs">
                <thead class="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
                  <tr>
                    <th class="p-2.5">اسم الطالب</th>
                    <th class="p-2.5 text-center">الدرجة</th>
                    <th class="p-2.5 text-center">الإجابات الصحيحة</th>
                    <th class="p-2.5 text-center">طريقة التسليم</th>
                    <th class="p-2.5 text-center">إجراء</th>
                  </tr>
                </thead>
                <tbody class="divide-y divide-slate-100">
                  ${examSubs.map(s => `
                    <tr>
                      <td class="p-2.5 font-bold text-slate-900">
                        ${escapeHtml(s.studentName)}
                        <span class="text-[10px] text-slate-400">(${escapeHtml(s.group || '')})</span>
                        ${s.deviceType ? `<span class="text-[10px] text-teal-700 block">${escapeHtml(s.deviceType)}</span>` : ''}
                      </td>
                      <td class="p-2.5 text-center font-black text-emerald-700"><span class="font-latin" dir="ltr">${s.earnedScore} / ${s.totalScore}</span></td>
                      <td class="p-2.5 text-center"><span class="font-latin" dir="ltr">${s.correctCount} / ${s.totalQuestions}</span></td>
                      <td class="p-2.5 text-center">
                        <span class="px-2 py-0.5 rounded text-[10px] font-bold ${s.terminationReason === 'CHEATING_TERMINATED' ? 'bg-rose-100 text-rose-800 border border-rose-300' : 'bg-emerald-100 text-emerald-800'}">
                          ${s.terminationReason === 'CHEATING_TERMINATED' ? 'إغلاق/سحب قسري 🚨' : 'تسليم نظامي عبر الراوتر ✅'}
                        </span>
                      </td>
                      <td class="p-2.5 text-center">
                        <button type="button" onclick="resetStudentExamAttempt('${s.id}')" class="px-2 py-1 bg-sky-50 hover:bg-sky-600 hover:text-white text-sky-800 border border-sky-200 rounded-lg text-[10px] font-bold cursor-pointer">
                          🔄 السماح بإعادة المحاولة
                        </button>
                      </td>
                    </tr>
                  `).join('')}
                </tbody>
              </table>
            </div>
          ` : ''}
        </div>
      `;
    }).join('');
  }

  // ============================================================================
  // 5. STUDENT PORTAL: LOCKED GATE, HEADER, VISIBILITY API 3s RULE & AUTO-GRADER
  // ============================================================================
  function getMatchingActiveExamForStudent(student) {
    if (!student) return null;
    const studentStage = (student.stage || '').trim().toLowerCase();
    const studentGroup = (student.group || '').trim().toLowerCase();

    return mcqState.exams.find(ex => {
      if (ex.status !== 'ACTIVE') return false;
      if (ex.collegeId !== student.collegeId) return false;
      const exStage = (ex.stage || 'ALL').trim().toLowerCase();
      const exGroup = (ex.group || 'ALL').trim().toLowerCase();
      const stageMatch = exStage === 'all' || !exStage || exStage === studentStage;
      const groupMatch = exGroup === 'all' || !exGroup || exGroup === studentGroup;
      return stageMatch && groupMatch;
    }) || null;
  }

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
      btn.disabled = true;
      btn.className = 'w-full sm:w-auto px-5 py-3 rounded-xl font-black text-xs sm:text-sm bg-emerald-100 text-emerald-900 border border-emerald-300 cursor-default flex items-center justify-center gap-2';
      btn.innerHTML = `<span>✅</span><span>تم إكمال الامتحان • درجتك: ${existingSub.earnedScore} / ${existingSub.totalScore}</span>`;
      if (statusBadge) {
        statusBadge.className = 'px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300';
        statusBadge.textContent = existingSub.terminationReason === 'CHEATING_TERMINATED' ? 'أُغلق قسرياً (مغادرة التبويب)' : 'تم التسليم والتصحيح';
      }
      if (metaText) {
        metaText.textContent = `${activeExam.subject} (${activeExam.examType}) — الإجابات الصحيحة: ${existingSub.correctCount} من ${existingSub.totalQuestions}`;
      }
      return;
    }

    btn.disabled = false;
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

  function startStudentInteractiveExam() {
    const sess = getSession();
    if (!sess || sess.role !== 'STUDENT') return;
    const exam = getMatchingActiveExamForStudent(sess);
    if (!exam) {
      return alert('⚠️ عذراً، لا يوجد امتحان مفعّل حالياً لمرحلتك وجروبك.');
    }

    const existingSub = mcqState.submissions.find(s => s.examId === exam.id && s.studentId === sess.id);
    if (existingSub) {
      return alert(`لقد قمت بأداء هذا الامتحان مسبقاً. درجتك المسجلة هي: ${existingSub.earnedScore} / ${existingSub.totalScore}`);
    }

    mcqState.studentExamSession = {
      exam,
      answers: {},
      startedAt: new Date().toISOString(),
      armedAt: Date.now() + 1500, // Grace period during exam open transition
      isSubmitted: false,
      visibilityTimerId: null,
      leaveTimestamp: null,
      warningCount: 0,
      isOutsideTab: false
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
    if (hMeta) hMeta.textContent = `${sess.name} • مرحلة ${sess.stage} • ${sess.group || ''}`;

    const warnBanner = document.getElementById('stu-exam-cheat-warning');
    const resultBox = document.getElementById('stu-exam-result-card');
    const bodyBox = document.getElementById('stu-exam-questions-body');
    const footerBox = document.getElementById('stu-exam-footer-actions');

    if (warnBanner) warnBanner.classList.add('hidden');
    if (resultBox) resultBox.classList.add('hidden');
    if (bodyBox) bodyBox.classList.remove('hidden');
    if (footerBox) footerBox.classList.remove('hidden');

    renderStudentExamQuestions();

    modal.classList.remove('hidden');
    modal.style.display = 'flex';

    attachVisibilityAntiCheatListeners();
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
    if (mcqState.studentExamSession.isSubmitted) return;
    mcqState.studentExamSession.answers[qIdx] = oIdx;
    renderStudentExamQuestions();
  };

  function updateStudentAnsweredCounter() {
    const el = document.getElementById('stu-exam-answered-counter');
    const sExam = mcqState.studentExamSession;
    if (!el || !sExam.exam) return;
    const answeredCount = Object.keys(sExam.answers).length;
    el.textContent = `تمت الإجابة على ${answeredCount} من أصل ${sExam.exam.totalQuestions} سؤال`;
  }

  function sendImmediateAttemptAlert(reasonText) {
    const sExam = mcqState.studentExamSession;
    if (!sExam.exam || sExam.isSubmitted) return;
    const sess = getSession();
    const exam = sExam.exam;
    const ua = navigator.userAgent || '';
    const isMobileOrTablet = /iPhone|iPad|iPod|Android/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    const devLabel = isMobileOrTablet ? '📱 هاتف/آيباد' : '💻 متصفح';

    const alertObj = {
      id: 'alert_attempt_' + Date.now(),
      examId: exam.id,
      collegeId: exam.collegeId,
      instructorId: exam.instructorId,
      studentId: sess?.id || '',
      studentName: sess?.name || 'طالب',
      stage: sess?.stage || '',
      group: sess?.group || '',
      alertType: 'ATTEMPT_EXIT',
      message: `${devLabel} • الطالب (${sess?.name || 'طالب'}): ${reasonText}`,
      createdAt: new Date().toISOString(),
      _pendingSync: true
    };
    mcqState.alerts.unshift(alertObj);
    saveLocalMcqData();
    broadcastRealtimeEvent('CHEAT_ALERT', alertObj);
    cloudPushItem('exam_alerts', alertObj).then(() => {
      alertObj._pendingSync = false;
      saveLocalMcqData();
    });
  }

  function handleVisibilityOrBlurLeave() {
    const sExam = mcqState.studentExamSession;
    if (!sExam.exam || sExam.isSubmitted || sExam.isOutsideTab) return;
    // Only trigger when Visibility API explicitly reports tab is hidden & after open grace window
    if (!document.hidden) return;
    if (sExam.armedAt && Date.now() < sExam.armedAt) return;

    sExam.isOutsideTab = true;
    sExam.leaveTimestamp = Date.now();
    sExam.warningCount += 1;

    playAlertTone(true);
    try { if (navigator.vibrate) navigator.vibrate([300, 100, 300]); } catch (e) {}

    // Immediately notify Instructor on exit attempt (Dual-device alert)
    sendImmediateAttemptAlert(`حاول الخروج من شاشة الامتحان الآن (تحذير #${sExam.warningCount}) — بدأ عداد المهلة 3 ثوانٍ`);

    const warnBanner = document.getElementById('stu-exam-cheat-warning');
    const warnText = document.getElementById('stu-exam-cheat-warning-text');
    if (warnBanner && warnText) {
      warnBanner.classList.remove('hidden', 'bg-amber-50', 'border-amber-300', 'text-amber-900');
      warnBanner.classList.add('bg-rose-50', 'border-rose-400', 'text-rose-950');
      warnText.textContent = '🚨 تحذير أمني: غادرت شاشة الامتحان وتم إرسال تنبيه فوري إلى التدريسي! عد خلال 3 ثوانٍ وإلا سيُغلق الامتحان قسرياً!';
    }

    if (sExam.visibilityTimerId) clearTimeout(sExam.visibilityTimerId);
    sExam.visibilityTimerId = setTimeout(() => {
      // Strictly confirm the tab is STILL hidden after 3 full seconds before forced termination
      if (document.hidden && sExam.isOutsideTab && !sExam.isSubmitted) {
        triggerCheatForcedTermination();
      } else {
        sExam.isOutsideTab = false;
      }
    }, 3000);
  }

  function onExamPopStateBlock() {
    const sExam = mcqState.studentExamSession;
    if (!sExam.exam || sExam.isSubmitted) return;
    try {
      window.history.pushState({ examLocked: true }, document.title, window.location.href);
    } catch (e) {}
    sExam.warningCount += 1;
    playAlertTone(true);
    try { if (navigator.vibrate) navigator.vibrate([300, 100, 300]); } catch (e) {}
    sendImmediateAttemptAlert(`حاول الضغط على زر الرجوع للخروج من الامتحان وتم منعه (تحذير #${sExam.warningCount})`);

    const warnBanner = document.getElementById('stu-exam-cheat-warning');
    const warnText = document.getElementById('stu-exam-cheat-warning-text');
    if (warnBanner && warnText) {
      warnBanner.classList.remove('hidden', 'bg-amber-50', 'border-amber-300', 'text-amber-900');
      warnBanner.classList.add('bg-rose-50', 'border-rose-400', 'text-rose-950');
      warnText.textContent = `⛔ يمنع الخروج من شاشة الامتحان! تم منع زر الرجوع وإبلاغ أستاذ المادة فوراً (تحذير #${sExam.warningCount}).`;
    }
  }

  function handleVisibilityOrFocusReturn() {
    const sExam = mcqState.studentExamSession;
    if (!sExam.exam || sExam.isSubmitted || !sExam.isOutsideTab) return;

    const elapsedMs = Date.now() - (sExam.leaveTimestamp || Date.now());
    if (elapsedMs < 3000) {
      clearTimeout(sExam.visibilityTimerId);
      sExam.visibilityTimerId = null;
      sExam.isOutsideTab = false;

      const warnBanner = document.getElementById('stu-exam-cheat-warning');
      const warnText = document.getElementById('stu-exam-cheat-warning-text');
      if (warnBanner && warnText) {
        warnBanner.classList.remove('hidden', 'bg-rose-50', 'border-rose-400', 'text-rose-950');
        warnBanner.classList.add('bg-amber-50', 'border-amber-300', 'text-amber-950');
        warnText.textContent = `⚠️ تنبيه (${sExam.warningCount}): تم رصد مغادرتك للامتحان وعودتك خلال ${(elapsedMs / 1000).toFixed(1)} ثانية. البقاء خارج التبويب لـ 3 ثوانٍ يغلق الامتحان قسرياً!`;
      }
    }
  }

  function onDocumentVisibilityChange() {
    if (document.hidden) {
      handleVisibilityOrBlurLeave();
    } else {
      handleVisibilityOrFocusReturn();
    }
  }

  function attachVisibilityAntiCheatListeners() {
    detachVisibilityAntiCheatListeners();
    try {
      for (let i = 0; i < 4; i++) {
        window.history.pushState({ examLocked: true }, document.title, window.location.href);
      }
    } catch (e) {}
    document.addEventListener('visibilitychange', onDocumentVisibilityChange);
    window.addEventListener('popstate', onExamPopStateBlock);
  }

  function detachVisibilityAntiCheatListeners() {
    document.removeEventListener('visibilitychange', onDocumentVisibilityChange);
    window.removeEventListener('popstate', onExamPopStateBlock);
    const sExam = mcqState.studentExamSession;
    if (sExam.visibilityTimerId) {
      clearTimeout(sExam.visibilityTimerId);
      sExam.visibilityTimerId = null;
    }
  }

  async function resetStudentExamAttempt(submissionId) {
    if (!submissionId) return;
    if (!confirm('هل تريد حذف هذه المحاولة والسماح للطالب بالدخول للامتحان مجدداً؟')) return;
    mcqState.submissions = mcqState.submissions.filter(s => s.id !== submissionId);
    saveLocalMcqData();
    const endpoints = [
      ...getLocalGatewayCandidates('/api/exam-submissions'),
      '/api/exam-submissions',
      '/.netlify/functions/applications?type=exam_submissions',
      'https://dental-casesheet-erp.netlify.app/api/exam-submissions'
    ];
    for (const ep of endpoints) {
      try {
        await fetch(ep, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ type: 'exam_submissions', action: 'delete', id: submissionId })
        });
      } catch (e) {}
    }
    renderInstructorLiveMonitor();
    renderInstructorExamHistory();
    alert('✅ تم السماح للطالب بإعادة دخول الامتحان بنجاح.');
  }
  window.resetStudentExamAttempt = resetStudentExamAttempt;

  async function triggerCheatForcedTermination() {
    const sExam = mcqState.studentExamSession;
    if (!sExam.exam || sExam.isSubmitted) return;

    const sess = getSession();
    const exam = sExam.exam;

    const alertObj = {
      id: 'alert_' + Date.now(),
      examId: exam.id,
      collegeId: exam.collegeId,
      instructorId: exam.instructorId,
      studentId: sess?.id || '',
      studentName: sess?.name || 'طالب',
      stage: sess?.stage || '',
      group: sess?.group || '',
      message: `الطالب (${sess?.name || 'طالب'}) غادر الامتحان ولم يعد ضمن المهلة`,
      createdAt: new Date().toISOString(),
      _pendingSync: true
    };

    mcqState.alerts.unshift(alertObj);
    saveLocalMcqData();
    broadcastRealtimeEvent('CHEAT_ALERT', alertObj);
    cloudPushItem('exam_alerts', alertObj).then(() => {
      alertObj._pendingSync = false;
      saveLocalMcqData();
    });

    await submitStudentMcqExam(true, 'CHEATING_TERMINATED');
  }

  async function submitStudentMcqExam(isForced = false, terminationReason = 'NORMAL_SUBMIT') {
    const sExam = mcqState.studentExamSession;
    if (!sExam.exam || sExam.isSubmitted) return;

    if (!isForced) {
      const answeredCount = Object.keys(sExam.answers).length;
      if (answeredCount < sExam.exam.totalQuestions) {
        if (!confirm(`لقد أجبت على ${answeredCount} من أصل ${sExam.exam.totalQuestions} سؤال. هل أنت متأكد من تسليم الامتحان الآن؟`)) {
          return;
        }
      }
    }

    sExam.isSubmitted = true;
    detachVisibilityAntiCheatListeners();

    const sess = getSession();
    const exam = sExam.exam;

    let correctCount = 0;
    exam.questions.forEach((q, idx) => {
      if (sExam.answers[idx] === q.correctIndex) {
        correctCount += 1;
      }
    });

    const earnedScore = Number((correctCount * exam.pointsPerQuestion).toFixed(2));
    const percentage = exam.totalScore > 0 ? Math.round((earnedScore / exam.totalScore) * 100) : 0;

    const submission = {
      id: 'sub_' + exam.id + '_' + (sess?.id || Date.now()),
      examId: exam.id,
      collegeId: exam.collegeId,
      instructorId: exam.instructorId,
      subject: exam.subject,
      examType: exam.examType,
      studentId: sess?.id || 'unknown',
      studentName: sess?.name || 'طالب',
      stage: sess?.stage || exam.stage,
      group: sess?.group || exam.group,
      answers: { ...sExam.answers },
      correctCount,
      totalQuestions: exam.totalQuestions,
      earnedScore,
      totalScore: exam.totalScore,
      percentage,
      terminationReason,
      submittedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    mcqState.submissions = mergeById(mcqState.submissions, [{ ...submission, _pendingSync: true }]);
    saveLocalMcqData();
    broadcastRealtimeEvent('EXAM_SUBMITTED', submission);

    await cloudPushItem('exam_submissions', submission);
    mcqState.submissions = mergeById(mcqState.submissions, [submission]);
    saveLocalMcqData();

    const bodyBox = document.getElementById('stu-exam-questions-body');
    const footerBox = document.getElementById('stu-exam-footer-actions');
    const resultBox = document.getElementById('stu-exam-result-card');
    const warnBanner = document.getElementById('stu-exam-cheat-warning');

    if (bodyBox) bodyBox.classList.add('hidden');
    if (footerBox) footerBox.classList.add('hidden');
    if (warnBanner) warnBanner.classList.add('hidden');

    if (resultBox) {
      resultBox.classList.remove('hidden');
      const wasCheat = terminationReason === 'CHEATING_TERMINATED';
      resultBox.innerHTML = `
        <div class="text-center space-y-4 p-4 sm:p-6">
          <div class="w-16 h-16 rounded-2xl ${wasCheat ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-700'} flex items-center justify-center mx-auto text-3xl shadow-xs">
            ${wasCheat ? '🚨' : '🎓'}
          </div>
          <div>
            <h4 class="text-lg sm:text-xl font-black ${wasCheat ? 'text-rose-900' : 'text-emerald-950'}">
              ${wasCheat ? 'تم إغلاق الامتحان قسرياً (مغادرة التبويب أكثر من 3 ثوانٍ)' : 'تم تسليم الامتحان والتصحيح الفوري بنجاح!'}
            </h4>
            <p class="text-xs sm:text-sm text-slate-600 font-semibold mt-1">
              ${wasCheat ? 'تم سحب إجاباتك الحالية تلقائياً وإرسال إشعار فوري إلى شاشة التدريسي.' : 'تم حفظ درجتك رسمياً وإرسالها إلى سجل التدريسي.'}
            </p>
          </div>
          <div class="max-w-md mx-auto grid grid-cols-3 gap-3">
            <div class="p-3 rounded-2xl bg-slate-50 border border-slate-200">
              <span class="text-[11px] font-bold text-slate-500 block">الدرجة النهائية</span>
              <span class="text-xl font-black font-latin text-teal-800">${earnedScore} / ${exam.totalScore}</span>
            </div>
            <div class="p-3 rounded-2xl bg-slate-50 border border-slate-200">
              <span class="text-[11px] font-bold text-slate-500 block">الإجابات الصحيحة</span>
              <span class="text-xl font-black font-latin text-emerald-700">${correctCount} / ${exam.totalQuestions}</span>
            </div>
            <div class="p-3 rounded-2xl bg-slate-50 border border-slate-200">
              <span class="text-[11px] font-bold text-slate-500 block">النسبة المئوية</span>
              <span class="text-xl font-black font-latin text-sky-700">${percentage}%</span>
            </div>
          </div>
          <button type="button" onclick="closeStudentMcqExamModal()" class="px-6 py-3 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-black text-xs sm:text-sm cursor-pointer">
            إغلاق والعودة للبوابة
          </button>
        </div>
      `;
    }

    renderStudentExamGate();
  }
  window.submitStudentMcqExam = submitStudentMcqExam;

  function closeStudentMcqExamModal() {
    const sExam = mcqState.studentExamSession;
    if (sExam.exam && !sExam.isSubmitted) {
      if (!confirm('⚠️ الامتحان لم يُسلّم بعد! هل تريد تسليم إجاباتك الحالية وإغلاق النافذة؟')) return;
      submitStudentMcqExam(true, 'NORMAL_SUBMIT');
      return;
    }
    detachVisibilityAntiCheatListeners();
    const modal = document.getElementById('modal-student-mcq-exam');
    if (modal) {
      modal.classList.add('hidden');
      modal.style.display = 'none';
    }
    renderStudentExamGate();
  }
  window.closeStudentMcqExamModal = closeStudentMcqExamModal;

  // ============================================================================
  // 6. EXAM HISTORY, ANALYTICS & PRINT MEDIA REPORTS
  // ============================================================================
  function renderInstructorExamHistory() {
    const sess = getSession();
    const tbody = document.getElementById('mcq-history-tbody');
    const summaryCards = document.getElementById('mcq-analytics-summary-cards');
    const chartBox = document.getElementById('mcq-analytics-chart-bars');
    const printHeaderMeta = document.getElementById('mcq-print-header-meta');
    if (!tbody || !sess || sess.role !== 'INSTRUCTOR') return;

    const myExams = mcqState.exams.filter(e => e.collegeId === sess.collegeId && e.instructorId === sess.id);

    if (printHeaderMeta) {
      printHeaderMeta.textContent = `${sess.collegeName || 'كلية طب الأسنان'} • التدريسي: د. ${sess.name} • تاريخ التقرير: ${new Date().toLocaleDateString('ar-EG')}`;
    }

    let totalParticipations = 0;
    let sumPercentAllExams = 0;
    let examsWithParticipants = 0;

    const enriched = myExams.map(exam => {
      const subs = mcqState.submissions.filter(s => s.examId === exam.id);
      const count = subs.length;
      totalParticipations += count;
      const avgScore = count > 0
        ? (subs.reduce((acc, s) => acc + Number(s.earnedScore || 0), 0) / count)
        : 0;
      const avgPct = (count > 0 && exam.totalScore > 0)
        ? Math.round((avgScore / exam.totalScore) * 100)
        : 0;
      if (count > 0) {
        sumPercentAllExams += avgPct;
        examsWithParticipants += 1;
      }
      return { exam, subs, count, avgScore: Number(avgScore.toFixed(2)), avgPct };
    });

    const overallAvgPct = examsWithParticipants > 0 ? Math.round(sumPercentAllExams / examsWithParticipants) : 0;

    if (summaryCards) {
      summaryCards.innerHTML = `
        <div class="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
          <span class="text-xs font-bold text-slate-500 block">إجمالي الامتحانات المنشأة</span>
          <span class="text-2xl font-black font-latin text-slate-900 mt-1 block">${myExams.length}</span>
        </div>
        <div class="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
          <span class="text-xs font-bold text-slate-500 block">إجمالي مشاركات الطلبة</span>
          <span class="text-2xl font-black font-latin text-teal-800 mt-1 block">${totalParticipations}</span>
        </div>
        <div class="p-4 rounded-2xl bg-white border border-slate-200 shadow-xs">
          <span class="text-xs font-bold text-slate-500 block">متوسط المجموع الكلي للامتحانات</span>
          <span class="text-2xl font-black font-latin text-emerald-700 mt-1 block">${overallAvgPct}%</span>
        </div>
      `;
    }

    if (chartBox) {
      if (enriched.length === 0) {
        chartBox.innerHTML = `<p class="text-xs text-slate-400 font-semibold text-center py-4">ستظهر مقارنة معدلات الامتحانات هنا بعد إجراء أول امتحان.</p>`;
      } else {
        chartBox.innerHTML = enriched.slice(0, 8).map(item => `
          <div class="space-y-1">
            <div class="flex items-center justify-between text-xs font-bold">
              <span class="text-slate-800 truncate max-w-[220px]">${escapeHtml(item.exam.subject)} (${escapeHtml(item.exam.examType)})</span>
              <span class="font-latin text-teal-800">${item.avgScore} / ${item.exam.totalScore} (${item.avgPct}%)</span>
            </div>
            <div class="w-full h-3 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
              <div class="h-full bg-gradient-to-r from-teal-600 to-emerald-500 rounded-full transition-all" style="width: ${Math.max(item.avgPct, 3)}%;"></div>
            </div>
          </div>
        `).join('');
      }
    }

    if (enriched.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" class="text-center p-8 text-slate-400 font-semibold">لا يوجد سجل امتحانات سابقة حتى الآن.</td></tr>`;
      return;
    }

    tbody.innerHTML = enriched.map(({ exam, count, avgScore, avgPct }) => `
      <tr class="hover:bg-slate-50/80 transition-colors">
        <td class="p-3">
          <strong class="font-bold text-slate-900 block">${escapeHtml(exam.subject)}</strong>
          <span class="text-[11px] text-teal-700 font-semibold">${escapeHtml(exam.examType)}</span>
        </td>
        <td class="p-3 text-xs text-slate-600 whitespace-nowrap"><span class="font-latin" dir="ltr">${new Date(exam.createdAt).toLocaleDateString('ar-EG')}</span></td>
        <td class="p-3 whitespace-nowrap">
          <span class="px-2 py-0.5 rounded bg-sky-50 text-sky-900 border border-sky-200 text-[11px] font-bold">
            مرحلة ${escapeHtml(exam.stage)} • ${escapeHtml(exam.group)}
          </span>
        </td>
        <td class="p-3 text-center font-bold text-slate-800"><span class="font-latin" dir="ltr">${exam.totalScore}</span> <span class="text-[10px] text-slate-400 block">(${exam.totalQuestions} أسئلة)</span></td>
        <td class="p-3 text-center font-black text-teal-800"><span class="font-latin" dir="ltr">${count}</span></td>
        <td class="p-3 text-center font-black text-emerald-700"><span class="font-latin" dir="ltr">${avgScore}</span> <span class="text-[10px] text-slate-500 font-latin" dir="ltr">(${avgPct}%)</span></td>
        <td class="p-3 text-center no-print whitespace-nowrap">
          <button type="button" onclick="openExamHistoryDetailsModal('${exam.id}')" class="px-3 py-1.5 bg-slate-100 hover:bg-teal-700 hover:text-white text-slate-800 border border-slate-300 rounded-lg font-bold text-xs transition-all cursor-pointer">
            الدرجات والتفاصيل 📄
          </button>
        </td>
      </tr>
    `).join('');
  }
  window.renderInstructorExamHistory = renderInstructorExamHistory;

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

    const tableHtml = subs.length === 0
      ? `<p class="text-center p-6 text-slate-500 text-xs font-bold rounded-xl border border-slate-200 bg-slate-50">لم يشارك أي طالب في هذا الامتحان حتى الآن.</p>`
      : `
        <div class="overflow-x-auto rounded-xl border border-slate-200 select-text">
          <table class="w-full text-right text-xs border-collapse">
            <thead class="bg-slate-100 text-slate-700 font-bold border-b border-slate-200">
              <tr>
                <th class="p-3 text-center w-10">#</th>
                <th class="p-3">اسم الطالب</th>
                <th class="p-3 text-center">المرحلة والكروب</th>
                <th class="p-3 text-center">الإجابات الصحيحة</th>
                <th class="p-3 text-center">الدرجة المستحقة</th>
                <th class="p-3 text-center">الحالة الأمنية (Visibility API)</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-slate-200 bg-white">
              ${subs.map((s, idx) => `
                <tr class="hover:bg-slate-50/70">
                  <td class="p-3 text-center font-bold text-slate-500"><span class="font-latin" dir="ltr">${idx + 1}</span></td>
                  <td class="p-3 font-bold text-slate-900 select-all">${escapeHtml(s.studentName)}</td>
                  <td class="p-3 text-center"><span class="font-latin" dir="ltr">${escapeHtml(s.stage)} • ${escapeHtml(s.group)}</span></td>
                  <td class="p-3 text-center"><span class="font-latin" dir="ltr">${s.correctCount} / ${s.totalQuestions}</span></td>
                  <td class="p-3 text-center font-black text-emerald-700 select-all"><span class="font-latin" dir="ltr">${s.earnedScore} / ${s.totalScore} (${s.percentage}%)</span></td>
                  <td class="p-3 text-center whitespace-nowrap">
                    <span class="px-2 py-0.5 rounded text-[11px] font-bold ${s.terminationReason === 'CHEATING_TERMINATED' ? 'bg-rose-100 text-rose-800 border border-rose-300' : 'bg-emerald-100 text-emerald-800'}">
                      ${s.terminationReason === 'CHEATING_TERMINATED' ? '🚨 مغادرة > 3 ثوانٍ (إغلاق قسري)' : '✅ نظامي'}
                    </span>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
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

    bodyEl.innerHTML = summaryBarHtml + tableHtml + copyAndSendBoxHtml;
    showDetailsActionToast('');
    modal.classList.remove('hidden');
  };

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
  // 7. INITIALIZATION HOOKS
  // ============================================================================
  window.McqExamSystem = {
    init: initRealtimeListeners,
    sync: syncMcqFromCloud,
    refreshUI: refreshMcqUiForCurrentRole,
    switchInstructorTab,
    parseMcqQuestionsAlgorithm
  };

  document.addEventListener('DOMContentLoaded', () => {
    initRealtimeListeners();
    recalculateMcqScores();
    populateInstructorGroupOptions();
    refreshMcqUiForCurrentRole();
  });
})();
