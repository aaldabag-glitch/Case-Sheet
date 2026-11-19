/**
 * ============================================================================
 * E-DENTAL ACADEMIC ERP — LOCAL WI-FI ROUTER (LAN) EXAM GATEWAY & CLOUD RELAY
 * ============================================================================
 * - Runs locally on the Instructor's Laptop (0.0.0.0:3000)
 * - Serves students connected to an offline Local Wi-Fi Router (NO internet needed for students)
 * - Receives exam questions from the Instructor's Laptop, generates local LAN links & offline SVG QR codes
 * - Receives real-time student heartbeats, mobile/iPad exit-attempt alerts, and submissions via the Router
 * - Automatically relays & syncs all exams, grades, and alerts to the Cloud Database whenever the Laptop
 *   has internet (e.g., via Phone Hotspot)
 */

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { URL } = require('url');

const PORT = Number(process.env.PORT || 3000);
const CLOUD_BASE_URL = 'https://dental-casesheet-erp.netlify.app';
const ROOT_DIR = __dirname;
const DATA_DIR = path.join(ROOT_DIR, 'lan-data');
const DB_FILE = path.join(DATA_DIR, 'lan-db.json');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const defaultDb = {
  exams: [],
  submissions: [],
  alerts: [],
  liveStudents: {}, // key: `${examId}_${studentId}`
  lastCloudSyncAt: null,
  cloudOnline: false
};

function readLanDb() {
  try {
    if (fs.existsSync(DB_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
      return {
        exams: Array.isArray(parsed.exams) ? parsed.exams : [],
        submissions: Array.isArray(parsed.submissions) ? parsed.submissions : [],
        alerts: Array.isArray(parsed.alerts) ? parsed.alerts : [],
        liveStudents: parsed.liveStudents && typeof parsed.liveStudents === 'object' ? parsed.liveStudents : {},
        lastCloudSyncAt: parsed.lastCloudSyncAt || null,
        cloudOnline: Boolean(parsed.cloudOnline)
      };
    }
  } catch (e) {
    console.error('[LAN-DB] Read error:', e.message);
  }
  return JSON.parse(JSON.stringify(defaultDb));
}

function writeLanDb(db) {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf8');
  } catch (e) {
    console.error('[LAN-DB] Write error:', e.message);
  }
}

let lanDb = readLanDb();

function upsertById(list, item) {
  if (!item || !item.id) return list;
  const idx = list.findIndex(x => x && x.id === item.id);
  if (idx > -1) {
    list[idx] = { ...list[idx], ...item };
  } else {
    list.unshift(item);
  }
  return list;
}

// Discover all local IPv4 addresses (Wi-Fi Router, Ethernet, Hotspot)
function getLocalNetworkInterfaces() {
  const nets = os.networkInterfaces();
  const results = [];
  for (const [name, addrs] of Object.entries(nets)) {
    if (!Array.isArray(addrs)) continue;
    for (const addr of addrs) {
      if ((addr.family === 'IPv4' || addr.family === 4) && !addr.internal) {
        const isWifi = /wi-?fi|wlan|wireless/i.test(name);
        const isHotspot = /local area connection\*|hotspot|mobile/i.test(name);
        results.push({
          interface: name,
          ip: addr.address,
          netmask: addr.netmask,
          priority: isWifi ? 1 : (isHotspot ? 2 : 3)
        });
      }
    }
  }
  results.sort((a, b) => a.priority - b.priority);
  if (results.length === 0) {
    results.push({ interface: 'Localhost', ip: '127.0.0.1', netmask: '255.0.0.0', priority: 9 });
  }
  return results;
}

