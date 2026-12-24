/**
 * Smart Dental Clinical Diagnosis Engine (Oral & Maxillofacial Surgery / AAE Classification)
 * - 42 textbook-accurate dental diagnoses across 7 clinical categories
 * - Multi-select Differential Diagnosis checkbox picker with search + custom entry + Done ✓ mode
 * - Full categorized Definitive Diagnosis selector + free-text refinement
 * - Real-time Clinical Decision Support that analyzes Tooth Condition, Inspection, Percussion,
 *   Palpation, Mobility, Pulp Vitality, Radiographic Findings, and Pain Status to suggest
 *   both Definitive and Multiple Differential Diagnoses with 1-click Apply.
 */
(function () {
  'use strict';

  const DIAGNOSIS_GROUPS = [
    {
      group: 'Pulpal Diseases (AAE Classification)',
      items: [
        'Reversible Pulpitis',
        'Acute Irreversible Pulpitis (Symptomatic Irreversible Pulpitis)',
        'Chronic Irreversible Pulpitis (Asymptomatic Irreversible Pulpitis)',
        'Chronic Hyperplastic Pulpitis (Pulp Polyp)',
        'Pulp Necrosis (Complete / Partial)',
        'Internal Root Resorption',
        'Previously Treated Tooth (Failed RCT / Recurrent Caries)'
      ]
    },
    {
      group: 'Periapical & Odontogenic Infections',
      items: [
        'Acute Apical Periodontitis (Symptomatic Apical Periodontitis)',
        'Chronic Apical Periodontitis (Asymptomatic Apical Periodontitis)',
        'Acute Dentoalveolar / Apical Abscess',
        'Chronic Apical Abscess (with Sinus Tract / Fistula)',
        'Phoenix Abscess (Acute Exacerbation of Chronic Apical Periodontitis)',
        'Periapical Granuloma',
        'Radicular Cyst (Periapical Cyst)',
        'Residual Cyst',
        'Condensing Osteitis (Focal Sclerosing Osteomyelitis)',
        'Odontogenic Cellulitis / Fascial Space Infection',
        'Alveolar Osteitis (Dry Socket)'
      ]
    },
    {
      group: 'Retained Root & Non-Restorable Tooth',
      items: [
        'Asymptomatic Retained Root (Non-Restorable / Elective Extraction)',
        'Retained Root with Chronic Apical Periodontitis',
        'Retained Root with Acute Dentoalveolar Abscess',
        'Retained Root with Periapical Granuloma / Radicular Cyst',
        'Retained Root with Chronic Sinus Tract (Fistula)',
        'Subgingival / Fractured Retained Root (Grossly Carious, Unrestorable)',
        'Over-Retained Deciduous (Primary) Tooth / Retained Primary Root'
      ]
    },
    {
      group: 'Periodontal & Endo-Perio Conditions',
      items: [
        'Chronic Periodontitis (Stage III–IV / Hopeless Tooth)',
        'Severe Periodontal Breakdown with Grade III Mobility',
        'Periodontal Abscess',
        'Combined Endo-Perio Lesion',
        'Acute Necrotizing Ulcerative Periodontitis (ANUP)'
      ]
    },
    {
      group: 'Impacted Teeth & Pericoronitis',
      items: [
        'Acute Pericoronitis of Impacted 3rd Molar',
        'Chronic / Recurrent Pericoronitis of Impacted 3rd Molar',
        'Impacted 3rd Molar (Mesioangular / Vertical / Horizontal / Distoangular)',
        'Impacted Canine / Supernumerary Tooth (Mesiodens)',
        'Dentigerous Cyst Associated with Impacted Tooth'
      ]
    },
    {
      group: 'Trauma, Fractures & Cracks',
      items: [
        'Unrestorable Crown-Root Fracture',
        'Vertical Root Fracture',
        'Cracked Tooth Syndrome',
        'Traumatic Luxation / Intrusion (Non-Salvageable)'
      ]
    },
    {
      group: 'Elective, Prosthetic & Orthodontic Indications',
      items: [
        'Elective Extraction for Prosthetic Clearance (Pre-Denture)',
        'Orthodontic Extraction (Arch Crowding / Serial Extraction)',
        'Malposed / Supra-Erupted Non-Functional Tooth',
        'Pre-Radiotherapy / Surgical Clearance Extraction'
      ]
    }
  ];

  const ALL_DIAGNOSES = DIAGNOSIS_GROUPS.flatMap((g) => g.items);

  function readClinicalFindings() {
    const val = (id) => (document.getElementById(id)?.value || '').toLowerCase();
    const cond = val('p2-tooth-condition');
    const insp = val('p2-inspection');
    const ttp = val('p2-ttp');
    const palp = val('p2-palpation');
    const mob = val('p2-mobility');
    const vit = val('p2-vitality');
    const rad = val('p2-rad-findings');
    const painStatus = val('complete-pain-status') || val('aq-pain-status') || val('page1-pain-status') || 'pain';
    return { cond, insp, ttp, palp, mob, vit, rad, noPain: painStatus === 'no-pain' };
  }

  function computeSmartSuggestion() {
    const f = readClinicalFindings();
    const isNonVital = f.vit.includes('non-vital') || f.vit.includes('necrotic') || f.vit.includes('no response');
    const isVital = f.vit.includes('vital') && !isNonVital || f.vit.includes('hypersensitive') || f.vit.includes('responded');
    const isVertTtp = f.ttp.includes('vertical') || f.ttp.includes('both');
    const isHorizTtp = f.ttp.includes('horizontal') || f.ttp.includes('both');
    const hasRadiolucency = f.rad.includes('radiolucency');
    const hasFluctuant = f.palp.includes('fluctuant');
    const hasBonyExp = f.palp.includes('bony expansion');
    const isTenderPalp = f.palp.includes('tender') && !f.palp.includes('non-tender');
    const highMob = f.mob.includes('grade ii') || f.mob.includes('grade iii');

    // 1. Impacted Tooth / Pericoronitis
    if (f.cond.includes('impacted') || f.insp.includes('pericoronitis') || f.insp.includes('operculum')) {
      return {
        definitive: f.noPain
          ? 'Impacted 3rd Molar (Mesioangular / Vertical / Horizontal / Distoangular)'
          : 'Acute Pericoronitis of Impacted 3rd Molar',
        differentials: [
          'Acute Pericoronitis of Impacted 3rd Molar',
          'Chronic / Recurrent Pericoronitis of Impacted 3rd Molar',
          'Impacted 3rd Molar (Mesioangular / Vertical / Horizontal / Distoangular)',
          'Dentigerous Cyst Associated with Impacted Tooth'
        ],
        rationale: 'Based on: Impacted tooth / inflamed operculum findings'
      };
    }

    // 2. Retained Root — stratified by acute swelling, bony expansion/cyst, chronic lesion, or asymptomatic
    if (f.cond.includes('retained root')) {
      if (hasFluctuant || (isVertTtp && isTenderPalp && !f.noPain)) {
        return {
          definitive: 'Retained Root with Acute Dentoalveolar Abscess',
          differentials: [
            'Retained Root with Acute Dentoalveolar Abscess',
            'Phoenix Abscess (Acute Exacerbation of Chronic Apical Periodontitis)',
            'Retained Root with Chronic Apical Periodontitis',
            'Radicular Cyst (Periapical Cyst)'
          ],
          rationale: 'Based on: Retained Root + Acute tenderness / swelling + Vertical TTP (+)'
        };
      }
      if (hasBonyExp && hasRadiolucency) {
        return {
          definitive: 'Retained Root with Periapical Granuloma / Radicular Cyst',
          differentials: [
            'Retained Root with Periapical Granuloma / Radicular Cyst',
            'Radicular Cyst (Periapical Cyst)',
            'Periapical Granuloma',
            'Retained Root with Chronic Apical Periodontitis',
            'Residual Cyst'
          ],
          rationale: 'Based on: Retained Root + Bony Expansion + Periapical Radiolucency'
        };
      }
      if (hasRadiolucency || isVertTtp) {
        return {
          definitive: 'Retained Root with Chronic Apical Periodontitis',
          differentials: [
            'Retained Root with Chronic Apical Periodontitis',
            'Retained Root with Periapical Granuloma / Radicular Cyst',
            'Retained Root with Chronic Sinus Tract (Fistula)',
            'Subgingival / Fractured Retained Root (Grossly Carious, Unrestorable)'
          ],
          rationale: 'Based on: Retained Root + Periapical Radiolucency / Vertical TTP'
        };
      }
      return {
        definitive: 'Asymptomatic Retained Root (Non-Restorable / Elective Extraction)',
        differentials: [
          'Asymptomatic Retained Root (Non-Restorable / Elective Extraction)',
          'Retained Root with Chronic Apical Periodontitis',
          'Subgingival / Fractured Retained Root (Grossly Carious, Unrestorable)'
        ],
        rationale: 'Based on: Retained Root with no acute periapical signs / asymptomatic'
      };
    }

    // 3. Crown Fracture
    if (f.insp.includes('fracture')) {
      return {
        definitive: 'Unrestorable Crown-Root Fracture',
        differentials: [
          'Unrestorable Crown-Root Fracture',
          'Vertical Root Fracture',
          'Cracked Tooth Syndrome',
          'Acute Irreversible Pulpitis (Symptomatic Irreversible Pulpitis)'
        ],
        rationale: 'Based on: Crown fracture observed on clinical inspection'
      };
    }

    // 4. Severe Mobility / Periodontal Breakdown
    if (highMob && (isHorizTtp || !hasRadiolucency)) {
      return {
        definitive: f.mob.includes('grade iii')
          ? 'Severe Periodontal Breakdown with Grade III Mobility'
          : 'Chronic Periodontitis (Stage III–IV / Hopeless Tooth)',
        differentials: [
          'Severe Periodontal Breakdown with Grade III Mobility',
          'Chronic Periodontitis (Stage III–IV / Hopeless Tooth)',
          'Periodontal Abscess',
          'Combined Endo-Perio Lesion'
        ],
        rationale: 'Based on: Grade II–III Mobility + Horizontal periodontal involvement'
      };
    }

    // 5. Vital Tooth with Caries -> Pulpitis Spectrum
    if (isVital) {
      if (f.noPain) {
        return {
          definitive: 'Chronic Irreversible Pulpitis (Asymptomatic Irreversible Pulpitis)',
          differentials: [
            'Chronic Irreversible Pulpitis (Asymptomatic Irreversible Pulpitis)',
            'Reversible Pulpitis',
            'Chronic Hyperplastic Pulpitis (Pulp Polyp)',
            'Elective Extraction for Prosthetic Clearance (Pre-Denture)'
          ],
          rationale: 'Based on: Vital pulp + Caries/restoration + No acute pain'
        };
      }
      if (f.vit.includes('hypersensitive') || isVertTtp) {
        return {
          definitive: 'Acute Irreversible Pulpitis (Symptomatic Irreversible Pulpitis)',
          differentials: [
            'Acute Irreversible Pulpitis (Symptomatic Irreversible Pulpitis)',
            'Reversible Pulpitis',
            'Acute Apical Periodontitis (Symptomatic Apical Periodontitis)',
            'Cracked Tooth Syndrome'
          ],
          rationale: 'Based on: Vital / Hypersensitive pulp + Active pain + Caries'
        };
      }
      return {
        definitive: 'Reversible Pulpitis',
        differentials: [
          'Reversible Pulpitis',
          'Acute Irreversible Pulpitis (Symptomatic Irreversible Pulpitis)',
          'Chronic Irreversible Pulpitis (Asymptomatic Irreversible Pulpitis)',
          'Cracked Tooth Syndrome'
        ],
        rationale: 'Based on: Vital pulp + Negative percussion + No apical radiolucency'
      };
    }

    // 6. Non-Vital / Necrotic Tooth -> Apical / Abscess / Granuloma / Cyst Spectrum
    if (hasFluctuant) {
      return {
        definitive: hasRadiolucency
          ? 'Phoenix Abscess (Acute Exacerbation of Chronic Apical Periodontitis)'
          : 'Acute Dentoalveolar / Apical Abscess',
        differentials: [
          'Acute Dentoalveolar / Apical Abscess',
          'Phoenix Abscess (Acute Exacerbation of Chronic Apical Periodontitis)',
          'Odontogenic Cellulitis / Fascial Space Infection',
          'Periodontal Abscess'
        ],
        rationale: 'Based on: Non-vital pulp + Fluctuant swelling'
      };
    }

    if (hasBonyExp && hasRadiolucency) {
      return {
        definitive: 'Radicular Cyst (Periapical Cyst)',
        differentials: [
          'Radicular Cyst (Periapical Cyst)',
          'Periapical Granuloma',
          'Chronic Apical Periodontitis (Asymptomatic Apical Periodontitis)',
          'Chronic Apical Abscess (with Sinus Tract / Fistula)'
        ],
        rationale: 'Based on: Non-vital pulp + Bony Expansion + Periapical Radiolucency'
      };
    }

    if (isVertTtp && !hasRadiolucency) {
      return {
        definitive: 'Acute Apical Periodontitis (Symptomatic Apical Periodontitis)',
        differentials: [
          'Acute Apical Periodontitis (Symptomatic Apical Periodontitis)',
          'Acute Dentoalveolar / Apical Abscess',
          'Pulp Necrosis (Complete / Partial)',
          'Acute Irreversible Pulpitis (Symptomatic Irreversible Pulpitis)'
        ],
        rationale: 'Based on: Non-vital pulp + Vertical TTP (+) without large radiolucency'
      };
    }

    if (hasRadiolucency) {
      return {
        definitive: 'Chronic Apical Periodontitis (Asymptomatic Apical Periodontitis)',
        differentials: [
          'Chronic Apical Periodontitis (Asymptomatic Apical Periodontitis)',
          'Periapical Granuloma',
          'Radicular Cyst (Periapical Cyst)',
          'Chronic Apical Abscess (with Sinus Tract / Fistula)'
        ],
        rationale: 'Based on: Non-vital / Necrotic pulp + Periapical Radiolucency'
      };
    }

    return {
      definitive: 'Pulp Necrosis (Complete / Partial)',
      differentials: [
        'Pulp Necrosis (Complete / Partial)',
        'Chronic Apical Periodontitis (Asymptomatic Apical Periodontitis)',
        'Chronic Irreversible Pulpitis (Asymptomatic Irreversible Pulpitis)'
      ],
      rationale: 'Based on: Non-vital pulp with minimal radiographic changes'
    };
  }

  function mount(options = {}) {
    const diffRoot = document.getElementById(options.diffMountId || '');
    const defRoot = document.getElementById(options.defMountId || '');
    if (!diffRoot || !defRoot) return null;

    let dxMode = 'manual'; // 'manual' | 'auto'
    const diffSelected = new Set(Array.isArray(options.initialDiff) ? options.initialDiff : []);
    let diffOpen = false;
    let diffSearch = '';
    let customDiffText = '';
    let definitiveValue = typeof options.initialDef === 'string' ? options.initialDef : '';

    function applyAutomaticDiagnosis() {
      const s = computeSmartSuggestion();
      diffSelected.clear();
      s.differentials.forEach((d) => diffSelected.add(d));
      definitiveValue = s.definitive;
      diffOpen = false;
      renderDiff();
      renderDef();
      syncLegacyValues();
    }

    function syncLegacyValues() {
      const diffArr = Array.from(diffSelected);
      const diffEl = document.getElementById('p2-diff-text');
      if (diffEl) diffEl.value = diffArr.join(' | ');
      const defEl = document.getElementById('p2-diag-text');
      if (defEl && defEl.value !== definitiveValue) defEl.value = definitiveValue;
    }

    function renderDiff() {
      const selectedArr = Array.from(diffSelected);
      const suggestion = dxMode === 'auto' ? computeSmartSuggestion() : null;
      const q = diffSearch.trim().toLowerCase();

      diffRoot.innerHTML = `
        <div class="space-y-2.5 font-latin text-left text-xs" dir="ltr">
          <!-- Diagnosis Mode Switcher: Manual vs Automatic -->
          <div class="p-1.5 rounded-xl bg-slate-100 border border-slate-200 flex items-center gap-1.5 no-print">
            <button type="button" class="dx-mode-manual flex-1 py-1.5 px-2.5 rounded-lg text-[11px] font-extrabold transition cursor-pointer ${dxMode === 'manual' ? 'bg-white text-[#0f2d59] shadow-xs border border-slate-200' : 'text-slate-600 hover:text-slate-900'}">
              ✍️ Manual Diagnosis
            </button>
            <button type="button" class="dx-mode-auto flex-1 py-1.5 px-2.5 rounded-lg text-[11px] font-extrabold transition cursor-pointer ${dxMode === 'auto' ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'}">
              ✨ Automatic Diagnosis
            </button>
          </div>

          <!-- Top Bar: Trigger + Selected Summary -->
          <div class="flex flex-wrap items-center gap-1.5 no-print">
            <button type="button" class="dx-diff-toggle flex-1 min-w-[200px] flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border-2 ${selectedArr.length ? 'border-amber-400 bg-amber-50/70 text-amber-950' : 'border-slate-300 bg-slate-50 text-slate-700'} font-bold text-xs hover:border-[#0f2d59] transition text-left">
              <span class="truncate">
                ${selectedArr.length
                  ? `Differential Diagnoses Selected (${selectedArr.length})`
                  : 'Click to Select Multiple Differential Diagnoses...'}
              </span>
              <span class="shrink-0 text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-white border border-slate-300">${diffOpen ? '▲ Done' : '▼ Select / Edit'}</span>
            </button>
            ${selectedArr.length ? `<button type="button" class="dx-diff-clear px-2 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[10px] font-bold">Clear</button>` : ''}
          </div>

          <!-- Hidden synced input for DB saving -->
          <input type="hidden" id="p2-diff-text" value="${selectedArr.join(' | ').replace(/"/g, '&quot;')}">

          <!-- Selected Differential Diagnoses (Clean Compact Numbered List — Visible on Screen & A4 Print) -->
          <div class="flex flex-wrap gap-1.5 items-center">
            ${selectedArr.length
              ? selectedArr.map((item, idx) => `
                  <span class="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-amber-100 text-amber-950 border border-amber-300 text-[11px] font-bold">
                    <span>${idx + 1}. ${item}</span>
                    <button type="button" class="dx-diff-rm no-print text-amber-800 hover:text-rose-700 font-black leading-none" data-val="${item.replace(/"/g, '&quot;')}" title="Remove">×</button>
                  </span>
                `).join('')
              : `<span class="text-[11px] text-slate-400 italic">No differential diagnoses selected yet</span>`
            }
          </div>

          <!-- Expandable Multi-Select Categorized Picker (Screen Only) -->
          ${diffOpen ? `
            <div class="p-2.5 rounded-xl bg-white border-2 border-[#0f2d59] shadow-xl space-y-2 no-print">
              <div class="flex flex-wrap items-center gap-1.5">
                <input type="text" class="dx-diff-search flex-1 min-w-[160px] px-2.5 py-1 rounded-lg border border-slate-300 text-xs focus:outline-none focus:border-[#0f2d59]" placeholder="🔍 Search diagnosis (e.g., Acute Pulpitis, Chronic Pulpitis, Retained Root, Cyst...)" value="${diffSearch.replace(/"/g, '&quot;')}">
                <button type="button" class="dx-diff-done px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold">Done ✓</button>
              </div>

              <div class="max-h-60 overflow-y-auto space-y-2 pr-1">
                ${DIAGNOSIS_GROUPS.map((grp) => {
                  const items = grp.items.filter((it) => !q || it.toLowerCase().includes(q) || grp.group.toLowerCase().includes(q));
                  if (!items.length) return '';
                  return `
                    <div class="space-y-1">
                      <div class="text-[10px] font-extrabold text-teal-800 uppercase tracking-wide border-b border-slate-200 pb-0.5">${grp.group}</div>
                      <div class="grid grid-cols-1 sm:grid-cols-2 gap-1">
                        ${items.map((it) => {
                          const checked = diffSelected.has(it);
                          return `
                            <label class="flex items-start gap-1.5 p-1.5 rounded-lg border cursor-pointer text-[11px] transition ${checked ? 'bg-amber-50 border-amber-400 font-bold text-amber-950' : 'bg-slate-50/70 border-slate-200 text-slate-700 hover:bg-slate-100'}">
                              <input type="checkbox" class="dx-diff-cb mt-0.5 w-3.5 h-3.5 accent-amber-600 shrink-0" data-val="${it.replace(/"/g, '&quot;')}" ${checked ? 'checked' : ''}>
                              <span>${it}</span>
                            </label>
                          `;
                        }).join('')}
                      </div>
                    </div>
                  `;
                }).join('')}
              </div>

              <!-- Add Custom Differential Diagnosis -->
              <div class="flex items-center gap-1.5 pt-1.5 border-t border-slate-200">
                <input type="text" class="dx-diff-custom flex-1 px-2.5 py-1 rounded-lg border border-slate-300 bg-slate-50 text-xs" placeholder="Add another differential diagnosis manually..." value="${customDiffText.replace(/"/g, '&quot;')}">
                <button type="button" class="dx-diff-add-custom px-2.5 py-1 rounded-lg bg-[#0f2d59] hover:bg-slate-800 text-white text-[11px] font-bold shrink-0">+ Add</button>
              </div>
            </div>
          ` : ''}

          <!-- Automatic Mode Summary Strip (Shown ONLY when Automatic Diagnosis is selected) -->
          ${dxMode === 'auto' && suggestion ? `
            <div class="p-2.5 rounded-lg bg-gradient-to-r from-emerald-50 to-sky-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 no-print">
              <div class="text-[11px] text-slate-800 space-y-0.5">
                <div class="font-extrabold text-emerald-900">✨ Automatic Diagnosis Active <span class="font-semibold text-slate-600">(${suggestion.rationale})</span></div>
                <div><strong>Definitive:</strong> <span class="text-teal-900 font-bold">${suggestion.definitive}</span></div>
              </div>
              <button type="button" class="dx-apply-smart px-3 py-1.5 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-[11px] font-extrabold shadow-xs shrink-0 cursor-pointer">
                🔄 Re-analyze Findings
              </button>
            </div>
          ` : ''}
        </div>
      `;

      diffRoot.querySelector('.dx-mode-manual')?.addEventListener('click', () => {
        dxMode = 'manual';
        renderDiff();
      });
      diffRoot.querySelector('.dx-mode-auto')?.addEventListener('click', () => {
        dxMode = 'auto';
        applyAutomaticDiagnosis();
      });
      diffRoot.querySelector('.dx-diff-toggle')?.addEventListener('click', () => {
        if (dxMode === 'auto') dxMode = 'manual';
        diffOpen = !diffOpen;
        renderDiff();
        if (diffOpen) diffRoot.querySelector('.dx-diff-search')?.focus();
      });
      diffRoot.querySelector('.dx-diff-done')?.addEventListener('click', () => {
        diffOpen = false;
        renderDiff();
      });
      diffRoot.querySelector('.dx-diff-clear')?.addEventListener('click', () => {
        dxMode = 'manual';
        diffSelected.clear();
        renderDiff();
        syncLegacyValues();
      });
      diffRoot.querySelector('.dx-diff-search')?.addEventListener('input', (e) => {
        diffSearch = e.target.value;
        const pos = e.target.selectionStart;
        renderDiff();
        const inp = diffRoot.querySelector('.dx-diff-search');
        if (inp) { inp.focus(); try { inp.setSelectionRange(pos, pos); } catch (_) {} }
      });
      diffRoot.querySelectorAll('.dx-diff-cb').forEach((cb) => {
        cb.addEventListener('change', () => {
          dxMode = 'manual';
          if (cb.checked) diffSelected.add(cb.dataset.val);
          else diffSelected.delete(cb.dataset.val);
          renderDiff();
          syncLegacyValues();
        });
      });
      diffRoot.querySelectorAll('.dx-diff-rm').forEach((btn) => {
        btn.addEventListener('click', () => {
          dxMode = 'manual';
          diffSelected.delete(btn.dataset.val);
          renderDiff();
          syncLegacyValues();
        });
      });
      diffRoot.querySelector('.dx-diff-custom')?.addEventListener('input', (e) => {
        customDiffText = e.target.value;
      });
      diffRoot.querySelector('.dx-diff-add-custom')?.addEventListener('click', () => {
        const t = customDiffText.trim();
        if (!t) return;
        dxMode = 'manual';
        diffSelected.add(t);
        customDiffText = '';
        renderDiff();
        syncLegacyValues();
      });
      diffRoot.querySelector('.dx-apply-smart')?.addEventListener('click', () => {
        dxMode = 'auto';
        applyAutomaticDiagnosis();
      });
    }

    function renderDef() {
      const inList = ALL_DIAGNOSES.includes(definitiveValue);
      defRoot.innerHTML = `
        <div class="flex flex-col sm:flex-row gap-2 font-latin text-left" dir="ltr">
          <select id="p2-diag-dropdown" class="select-clean sm:w-1/2 font-bold text-[#0f2d59]">
            <option value="">-- Select Definitive Diagnosis (42 Clinical Options) --</option>
            ${DIAGNOSIS_GROUPS.map((grp) => `
              <optgroup label="${grp.group}">
                ${grp.items.map((it) => `<option value="${it.replace(/"/g, '&quot;')}" ${it === definitiveValue ? 'selected' : ''}>${it}</option>`).join('')}
              </optgroup>
            `).join('')}
            ${!inList && definitiveValue ? `<option value="${definitiveValue.replace(/"/g, '&quot;')}" selected>${definitiveValue}</option>` : ''}
          </select>
          <input type="text" id="p2-diag-text" class="input-clean sm:w-1/2 font-bold font-latin text-xs" placeholder="Or type/refine definitive diagnosis..." value="${definitiveValue.replace(/"/g, '&quot;')}">
        </div>
      `;

      const sel = defRoot.querySelector('#p2-diag-dropdown');
      const txt = defRoot.querySelector('#p2-diag-text');
      sel?.addEventListener('change', () => {
        if (sel.value) {
          if (dxMode === 'auto') { dxMode = 'manual'; renderDiff(); }
          definitiveValue = sel.value;
          if (txt) txt.value = sel.value;
        }
      });
      txt?.addEventListener('input', () => {
        if (dxMode === 'auto') { dxMode = 'manual'; renderDiff(); }
        definitiveValue = txt.value;
      });
    }

    // Only auto-update Diagnosis when user explicitly chose Automatic Diagnosis mode!
    const watchIds = [
      'p2-tooth-condition', 'p2-inspection', 'p2-ttp', 'p2-palpation',
      'p2-mobility', 'p2-vitality', 'p2-rad-findings',
      'complete-pain-status', 'aq-pain-status', 'page1-pain-status'
    ];
    watchIds.forEach((id) => {
      const el = document.getElementById(id);
      if (el && !el.dataset.dxWatched) {
        el.dataset.dxWatched = '1';
        el.addEventListener('change', () => {
          if (dxMode === 'auto') {
            applyAutomaticDiagnosis();
          }
        });
      }
    });

    renderDiff();
    renderDef();
    syncLegacyValues();

    return {
      refreshSuggestion: renderDiff,
      getDefinitive: () => definitiveValue,
      getDifferentials: () => Array.from(diffSelected)
    };
  }

  window.DentalDiagnosisEngine = {
    DIAGNOSIS_GROUPS,
    ALL_DIAGNOSES,
    computeSmartSuggestion,
    mount
  };
})();
