/**
 * Interactive Dental Hard Tissue Charting Engine (UR/UL/LR/LL Quadrant Checkbox Dropdown)
 * Covers: Missing Teeth, Caries Teeth, Retained Roots, and Mobile Teeth.
 * Supports Permanent (UR1-8, UL1-8, LR1-8, LL1-8) + Primary/Deciduous (URA-E..LLA-E) symbols,
 * renders a full-width anatomical 4-quadrant checkbox picker, selected pills, 4-quadrant cross
 * summary, and syncs legacy #p2-* inputs for DB saving.
 */
(function () {
  'use strict';

  const PERMANENT_QUADRANTS = {
    UR: ['UR8', 'UR7', 'UR6', 'UR5', 'UR4', 'UR3', 'UR2', 'UR1'],
    UL: ['UL1', 'UL2', 'UL3', 'UL4', 'UL5', 'UL6', 'UL7', 'UL8'],
    LR: ['LR8', 'LR7', 'LR6', 'LR5', 'LR4', 'LR3', 'LR2', 'LR1'],
    LL: ['LL1', 'LL2', 'LL3', 'LL4', 'LL5', 'LL6', 'LL7', 'LL8']
  };

  const PRIMARY_QUADRANTS = {
    UR: ['URE', 'URD', 'URC', 'URB', 'URA'],
    UL: ['ULA', 'ULB', 'ULC', 'ULD', 'ULE'],
    LR: ['LRE', 'LRD', 'LRC', 'LRB', 'LRA'],
    LL: ['LLA', 'LLB', 'LLC', 'LLD', 'LLE']
  };

  const CATEGORIES = [
    {
      key: 'missing',
      title: 'Missing Teeth',
      prefix: 'missing',
      chipCls: 'bg-slate-700 text-white border-slate-800',
      activeBtnCls: 'border-slate-500 bg-slate-100 text-slate-900',
      cbActiveCls: 'bg-slate-700 text-white border-slate-800',
      ringCls: 'ring-2 ring-slate-600 border-slate-600'
    },
    {
      key: 'caries',
      title: 'Caries Teeth / Restorations',
      prefix: 'caries',
      chipCls: 'bg-amber-600 text-white border-amber-700',
      activeBtnCls: 'border-amber-400 bg-amber-50 text-amber-950',
      cbActiveCls: 'bg-amber-600 text-white border-amber-700',
      ringCls: 'ring-2 ring-amber-500 border-amber-500'
    },
    {
      key: 'roots',
      title: 'Retained Roots',
      prefix: 'roots',
      chipCls: 'bg-rose-600 text-white border-rose-700',
      activeBtnCls: 'border-rose-400 bg-rose-50 text-rose-950',
      cbActiveCls: 'bg-rose-600 text-white border-rose-700',
      ringCls: 'ring-2 ring-rose-500 border-rose-500'
    },
    {
      key: 'mob',
      title: 'Mobile Teeth (Gr. I–III)',
      prefix: 'mob',
      chipCls: 'bg-sky-700 text-white border-sky-800',
      activeBtnCls: 'border-sky-400 bg-sky-50 text-sky-950',
      cbActiveCls: 'bg-sky-700 text-white border-sky-800',
      ringCls: 'ring-2 ring-sky-600 border-sky-600'
    }
  ];

  function sortTeeth(list) {
    const order = [
      ...PERMANENT_QUADRANTS.UR, ...PRIMARY_QUADRANTS.UR,
      ...PERMANENT_QUADRANTS.UL, ...PRIMARY_QUADRANTS.UL,
      ...PERMANENT_QUADRANTS.LR, ...PRIMARY_QUADRANTS.LR,
      ...PERMANENT_QUADRANTS.LL, ...PRIMARY_QUADRANTS.LL
    ];
    return [...list].sort((a, b) => order.indexOf(a) - order.indexOf(b));
  }

  function mount(containerId, options = {}) {
    const root = document.getElementById(containerId);
    if (!root) return null;

    const idPrefix = options.idPrefix || 'p2';
    const state = {
      missing: new Set(options.initial?.missing || []),
      caries: new Set(options.initial?.caries || []),
      roots: new Set(options.initial?.roots || []),
      mob: new Set(options.initial?.mob || [])
    };
    let activeCatKey = null;
    let showPrimary = false;

    function getQuadValues(catKey) {
      const arr = sortTeeth(Array.from(state[catKey]));
      return {
        ur: arr.filter((t) => t.startsWith('UR')).join(', '),
        ul: arr.filter((t) => t.startsWith('UL')).join(', '),
        lr: arr.filter((t) => t.startsWith('LR')).join(', '),
        ll: arr.filter((t) => t.startsWith('LL')).join(', ')
      };
    }

    function syncHiddenInputs() {
      CATEGORIES.forEach((cat) => {
        const q = getQuadValues(cat.key);
        ['ur', 'ul', 'lr', 'll'].forEach((dir) => {
          const inp = document.getElementById(`${idPrefix}-${cat.prefix}-${dir}`);
          if (inp) inp.value = q[dir];
        });
      });
    }

    function toggleTooth(catKey, symbol) {
      if (state[catKey].has(symbol)) {
        state[catKey].delete(symbol);
      } else {
        state[catKey].add(symbol);
      }
      render();
      syncHiddenInputs();
    }

    function renderQuadrantBox(cat, quadCode, label, symbols) {
      return `
        <div class="p-2 rounded-lg bg-slate-50 border border-slate-200">
          <div class="text-[10px] font-extrabold text-slate-600 mb-1.5 flex items-center justify-between">
            <span>${label}</span>
            <span class="px-1.5 py-0.5 rounded bg-white border border-slate-300 text-[#0f2d59]">${quadCode}</span>
          </div>
          <div class="grid grid-cols-4 sm:grid-cols-8 gap-1">
            ${symbols.map((sym) => {
              const checked = state[cat.key].has(sym);
              return `
                <label class="flex items-center justify-center py-1.5 px-1 rounded-md border text-[11px] font-extrabold cursor-pointer select-none transition ${checked ? cat.cbActiveCls + ' shadow-sm scale-[1.02]' : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100 hover:border-[#0f2d59]'}">
                  <input type="checkbox" class="htc-tooth-cb hidden" data-cat="${cat.key}" data-sym="${sym}" ${checked ? 'checked' : ''}>
                  <span>${sym}</span>
                </label>
              `;
            }).join('')}
          </div>
        </div>
      `;
    }

    function render() {
      const activeCat = CATEGORIES.find((c) => c.key === activeCatKey) || null;

      root.innerHTML = `
        <div class="space-y-2.5 text-xs font-latin text-left" dir="ltr">
          <!-- 4 Category Summary Cards -->
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 print:grid-cols-4 gap-2">
            ${CATEGORIES.map((cat) => {
              const selected = sortTeeth(Array.from(state[cat.key]));
              const q = getQuadValues(cat.key);
              const isOpen = activeCatKey === cat.key;

              return `
                <div class="bg-white p-2 rounded-lg border transition flex flex-col gap-1.5 ${isOpen ? cat.ringCls : 'border-slate-300 shadow-xs'}">
                  <!-- Hidden synced inputs preserving exact #p2-* IDs for app.js DB saving -->
                  <input type="hidden" id="${idPrefix}-${cat.prefix}-ur" value="${q.ur}">
                  <input type="hidden" id="${idPrefix}-${cat.prefix}-ul" value="${q.ul}">
                  <input type="hidden" id="${idPrefix}-${cat.prefix}-lr" value="${q.lr}">
                  <input type="hidden" id="${idPrefix}-${cat.prefix}-ll" value="${q.ll}">

                  <!-- Card Title & Count -->
                  <div class="flex items-center justify-between gap-1 border-b border-slate-200 pb-1">
                    <span class="font-extrabold text-[#0f2d59] text-[11px] truncate">${cat.title}</span>
                    <span class="px-1.5 py-0.5 rounded-full text-[9px] font-extrabold ${selected.length ? cat.chipCls : 'bg-slate-100 text-slate-500 border border-slate-200'}">
                      ${selected.length ? `${selected.length}` : 'None'}
                    </span>
                  </div>

                  <!-- Dropdown Toggle Button (Screen Only) -->
                  <div class="flex items-center gap-1 no-print">
                    <button type="button" class="htc-toggle-btn flex-1 flex items-center justify-between gap-1 px-2 py-1 rounded-md border text-[11px] font-bold transition ${selected.length ? cat.activeBtnCls : 'border-slate-300 bg-slate-50 text-slate-700 hover:border-[#0f2d59]'}" data-cat="${cat.key}">
                      <span class="truncate">${selected.length ? selected.slice(0, 3).join(', ') + (selected.length > 3 ? ` +${selected.length - 3}` : '') : 'Select Teeth (UR1–LL8)...'}</span>
                      <span class="shrink-0 text-[9px]">${isOpen ? '▲' : '▼'}</span>
                    </button>
                    ${selected.length ? `<button type="button" class="htc-clear-btn px-1.5 py-1 rounded-md bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[10px] font-bold" data-cat="${cat.key}" title="Clear all">✕</button>` : ''}
                  </div>

                  <!-- Selected Teeth Pills -->
                  <div class="flex flex-wrap gap-1 min-h-[20px] items-center">
                    ${selected.length
                      ? selected.map((sym) => `
                          <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-extrabold border ${cat.chipCls}">
                            <span>${sym}</span>
                            <button type="button" class="htc-remove-chip no-print hover:opacity-75 font-bold leading-none" data-cat="${cat.key}" data-sym="${sym}" title="Remove ${sym}">×</button>
                          </span>
                        `).join('')
                      : `<span class="text-[10px] text-slate-400 italic">No teeth selected</span>`
                    }
                  </div>

                  <!-- Compact Dental Quadrant Cross Summary (Prints Crisp on A4) -->
                  <div class="htc-toggle-btn cursor-pointer mt-auto border border-slate-300 rounded bg-slate-50/70 grid grid-cols-2 grid-rows-2 text-[9px] font-bold text-slate-800 overflow-hidden" data-cat="${cat.key}" title="Click to select teeth">
                    <div class="p-1 border-b border-r border-slate-500 min-h-[22px] flex items-center justify-end text-right truncate">
                      <span class="text-[8px] text-slate-400 mr-auto">UR</span><span>${q.ur || '—'}</span>
                    </div>
                    <div class="p-1 border-b border-slate-500 min-h-[22px] flex items-center justify-between truncate">
                      <span>${q.ul || '—'}</span><span class="text-[8px] text-slate-400 ml-1">UL</span>
                    </div>
                    <div class="p-1 border-r border-slate-500 min-h-[22px] flex items-center justify-end text-right truncate">
                      <span class="text-[8px] text-slate-400 mr-auto">LR</span><span>${q.lr || '—'}</span>
                    </div>
                    <div class="p-1 min-h-[22px] flex items-center justify-between truncate">
                      <span>${q.ll || '—'}</span><span class="text-[8px] text-slate-400 ml-1">LL</span>
                    </div>
                  </div>
                </div>
              `;
            }).join('')}
          </div>

          <!-- Full-Width Anatomical 4-Quadrant Checkbox Dropdown Panel (Screen Only) -->
          ${activeCat ? `
            <div class="p-3 rounded-xl bg-white border-2 border-[#0f2d59] shadow-lg space-y-2.5 no-print">
              <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-200">
                <div class="flex items-center gap-2">
                  <span class="px-2 py-0.5 rounded-md text-[11px] font-extrabold border ${activeCat.chipCls}">${activeCat.title}</span>
                  <span class="text-[11px] font-bold text-slate-600">Select tooth symbols (UR1–UR8, UL1–UL8, LR1–LR8, LL1–LL8):</span>
                </div>
                <div class="flex items-center gap-1.5">
                  <button type="button" class="htc-prim-btn px-2 py-1 rounded-md text-[10px] font-bold border ${showPrimary ? 'bg-teal-600 text-white border-teal-700' : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200'}">
                    ${showPrimary ? 'Primary Teeth (A–E) ✓' : '+ Primary Teeth (A–E)'}
                  </button>
                  <button type="button" class="htc-close-btn px-3 py-1 rounded-md bg-[#0f2d59] hover:bg-slate-800 text-white text-[11px] font-bold">Done ✓</button>
                </div>
              </div>

              <!-- Upper Arch: UR | UL -->
              <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
                ${renderQuadrantBox(activeCat, 'UR', 'Upper Right Quadrant', PERMANENT_QUADRANTS.UR)}
                ${renderQuadrantBox(activeCat, 'UL', 'Upper Left Quadrant', PERMANENT_QUADRANTS.UL)}
              </div>

              <!-- Lower Arch: LR | LL -->
              <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
                ${renderQuadrantBox(activeCat, 'LR', 'Lower Right Quadrant', PERMANENT_QUADRANTS.LR)}
                ${renderQuadrantBox(activeCat, 'LL', 'Lower Left Quadrant', PERMANENT_QUADRANTS.LL)}
              </div>

              <!-- Optional Deciduous / Primary Dentition -->
              ${showPrimary ? `
                <div class="pt-2 border-t border-dashed border-slate-300 space-y-2">
                  <div class="text-[10px] font-extrabold text-teal-800 uppercase">Primary / Deciduous Dentition (URA–URE, ULA–ULE, LRA–LRE, LLA–LLE)</div>
                  <div class="grid grid-cols-1 md:grid-cols-2 gap-2">
                    ${renderQuadrantBox(activeCat, 'UR', 'Primary Upper Right', PRIMARY_QUADRANTS.UR)}
                    ${renderQuadrantBox(activeCat, 'UL', 'Primary Upper Left', PRIMARY_QUADRANTS.UL)}
                    ${renderQuadrantBox(activeCat, 'LR', 'Primary Lower Right', PRIMARY_QUADRANTS.LR)}
                    ${renderQuadrantBox(activeCat, 'LL', 'Primary Lower Left', PRIMARY_QUADRANTS.LL)}
                  </div>
                </div>
              ` : ''}
            </div>
          ` : ''}
        </div>
      `;

      // Bind events
      root.querySelectorAll('.htc-toggle-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          const k = btn.dataset.cat;
          activeCatKey = activeCatKey === k ? null : k;
          render();
        });
      });
      root.querySelectorAll('.htc-close-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeCatKey = null;
          render();
        });
      });
      root.querySelectorAll('.htc-prim-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          showPrimary = !showPrimary;
          render();
        });
      });
      root.querySelectorAll('.htc-clear-btn').forEach((btn) => {
        btn.addEventListener('click', () => {
          state[btn.dataset.cat].clear();
          render();
          syncHiddenInputs();
        });
      });
      root.querySelectorAll('.htc-tooth-cb').forEach((cb) => {
        cb.addEventListener('change', () => toggleTooth(cb.dataset.cat, cb.dataset.sym));
      });
      root.querySelectorAll('.htc-remove-chip').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          toggleTooth(btn.dataset.cat, btn.dataset.sym);
        });
      });
    }

    render();
    syncHiddenInputs();

    return {
      getState: () => ({
        missing: sortTeeth(Array.from(state.missing)),
        caries: sortTeeth(Array.from(state.caries)),
        roots: sortTeeth(Array.from(state.roots)),
        mob: sortTeeth(Array.from(state.mob))
      }),
      toggleTooth
    };
  }

  const QUAD_LABEL = {
    UR: 'Upper Right',
    UL: 'Upper Left',
    LR: 'Lower Right',
    LL: 'Lower Left'
  };

  const TOOTH_NAME = {
    '1': 'Central Incisor',
    '2': 'Lateral Incisor',
    '3': 'Canine',
    '4': '1st Premolar',
    '5': '2nd Premolar',
    '6': '1st Molar',
    '7': '2nd Molar',
    '8': '3rd Molar / Wisdom',
    'A': 'Primary Central Incisor',
    'B': 'Primary Lateral Incisor',
    'C': 'Primary Canine',
    'D': 'Primary 1st Molar',
    'E': 'Primary 2nd Molar'
  };

  function formatToothFull(sym) {
    if (!sym || sym.length < 3) return sym || '';
    const q = sym.slice(0, 2);
    const num = sym.slice(2);
    const qName = QUAD_LABEL[q] || q;
    const tName = TOOTH_NAME[num] || '';
    return tName ? `${sym} — ${qName} ${num} (${tName})` : `${sym} — ${qName} ${num}`;
  }

  function ensureTargetModal() {
    let modal = document.getElementById('htc-target-tooth-modal');
    if (modal) return modal;
    modal = document.createElement('div');
    modal.id = 'htc-target-tooth-modal';
    modal.className = 'fixed inset-0 z-[9999] hidden items-center justify-center bg-slate-900/60 backdrop-blur-sm p-3 sm:p-5 no-print font-latin';
    modal.setAttribute('dir', 'ltr');
    modal.innerHTML = `
      <div class="bg-white rounded-2xl shadow-2xl border-2 border-[#0f2d59] w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden text-left">
        <div class="bg-gradient-to-r from-[#0f2d59] to-rose-700 text-white px-4 py-3 flex items-center justify-between gap-2">
          <div>
            <div class="text-[10px] font-bold text-rose-200 uppercase tracking-wider">Offending / Target Tooth Selection</div>
            <h3 class="text-sm sm:text-base font-extrabold">Select Target Tooth (UR / UL / LR / LL)</h3>
          </div>
          <button type="button" id="htc-tm-close-x" class="w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 text-white font-bold text-lg flex items-center justify-center" aria-label="Close">×</button>
        </div>
        <div id="htc-tm-body" class="p-4 overflow-y-auto space-y-3 text-xs"></div>
        <div class="px-4 py-2.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div id="htc-tm-preview" class="text-[11px] font-bold text-[#0f2d59] truncate">Select one or more offending teeth</div>
          <div class="flex items-center gap-2">
            <button type="button" id="htc-tm-clear" class="px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-bold">Clear</button>
            <button type="button" id="htc-tm-done" class="px-4 py-1.5 rounded-lg bg-[#0f2d59] hover:bg-slate-800 text-white text-xs font-bold">Done ✓</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    const hide = () => {
      modal.classList.add('hidden');
      modal.classList.remove('flex');
    };
    modal.querySelector('#htc-tm-close-x').addEventListener('click', hide);
    modal.querySelector('#htc-tm-done').addEventListener('click', hide);
    modal.addEventListener('click', (e) => { if (e.target === modal) hide(); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !modal.classList.contains('hidden')) hide();
    });
    return modal;
  }

  function mountTargetTooth(containerId, options = {}) {
    const root = document.getElementById(containerId);
    if (!root) return null;

    const inputId = options.inputId || 'p2-target-tooth';
    const selected = new Set(options.initial || []);
    let showPrimary = false;

    function getValueString() {
      const arr = sortTeeth(Array.from(selected));
      if (!arr.length) return '';
      if (arr.length === 1) return formatToothFull(arr[0]);
      return arr.map((s) => `${s} (${QUAD_LABEL[s.slice(0, 2)]} ${s.slice(2)})`).join(' + ');
    }

    function syncInput(fireChange) {
      const inp = document.getElementById(inputId);
      if (inp) {
        inp.value = getValueString();
        if (fireChange) inp.dispatchEvent(new Event('change', { bubbles: true }));
      }
    }

    function renderTargetModal() {
      const modal = ensureTargetModal();
      const body = modal.querySelector('#htc-tm-body');
      const preview = modal.querySelector('#htc-tm-preview');
      const clearBtn = modal.querySelector('#htc-tm-clear');
      const arr = sortTeeth(Array.from(selected));

      preview.textContent = arr.length
        ? `Selected: ${arr.map(formatToothFull).join('  •  ')}`
        : 'No target tooth selected — click any tooth symbol below';

      const renderQuad = (qCode, label, syms) => `
        <div class="p-2.5 rounded-xl bg-slate-50 border border-slate-200">
          <div class="text-[10px] font-extrabold text-slate-600 mb-1.5 flex items-center justify-between">
            <span>${label}</span>
            <span class="px-1.5 py-0.5 rounded bg-white border border-slate-300 text-[#0f2d59]">${qCode}</span>
          </div>
          <div class="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
            ${syms.map((sym) => {
              const isSel = selected.has(sym);
              return `
                <label class="flex flex-col items-center justify-center py-1.5 px-1 rounded-lg border cursor-pointer select-none transition ${isSel ? 'bg-rose-600 text-white border-rose-700 shadow-sm scale-[1.03]' : 'bg-white text-slate-800 border-slate-300 hover:bg-rose-50 hover:border-rose-400'}" title="${formatToothFull(sym)}">
                  <input type="checkbox" class="htc-tm-cb hidden" data-sym="${sym}" ${isSel ? 'checked' : ''}>
                  <span class="text-[11px] font-extrabold">${sym}</span>
                </label>
              `;
            }).join('')}
          </div>
        </div>
      `;

      body.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-slate-200">
          <span class="text-[11px] font-bold text-slate-600">Choose one or more target teeth (e.g., UR1 = Upper Right 1, LR6 = Lower Right 6):</span>
          <button type="button" id="htc-tm-prim" class="px-2.5 py-1 rounded-lg text-[10px] font-bold border ${showPrimary ? 'bg-teal-600 text-white border-teal-700' : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200'}">
            ${showPrimary ? 'Primary Teeth (A–E) ✓' : '+ Primary Teeth (A–E)'}
          </button>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          ${renderQuad('UR', 'Upper Right Quadrant', PERMANENT_QUADRANTS.UR)}
          ${renderQuad('UL', 'Upper Left Quadrant', PERMANENT_QUADRANTS.UL)}
          ${renderQuad('LR', 'Lower Right Quadrant', PERMANENT_QUADRANTS.LR)}
          ${renderQuad('LL', 'Lower Left Quadrant', PERMANENT_QUADRANTS.LL)}
        </div>
        ${showPrimary ? `
          <div class="pt-2 border-t border-dashed border-slate-300 space-y-2">
            <div class="text-[10px] font-extrabold text-teal-800 uppercase">Primary / Deciduous Teeth (A–E)</div>
            <div class="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              ${renderQuad('UR', 'Primary Upper Right', PRIMARY_QUADRANTS.UR)}
              ${renderQuad('UL', 'Primary Upper Left', PRIMARY_QUADRANTS.UL)}
              ${renderQuad('LR', 'Primary Lower Right', PRIMARY_QUADRANTS.LR)}
              ${renderQuad('LL', 'Primary Lower Left', PRIMARY_QUADRANTS.LL)}
            </div>
          </div>
        ` : ''}
      `;

      body.querySelectorAll('.htc-tm-cb').forEach((cb) => {
        cb.addEventListener('change', () => {
          const sym = cb.dataset.sym;
          if (selected.has(sym)) selected.delete(sym);
          else selected.add(sym);
          renderButton();
          syncInput(true);
          renderTargetModal();
        });
      });

      const primBtn = body.querySelector('#htc-tm-prim');
      if (primBtn) {
        primBtn.addEventListener('click', () => {
          showPrimary = !showPrimary;
          renderTargetModal();
        });
      }

      clearBtn.onclick = () => {
        selected.clear();
        renderButton();
        syncInput(true);
        renderTargetModal();
      };
    }

    function openModal() {
      const modal = ensureTargetModal();
      renderTargetModal();
      modal.classList.remove('hidden');
      modal.classList.add('flex');
    }

    function renderButton() {
      const arr = sortTeeth(Array.from(selected));
      root.innerHTML = `
        <div class="font-latin text-left" dir="ltr">
          <input type="hidden" id="${inputId}" value="${getValueString().replace(/"/g, '&quot;')}">
          <div class="flex items-center gap-1">
            <button type="button" class="htc-target-open w-full flex items-center justify-between gap-1.5 px-2 py-1 rounded-md border text-[11px] font-bold transition text-left ${arr.length ? 'border-rose-400 bg-rose-50/70 text-[#0f2d59]' : 'border-slate-300 bg-slate-50 text-slate-600 hover:border-[#0f2d59]'}">
              <span class="truncate">
                ${arr.length === 1
                  ? formatToothFull(arr[0])
                  : arr.length > 1
                    ? `${arr.length} Teeth: ${arr.join(', ')}`
                    : 'Select Target Tooth (e.g., UR1, LR6)...'}
              </span>
              <span class="shrink-0 text-[9px] px-1.5 py-0.5 rounded bg-white border border-slate-300 text-slate-700 no-print">▼ Select</span>
            </button>
            ${arr.length ? `<button type="button" class="htc-target-clear px-1.5 py-1 rounded-md bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[10px] font-bold no-print" title="Clear">✕</button>` : ''}
          </div>
          ${arr.length > 1 ? `
            <div class="flex flex-wrap gap-1 mt-1">
              ${arr.map((sym) => `
                <span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-600 text-white text-[10px] font-extrabold">
                  <span>${sym}</span>
                  <button type="button" class="htc-target-rm no-print leading-none hover:opacity-75" data-sym="${sym}">×</button>
                </span>
              `).join('')}
            </div>
          ` : ''}
        </div>
      `;

      root.querySelector('.htc-target-open')?.addEventListener('click', openModal);
      root.querySelector('.htc-target-clear')?.addEventListener('click', () => {
        selected.clear();
        renderButton();
        syncInput(true);
      });
      root.querySelectorAll('.htc-target-rm').forEach((btn) => {
        btn.addEventListener('click', () => {
          selected.delete(btn.dataset.sym);
          renderButton();
          syncInput(true);
        });
      });
    }

    renderButton();
    syncInput(false);

    return {
      open: openModal,
      getSelected: () => sortTeeth(Array.from(selected)),
      setTooth: (sym) => {
        selected.clear();
        if (sym) selected.add(sym);
        renderButton();
        syncInput(true);
      }
    };
  }

  window.HardTissueCharting = {
    PERMANENT_QUADRANTS,
    PRIMARY_QUADRANTS,
    formatToothFull,
    mount,
    mountTargetTooth
  };
})();