// Cloud Relay Helper (Syncs Laptop <-> Cloud Database when Internet/Hotspot is connected)
function cloudHttpRequest(endpointPath, method = 'GET', bodyObj = null, timeoutMs = 6000) {
  return new Promise((resolve, reject) => {
    const targetUrl = new URL(endpointPath, CLOUD_BASE_URL);
    const payload = bodyObj ? Buffer.from(JSON.stringify(bodyObj), 'utf8') : null;
    const req = https.request(
      targetUrl,
      {
        method,
        timeout: timeoutMs,
        headers: payload
          ? { 'Content-Type': 'application/json', 'Content-Length': payload.length }
          : { 'Accept': 'application/json' }
      },
      (res) => {
        let chunks = '';
        res.on('data', d => { chunks += d; });
        res.on('end', () => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            try {
              resolve(JSON.parse(chunks || '{}'));
            } catch (e) {
              resolve({});
            }
          } else {
            reject(new Error(`HTTP ${res.statusCode}`));
          }
        });
      }
    );
    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy(new Error('Request timeout'));
    });
    if (payload) req.write(payload);
    req.end();
  });
}

let isSyncingCloud = false;
async function syncWithCloudDatabase() {
  if (isSyncingCloud) return { synced: false, reason: 'busy' };
  isSyncingCloud = true;
  let pushedCount = 0;
  try {
    // 1. Push any unsynced local exams, submissions, and alerts to Cloud
    for (const exam of lanDb.exams) {
      if (exam._needsCloudSync) {
        const clean = { ...exam };
        delete clean._needsCloudSync;
        delete clean._pendingSync;
        await cloudHttpRequest('/api/exams', 'POST', { type: 'registered_exams', action: 'upsert', item: clean });
        exam._needsCloudSync = false;
        pushedCount++;
      }
    }

    for (const sub of lanDb.submissions) {
      if (sub._needsCloudSync) {
        const clean = { ...sub };
        delete clean._needsCloudSync;
        delete clean._pendingSync;
        await cloudHttpRequest('/api/exam-submissions', 'POST', { type: 'exam_submissions', action: 'upsert', item: clean });
        sub._needsCloudSync = false;
        pushedCount++;
      }
    }

    for (const al of lanDb.alerts) {
      if (al._needsCloudSync) {
        const clean = { ...al };
        delete clean._needsCloudSync;
        delete clean._pendingSync;
        await cloudHttpRequest('/api/exam-alerts', 'POST', { type: 'exam_alerts', action: 'upsert', item: clean });
        al._needsCloudSync = false;
        pushedCount++;
      }
    }

    // 2. Pull latest exams from Cloud if local doesn't have them yet
    const cloudExamsRes = await cloudHttpRequest('/api/exams', 'GET');
    const cloudExams = cloudExamsRes.items || cloudExamsRes.exams || [];
    if (Array.isArray(cloudExams)) {
      cloudExams.forEach(ce => {
        if (!ce || !ce.id) return;
        const localEx = lanDb.exams.find(x => x.id === ce.id);
        if (!localEx) {
          lanDb.exams.push({ ...ce, _needsCloudSync: false });
        } else if (!localEx._needsCloudSync && new Date(ce.updatedAt || ce.createdAt || 0) > new Date(localEx.updatedAt || localEx.createdAt || 0)) {
          Object.assign(localEx, ce, { _needsCloudSync: false });
        }
      });
    }

    lanDb.cloudOnline = true;
    lanDb.lastCloudSyncAt = new Date().toISOString();
    writeLanDb(lanDb);
    return { synced: true, cloudOnline: true, pushedCount, lastCloudSyncAt: lanDb.lastCloudSyncAt };
  } catch (err) {
    lanDb.cloudOnline = false;
    return { synced: false, cloudOnline: false, error: err.message };
  } finally {
    isSyncingCloud = false;
  }
}

// Background Cloud Relay every 8 seconds
setInterval(() => {
  syncWithCloudDatabase().catch(() => {});
}, 8000);
setTimeout(() => {
  syncWithCloudDatabase().catch(() => {});
}, 1500);

