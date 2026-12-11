/**
 * Emtihanati Smart Dental Prescription (Rx) Builder & Printable Rx Slip Engine
 * Cascading clinical selector: Category -> Drug -> Form/Strength (mg/g/Syrup/Mouthwash)
 * -> Auto-filled Frequency, Duration & Patient Usage Instructions -> Live Rx Card
 * -> Standalone Printable Official College Prescription (A5/A4) + DB Persistence.
 */
(function () {
  'use strict';

  const FORMULARY = {
    antibiotics: {
      label: 'Antibiotics',
      badgeCls: 'bg-emerald-100 text-emerald-900 border-emerald-300',
      legacyId: 'p2-med-antibiotics',
      drugs: [
        {
          name: 'Augmentin (Amoxicillin + Clavulanic Acid)',
          doses: [
            { strength: 'Tablet 1g (1000 mg)', freq: '1 Tab every 12 hrs (BID)', duration: '5–7 Days', instructions: 'Take 1 tablet every 12 hours after meals. Complete the full antibiotic course.' },
            { strength: 'Tablet 625 mg', freq: '1 Tab every 8 hrs (TID)', duration: '5–7 Days', instructions: 'Take 1 tablet every 8 hours after meals. Complete the full antibiotic course.' },
            { strength: 'Tablet 375 mg', freq: '1 Tab every 8 hrs (TID)', duration: '5–7 Days', instructions: 'Take 1 tablet every 8 hours after meals.' },
            { strength: 'Syrup / Suspension 457 mg/5ml', freq: '5 ml every 12 hrs (BID)', duration: '5–7 Days', instructions: 'Shake bottle well before use. Give 5 ml every 12 hours after meals (adjust per child weight).' },
            { strength: 'Syrup / Suspension 228.5 mg/5ml', freq: '5 ml every 12 hrs (BID)', duration: '5–7 Days', instructions: 'Shake bottle well. Give 5 ml every 12 hours after meals (pediatric suspension).' },
            { strength: 'Syrup / Suspension 156 mg/5ml', freq: '5 ml every 8 hrs (TID)', duration: '5–7 Days', instructions: 'Shake bottle well. Give 5 ml every 8 hours after meals (young child dose).' }
          ]
        },
        {
          name: 'Amoxicillin (Amoxil)',
          doses: [
            { strength: 'Capsule 500 mg', freq: '1 Cap every 8 hrs (TID)', duration: '5–7 Days', instructions: 'Take 1 capsule every 8 hours. Complete the full course even if pain improves.' },
            { strength: 'Capsule 250 mg', freq: '1 Cap every 8 hrs (TID)', duration: '5–7 Days', instructions: 'Take 1 capsule every 8 hours.' },
            { strength: 'Syrup / Suspension 250 mg/5ml', freq: '5 ml every 8 hrs (TID)', duration: '5–7 Days', instructions: 'Shake well before use. Give 5 ml every 8 hours.' },
            { strength: 'Syrup / Suspension 125 mg/5ml', freq: '5 ml every 8 hrs (TID)', duration: '5–7 Days', instructions: 'Shake well before use. Give 5 ml every 8 hours (pediatric dose).' }
          ]
        },
        {
          name: 'Metronidazole (Flagyl)',
          doses: [
            { strength: 'Tablet 500 mg', freq: '1 Tab every 8 hrs (TID)', duration: '5–7 Days', instructions: 'Take 1 tablet every 8 hours after meals. Strictly avoid alcohol during therapy.' },
            { strength: 'Tablet 250 mg', freq: '1 Tab every 8 hrs (TID)', duration: '5–7 Days', instructions: 'Take 1 tablet every 8 hours after meals.' },
            { strength: 'Syrup / Suspension 200 mg/5ml', freq: '5 ml every 8 hrs (TID)', duration: '5 Days', instructions: 'Shake well. Give 5 ml every 8 hours after meals.' },
            { strength: 'Syrup / Suspension 125 mg/5ml', freq: '5 ml every 8 hrs (TID)', duration: '5 Days', instructions: 'Shake well. Give 5 ml every 8 hours after meals.' }
          ]
        },
        {
          name: 'Clindamycin (Dalacin C — Penicillin Allergy)',
          doses: [
            { strength: 'Capsule 300 mg', freq: '1 Cap every 8 hrs (TID)', duration: '5–7 Days', instructions: 'Take 1 capsule every 8 hours with a full glass of water. Stop and report if severe diarrhea occurs.' },
            { strength: 'Capsule 150 mg', freq: '1 Cap every 6 hrs (QID)', duration: '5–7 Days', instructions: 'Take 1 capsule every 6 hours with a full glass of water.' }
          ]
        },
        {
          name: 'Azithromycin (Zithromax)',
          doses: [
            { strength: 'Tablet 500 mg', freq: '1 Tab once daily (OD)', duration: '3 Days', instructions: 'Take 1 tablet once daily at the same time each day for 3 consecutive days.' },
            { strength: 'Tablet 250 mg', freq: '2 Tabs Day 1, then 1 Tab OD', duration: '5 Days', instructions: 'Take 500 mg on Day 1, then 250 mg once daily on Days 2–5.' },
            { strength: 'Syrup / Suspension 200 mg/5ml', freq: '5 ml once daily (OD)', duration: '3 Days', instructions: 'Shake well. Give once daily for 3 days (10 mg/kg/day).' }
          ]
        },
        {
          name: 'Cephalexin (Keflex)',
          doses: [
            { strength: 'Capsule 500 mg', freq: '1 Cap every 6–8 hrs', duration: '5–7 Days', instructions: 'Take 1 capsule every 6 to 8 hours. Complete the full course.' },
            { strength: 'Syrup / Suspension 250 mg/5ml', freq: '5 ml every 8 hrs (TID)', duration: '5–7 Days', instructions: 'Shake well. Give 5 ml every 8 hours.' }
          ]
        },
        {
          name: 'Spiramycin + Metronidazole (Rodogyl)',
          doses: [
            { strength: 'Tablet (750,000 IU + 125 mg)', freq: '1–2 Tabs every 8 hrs (TID)', duration: '5–7 Days', instructions: 'Take with meals every 8 hours for acute odontogenic / periodontal infection.' }
          ]
        },
        {
          name: 'Doxycycline',
          doses: [
            { strength: 'Capsule 100 mg', freq: '1 Cap every 12 hrs (BID)', duration: '7 Days', instructions: 'Take with plenty of water and stay upright for 30 min. Contraindicated in pregnancy & children < 8 yrs.' }
          ]
        }
      ]
    },
    analgesics: {
      label: 'Analgesics & Anti-Inflammatory',
      badgeCls: 'bg-sky-100 text-sky-900 border-sky-300',
      legacyId: 'p2-med-analgesics',
      drugs: [
        {
          name: 'Ibuprofen (Brufen)',
          doses: [
            { strength: 'Tablet 600 mg', freq: '1 Tab every 8 hrs (TID)', duration: '3–5 Days', instructions: 'Take 1 tablet every 8 hours strictly after meals. Avoid in peptic ulcer, asthma, or renal impairment.' },
            { strength: 'Tablet 400 mg', freq: '1 Tab every 8 hrs (TID)', duration: '3–5 Days', instructions: 'Take 1 tablet every 8 hours after meals as needed for pain and swelling.' },
            { strength: 'Tablet 200 mg', freq: '1–2 Tabs every 6–8 hrs', duration: '3–5 Days', instructions: 'Take after meals for mild to moderate dental pain.' },
            { strength: 'Syrup / Suspension 100 mg/5ml', freq: '5 ml every 8 hrs (TID)', duration: '3–5 Days', instructions: 'Shake well. Give after meals (5–10 mg/kg/dose).' }
          ]
        },
        {
          name: 'Paracetamol (Panadol / Adol)',
          doses: [
            { strength: 'Tablet 1000 mg (1g)', freq: '1 Tab every 6–8 hrs (Max 4g/day)', duration: '3–5 Days', instructions: 'Safe first-line analgesic (preferred in pregnancy, gastric ulcer, and anticoagulant patients).' },
            { strength: 'Tablet 500 mg', freq: '1–2 Tabs every 6 hrs (PRN)', duration: '3–5 Days', instructions: 'Take 1–2 tablets every 6 hours when needed for pain. Do not exceed 8 tablets in 24 hours.' },
            { strength: 'Syrup 250 mg/5ml', freq: '5 ml every 6 hrs (PRN)', duration: '3–5 Days', instructions: 'Give 5 ml every 6 hours as needed for pain or fever (older children).' },
            { strength: 'Syrup 120 mg/5ml', freq: '5 ml every 6 hrs (PRN)', duration: '3–5 Days', instructions: 'Give 5 ml every 6 hours as needed (10–15 mg/kg/dose for young children).' }
          ]
        },
        {
          name: 'Diclofenac Potassium (Cataflam / Catafast)',
          doses: [
            { strength: 'Tablet 50 mg', freq: '1 Tab every 8–12 hrs', duration: '3–5 Days', instructions: 'Take strictly after meals for acute post-extraction pain and inflammation.' },
            { strength: 'Sachet Powder (Catafast) 50 mg', freq: '1 Sachet every 8–12 hrs', duration: '3–5 Days', instructions: 'Dissolve 1 sachet in half a glass of water and drink immediately after meals for rapid relief.' }
          ]
        },
        {
          name: 'Diclofenac Sodium (Voltaren)',
          doses: [
            { strength: 'Tablet 50 mg', freq: '1 Tab every 8–12 hrs', duration: '3–5 Days', instructions: 'Take after meals. Avoid in peptic ulcer or uncontrolled hypertension.' },
            { strength: 'Tablet 100 mg SR', freq: '1 Tab once daily (OD)', duration: '3–5 Days', instructions: 'Swallow whole after main meal; do not crush or chew.' }
          ]
        },
        {
          name: 'Mefenamic Acid (Ponstan)',
          doses: [
            { strength: 'Capsule 500 mg', freq: '1 Cap every 8 hrs (TID)', duration: '3–5 Days', instructions: 'Take after meals for moderate dental pain.' },
            { strength: 'Capsule 250 mg', freq: '1–2 Caps every 8 hrs', duration: '3–5 Days', instructions: 'Take after meals.' }
          ]
        },
        {
          name: 'Paracetamol + Ibuprofen (Combiflam / Maxigesic)',
          doses: [
            { strength: 'Tablet (500 mg + 400 mg)', freq: '1 Tab every 8 hrs (TID)', duration: '3–5 Days', instructions: 'Take after meals for synergistic moderate-to-severe post-surgical pain control.' }
          ]
        },
        {
          name: 'Ketoprofen (Profenid)',
          doses: [
            { strength: 'Tablet 100 mg', freq: '1 Tab every 12 hrs (BID)', duration: '3–5 Days', instructions: 'Take strictly after meals.' }
          ]
        },
        {
          name: 'Naproxen',
          doses: [
            { strength: 'Tablet 500 mg', freq: '1 Tab every 12 hrs (BID)', duration: '3–5 Days', instructions: 'Take after meals with a full glass of water.' }
          ]
        },
        {
          name: 'Celecoxib (Celebrex)',
          doses: [
            { strength: 'Capsule 200 mg', freq: '1 Cap once or twice daily', duration: '3–5 Days', instructions: 'COX-2 selective NSAID for patients with mild gastric sensitivity (avoid in severe CVD).' }
          ]
        }
      ]
    },
    mouthwash: {
      label: 'Mouthwash & Oral Gels',
      badgeCls: 'bg-teal-100 text-teal-900 border-teal-300',
      legacyId: 'p2-med-mouthwash',
      drugs: [
        {
          name: 'Chlorhexidine Gluconate (CHX)',
          doses: [
            { strength: 'Mouthwash 0.12%', freq: '15 ml twice daily (BID)', duration: '7–14 Days', instructions: 'Start 24 hrs AFTER extraction. Rinse gently for 30 sec, spit out (do NOT swallow). Wait 30 min after toothbrushing.' },
            { strength: 'Mouthwash 0.2%', freq: '10 ml twice daily (BID)', duration: '7 Days', instructions: 'Start 24 hrs AFTER extraction. Rinse gently for 30–60 sec, spit out. Do not rinse with water immediately after.' },
            { strength: 'Oral Gel 0.2%', freq: 'Apply locally twice daily', duration: '7 Days', instructions: 'Apply a thin layer to the affected gingival area after meals.' }
          ]
        },
        {
          name: 'Warm Normal Saline Rinse',
          doses: [
            { strength: 'Solution 0.9% (1/2 tsp salt in warm water)', freq: 'Rinse 3–4 times daily', duration: '5–7 Days', instructions: 'Start 24 hrs post-extraction. Gently bathe the socket after meals — do NOT spit forcefully.' }
          ]
        },
        {
          name: 'Povidone-Iodine Mouthwash (Betadine)',
          doses: [
            { strength: 'Mouthwash 1%', freq: '10–15 ml 2–3 times daily', duration: '5–7 Days', instructions: 'Gargle/rinse gently for 30 seconds then spit out. Avoid in thyroid disorders or iodine allergy.' }
          ]
        },
        {
          name: 'Benzydamine HCl (Tantum Verde)',
          doses: [
            { strength: 'Mouthwash 0.15%', freq: '15 ml every 3–4 hrs (PRN)', duration: '5–7 Days', instructions: 'Rinse for 30 seconds then spit out to relieve painful ulcers or mucosal inflammation.' },
            { strength: 'Oral Spray 0.15%', freq: '2–4 sprays locally (PRN)', duration: '5–7 Days', instructions: 'Spray directly on painful ulcer or surgical site 15 min before meals.' }
          ]
        },
        {
          name: 'Miconazole Oral Gel (Daktarin)',
          doses: [
            { strength: 'Oral Gel 2%', freq: 'Apply 4 times daily (QID)', duration: '14 Days', instructions: 'Apply after meals and retain in mouth as long as possible. Continue 48 hrs after lesion clears.' }
          ]
        }
      ]
    },
    antiedema: {
      label: 'Anti-Edema / Corticosteroids',
      badgeCls: 'bg-amber-100 text-amber-900 border-amber-300',
      legacyId: null,
      drugs: [
        {
          name: 'Dexamethasone',
          doses: [
            { strength: 'Tablet 4 mg', freq: '1 Tab every 12 hrs (BID)', duration: '2–3 Days', instructions: 'Take after meals to minimize post-surgical facial edema (surgical extraction / impacted 3rd molar).' },
            { strength: 'Tablet 0.5 mg', freq: '2 Tabs every 12 hrs', duration: '2–3 Days', instructions: 'Take after meals for mild post-operative swelling.' }
          ]
        },
        {
          name: 'Alphintern (Chymotrypsin + Trypsin)',
          doses: [
            { strength: 'Tablet (Anti-Edema)', freq: '1–2 Tabs 3 times daily (TID)', duration: '5 Days', instructions: 'Swallow whole 1 hour BEFORE meals to reduce post-operative swelling and hematoma.' }
          ]
        }
      ]
    },
    hemostatics: {
      label: 'Hemostatics & Post-Op Care',
      badgeCls: 'bg-rose-100 text-rose-900 border-rose-300',
      legacyId: 'p2-med-gauze',
      drugs: [
        {
          name: 'Hemostatic Gauze & Strict Post-Op Protocol',
          doses: [
            { strength: 'Sterile Gauze Pack + 24h Protocol', freq: 'Bite firmly 45–60 min', duration: '24–48 Hours', instructions: 'Bite firmly on gauze for 45–60 min. No spitting, no rinsing, no straw, no smoking; soft cold diet for 24 hrs.' }
          ]
        },
        {
          name: 'Tranexamic Acid (Cyklokapron)',
          doses: [
            { strength: 'Ampoule 500 mg/5ml (Topical Gauze / Rinse)', freq: 'Bite 30 min / Gentle Rinse QID', duration: '2–3 Days', instructions: 'Topical antifibrinolytic for persistent post-extraction oozing (ideal for anticoagulated patients).' },
            { strength: 'Tablet 500 mg', freq: '1 Tab every 8 hrs (TID)', duration: '3 Days', instructions: 'Oral antifibrinolytic for hemostasis (avoid in history of DVT/thromboembolism).' }
          ]
        }
      ]
    }
  };

  function esc(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getContextMeta() {
    let collegeName = 'College of Dentistry — Oral & Maxillofacial Surgery Clinic';
    let studentName = '';
    try {
      const sessRaw = sessionStorage.getItem('cosmo_dental_college_session') || localStorage.getItem('cosmo_dental_college_session');
      const sess = sessRaw ? JSON.parse(sessRaw) : null;
      if (sess) {
        if (sess.name) studentName = sess.name;
        const dbRaw = localStorage.getItem('cosmo_dental_college_erp_v3');
        const db = dbRaw ? JSON.parse(dbRaw) : null;
        const col = db && Array.isArray(db.colleges) ? db.colleges.find((c) => c.id === sess.collegeId) : null;
        if (col && col.name) collegeName = col.name;
        else if (sess.collegeName) collegeName = sess.collegeName;
      }
    } catch {}

    const patientName =
      document.getElementById('aq-pt-name')?.value?.trim() ||
      document.getElementById('p2-pt-name')?.value?.trim() ||
      document.getElementById('patient-name')?.value?.trim() ||
      'Patient Name';
    const patientAge =
      document.getElementById('aq-pt-age')?.value?.trim() ||
      document.getElementById('patient-age')?.value?.trim() ||
      '—';
    const patientSex =
      document.getElementById('aq-pt-sex')?.value?.trim() ||
      document.getElementById('patient-gender')?.value?.trim() ||
      '—';
    const dateStr =
      document.getElementById('aq-pt-date')?.value?.trim() ||
      new Date().toLocaleDateString('en-GB');
    const diagnosis =
      document.getElementById('p2-diag-text')?.value?.trim() ||
      document.getElementById('p2-diag-select')?.value?.trim() ||
      '—';
    const caseId =
      document.getElementById('sheet-case-id')?.textContent?.trim() ||
      document.querySelector('[data-case-id]')?.textContent?.trim() ||
      'Rx-' + Date.now().toString().slice(-5);

    return { collegeName, studentName, patientName, patientAge, patientSex, dateStr, diagnosis, caseId };
  }

  function printPrescriptionSlip(items, customMeta) {
    if (!Array.isArray(items) || items.length === 0) {
      alert('Please add at least one medication to the prescription before printing.');
      return;
    }
    const meta = Object.assign(getContextMeta(), customMeta || {});
    const printWin = window.open('', '_blank', 'width=820,height=920');
    const rowsHtml = items.map((it, idx) => `
      <tr>
        <td style="padding:10px 8px;border-bottom:1px solid #cbd5e1;font-weight:800;color:#0f766e;vertical-align:top;width:28px;">${idx + 1}.</td>
        <td style="padding:10px 8px;border-bottom:1px solid #cbd5e1;vertical-align:top;">
          <div style="font-size:14px;font-weight:800;color:#0f172a;">${esc(it.drug)} <span style="font-weight:700;color:#0284c7;">— ${esc(it.strength)}</span></div>
          <div style="font-size:11px;color:#475569;margin-top:3px;"><strong>Category:</strong> ${esc(it.categoryLabel)} &nbsp;|&nbsp; <strong>Regimen:</strong> ${esc(it.freq)} &nbsp;|&nbsp; <strong>Duration:</strong> ${esc(it.duration)}</div>
          <div style="font-size:12px;color:#0f172a;margin-top:5px;background:#f0fdfa;border-left:3px solid #0d9488;padding:5px 8px;border-radius:4px;">
            <strong>Sig / Instructions:</strong> ${esc(it.instructions)}
          </div>
        </td>
      </tr>
    `).join('');

    const html = `<!DOCTYPE html>
<html lang="en" dir="ltr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Dental Prescription (Rx) — ${esc(meta.patientName)}</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; padding: 18px; font-family: 'Segoe UI', Inter, Arial, sans-serif; background: #f0f9ff; color: #0f172a; }
    .rx-sheet { max-width: 720px; margin: 0 auto; background: #ffffff; border: 2px solid #0d9488; border-radius: 16px; overflow: hidden; box-shadow: 0 12px 30px rgba(2,132,199,0.14); }
    .rx-header { background: linear-gradient(90deg, #059669 0%, #0d9488 50%, #0284c7 100%); color: #ffffff; padding: 16px 22px; display: flex; align-items: center; justify-content: space-between; gap: 12px; }
    .rx-patient { display: grid; grid-template-columns: repeat(2, 1fr); gap: 8px 16px; padding: 14px 22px; background: #f8fafc; border-bottom: 1.5px solid #cbd5e1; font-size: 12.5px; }
    .rx-body { padding: 18px 22px; }
    .rx-symbol { font-size: 34px; font-weight: 900; color: #059669; line-height: 1; margin-bottom: 8px; font-family: Georgia, serif; }
    table { width: 100%; border-collapse: collapse; }
    .rx-footer { padding: 16px 22px; border-top: 1.5px dashed #94a3b8; display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; font-size: 12px; background: #f8fafc; }
    .print-bar { max-width: 720px; margin: 0 auto 12px auto; display: flex; justify-content: flex-end; gap: 10px; }
    .btn { padding: 10px 18px; border-radius: 10px; border: none; font-weight: 800; font-size: 13px; cursor: pointer; }
    .btn-primary { background: linear-gradient(90deg, #059669, #0284c7); color: #fff; }
    .btn-close { background: #e2e8f0; color: #334155; }
    @media print {
      body { background: #fff; padding: 0; }
      .print-bar { display: none !important; }
      .rx-sheet { border: 1.5px solid #0d9488; box-shadow: none; border-radius: 8px; }
      .rx-header { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    }
  </style>
</head>
<body>
  <div class="print-bar">
    <button class="btn btn-close" onclick="window.close()">Close</button>
    <button class="btn btn-primary" onclick="window.print()">🖨️ Print Prescription / Save PDF</button>
  </div>
  <div class="rx-sheet">
    <div class="rx-header">
      <div>
        <div style="font-size:17px;font-weight:900;letter-spacing:0.02em;">${esc(meta.collegeName)}</div>
        <div style="font-size:11.5px;opacity:0.92;margin-top:2px;">Official Dental Clinical Prescription • Oral &amp; Maxillofacial Surgery</div>
      </div>
      <div style="text-align:right;font-size:11px;font-weight:700;">
        <div>Rx Ref: ${esc(meta.caseId)}</div>
        <div>Date: ${esc(meta.dateStr)}</div>
      </div>
    </div>

    <div class="rx-patient">
      <div><strong>Patient Name:</strong> ${esc(meta.patientName)}</div>
      <div><strong>Age / Sex:</strong> ${esc(meta.patientAge)} yrs / ${esc(meta.patientSex)}</div>
      <div style="grid-column:span 2;"><strong>Clinical Diagnosis:</strong> ${esc(meta.diagnosis)}</div>
    </div>

    <div class="rx-body">
      <div class="rx-symbol">&#8478;</div>
      <table><tbody>${rowsHtml}</tbody></table>
    </div>

    <div class="rx-footer">
      <div>
        <div style="font-weight:800;color:#0f172a;">Treating Student: ${esc(meta.studentName || 'Dental Intern / Student')}</div>
        <div style="font-size:11px;color:#64748b;margin-top:2px;">Generated via Halat Clinical System (halat.com)</div>
      </div>
      <div style="text-align:center;min-width:190px;">
        <div style="border-bottom:1.5px solid #334155;height:26px;margin-bottom:4px;"></div>
        <div style="font-weight:800;color:#0f172a;">Supervisor Signature &amp; Stamp</div>
      </div>
    </div>
  </div>
</body>
</html>`;

    if (printWin) {
      printWin.document.open();
      printWin.document.write(html);
      printWin.document.close();
      setTimeout(() => { try { printWin.focus(); } catch {} }, 250);
    } else {
      // Fallback inline modal if popup blocked (e.g., strict mobile WebView)
      let overlay = document.getElementById('emt-rx-print-overlay');
      if (!overlay) {
        overlay = document.createElement('div');
        overlay.id = 'emt-rx-print-overlay';
        overlay.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(15,23,42,0.75);display:flex;align-items:center;justify-content:center;padding:12px;overflow:auto;';
        document.body.appendChild(overlay);
      }
      overlay.innerHTML = `<div style="width:100%;max-width:760px;background:#fff;border-radius:16px;overflow:hidden;max-height:92vh;display:flex;flex-direction:column;">
        <div style="padding:10px 14px;background:#0f766e;color:#fff;display:flex;justify-content:space-between;align-items:center;">
          <strong>Official Dental Prescription (Rx)</strong>
          <div style="display:flex;gap:8px;">
            <button type="button" onclick="window.print()" style="padding:6px 12px;border-radius:8px;border:none;background:#fff;color:#0f766e;font-weight:800;cursor:pointer;">🖨️ Print</button>
            <button type="button" onclick="document.getElementById('emt-rx-print-overlay').remove()" style="padding:6px 10px;border-radius:8px;border:none;background:#334155;color:#fff;font-weight:800;cursor:pointer;">✕</button>
          </div>
        </div>
        <iframe style="width:100%;height:72vh;border:none;" srcdoc="${esc(html)}"></iframe>
      </div>`;
    }
  }

  function mount(containerId, options = {}) {
    const root = document.getElementById(containerId);
    if (!root) return null;

    let selectedCat = 'antibiotics';
    let selectedDrugIdx = 0;
    let selectedDoseIdx = 0;

    // Default starter Rx (post-op analgesic + mouthwash + hemostatic gauze) or empty
    let rxList = Array.isArray(options.initialItems) ? [...options.initialItems] : [
      {
        categoryKey: 'analgesics',
        categoryLabel: FORMULARY.analgesics.label,
        badgeCls: FORMULARY.analgesics.badgeCls,
        drug: 'Ibuprofen (Brufen)',
        strength: 'Tablet 400 mg',
        freq: '1 Tab every 8 hrs (TID)',
        duration: '3–5 Days',
        instructions: 'Take 1 tablet every 8 hours after meals as needed for pain and swelling.'
      },
      {
        categoryKey: 'mouthwash',
        categoryLabel: FORMULARY.mouthwash.label,
        badgeCls: FORMULARY.mouthwash.badgeCls,
        drug: 'Chlorhexidine Gluconate (CHX)',
        strength: 'Mouthwash 0.12%',
        freq: '15 ml twice daily (BID)',
        duration: '7–14 Days',
        instructions: 'Start 24 hrs AFTER extraction. Rinse gently for 30 sec, spit out (do NOT swallow). Wait 30 min after toothbrushing.'
      }
    ];

    function syncHiddenInputs() {
      const jsonEl = document.getElementById('p2-prescription-json');
      if (jsonEl) jsonEl.value = JSON.stringify(rxList);

      const hasCat = (k) => rxList.some((x) => x.categoryKey === k);
      const map = [
        ['p2-med-analgesics', 'analgesics'],
        ['p2-med-antibiotics', 'antibiotics'],
        ['p2-med-mouthwash', 'mouthwash'],
        ['p2-med-gauze', 'hemostatics']
      ];
      map.forEach(([id, key]) => {
        const el = document.getElementById(id);
        if (el) el.checked = hasCat(key);
      });
    }

    function currentDoseObj() {
      const cat = FORMULARY[selectedCat];
      const drug = cat.drugs[selectedDrugIdx] || cat.drugs[0];
      const dose = drug.doses[selectedDoseIdx] || drug.doses[0];
      return { cat, drug, dose };
    }

    function render() {
      const { cat, drug, dose } = currentDoseObj();
      const meta = getContextMeta();

      root.innerHTML = `
        <div class="space-y-2.5 font-latin text-left" dir="ltr">
          <!-- Hidden legacy checkboxes & JSON storage for 100% DB compatibility -->
          <input type="hidden" id="p2-prescription-json" value="${esc(JSON.stringify(rxList))}">
          <div class="hidden">
            <input type="checkbox" id="p2-med-analgesics">
            <input type="checkbox" id="p2-med-antibiotics">
            <input type="checkbox" id="p2-med-mouthwash">
            <input type="checkbox" id="p2-med-gauze">
          </div>

          <!-- Cascading Medication Selector Row (Hidden in full-sheet print, visible on screen) -->
          <div class="no-print bg-slate-50 border border-teal-200 rounded-xl p-2.5 space-y-2">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <span class="text-[11px] font-extrabold text-teal-900">💊 Smart Dental Prescription Builder (Select Category → Drug → Dose/Form → Add to Rx)</span>
              <div class="flex flex-wrap gap-1">
                ${Object.entries(FORMULARY).map(([key, c]) => `
                  <button type="button" class="rx-cat-pill px-2 py-0.5 rounded-full text-[10px] font-extrabold border transition ${selectedCat === key ? 'bg-teal-700 text-white border-teal-800 shadow-xs' : 'bg-white text-slate-700 border-slate-300 hover:border-teal-500'}" data-cat="${key}">${c.label}</button>
                `).join('')}
              </div>
            </div>

            <!-- 3-Column Cascading Dropdowns -->
            <div class="grid grid-cols-1 md:grid-cols-3 gap-2">
              <div>
                <label class="block text-[10px] font-extrabold text-slate-600 mb-0.5">1. Category:</label>
                <select class="rx-sel-cat select-clean text-xs w-full">
                  ${Object.entries(FORMULARY).map(([key, c]) => `<option value="${key}" ${selectedCat === key ? 'selected' : ''}>${c.label}</option>`).join('')}
                </select>
              </div>
              <div>
                <label class="block text-[10px] font-extrabold text-slate-600 mb-0.5">2. Medication (${cat.label}):</label>
                <select class="rx-sel-drug select-clean text-xs w-full">
                  ${cat.drugs.map((d, i) => `<option value="${i}" ${selectedDrugIdx === i ? 'selected' : ''}>${esc(d.name)}</option>`).join('')}
                </select>
              </div>
              <div>
                <label class="block text-[10px] font-extrabold text-slate-600 mb-0.5">3. Dose / Form (mg, g, Syrup, Rinse):</label>
                <select class="rx-sel-dose select-clean text-xs w-full">
                  ${drug.doses.map((ds, i) => `<option value="${i}" ${selectedDoseIdx === i ? 'selected' : ''}>${esc(ds.strength)}</option>`).join('')}
                </select>
              </div>
            </div>

            <!-- Auto-filled Regimen & Instructions (Editable) -->
            <div class="grid grid-cols-1 md:grid-cols-12 gap-2 items-end">
              <div class="md:col-span-3">
                <label class="block text-[10px] font-extrabold text-slate-600 mb-0.5">Frequency:</label>
                <input type="text" class="rx-inp-freq input-clean text-xs w-full" value="${esc(dose.freq)}">
              </div>
              <div class="md:col-span-2">
                <label class="block text-[10px] font-extrabold text-slate-600 mb-0.5">Duration:</label>
                <input type="text" class="rx-inp-dur input-clean text-xs w-full" value="${esc(dose.duration)}">
              </div>
              <div class="md:col-span-5">
                <label class="block text-[10px] font-extrabold text-slate-600 mb-0.5">Usage Instructions (Sig):</label>
                <input type="text" class="rx-inp-inst input-clean text-xs w-full" value="${esc(dose.instructions)}">
              </div>
              <div class="md:col-span-2">
                <button type="button" class="rx-add-btn w-full py-2 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs shadow-xs cursor-pointer transition">+ Add to Rx</button>
              </div>
            </div>
          </div>

          <!-- Live Official Prescription (Rx) Card -->
          <div class="bg-white border-2 border-teal-600/40 rounded-xl overflow-hidden shadow-xs">
            <div class="px-3 py-2 bg-gradient-to-r from-emerald-600 via-teal-600 to-sky-600 text-white flex flex-wrap items-center justify-between gap-2">
              <div class="flex items-center gap-2">
                <span class="text-lg font-serif font-black leading-none">&#8478;</span>
                <div>
                  <div class="text-[11px] font-extrabold leading-tight">${esc(meta.collegeName)} — Patient Prescription</div>
                  <div class="text-[10px] text-white/90">Patient: <strong>${esc(meta.patientName)}</strong> &nbsp;|&nbsp; Date: ${esc(meta.dateStr)}</div>
                </div>
              </div>
              <button type="button" class="rx-print-btn no-print inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white text-teal-800 hover:bg-emerald-50 font-extrabold text-[11px] shadow-xs cursor-pointer transition">
                <span>🖨️</span>
                <span>Print Prescription (Rx)</span>
              </button>
            </div>

            <div class="p-2.5 space-y-1.5">
              ${rxList.length === 0
                ? `<div class="text-center py-3 text-[11px] text-slate-400 italic">No medications prescribed yet. Select a category, drug, and dose above then click "+ Add to Rx".</div>`
                : rxList.map((it, idx) => `
                    <div class="flex items-start justify-between gap-2 p-2 rounded-lg bg-slate-50 border border-slate-200">
                      <div class="min-w-0 flex-1 space-y-0.5">
                        <div class="flex flex-wrap items-center gap-1.5">
                          <span class="text-xs font-black text-teal-800">${idx + 1}.</span>
                          <span class="text-xs font-extrabold text-slate-900">${esc(it.drug)}</span>
                          <span class="px-1.5 py-0.5 rounded bg-sky-50 border border-sky-200 text-sky-900 text-[10px] font-extrabold">${esc(it.strength)}</span>
                          <span class="px-1.5 py-0.5 rounded-full border text-[9px] font-extrabold ${it.badgeCls || 'bg-slate-100 text-slate-700 border-slate-300'}">${esc(it.categoryLabel)}</span>
                        </div>
                        <div class="text-[10px] font-bold text-slate-600">
                          ⏱️ ${esc(it.freq)} &nbsp;•&nbsp; 📅 ${esc(it.duration)}
                        </div>
                        <div class="text-[10.5px] text-slate-800 bg-white px-2 py-1 rounded border-l-2 border-teal-500">
                          <strong>Sig:</strong> ${esc(it.instructions)}
                        </div>
                      </div>
                      <button type="button" class="rx-del-btn no-print shrink-0 w-6 h-6 rounded-md bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-extrabold cursor-pointer" data-idx="${idx}" title="Remove medication">✕</button>
                    </div>
                  `).join('')
              }
            </div>
          </div>
        </div>
      `;

      syncHiddenInputs();

      // Bind events
      root.querySelectorAll('.rx-cat-pill').forEach((btn) => {
        btn.addEventListener('click', () => {
          selectedCat = btn.dataset.cat;
          selectedDrugIdx = 0;
          selectedDoseIdx = 0;
          render();
        });
      });

      const selCat = root.querySelector('.rx-sel-cat');
      const selDrug = root.querySelector('.rx-sel-drug');
      const selDose = root.querySelector('.rx-sel-dose');

      if (selCat) selCat.addEventListener('change', (e) => {
        selectedCat = e.target.value;
        selectedDrugIdx = 0;
        selectedDoseIdx = 0;
        render();
      });
      if (selDrug) selDrug.addEventListener('change', (e) => {
        selectedDrugIdx = parseInt(e.target.value, 10) || 0;
        selectedDoseIdx = 0;
        render();
      });
      if (selDose) selDose.addEventListener('change', (e) => {
        selectedDoseIdx = parseInt(e.target.value, 10) || 0;
        render();
      });

      const addBtn = root.querySelector('.rx-add-btn');
      if (addBtn) addBtn.addEventListener('click', () => {
        const { cat: c, drug: d, dose: ds } = currentDoseObj();
        const freq = root.querySelector('.rx-inp-freq')?.value?.trim() || ds.freq;
        const duration = root.querySelector('.rx-inp-dur')?.value?.trim() || ds.duration;
        const instructions = root.querySelector('.rx-inp-inst')?.value?.trim() || ds.instructions;

        rxList.push({
          categoryKey: selectedCat,
          categoryLabel: c.label,
          badgeCls: c.badgeCls,
          drug: d.name,
          strength: ds.strength,
          freq,
          duration,
          instructions
        });
        render();
      });

      root.querySelectorAll('.rx-del-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const i = parseInt(btn.dataset.idx, 10);
          if (!Number.isNaN(i)) {
            rxList.splice(i, 1);
            render();
          }
        });
      });

      const printBtn = root.querySelector('.rx-print-btn');
      if (printBtn) printBtn.addEventListener('click', () => {
        printPrescriptionSlip(rxList);
      });
    }

    render();

    return {
      getItems: () => [...rxList],
      setItems: (items) => {
        rxList = Array.isArray(items) ? [...items] : [];
        render();
      },
      print: () => printPrescriptionSlip(rxList)
    };
  }

  window.EmtihanatiRxEngine = {
    FORMULARY,
    mount,
    printPrescriptionSlip,
    getCurrentPrescription: () => {
      try {
        const raw = document.getElementById('p2-prescription-json')?.value || '[]';
        const parsed = JSON.parse(raw);
        return Array.isArray(parsed) ? parsed : [];
      } catch {
        return [];
      }
    }
  };
})();
