const { getStore } = require('@netlify/blobs');
const fs = require('fs');
const path = require('path');
const nodemailer = require('nodemailer');

const SMTP_USER = process.env.SMTP_USER || 'aaldabag@gmail.com';
const SMTP_PASS = process.env.SMTP_PASS || '';

const ALLOWED_ORIGINS = new Set([
  'https://halatdental.com',
  'https://www.halatdental.com',
  'https://dental-casesheet-erp.netlify.app',
  'capacitor://localhost',
  'http://localhost',
  'https://localhost'
]);

const writeHitsByIp = new Map();
const WRITE_WINDOW_MS = 60 * 1000;
const MAX_WRITES_PER_MIN = 80;

function checkWriteRate(event) {
  const ip =
    event.headers?.['x-nf-client-connection-ip'] ||
    event.headers?.['x-forwarded-for']?.split(',')[0]?.trim() ||
    'unknown';
  const now = Date.now();
  const arr = (writeHitsByIp.get(ip) || []).filter(ts => now - ts < WRITE_WINDOW_MS);
  if (arr.length >= MAX_WRITES_PER_MIN) {
    writeHitsByIp.set(ip, arr);
    return false;
  }
  arr.push(now);
  writeHitsByIp.set(ip, arr);
  return true;
}

function resolveCorsOrigin(event) {
  const origin = event.headers?.origin || event.headers?.Origin || '';
  if (!origin) return 'https://halatdental.com';
  if (ALLOWED_ORIGINS.has(origin) || /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(origin)) {
    return origin;
  }
  return 'https://halatdental.com';
}

function getLocalFilePath(blobKey) {
  return path.join(__dirname, `${blobKey}_cache.json`);
}

function readLocalApplications(blobKey) {
  try {
    const file = getLocalFilePath(blobKey);
    if (fs.existsSync(file)) {
      const data = fs.readFileSync(file, 'utf8');
      return JSON.parse(data || '[]');
    }
  } catch (e) {
    console.warn(`Error reading local ${blobKey} cache:`, e);
  }
  return [];
}

function writeLocalApplications(apps, blobKey) {
  try {
    const file = getLocalFilePath(blobKey);
    fs.writeFileSync(file, JSON.stringify(apps, null, 2), 'utf8');
  } catch (e) {
    console.warn(`Error writing local ${blobKey} cache:`, e);
  }
}

function getAppStore() {
  return getStore({
    name: 'dental_data',
    siteID: process.env.HALAT_MAIN_SITE_ID || process.env.NETLIFY_SITE_ID || '8a4f11a2-8e8a-43d6-a0e4-8a6169dde16b',
    token: process.env.HALAT_BLOBS_TOKEN || process.env.NETLIFY_AUTH_TOKEN || '',
    consistency: 'strong'
  });
}

const ATOMIC_PREFIXES = {
  registered_exams: 'exam_item:',
  exam_submissions: 'sub_item:',
  exam_alerts: 'alert_item:',
  live_presence: 'pres_item:'
};

function sanitizeBlobId(id) {
  return String(id || '').replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 180);
}

async function getAtomicCollection(blobKey) {
  const prefix = ATOMIC_PREFIXES[blobKey];
  if (!prefix) return getCloudApplications(blobKey);

  try {
    const store = getAppStore();
    const map = new Map();

    // 1. Read legacy single-array blob first (preserves all historical exams/submissions)
    try {
      const legacy = await store.get(blobKey, { type: 'json' });
      if (Array.isArray(legacy)) {
        for (const item of legacy) {
          if (item && item.id) map.set(item.id, item);
        }
      }
    } catch (e) {}

    // 2. List all atomic per-record keys (supports hundreds/thousands of concurrent students)
    const keys = [];
    let cursor;
    do {
      const page = await store.list({ prefix, cursor });
      if (page && Array.isArray(page.blobs)) {
        for (const b of page.blobs) {
          if (b && b.key) keys.push(b.key);
        }
      }
      cursor = page && page.next_cursor ? page.next_cursor : undefined;
    } while (cursor);

    // 3. Fetch all atomic records in parallel batches of 40
    const BATCH = 40;
    for (let i = 0; i < keys.length; i += BATCH) {
      const slice = keys.slice(i, i + BATCH);
      const docs = await Promise.all(
        slice.map(k => store.get(k, { type: 'json' }).catch(() => null))
      );
      for (const doc of docs) {
        if (doc && doc.id) {
          if (doc._deleted) {
            map.delete(doc.id);
          } else {
            const prev = map.get(doc.id);
            map.set(doc.id, prev ? { ...prev, ...doc } : doc);
          }
        }
      }
    }

    const result = Array.from(map.values()).sort((a, b) => {
      const ta = new Date(a.updatedAt || a.submittedAt || a.createdAt || a.activatedAt || 0).getTime();
      const tb = new Date(b.updatedAt || b.submittedAt || b.createdAt || b.activatedAt || 0).getTime();
      return tb - ta;
    });
    return result;
  } catch (err) {
    console.warn(`Atomic Netlify Blobs list for ${blobKey} failed, using fallback:`, err.message);
    return readLocalApplications(blobKey);
  }
}