// Auto-grade helper on the Laptop Server so student submissions are graded accurately even offline
function gradeStudentSubmissionOnServer(exam, answersMap) {
  if (!exam || !Array.isArray(exam.questions)) {
    return { correctCount: 0, totalQuestions: 0, earnedScore: 0, totalScore: 0, percentage: 0 };
  }
  let correctCount = 0;
  const totalQuestions = exam.questions.length;
  const pointsPerQuestion = Number(exam.pointsPerQuestion) || (exam.totalScore ? Number(exam.totalScore) / totalQuestions : 1);
  const totalScore = Number(exam.totalScore) || Number((totalQuestions * pointsPerQuestion).toFixed(2));

  exam.questions.forEach((q, idx) => {
    const studentAns = answersMap && (answersMap[idx] !== undefined ? Number(answersMap[idx]) : (answersMap[String(idx)] !== undefined ? Number(answersMap[String(idx)]) : -1));
    if (studentAns === Number(q.correctIndex)) {
      correctCount += 1;
    }
  });

  const earnedScore = Number((correctCount * pointsPerQuestion).toFixed(2));
  const percentage = totalScore > 0 ? Math.round((earnedScore / totalScore) * 100) : 0;
  return { correctCount, totalQuestions, earnedScore, totalScore, percentage };
}

function setCorsHeaders(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
  res.setHeader('Access-Control-Allow-Private-Network', 'true');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
}

function sendJson(res, statusCode, data) {
  setCorsHeaders(res);
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(data));
}

function parseJsonBody(req) {
  return new Promise((resolve) => {
    let raw = '';
    req.on('data', chunk => {
      raw += chunk;
      if (raw.length > 10 * 1024 * 1024) req.destroy();
    });
    req.on('end', () => {
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch (e) {
        resolve({});
      }
    });
    req.on('error', () => resolve({}));
  });
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2'
};

