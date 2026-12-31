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

const ipHits = new Map();
const emailHits = new Map();
const RATE_WINDOW_MS = 10 * 60 * 1000; // 10 minutes
const MAX_PER_IP = 6;
const MAX_PER_EMAIL = 4;

function checkRateLimit(store, key, limit) {
  const now = Date.now();
  const arr = (store.get(key) || []).filter(ts => now - ts < RATE_WINDOW_MS);
  if (arr.length >= limit) {
    store.set(key, arr);
    return false;
  }
  arr.push(now);
  store.set(key, arr);
  return true;
}

function getClientIp(event) {
  return (
    event.headers?.['x-nf-client-connection-ip'] ||
    event.headers?.['x-forwarded-for']?.split(',')[0]?.trim() ||
    'unknown'
  );
}

function escHtml(v) {
  return String(v == null ? '' : v)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function resolveCorsOrigin(event) {
  const origin = event.headers?.origin || event.headers?.Origin || '';
  if (!origin) return 'https://halatdental.com';
  if (ALLOWED_ORIGINS.has(origin) || /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(origin)) {
    return origin;
  }
  return 'https://halatdental.com';
}

exports.handler = async function (event, context) {
  // Strict Origin-Checked CORS & Security Headers
  const headers = {
    'Access-Control-Allow-Origin': resolveCorsOrigin(event),
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store, no-cache, must-revalidate',
    'X-Content-Type-Options': 'nosniff'
  };

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 204, headers, body: '' };
  }

  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ success: false, error: 'Method Not Allowed' })
    };
  }

  if (!SMTP_PASS) {
    return {
      statusCode: 503,
      headers,
      body: JSON.stringify({ success: false, error: 'خدمة البريد غير مفعلة حالياً.' })
    };
  }

  try {
    if ((event.body || '').length > 16384) {
      return { statusCode: 413, headers, body: JSON.stringify({ success: false, error: 'حجم الطلب غير مسموح به.' }) };
    }

    const payload = JSON.parse(event.body || '{}');
    const rawEmail = String(payload.email || '').trim().toLowerCase();
    const rawOtp = String(payload.otp || '').trim();
    const isAccountApproved = payload.type === 'account_approved' || payload.action === 'account_approved';

    if (!rawEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail) || (!rawOtp && !isAccountApproved)) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ success: false, error: 'البريد الإلكتروني الصحيح ورمز التحقق مطلوبان' })
      };
    }

    const clientIp = getClientIp(event);
    if (!checkRateLimit(ipHits, clientIp, MAX_PER_IP) || !checkRateLimit(emailHits, rawEmail, MAX_PER_EMAIL)) {
      return {
        statusCode: 429,
        headers: { ...headers, 'Retry-After': '600' },
        body: JSON.stringify({ success: false, error: 'تم تجاوز الحد المسموح من المحاولات. يرجى الانتظار 10 دقائق والمحاولة مجدداً.' })
      };
    }

    const email = rawEmail;
    const otp = escHtml(rawOtp.slice(0, 12));
    const collegeName = escHtml((payload.collegeName || '').slice(0, 140));
    const deanName = escHtml((payload.deanName || '').slice(0, 120));
    const phone = escHtml((payload.phone || '').slice(0, 32));

    const transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: {
        user: SMTP_USER,
        pass: SMTP_PASS
      }
    });

    const safeCollege = collegeName || 'كلية طب الأسنان';
    const safeDean = deanName || escHtml(payload.fullName || payload.username || 'مستخدم حالات');
    const safePhone = phone || 'غير محدد';
    const isForgotPassword = payload.type === 'forgot_password' || payload.action === 'forgot_password';
    const isAccountSignup = payload.type === 'account_signup' || payload.action === 'account_signup';

    let mailOptions;

    if (isAccountApproved) {
      const approvedUser = escHtml((payload.username || '').slice(0, 80));
      const applicantName = escHtml((payload.studentName || payload.fullName || 'مستخدم حالات').slice(0, 120));
      const roleLabel = payload.role === 'INSTRUCTOR' ? 'تدريسي / مشرف سريري' : 'طالب طب أسنان';
      mailOptions = {
        from: `"حالات طب الأسنان • ${safeCollege}" <${SMTP_USER}>`,
        to: email,
        subject: `🎉 تمت الموافقة على حسابك في (${safeCollege}) • حالات طب الأسنان`,
        priority: 'high',
        text:
          `مرحباً ${applicantName}،\n\n` +
          `تمت الموافقة الرسمية من قبل عمادة (${safeCollege}) على طلب انضمامك كـ (${roleLabel}) وتفعيل حسابك!\n\n` +
          `اسم المستخدم للدخول: ${approvedUser}\n` +
          `رابط الدخول: https://halatdental.com\n\n` +
          `نتمنى لك كل التوفيق.`,
        html: `
          <!DOCTYPE html>
          <html dir="rtl" lang="ar">
          <head><meta charset="utf-8"></head>
          <body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;background:#f4f9f9;margin:0;padding:20px;direction:rtl;text-align:right;">
            <div style="max-width:540px;margin:0 auto;background:#ffffff;border-radius:20px;overflow:hidden;border:1px solid #e2e8f0;box-shadow:0 10px 28px rgba(15,23,42,0.08);">
              <div style="background:linear-gradient(135deg,#059669 0%,#0d9488 100%);color:#ffffff;padding:26px 22px;text-align:center;">
                <h1 style="margin:0 0 6px;font-size:20px;font-weight:800;">🎉 تم تفعيل واعتماد حسابك بنجاح!</h1>
                <p style="margin:0;font-size:12.5px;opacity:0.92;">${safeCollege} • حالات طب الأسنان</p>
              </div>
              <div style="padding:26px 22px;color:#1e293b;line-height:1.75;font-size:13.5px;">
                <p style="margin:0 0 10px;font-weight:800;">مرحباً ${applicantName}،</p>
                <p style="margin:0 0 16px;color:#475569;">يسرّنا إبلاغك بأن عمادة <strong>${safeCollege}</strong> راجعت طلب انضمامك ووافقت على تفعيل حسابك كـ (<strong>${roleLabel}</strong>).</p>
                <div style="background:#f0fdf4;border:1.5px solid #86efac;border-radius:14px;padding:16px;margin-bottom:18px;">
                  <div><strong>اسم المستخدم للدخول:</strong> <span dir="ltr" style="font-family:monospace;font-weight:900;color:#065f46;">${approvedUser}</span></div>
                  <div style="margin-top:6px;font-size:12.5px;color:#166534;">يمكنك الآن تسجيل الدخول بكلمة المرور الخاصة بك عبر الموقع الرسمي.</div>
                </div>
                <div style="text-align:center;">
                  <a href="https://halatdental.com" style="display:inline-block;padding:12px 26px;background:#059669;color:#ffffff;text-decoration:none;border-radius:12px;font-weight:800;">تسجيل الدخول الآن ←</a>
                </div>
              </div>
              <div style="background:#f8fafc;padding:14px;text-align:center;font-size:11px;color:#94a3b8;border-top:1px solid #e2e8f0;">halatdental.com • منظومة حالات طب الأسنان</div>
            </div>
          </body>
          </html>
        `
      };
    } else if (isAccountSignup) {
      const roleLabel = payload.role === 'INSTRUCTOR' ? 'تدريسي / مشرف سريري' : 'طالب طب أسنان';
      mailOptions = {
        from: `"حالات طب الأسنان • Halat Dental" <${SMTP_USER}>`,
        to: email,
        subject: `رمز التحقق [ ${otp} ] • إنشاء حساب في حالات طب الأسنان`,
        priority: 'high',
        text: `مرحباً بك في تطبيق حالات طب الأسنان!\n\nرمز التحقق (OTP) الخاص بإنشاء حسابك في (${safeCollege}) هو:\n\n${otp}\n\nنوع الحساب: ${roleLabel}\nصالح لمدة 10 دقائق فقط. لا تشارك هذا الرمز مع أي شخص.`,
        html: `
          <!DOCTYPE html>
          <html dir="rtl" lang="ar">
          <head>
            <meta charset="utf-8">
            <style>
              body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif; background-color: #f4f9f9; margin: 0; padding: 20px; direction: rtl; text-align: right; }
              .card { max-width: 540px; margin: 0 auto; background: #ffffff; border-radius: 20px; overflow: hidden; box-shadow: 0 10px 28px rgba(15,23,42,0.08); border: 1px solid #e2e8f0; }
              .header { background: linear-gradient(135deg, #059669 0%, #0d9488 55%, #0284c7 100%); color: #ffffff; padding: 26px 22px; text-align: center; }
              .header h1 { margin: 0 0 6px; font-size: 20px; font-weight: 800; }
              .header p { margin: 0; font-size: 12.5px; opacity: 0.92; }
              .content { padding: 26px 22px; color: #1e293b; line-height: 1.7; }
              .otp-box { margin: 20px 0; background: #f0fdf4; border: 2px dashed #10b981; border-radius: 16px; padding: 20px; text-align: center; }
              .otp-code { font-family: 'Courier New', monospace; font-size: 40px; font-weight: 900; letter-spacing: 8px; color: #059669; direction: ltr; display: inline-block; background: #ffffff; padding: 10px 20px; border-radius: 12px; border: 1px solid #bbf7d0; }
              .meta { background: #f8fafc; border-radius: 12px; padding: 12px 16px; font-size: 13px; border: 1px solid #e2e8f0; }
              .footer { background: #f8fafc; padding: 14px; text-align: center; font-size: 11px; color: #94a3b8; border-top: 1px solid #e2e8f0; }
            </style>
          </head>
          <body>
            <div class="card">
              <div class="header">
                <h1>حالات طب الأسنان • Halat Dental</h1>
                <p>تأكيد البريد الإلكتروني لإنشاء حساب جديد</p>
              </div>
              <div class="content">
                <p style="margin:0;font-size:14px;font-weight:700;">مرحباً بك،</p>
                <p style="margin:8px 0 0;font-size:13px;color:#475569;">أدخل رمز التحقق المكوّن من 6 أرقام أدناه لإكمال إنشاء حسابك في المنظومة:</p>
                <div class="otp-box">
                  <div style="font-size:12px;font-weight:800;color:#065f46;margin-bottom:8px;">رمز التحقق (OTP Code)</div>
                  <div class="otp-code">${otp}</div>
                  <div style="font-size:11px;color:#64748b;margin-top:8px;">صالح لمدة 10 دقائق فقط</div>
                </div>
                <div class="meta">
                  <div><strong>الكلية المختارة:</strong> ${safeCollege}</div>
                  <div style="margin-top:4px;"><strong>نوع الحساب:</strong> ${roleLabel}</div>
                  <div style="margin-top:4px;"><strong>البريد الإلكتروني:</strong> <span dir="ltr">${email}</span></div>
                </div>
              </div>
              <div class="footer">halatdental.com • منظومة حالات طب الأسنان</div>
            </div>
          </body>
          </html>
        `
      };
    } else if (isForgotPassword) {
      // High-Priority Google Security Prompt & Recovery Template
      mailOptions = {
        from: `"أمان المنظومة • عمادة الكلية" <${SMTP_USER}>`,
        to: email,
        subject: `كود التحقق [ ${otp} ] • نعم، هذا أنا (تأكيد استرداد حساب عميد الكلية)`,
        priority: 'high',
        headers: {
          'X-Priority': '1',
          'Importance': 'high',
          'X-MSMail-Priority': 'High'
        },
        text: `[تنبيه أمان Google] نعم، هذا أنا - تأكيد استرداد حساب عميد الكلية\n\nكود التحقق الأمني الخاص بك هو: ${otp}\n\nمرحباً ${safeDean}،\nتلقينا طلباً لإعادة تعيين كلمة المرور لحساب عمادة (${safeCollege}).\nإذا كنت أنت صاحب الطلب، يرجى إدخال رمز التحقق الموضح أعلاه لإتمام تعيين كلمة المرور الجديدة.\n\nرمز التحقق: ${otp}\nصالح لمدة 10 دقائق فقط. لا تشارك هذا الرمز مع أي شخص.`,
        html: `
          <!DOCTYPE html>
          <html dir="rtl" lang="ar">
          <head>
            <meta charset="utf-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>تأكيد أمان استرداد الحساب</title>
            <style>
              body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f1f5f9; margin: 0; padding: 16px; direction: rtl; text-align: right; }
              .card { max-width: 580px; margin: 0 auto; background: #ffffff; border-radius: 20px; overflow: hidden; box-shadow: 0 12px 30px -5px rgba(0,0,0,0.1); border: 1px solid #e2e8f0; }
              .header { background: linear-gradient(135deg, #0f766e 0%, #0d9488 100%); color: #ffffff; padding: 26px 22px; text-align: center; }
              .header-icon { width: 52px; height: 52px; background: rgba(255,255,255,0.2); border-radius: 16px; display: inline-flex; align-items: center; justify-content: center; font-size: 26px; margin-bottom: 10px; }
              .header h1 { margin: 0 0 6px 0; font-size: 20px; font-weight: 800; }
              .header p { margin: 0; font-size: 13px; opacity: 0.95; }
              .content { padding: 26px 22px; color: #1e293b; line-height: 1.7; }
              .prompt-box { background: #f0fdf4; border: 2px solid #22c55e; border-radius: 16px; padding: 22px 18px; text-align: center; margin: 20px 0; box-shadow: 0 4px 12px rgba(34,197,94,0.12); }
              .badge-yes { display: inline-block; background: #16a34a; color: #ffffff; padding: 7px 20px; border-radius: 9999px; font-size: 14px; font-weight: 800; margin-bottom: 12px; letter-spacing: 0.5px; box-shadow: 0 2px 6px rgba(22,163,74,0.3); }
              .prompt-title { font-size: 16px; font-weight: 800; color: #14532d; margin-bottom: 8px; }
              .prompt-desc { font-size: 13px; color: #15803d; margin-bottom: 16px; }
              .otp-code { font-family: 'Courier New', Courier, monospace; font-size: 42px; font-weight: 900; letter-spacing: 10px; color: #0f766e; background: #ffffff; padding: 14px 22px; border-radius: 14px; border: 2px dashed #16a34a; display: inline-block; direction: ltr; box-shadow: inset 0 2px 4px rgba(0,0,0,0.04); }
              .otp-validity { font-size: 12px; color: #64748b; margin-top: 12px; font-weight: 600; }
              .meta-table { width: 100%; border-collapse: collapse; margin-top: 18px; font-size: 13px; background: #f8fafc; border-radius: 12px; overflow: hidden; border: 1px solid #e2e8f0; }
              .meta-table td { padding: 11px 14px; border-bottom: 1px solid #e2e8f0; }
              .meta-label { color: #64748b; font-weight: 600; width: 35%; }
              .meta-value { color: #0f172a; font-weight: 700; }
              .security-notice { margin-top: 22px; padding: 14px; background: #fef2f2; border: 1px solid #fecaca; border-radius: 12px; font-size: 12px; color: #991b1b; line-height: 1.6; }
              .footer { background: #f8fafc; padding: 18px; text-align: center; font-size: 11px; color: #94a3b8; border-top: 1px solid #e2e8f0; }
            </style>
          </head>
          <body>
            <!-- Notification Preheader Preview (Shows on Phone Lockscreen / Banner) -->
            <div style="display:none;font-size:1px;color:#333;line-height:1px;max-height:0px;max-width:0px;opacity:0;overflow:hidden;">
              رمز التحقق: [ ${otp} ] • نعم، هذا أنا (تأكيد استرداد حساب عميد الكلية: ${safeCollege}) • صالح لمدة 10 دقائق
            </div>

            <div class="card">
              <div class="header">
                <div class="header-icon">🛡️</div>
                <h1>تأكيد أمان استرداد الحساب • عمادة الكلية</h1>
                <p>Google Account Security Prompt • منظومة كليات طب الأسنان</p>
              </div>
              <div class="content">
                <p style="margin: 0; font-size: 14px; color: #334155; font-weight: 600;">
                  مرحباً سيادة العميد (<strong>${safeDean}</strong>)،
                </p>
                <p style="margin: 8px 0 0 0; font-size: 13px; color: #475569;">
                  تلقينا طلباً من المنظومة لإعادة تعيين كلمة المرور لحساب عمادة الكلية. للتحقق من هويتك وتأكيد الطلب، استخدم الرمز أدناه:
                </p>

                <!-- Google-style Security Prompt & Big Confirmation Card -->
                <div class="prompt-box">
                  <div class="badge-yes">✅ نعم، هذا أنا (Yes, it's me)</div>
                  <div class="prompt-title">تأكيد وموافقة استرداد الحساب</div>
                  <div class="prompt-desc">رمز التحقق الأمني المباشر (OTP Verification Code):</div>
                  <div class="otp-code">${otp}</div>
                  <div class="otp-validity">⏱️ صالح للاستخدام لمرة واحدة فقط لمدة 10 دقائق</div>
                </div>

                <table class="meta-table">
                  <tr>
                    <td class="meta-label">الكلية:</td>
                    <td class="meta-value">${safeCollege}</td>
                  </tr>
                  <tr>
                    <td class="meta-label">الحساب المصرح له:</td>
                    <td class="meta-value">عميد الكلية / أدمن الكلية 🎓</td>
                  </tr>
                  <tr>
                    <td class="meta-label">البريد الإلكتروني:</td>
                    <td class="meta-value" dir="ltr" style="text-align: right;">${email}</td>
                  </tr>
                  <tr>
                    <td class="meta-label">نوع الإجراء:</td>
                    <td class="meta-value" style="color: #0f766e;">إعادة تعيين كلمة المرور (Password Reset)</td>
                  </tr>
                </table>

                <div class="security-notice">
                  ⚠️ <strong>تنبيه أمني هام:</strong> إذا لم تكن أنت من طلب استرداد كلمة المرور، يرجى تجاهل هذه الرسالة. لا تشارك هذا الرمز مع أي شخص للحفاظ على أمان المنظومة.
                </div>
              </div>
              <div class="footer">
                جمهورية العراق - وزارة التعليم العالي والبحث العلمي &copy; 2026-2027<br>
                النظام الأكاديمي الموحد للتدريب السريري والتقييم العملي
              </div>
            </div>
          </body>
          </html>
        `
      };
    } else {
      // Standard College Registration Template
      mailOptions = {
        from: `"منظومة طب الأسنان" <${SMTP_USER}>`,
        to: email,
        subject: `كود التحقق لمنظومة كليات طب الأسنان: ${otp}`,
        text: `مرحباً ${safeDean}،\n\nرمز التحقق (OTP) الخاص بك لتقديم طلب تسجيل (${safeCollege}) هو:\n\n${otp}\n\nرقم الهاتف: ${safePhone}\n\nإدارة منظومة كليات طب الأسنان العراقية.`,
        html: `
          <!DOCTYPE html>
          <html dir="rtl" lang="ar">
          <head>
            <meta charset="utf-8">
            <style>
              body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f1f5f9; margin: 0; padding: 24px; direction: rtl; text-align: right; }
              .card { max-width: 580px; margin: 0 auto; background: #ffffff; border-radius: 16px; overflow: hidden; box-shadow: 0 10px 25px -5px rgba(0,0,0,0.08); border: 1px solid #e2e8f0; }
              .header { background: linear-gradient(135deg, #0d9488 0%, #0f766e 100%); color: #ffffff; padding: 28px 24px; text-align: center; }
              .header h1 { margin: 0 0 6px 0; font-size: 20px; font-weight: 800; }
              .header p { margin: 0; font-size: 13px; opacity: 0.9; }
              .content { padding: 28px 24px; color: #1e293b; line-height: 1.7; }
              .greeting { font-size: 16px; font-weight: 700; margin-bottom: 12px; color: #0f172a; }
              .otp-box { margin: 24px 0; background: #f0fdf4; border: 2px dashed #16a34a; border-radius: 14px; padding: 20px; text-align: center; }
              .otp-title { font-size: 13px; font-weight: 700; color: #15803d; margin-bottom: 8px; }
              .otp-code { font-family: 'Courier New', Courier, monospace; font-size: 38px; font-weight: 900; letter-spacing: 8px; color: #0f766e; direction: ltr; display: inline-block; }
              .meta-table { width: 100%; border-collapse: collapse; margin-top: 18px; font-size: 13px; background: #f8fafc; border-radius: 10px; overflow: hidden; border: 1px solid #e2e8f0; }
              .meta-table td { padding: 10px 14px; border-bottom: 1px solid #e2e8f0; }
              .meta-label { color: #64748b; font-weight: 600; width: 35%; }
              .meta-value { color: #0f172a; font-weight: 700; }
              .warning { margin-top: 22px; font-size: 12px; color: #64748b; line-height: 1.6; border-top: 1px solid #e2e8f0; padding-top: 16px; }
              .footer { background: #f8fafc; padding: 16px; text-align: center; font-size: 11px; color: #94a3b8; border-top: 1px solid #e2e8f0; }
            </style>
          </head>
          <body>
            <div class="card">
              <div class="header">
                <h1>منظومة كليات طب الأسنان العراقية 🎓</h1>
                <p>بوابة إدارة العيادات التعليمية والاعتماد السريري</p>
              </div>
              <div class="content">
                <div class="greeting">مرحباً ${safeDean}،</div>
                <p style="margin: 0; font-size: 14px; color: #334155;">
                  تلقينا طلباً لتقديم اعتماد وتسجيل كلية جديدة في المنظومة. يرجى استخدام رمز التحقق الأمني الموضح أدناه لإتمام طلبك:
                </p>

                <div class="otp-box">
                  <div class="otp-title">رمز التحقق الأمني المؤقت (OTP):</div>
                  <div class="otp-code">${otp}</div>
                  <div style="font-size: 11px; color: #64748b; margin-top: 8px;">صالح لمدة 10 دقائق فقط. لا تشارك هذا الرمز مع أي شخص.</div>
                </div>

                <table class="meta-table">
                  <tr>
                    <td class="meta-label">اسم الكلية:</td>
                    <td class="meta-value">${safeCollege}</td>
                  </tr>
                  <tr>
                    <td class="meta-label">البريد الإلكتروني:</td>
                    <td class="meta-value" dir="ltr" style="text-align: right;">${email}</td>
                  </tr>
                  <tr>
                    <td class="meta-label">رقم الهاتف:</td>
                    <td class="meta-value" dir="ltr" style="text-align: right;">${safePhone}</td>
                  </tr>
                </table>

                <div class="warning">
                  ⚠️ إذا لم تكن أنت من قام بطلب تسجيل الكلية، يرجى تجاهل هذه الرسالة بأمان.
                </div>
              </div>
              <div class="footer">
                جمهورية العراق - وزارة التعليم العالي والبحث العلمي &copy; 2026-2027
              </div>
            </div>
          </body>
          </html>
        `
      };
    }

    const info = await transporter.sendMail(mailOptions);
    console.log('OTP Email successfully sent:', info.messageId);

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        success: true,
        message: 'تم إرسال رمز التحقق الأمني إلى بريدك الإلكتروني بنجاح 📩',
        messageId: info.messageId
      })
    };
  } catch (err) {
    console.error('Error sending OTP email:', err);
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        success: false,
        error: 'تعذر إرسال البريد الإلكتروني مؤقتاً، يرجى المحاولة بعد قليل.'
      })
    };
  }
};