async function upsertAtomicItem(blobKey, item) {
  const prefix = ATOMIC_PREFIXES[blobKey];
  const safeId = sanitizeBlobId(item.id);
  const fullKey = prefix + safeId;

  // Update local fallback safely
  try {
    const localList = readLocalApplications(blobKey);
    const idx = localList.findIndex(x => x && x.id === item.id);
    const mergedLocal = idx > -1 ? { ...localList[idx], ...item } : item;
    if (idx > -1) localList[idx] = mergedLocal;
    else localList.unshift(mergedLocal);
    writeLocalApplications(localList, blobKey);
  } catch (e) {}

  try {
    const store = getAppStore();
    let existing = null;
    try {
      existing = await store.get(fullKey, { type: 'json' });
    } catch (e) {}
    const merged = existing && !existing._deleted ? { ...existing, ...item } : { ...item };
    delete merged._deleted;
    await store.setJSON(fullKey, merged);
    return merged;
  } catch (err) {
    console.warn(`Atomic upsert failed for ${fullKey}:`, err.message);
    return item;
  }
}

async function deleteAtomicItem(blobKey, itemId) {
  const prefix = ATOMIC_PREFIXES[blobKey];
  const safeId = sanitizeBlobId(itemId);
  const fullKey = prefix + safeId;

  try {
    const localList = readLocalApplications(blobKey).filter(x => x && x.id !== itemId);
    writeLocalApplications(localList, blobKey);
  } catch (e) {}

  try {
    const store = getAppStore();
    await store.delete(fullKey).catch(() => {});
    // Also purge from legacy array blob if it existed there
    try {
      const legacy = await store.get(blobKey, { type: 'json' });
      if (Array.isArray(legacy) && legacy.some(x => x && x.id === itemId)) {
        const filtered = legacy.filter(x => x && x.id !== itemId);
        await store.setJSON(blobKey, filtered);
      }
    } catch (e) {}
    return true;
  } catch (err) {
    console.warn(`Atomic delete failed for ${fullKey}:`, err.message);
    return false;
  }
}

async function getCloudApplications(blobKey = 'applications') {
  try {
    const store = getAppStore();
    let data = await store.get(blobKey, { type: 'json' });
    if (Array.isArray(data)) {
      if (blobKey === 'student_applications') {
        data = data.filter(a => 
          !a.id?.startsWith('sapp_179095') && 
          !a.notes?.includes('تجريبي') && 
          a.studentName !== 'ff' &&
          a.email !== 'rrrr@gmail.com' &&
          a.id !== 'sapp_1790970505039'
        );
      }
      return data;
    }
  } catch (err) {
    console.warn(`Netlify Blobs get for ${blobKey} failed, using fallback:`, err.message);
  }
  return readLocalApplications(blobKey);
}

async function setCloudApplications(apps, blobKey = 'applications') {
  writeLocalApplications(apps, blobKey);
  try {
    const store = getAppStore();
    await store.setJSON(blobKey, apps);
    return true;
  } catch (err) {
    console.warn(`Netlify Blobs set for ${blobKey} failed:`, err.message);
    return false;
  }
}