const server = http.createServer(async (req, res) => {
  setCorsHeaders(res);
  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    return res.end();
  }

  const parsedUrl = new URL(req.url, `http://${req.headers.host || 'localhost:' + PORT}`);
  let pathname = decodeURIComponent(parsedUrl.pathname);

  // 1. Short Local Exam Entry URLs: /exam or /exam/:code
  if (pathname === '/exam' || pathname === '/exam/' || pathname.startsWith('/exam/')) {
    const codePart = pathname.replace(/^\/exam\/?/, '').trim();
    const qs = new URLSearchParams(parsedUrl.search);
    if (codePart && !qs.get('examId') && !qs.get('code')) {
      qs.set('code', codePart);
    }
    const targetQuery = qs.toString() ? `?${qs.toString()}` : '';
    res.writeHead(302, { Location: `/e-dental-casesheet/lan-exam.html${targetQuery}` });
    return res.end();
  }

  // 2. LAN Info & Network Diagnostics Endpoint
  if (pathname === '/api/lan/info') {
    const interfaces = getLocalNetworkInterfaces();
    const primaryIp = interfaces[0]?.ip || '127.0.0.1';
    const activeExams = lanDb.exams.filter(e => e.status === 'ACTIVE');
    const pendingSyncCount =
      lanDb.exams.filter(x => x._needsCloudSync).length +
      lanDb.submissions.filter(x => x._needsCloudSync).length +
      lanDb.alerts.filter(x => x._needsCloudSync).length;

    const liveList = Object.values(lanDb.liveStudents || {}).sort((a, b) => new Date(b.lastSeenAt || 0) - new Date(a.lastSeenAt || 0));

    return sendJson(res, 200, {
      success: true,
      mode: 'LOCAL_LAN_GATEWAY',
      port: PORT,
      primaryIp,
      baseUrl: `http://${primaryIp}:${PORT}`,
      shortExamUrl: `http://${primaryIp}:${PORT}/exam`,
      interfaces,
      activeExamId: activeExams[0]?.id || null,
      activeExamCode: activeExams[0]?.lanCode || null,
      activeExamsCount: activeExams.length,
      submissionsCount: lanDb.submissions.length,
      alertsCount: lanDb.alerts.length,
      liveStudentsCount: liveList.length,
      liveStudents: liveList,
      cloudOnline: lanDb.cloudOnline,
      lastCloudSyncAt: lanDb.lastCloudSyncAt,
      pendingSyncCount
    });
  }

  // 3. Manual Trigger Cloud Sync
  if (pathname === '/api/lan/sync-cloud' && req.method === 'POST') {
    const syncRes = await syncWithCloudDatabase();
    return sendJson(res, 200, {
      success: true,
      ...syncRes,
      pendingSyncCount:
        lanDb.exams.filter(x => x._needsCloudSync).length +
        lanDb.submissions.filter(x => x._needsCloudSync).length +
        lanDb.alerts.filter(x => x._needsCloudSync).length
    });
  }

  // 4. Real-Time Student Mobile/iPad Heartbeat & Live Progress Endpoint
  if (pathname === '/api/lan/heartbeat') {
    if (req.method === 'GET') {
      const examId = parsedUrl.searchParams.get('examId');
      let list = Object.values(lanDb.liveStudents || {});
      if (examId) list = list.filter(s => s.examId === examId);
      list.sort((a, b) => new Date(b.lastSeenAt || 0) - new Date(a.lastSeenAt || 0));
      return sendJson(res, 200, { success: true, liveStudents: list });
    }

    if (req.method === 'POST') {
      const body = await parseJsonBody(req);
      const { examId, studentId, studentName, stage, group, deviceType, status, answeredCount, totalQuestions, answers, warningsCount, lastEvent } = body;
      if (!examId || !studentId) {
        return sendJson(res, 400, { success: false, error: 'Missing examId or studentId' });
      }
      const key = `${examId}_${studentId}`;
      const existing = lanDb.liveStudents[key] || {};
      const updated = {
        key,
        examId,
        studentId,
        studentName: studentName || existing.studentName || 'طالب',
        stage: stage || existing.stage || '',
        group: group || existing.group || '',
        deviceType: deviceType || existing.deviceType || '📱 هاتف / آيباد',
        status: existing.forcePullRequested ? 'FORCE_PULL_PENDING' : (status || existing.status || 'IN_EXAM'),
        answeredCount: answeredCount !== undefined ? answeredCount : (existing.answeredCount || 0),
        totalQuestions: totalQuestions !== undefined ? totalQuestions : (existing.totalQuestions || 0),
        answers: answers || existing.answers || {},
        warningsCount: warningsCount !== undefined ? warningsCount : (existing.warningsCount || 0),
        lastEvent: lastEvent || existing.lastEvent || '',
        forcePullRequested: Boolean(existing.forcePullRequested),
        joinedAt: existing.joinedAt || new Date().toISOString(),
        lastSeenAt: new Date().toISOString()
      };
      lanDb.liveStudents[key] = updated;
      writeLanDb(lanDb);

      return sendJson(res, 200, {
        success: true,
        forcePullRequested: Boolean(updated.forcePullRequested),
        student: updated
      });
    }
  }

  // 5. Instructor One-Click Force-Pull Student Exam Paper from Laptop
  if (pathname === '/api/lan/force-pull' && req.method === 'POST') {
    const body = await parseJsonBody(req);
    const { examId, studentId } = body;
    const key = `${examId}_${studentId}`;
    const liveStu = lanDb.liveStudents[key];
    const exam = lanDb.exams.find(e => e.id === examId);

    if (liveStu) {
      liveStu.forcePullRequested = true;
      liveStu.status = 'CHEATING_TERMINATED';
      liveStu.lastSeenAt = new Date().toISOString();
    }

    // Also immediately grade & create/update the submission on the laptop using their latest synced answers
    if (exam && liveStu) {
      const graded = gradeStudentSubmissionOnServer(exam, liveStu.answers || {});
      const subId = `sub_${exam.id}_${studentId}`;
      const submission = {
        id: subId,
        examId: exam.id,
        collegeId: exam.collegeId,
        instructorId: exam.instructorId,
        subject: exam.subject,
        examType: exam.examType,
        studentId,
        studentName: liveStu.studentName,
        stage: liveStu.stage || exam.stage,
        group: liveStu.group || exam.group,
        deviceType: liveStu.deviceType,
        answers: liveStu.answers || {},
        ...graded,
        terminationReason: 'CHEATING_TERMINATED',
        submittedVia: 'LAN_INSTRUCTOR_FORCE_PULL',
        submittedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        _needsCloudSync: true
      };
      upsertById(lanDb.submissions, submission);

      const alertObj = {
        id: 'alert_pull_' + Date.now(),
        examId: exam.id,
        collegeId: exam.collegeId,
        instructorId: exam.instructorId,
        studentId,
        studentName: liveStu.studentName,
        stage: liveStu.stage || '',
        group: liveStu.group || '',
        alertType: 'FORCE_PULL',
        message: `تم سحب ورقة الطالب (${liveStu.studentName}) قسرياً من لابتوب التدريسي واعتماد إجاباته الحالية (${graded.earnedScore} / ${graded.totalScore})`,
        createdAt: new Date().toISOString(),
        _needsCloudSync: true
      };
      upsertById(lanDb.alerts, alertObj);
      writeLanDb(lanDb);
      syncWithCloudDatabase().catch(() => {});
      return sendJson(res, 200, { success: true, submission });
    }

    writeLanDb(lanDb);
    return sendJson(res, 200, { success: true });
  }

  // 6. Standard Exams / Submissions / Alerts APIs (Compatible with both LAN & Cloud Schema)
  const isExamsApi = pathname === '/api/exams' || (pathname.includes('/applications') && parsedUrl.searchParams.get('type') === 'registered_exams');
  const isSubsApi = pathname === '/api/exam-submissions' || (pathname.includes('/applications') && parsedUrl.searchParams.get('type') === 'exam_submissions');
  const isAlertsApi = pathname === '/api/exam-alerts' || (pathname.includes('/applications') && parsedUrl.searchParams.get('type') === 'exam_alerts');

  if (isExamsApi || isSubsApi || isAlertsApi) {
    const collectionKey = isExamsApi ? 'exams' : (isSubsApi ? 'submissions' : 'alerts');
    const typeName = isExamsApi ? 'registered_exams' : (isSubsApi ? 'exam_submissions' : 'exam_alerts');

    if (req.method === 'GET') {
      const items = lanDb[collectionKey] || [];
      return sendJson(res, 200, {
        success: true,
        type: typeName,
        items,
        exams: isExamsApi ? items : undefined,
        submissions: isSubsApi ? items : undefined,
        alerts: isAlertsApi ? items : undefined,
        applications: items
      });
    }

    if (req.method === 'POST') {
      const body = await parseJsonBody(req);
      const action = body.action || 'upsert';

      if (action === 'clear_all') {
        lanDb[collectionKey] = [];
        if (isSubsApi || isAlertsApi) {
          lanDb.liveStudents = {};
        }
        writeLanDb(lanDb);
        cloudHttpRequest(pathname, 'POST', { type: typeName, action: 'clear_all' }).catch(() => {});
        return sendJson(res, 200, { success: true, type: typeName, items: [] });
      }

      if (action === 'delete' && body.id) {
        const deletedItem = (lanDb[collectionKey] || []).find(x => x.id === body.id);
        lanDb[collectionKey] = (lanDb[collectionKey] || []).filter(x => x.id !== body.id);
        // Also clear live student lock if a submission was reset so student can re-enter on phone/iPad
        if (isSubsApi && deletedItem) {
          const liveKey = `${deletedItem.examId}_${deletedItem.studentId}`;
          delete lanDb.liveStudents[liveKey];
        }
        writeLanDb(lanDb);
        cloudHttpRequest(pathname, 'POST', { type: typeName, action: 'delete', id: body.id }).catch(() => {});
        return sendJson(res, 200, { success: true, type: typeName, items: lanDb[collectionKey] });
      }

      let item = body.item || body.exam || body.submission || body.alert;
      if (!item || !item.id) {
        return sendJson(res, 400, { success: false, error: 'بيانات العنصر غير مكتملة' });
      }

      // Assign short 4-char LAN code to exams if not present
      if (isExamsApi && !item.lanCode) {
        item.lanCode = 'E' + String(item.id).slice(-3);
      }

      // If student submitted via LAN without pre-computed score, auto-grade on server
      if (isSubsApi) {
        const exam = lanDb.exams.find(e => e.id === item.examId);
        if (exam && (item.earnedScore === undefined || item.autoGradeOnServer)) {
          const graded = gradeStudentSubmissionOnServer(exam, item.answers || {});
          item = { ...item, ...graded };
          delete item.autoGradeOnServer;
        }
        const liveKey = `${item.examId}_${item.studentId}`;
        if (lanDb.liveStudents[liveKey]) {
          lanDb.liveStudents[liveKey].status = item.terminationReason === 'CHEATING_TERMINATED' ? 'CHEATING_TERMINATED' : 'SUBMITTED';
          lanDb.liveStudents[liveKey].answeredCount = Object.keys(item.answers || {}).length;
          lanDb.liveStudents[liveKey].lastSeenAt = new Date().toISOString();
        }
      }

      if (isAlertsApi && item.examId && item.studentId) {
        const liveKey = `${item.examId}_${item.studentId}`;
        if (lanDb.liveStudents[liveKey]) {
          lanDb.liveStudents[liveKey].warningsCount = (lanDb.liveStudents[liveKey].warningsCount || 0) + 1;
          lanDb.liveStudents[liveKey].status = item.alertType === 'ATTEMPT_EXIT' ? 'WARNING_ATTEMPT_EXIT' : lanDb.liveStudents[liveKey].status;
          lanDb.liveStudents[liveKey].lastEvent = item.message;
          lanDb.liveStudents[liveKey].lastSeenAt = new Date().toISOString();
        }
      }

      item._needsCloudSync = true;
      upsertById(lanDb[collectionKey], item);
      writeLanDb(lanDb);

      // Trigger non-blocking Cloud Relay immediately
      syncWithCloudDatabase().catch(() => {});

      return sendJson(res, 200, {
        success: true,
        type: typeName,
        item,
        items: lanDb[collectionKey]
      });
    }
  }

  // 7. Static File Serving for Local Wi-Fi Router
  if (pathname === '/' || pathname === '/index.html') {
    res.writeHead(302, { Location: '/e-dental-casesheet/college-portal.html' });
    return res.end();
  }

  const safeSuffix = path.normalize(pathname).replace(/^(\.\.(\/|\\|$))+/, '');
  let filePath = path.join(ROOT_DIR, safeSuffix);

  if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
    filePath = path.join(filePath, 'index.html');
  }

  if (!fs.existsSync(filePath)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    return res.end('404 Not Found');
  }

  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': contentType });
  fs.createReadStream(filePath).pipe(res);
});

server.listen(PORT, '0.0.0.0', () => {
  const ifaces = getLocalNetworkInterfaces();
  console.log('======================================================================');
  console.log('📡 E-DENTAL LOCAL WI-FI ROUTER (LAN) EXAM SERVER IS RUNNING!');
  console.log('======================================================================');
  ifaces.forEach(net => {
    console.log(`🔗 [${net.interface}] ربط الطلاب (Local Link): http://${net.ip}:${PORT}/exam`);
    console.log(`💻 [${net.interface}] لوحة التدريسي (Portal):  http://${net.ip}:${PORT}/e-dental-casesheet/college-portal.html`);
  });
  console.log('======================================================================');
});
