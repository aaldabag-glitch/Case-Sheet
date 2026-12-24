/**
 * Halat Live Layer (halat-live.js)
 * 1) Instant Connection Guard: shows "No Internet" overlay immediately while browsing (no refresh needed)
 *    and when the connection returns it removes the overlay WITHOUT reloading — the user stays on the exact
 *    same page, same scroll position, same focused field and same caret (letter) position.
 * 2) Live Presence Heartbeat: reports "online now" status of the logged-in account every 25s
 *    (skipped for owner impersonation sessions and local QA).
 */
(function () {
  'use strict';

  if (window.__halatLiveLoaded) return;
  window.__halatLiveLoaded = true;

  const SESSION_KEY = 'cosmo_dental_college_session';
  const IMP_FLAG = 'halat_owner_impersonating';
  const isLocal = location.protocol === 'file:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1';

  // Owner impersonation handoff (?__imp=1) -> mark this tab only, then strip param from URL
  try {
    const p = new URLSearchParams(location.search);
    if (p.get('__imp') === '1') {
      sessionStorage.setItem(IMP_FLAG, '1');
      p.delete('__imp');
      const q = p.toString();
      history.replaceState(history.state, document.title, location.pathname + (q ? '?' + q : '') + location.hash);
    }
  } catch (e) {}

  function isImpersonating() {
    try { return sessionStorage.getItem(IMP_FLAG) === '1'; } catch (e) { return false; }
  }

  function readSession() {
    try {
      const raw = sessionStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  // ==========================================================================
  // 1) INSTANT CONNECTION GUARD (state-preserving, no reload)
  // ==========================================================================
  let isOfflineShown = false;
  let savedState = null;
  let probeTimer = null;

  function captureUiState() {
    const st = { x: window.scrollX, y: window.scrollY, scrollers: [], focus: null };
    try {
      document.querySelectorAll('*').forEach(el => {
        if (el.scrollTop > 0 || el.scrollLeft > 0) {
          if (el === document.documentElement || el === document.body) return;
          st.scrollers.push({ el, top: el.scrollTop, left: el.scrollLeft });
        }
      });
    } catch (e) {}
    const ae = document.activeElement;
    if (ae && ae !== document.body && ae !== document.documentElement) {
      st.focus = { el: ae, start: null, end: null, dir: null };
      try {
        if (typeof ae.selectionStart === 'number') {
          st.focus.start = ae.selectionStart;
          st.focus.end = ae.selectionEnd;
          st.focus.dir = ae.selectionDirection;
        }
      } catch (e) {}
    }
    return st;
  }

  function restoreUiState(st) {
    if (!st) return;
    try { window.scrollTo(st.x, st.y); } catch (e) {}
    st.scrollers.forEach(s => {
      try {
        if (s.el && s.el.isConnected) {
          s.el.scrollTop = s.top;
          s.el.scrollLeft = s.left;
        }
      } catch (e) {}
    });
    if (st.focus && st.focus.el && st.focus.el.isConnected) {
      try {
        st.focus.el.focus({ preventScroll: true });
        if (st.focus.start !== null && typeof st.focus.el.setSelectionRange === 'function') {
          st.focus.el.setSelectionRange(st.focus.start, st.focus.end, st.focus.dir || 'none');
        }
      } catch (e) {}
    }
    // Re-assert scroll once more after layout settles
    requestAnimationFrame(() => {
      try { window.scrollTo(st.x, st.y); } catch (e) {}
    });
  }

  function buildOverlay() {
    const isDark = document.documentElement.classList.contains('emt-dark');
    const ov = document.createElement('div');
    ov.id = 'halat-live-offline';
    ov.setAttribute('dir', 'rtl');
    ov.setAttribute('role', 'alertdialog');
    ov.setAttribute('aria-live', 'assertive');
    ov.style.cssText = `position:fixed;inset:0;z-index:2147483000;display:flex;align-items:center;justify-content:center;padding:18px;font-family:'Cairo','Inter',system-ui,sans-serif;background:${isDark ? 'rgba(2,6,23,0.78)' : 'rgba(15,23,42,0.55)'};backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);`;
    ov.innerHTML = `
      <div style="width:100%;max-width:370px;background:${isDark ? '#0f172a' : '#ffffff'};border:1.5px solid ${isDark ? '#334155' : '#fecdd3'};border-radius:24px;padding:26px 22px 22px;text-align:center;box-shadow:0 24px 50px -14px rgba(2,6,23,0.45);">
        <div style="width:64px;height:64px;margin:0 auto 12px;border-radius:20px;background:${isDark ? '#3f0d1a' : '#fff1f2'};display:flex;align-items:center;justify-content:center;font-size:30px;">📡</div>
        <div style="font-size:18px;font-weight:900;color:${isDark ? '#f8fafc' : '#0f172a'};margin-bottom:6px;">لا يوجد اتصال بالإنترنت</div>
        <div style="font-size:12.5px;font-weight:600;color:${isDark ? '#94a3b8' : '#64748b'};line-height:1.7;margin-bottom:16px;">
          تم إيقاف العمل مؤقتاً حفاظاً على بياناتك.<br>
          لا تقلق — كل ما كتبته محفوظ، وعند رجوع الإنترنت ستعود تلقائياً إلى نفس المكان بالضبط.
        </div>
        <div style="display:inline-flex;align-items:center;gap:8px;padding:7px 14px;border-radius:999px;background:${isDark ? '#1e293b' : '#f1f5f9'};font-size:11.5px;font-weight:800;color:${isDark ? '#cbd5e1' : '#475569'};">
          <span style="width:8px;height:8px;border-radius:50%;background:#f43f5e;display:inline-block;animation:halatLivePulse 1.2s infinite;"></span>
          <span id="halat-live-offline-status">جاري انتظار عودة الاتصال...</span>
        </div>
      </div>
      <style>@keyframes halatLivePulse{0%,100%{opacity:1}50%{opacity:.3}}</style>
    `;
    // Block all interaction underneath without stealing focus/caret
    ['click', 'mousedown', 'touchstart', 'keydown', 'wheel'].forEach(evt => {
      ov.addEventListener(evt, e => { e.stopPropagation(); }, { passive: evt === 'wheel' || evt === 'touchstart' });
    });
    return ov;
  }

  function showOffline() {
    if (isOfflineShown) return;
    isOfflineShown = true;
    savedState = captureUiState();
    // Hide the legacy splash offline overlay if present (avoid double screens)
    document.getElementById('halat-offline-overlay')?.remove();
    const ov = buildOverlay();
    (document.body || document.documentElement).appendChild(ov);
    // Block typing while offline but keep caret position stored
    document.addEventListener('keydown', blockKeysWhileOffline, true);
    startProbe(3000);
  }

  function blockKeysWhileOffline(e) {
    if (isOfflineShown) {
      e.preventDefault();
      e.stopPropagation();
    }
  }

  function showReconnectedToast() {
    const t = document.createElement('div');
    t.setAttribute('dir', 'rtl');
    t.style.cssText = "position:fixed;top:14px;left:50%;transform:translateX(-50%);z-index:2147483001;padding:9px 18px;border-radius:999px;background:#059669;color:#fff;font-family:'Cairo',sans-serif;font-size:12.5px;font-weight:800;box-shadow:0 12px 26px -8px rgba(5,150,105,0.55);pointer-events:none;transition:opacity .3s;";
    t.textContent = '✅ تم استعادة الاتصال — أكمل من نفس المكان';
    document.body.appendChild(t);
    setTimeout(() => { t.style.opacity = '0'; setTimeout(() => t.remove(), 320); }, 2200);
  }

  function hideOffline() {
    if (!isOfflineShown) return;
    isOfflineShown = false;
    document.removeEventListener('keydown', blockKeysWhileOffline, true);
    document.getElementById('halat-live-offline')?.remove();
    document.getElementById('halat-offline-overlay')?.remove();
    restoreUiState(savedState);
    savedState = null;
    showReconnectedToast();
    startProbe(15000);

    // Silent background resync (no page reload, no navigation)
    try {
      window.dispatchEvent(new CustomEvent('halat:reconnected'));
      ['syncPullCasesFromCloud', 'syncPullStudentsFromCloud', 'syncPullInstructorsFromCloud', 'syncStudentCasesFromCloud'].forEach(fn => {
        if (typeof window[fn] === 'function') {
          try { window[fn](); } catch (e) {}
        }
      });
    } catch (e) {}
    sendHeartbeat();
  }

  async function probeConnection() {
    if (!navigator.onLine) {
      showOffline();
      return;
    }
    if (isLocal) {
      if (isOfflineShown) hideOffline();
      return;
    }
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = setTimeout(() => ctrl && ctrl.abort(), 4000);
    try {
      const res = await fetch('/favicon.ico?__ping=' + Date.now(), {
        method: 'HEAD',
        cache: 'no-store',
        signal: ctrl ? ctrl.signal : undefined
      });
      clearTimeout(timer);
      if (res && (res.ok || res.status < 500)) {
        if (isOfflineShown) hideOffline();
      } else if (isOfflineShown) {
        // still down
      }
    } catch (e) {
      clearTimeout(timer);
      showOffline();
    }
  }

  function startProbe(intervalMs) {
    if (probeTimer) clearInterval(probeTimer);
    probeTimer = setInterval(() => {
      if (document.hidden && !isOfflineShown) return;
      probeConnection();
    }, intervalMs);
  }

  window.addEventListener('offline', showOffline);
  window.addEventListener('online', () => { probeConnection(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) probeConnection(); });

  function bootGuard() {
    if (navigator.onLine === false) showOffline();
    startProbe(15000);
  }

  // ==========================================================================
  // 2) LIVE PRESENCE HEARTBEAT (online now)
  // ==========================================================================
  const HEARTBEAT_MS = 25000;

  function presenceIdFor(sess) {
    return String(sess.id || sess.username || 'u').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120) || ('u_' + Date.now());
  }

  function buildPresence(sess, online) {
    const ua = navigator.userAgent || '';
    const device = /android/i.test(ua) ? 'Android' : /iphone|ipad|ios/i.test(ua) ? 'iPhone' : /windows/i.test(ua) ? 'Windows' : /mac/i.test(ua) ? 'Mac' : 'Web';
    return {
      id: presenceIdFor(sess),
      userId: sess.id || '',
      name: sess.name || '',
      username: sess.username || '',
      role: sess.role || '',
      collegeId: sess.collegeId || '',
      collegeName: sess.collegeName || (sess.role === 'SUPER_ADMIN' ? 'الإدارة المركزية' : ''),
      page: (location.pathname.split('/').pop() || 'index.html'),
      device,
      isApp: Boolean(window.Capacitor || window.AndroidNativeNfc || /; wv\)/i.test(ua)),
      online: online !== false,
      lastSeen: online === false ? 0 : Date.now(),
      lastSeenIso: new Date().toISOString()
    };
  }

  function sendHeartbeat() {
    if (isLocal || isImpersonating() || document.hidden || isOfflineShown) return;
    const sess = readSession();
    if (!sess || !sess.role) return;
    try {
      fetch('/api/presence', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        keepalive: true,
        body: JSON.stringify({ action: 'upsert', type: 'presence', item: buildPresence(sess, true) })
      }).catch(() => {});
    } catch (e) {}
  }

  function sendOfflineBeacon() {
    if (isLocal || isImpersonating()) return;
    const sess = readSession();
    if (!sess || !sess.role) return;
    try {
      const body = JSON.stringify({ action: 'upsert', type: 'presence', item: buildPresence(sess, false) });
      if (navigator.sendBeacon) {
        navigator.sendBeacon('/api/presence', new Blob([body], { type: 'application/json' }));
      }
    } catch (e) {}
  }

  window.halatSendPresenceNow = sendHeartbeat;
  window.halatSendOfflineNow = sendOfflineBeacon;

  function bootPresence() {
    setTimeout(sendHeartbeat, 1200);
    setInterval(sendHeartbeat, HEARTBEAT_MS);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) sendHeartbeat();
    });
    window.addEventListener('pagehide', (e) => {
      // Only mark offline when the page is really closed (not when navigating within the app)
      if (e && e.persisted) return;
      const nextIsInternal = sessionStorage.getItem('halat_internal_nav') === '1';
      if (!nextIsInternal) sendOfflineBeacon();
    });
    // Mark internal navigation (link clicks / location changes) so we don't flash offline between pages
    document.addEventListener('click', (e) => {
      const a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
      if (a && a.origin === location.origin) {
        try { sessionStorage.setItem('halat_internal_nav', '1'); setTimeout(() => sessionStorage.removeItem('halat_internal_nav'), 4000); } catch (err) {}
      }
    }, true);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => { bootGuard(); bootPresence(); });
  } else {
    bootGuard();
    bootPresence();
  }
})();