// Optional alert to Super Admin via Gmail (for NEW college applications only)
async function notifySuperAdminNewApp(app) {
  try {
    const transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: { user: SMTP_USER, pass: SMTP_PASS }
    });

    await transporter.sendMail({
      from: `"منظومة طب الأسنان" <${SMTP_USER}>`,
      to: SMTP_USER,
      subject: `🏛️ طلب تسجيل كلية جديدة وارد: ${app.collegeName}`,
      text: `تم استلام طلب جديد من: ${app.deanName}\nالكلية: ${app.collegeName}\nالهاتف: ${app.phone}\nالبريد: ${app.email}\nرقم الطلب: ${app.requestId || app.id}`
    });
  } catch (e) {
    console.warn('Admin notification notice:', e.message);
  }
}

// Strict College-Isolated Email Notification: sends ONLY to the selected college's official email (never any other college!)
async function notifySelectedCollegeNewStudentApp(app) {
  try {
    if (!app || !app.collegeId) return { sent: false, reason: 'missing_college_id' };
    const colleges = await getCloudApplications('registered_colleges');
    const targetCollege = (Array.isArray(colleges) ? colleges : []).find(c => c && c.id === app.collegeId);
    if (!targetCollege) return { sent: false, reason: 'college_not_found' };

    const candidateEmail = String(
      targetCollege.email ||
      targetCollege.officialEmail ||
      (targetCollege.adminUsername && targetCollege.adminUsername.includes('@') ? targetCollege.adminUsername : '') ||
      ''
    ).trim();

    if (!candidateEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(candidateEmail)) {
      return { sent: false, reason: 'college_has_no_official_email', collegeName: targetCollege.name };
    }

    const isInst = app.applicantRole === 'INSTRUCTOR';
    const roleLabel = isInst ? 'تدريسي / مشرف سريري' : 'طالب طب أسنان';
    const academicLine = isInst
      ? `${app.instructorTitle || 'تدريسي'} — ${app.instructorDept || app.group || ''}`
      : `رقم الهوية الجامعية: ${app.universityId || '—'} • المرحلة: ${app.stage || '4th'} • الشعبة: ${app.group || 'A'}`;

    const transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: { user: SMTP_USER, pass: SMTP_PASS }
    });

    await transporter.sendMail({
      from: `"حالات طب الأسنان • طلبات التقديم" <${SMTP_USER}>`,
      to: candidateEmail,
      subject: `📥 طلب انضمام جديد (${roleLabel}) إلى ${targetCollege.name} — ${app.studentName}`,
      priority: 'high',
      text:
        `طلب انضمام جديد وارد إلى عمادة (${targetCollege.name})\n\n` +
        `رقم الطلب: ${app.requestId || app.id}\n` +
        `نوع الحساب: ${roleLabel}\n` +
        `الاسم الكامل: ${app.studentName}\n` +
        `اسم المستخدم: ${app.username || '—'}\n` +
        `${academicLine}\n` +
        `البريد الإلكتروني المؤكد: ${app.email || '—'}\n` +
        `رقم الهاتف: ${app.phone || '—'}\n\n` +
        `يرجى الدخول إلى لوحة عمادة الكلية لمراجعة الطلب والموافقة عليه:\nhttps://halatdental.com/e-dental-casesheet/college-portal.html`,
      html: `
        <!DOCTYPE html>
        <html dir="rtl" lang="ar">
        <head><meta charset="utf-8"></head>
        <body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;background:#f4f9f9;margin:0;padding:20px;direction:rtl;text-align:right;">
          <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:20px;overflow:hidden;border:1px solid #e2e8f0;box-shadow:0 10px 28px rgba(15,23,42,0.08);">
            <div style="background:linear-gradient(135deg,#059669 0%,#0d9488 55%,#0284c7 100%);color:#ffffff;padding:24px 22px;text-align:center;">
              <h1 style="margin:0 0 6px;font-size:19px;font-weight:800;">📥 طلب انضمام جديد إلى ${targetCollege.name}</h1>
              <p style="margin:0;font-size:12.5px;opacity:0.92;">منظومة حالات طب الأسنان • إشعار خاص بعمادة الكلية المختارة فقط</p>
            </div>
            <div style="padding:24px 22px;color:#1e293b;line-height:1.7;font-size:13.5px;">
              <p style="margin:0 0 14px;font-weight:700;">السلام عليكم عمادة <strong>${targetCollege.name}</strong> المحترمة،</p>
              <p style="margin:0 0 16px;color:#475569;">ورد طلب تسجيل جديد موجّه حصرياً إلى كليتكم وبانتظار مراجعتكم واعتمادكم في تبويب <strong>طلبات التقديم</strong>:</p>
              <table style="width:100%;border-collapse:collapse;background:#f8fafc;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;font-size:13px;">
                <tr><td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;color:#64748b;font-weight:700;width:36%;">رقم الطلب:</td><td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;font-weight:800;direction:ltr;text-align:right;">${app.requestId || app.id}</td></tr>
                <tr><td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;color:#64748b;font-weight:700;">الكلية المختارة:</td><td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;font-weight:800;color:#0f766e;">${targetCollege.name}</td></tr>
                <tr><td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;color:#64748b;font-weight:700;">نوع الحساب:</td><td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;font-weight:800;">${roleLabel}</td></tr>
                <tr><td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;color:#64748b;font-weight:700;">الاسم الكامل:</td><td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;font-weight:800;">${app.studentName}</td></tr>
                <tr><td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;color:#64748b;font-weight:700;">اسم المستخدم:</td><td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;font-weight:800;direction:ltr;text-align:right;">${app.username || '—'}</td></tr>
                <tr><td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;color:#64748b;font-weight:700;">التفاصيل الأكاديمية:</td><td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;font-weight:700;">${academicLine}</td></tr>
                <tr><td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;color:#64748b;font-weight:700;">البريد المؤكّد (OTP):</td><td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;font-weight:700;direction:ltr;text-align:right;">${app.email || '—'}</td></tr>
                <tr><td style="padding:10px 14px;color:#64748b;font-weight:700;">رقم الهاتف:</td><td style="padding:10px 14px;font-weight:700;direction:ltr;text-align:right;">${app.phone || '—'}</td></tr>
              </table>
              <div style="text-align:center;margin-top:20px;">
                <a href="https://halatdental.com/e-dental-casesheet/college-portal.html" style="display:inline-block;padding:12px 24px;background:#0d9488;color:#ffffff;text-decoration:none;border-radius:12px;font-weight:800;font-size:13.5px;">فتح لوحة عمادة الكلية لمراجعة الطلب ←</a>
              </div>
            </div>
            <div style="background:#f8fafc;padding:14px;text-align:center;font-size:11px;color:#94a3b8;border-top:1px solid #e2e8f0;">halatdental.com • منظومة حالات طب الأسنان</div>
          </div>
        </body>
        </html>
      `
    });
    return { sent: true, to: candidateEmail, collegeName: targetCollege.name };
  } catch (e) {
    console.warn('Selected college email notification notice:', e.message);
    return { sent: false, reason: e.message };
  }
}

exports.handler = async function (event, context) {
  const headers = {
    'Access-Control-Allow-Origin': resolveCorsOrigin(event),
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
    'Vary': 'Origin',
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store, no-cache, must-revalidate',
    'X-Content-Type-Options': 'nosniff'
  };

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers, body: '' };
  }

  if ((event.httpMethod === 'POST' || event.httpMethod === 'DELETE') && !checkWriteRate(event)) {
    return {
      statusCode: 429,
      headers: { ...headers, 'Retry-After': '60' },
      body: JSON.stringify({ success: false, error: 'تم تجاوز الحد المسموح من الطلبات. يرجى الانتظار دقيقة واحدة.' })
    };
  }

  if (event.body && event.body.length > 524288) {
    return {
      statusCode: 413,
      headers,
      body: JSON.stringify({ success: false, error: 'حجم البيانات يتجاوز الحد المسموح به.' })
    };
  }

  try {
    const queryType = event.queryStringParameters?.type || '';
    let parsedBody = {};
    if (event.body) {
      try {
        parsedBody = JSON.parse(event.body);
      } catch (e) {}
    }

    const rawType = (queryType || parsedBody.type || '').toLowerCase();
    const rawPath = (event.path || '').toLowerCase();
    let blobKey = 'applications';

    if (rawType === 'colleges' || rawPath.includes('colleges')) {
      blobKey = 'registered_colleges';
    } else if (rawType === 'instructors' || rawPath.includes('instructors')) {
      blobKey = 'registered_instructors';
    } else if (rawType === 'exam_submissions' || rawPath.includes('exam-submissions') || rawPath.includes('exam_submissions')) {
      blobKey = 'exam_submissions';
    } else if (rawType === 'exam_alerts' || rawPath.includes('exam-alerts') || rawPath.includes('exam_alerts')) {
      blobKey = 'exam_alerts';
    } else if (rawType === 'exams' || rawPath.includes('exams')) {
      blobKey = 'registered_exams';
    } else if (rawType === 'students' || rawPath.includes('/students') || rawPath.endsWith('students')) {
      blobKey = 'registered_students';
    } else if (rawType === 'presence' || rawType === 'live_presence' || rawPath.includes('presence')) {
      blobKey = 'live_presence';
    } else if (rawType === 'login_logs' || rawPath.includes('login-logs') || rawPath.includes('login_logs')) {
      blobKey = 'login_logs';
    } else if (rawType === 'cases' || rawPath.includes('cases')) {
      blobKey = 'registered_cases';
    } else if (rawType === 'student' || rawType === 'student_applications' || rawPath.includes('student')) {
      blobKey = 'student_applications';
    }

    const isColleges = blobKey === 'registered_colleges';
    const isStudent = blobKey === 'student_applications';
    const isLoginLogs = blobKey === 'login_logs';
    const isPendingCollegeApp = blobKey === 'applications';
    const isAtomic = Boolean(ATOMIC_PREFIXES[blobKey]);

    if (event.httpMethod === 'GET') {
      let items = isAtomic ? await getAtomicCollection(blobKey) : await getCloudApplications(blobKey);
      const filterExamId = event.queryStringParameters?.examId;
      if (filterExamId && Array.isArray(items)) {
        items = items.filter(x => x && (x.examId === filterExamId || x.id === filterExamId));
      }
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({
          success: true,
          type: blobKey,
          items: items || [],
          colleges: blobKey === 'registered_colleges' ? (items || []) : undefined,
          studentApplications: blobKey === 'student_applications' ? (items || []) : undefined,
          instructors: blobKey === 'registered_instructors' ? (items || []) : undefined,
          students: blobKey === 'registered_students' ? (items || []) : undefined,
          cases: blobKey === 'registered_cases' ? (items || []) : undefined,
          exams: blobKey === 'registered_exams' ? (items || []) : undefined,
          submissions: blobKey === 'exam_submissions' ? (items || []) : undefined,
          alerts: blobKey === 'exam_alerts' ? (items || []) : undefined,
          loginLogs: blobKey === 'login_logs' ? (items || []) : undefined,
          presence: blobKey === 'live_presence' ? (items || []) : undefined,
          applications: items || []
        })
      };
    }

    if (event.httpMethod === 'POST') {
      const action = parsedBody.action || 'upsert';

      // High-concurrency lock-free atomic path for Exams, Submissions, and Live Alerts (supports 100s+ simultaneous students)
      if (isAtomic) {
        if (action === 'delete') {
          const itemId = parsedBody.id;
          if (itemId) await deleteAtomicItem(blobKey, itemId);
          return {
            statusCode: 200,
            headers,
            body: JSON.stringify({ success: true, type: blobKey, deletedId: itemId })
          };
        }

        const batchList = parsedBody.items || parsedBody.exams || parsedBody.submissions || parsedBody.alerts;
        if (Array.isArray(batchList)) {
          const saved = await Promise.all(
            batchList.filter(o => o && o.id).map(o => upsertAtomicItem(blobKey, o))
          );
          return {
            statusCode: 200,
            headers,
            body: JSON.stringify({ success: true, type: blobKey, count: saved.length })
          };
        }

        const singleItem = parsedBody.item || parsedBody.exam || parsedBody.submission || parsedBody.alert;
        if (!singleItem || !singleItem.id) {
          return {
            statusCode: 400,
            headers,
            body: JSON.stringify({ success: false, error: 'بيانات العنصر غير مكتملة' })
          };
        }

        const savedItem = await upsertAtomicItem(blobKey, singleItem);
        return {
          statusCode: 200,
          headers,
          body: JSON.stringify({ success: true, type: blobKey, item: savedItem })
        };
      }

      let currentItems = await getCloudApplications(blobKey);
      if (!Array.isArray(currentItems)) currentItems = [];

      if (action === 'clear_all' || action === 'clear_students' || action === 'clear_colleges') {
        return {
          statusCode: 403,
          headers,
          body: JSON.stringify({ success: false, error: 'عملية المسح الجماعي محظورة أمنياً.' })
        };
      }

      if (action === 'delete') {
        const itemId = parsedBody.id;
        currentItems = currentItems.filter(a => a.id !== itemId);
        await setCloudApplications(currentItems, blobKey);
        return {
          statusCode: 200,
          headers,
          body: JSON.stringify({ success: true, type: blobKey, items: currentItems, colleges: currentItems, applications: currentItems })
        };
      }

      // Handle batch upsert
      const batchList = parsedBody.items || parsedBody.colleges || parsedBody.students || parsedBody.instructors || parsedBody.cases || parsedBody.exams || parsedBody.submissions || parsedBody.alerts;
      if (Array.isArray(batchList)) {
        batchList.forEach(obj => {
          if (!obj || !obj.id) return;
          const idx = currentItems.findIndex(c => c.id === obj.id);
          if (idx > -1) currentItems[idx] = { ...currentItems[idx], ...obj };
          else currentItems.push(obj);
        });
        await setCloudApplications(currentItems, blobKey);
        return {
          statusCode: 200,
          headers,
          body: JSON.stringify({ success: true, type: blobKey, items: currentItems })
        };
      }

      // Upsert single item
      const item = parsedBody.item || parsedBody.college || parsedBody.application || parsedBody.instructor || parsedBody.student || parsedBody.case || parsedBody.exam || parsedBody.submission || parsedBody.alert || parsedBody.log;
      if (!item || !item.id) {
        return {
          statusCode: 400,
          headers,
          body: JSON.stringify({ success: false, error: 'بيانات العنصر غير مكتملة' })
        };
      }

      // Permanently reject resurrection of old purged test applications
      if (isStudent && (
        item.id.startsWith('sapp_179095') || 
        (item.notes && item.notes.includes('تجريبي')) ||
        item.email === 'rrrr@gmail.com' ||
        item.studentName === 'ff'
      )) {
        return {
          statusCode: 200,
          headers,
          body: JSON.stringify({ success: true, ignored: true, message: 'Purged test student ignored' })
        };
      }

      const idx = currentItems.findIndex(a => a.id === item.id);
      const isNew = idx === -1;

      if (idx > -1) {
        currentItems[idx] = { ...currentItems[idx], ...item };
      } else {
        currentItems.unshift(item);
      }

      if (isLoginLogs && currentItems.length > 400) {
        currentItems = currentItems.slice(0, 400);
      }

      await setCloudApplications(currentItems, blobKey);

      let emailNotification = null;
      if (isNew && isPendingCollegeApp) {
        await notifySuperAdminNewApp(item).catch(() => {});
      } else if (isNew && isStudent) {
        emailNotification = await notifySelectedCollegeNewStudentApp(item);
      }

      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({
          success: true,
          type: blobKey,
          items: currentItems,
          colleges: isColleges ? currentItems : undefined,
          applications: currentItems,
          application: item,
          emailNotification
        })
      };
    }

    if (event.httpMethod === 'DELETE') {
      const itemId = event.queryStringParameters?.id;
      if (isAtomic) {
        if (itemId) await deleteAtomicItem(blobKey, itemId);
        return {
          statusCode: 200,
          headers,
          body: JSON.stringify({ success: true, type: blobKey, deletedId: itemId })
        };
      }
      let currentItems = await getCloudApplications(blobKey);
      if (!Array.isArray(currentItems)) currentItems = [];

      if (itemId) {
        currentItems = currentItems.filter(a => a.id !== itemId);
        await setCloudApplications(currentItems, blobKey);
      }

      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({ success: true, type: blobKey, items: currentItems, colleges: currentItems, applications: currentItems })
      };
    }

    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ success: false, error: 'Method Not Allowed' })
    };
  } catch (err) {
    console.error('Applications handler error:', err);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ success: false, error: 'حدث خطأ داخلي مؤقت، يرجى المحاولة بعد قليل.' })
    };
  }
};
