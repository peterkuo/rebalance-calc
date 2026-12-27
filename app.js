'use strict';

const el = id => document.getElementById(id);
const langStorageKey = 'rebalance-calc.language';
const stateStorageKey = 'rebalance-calc.state.v1';

const Calc = window.RebalanceCalc;

// Global error escape hatch (never leave the user on a silent blank page).
window.addEventListener('error', showCrashOverlay);
window.addEventListener('unhandledrejection', showCrashOverlay);
function showCrashOverlay() {
  const overlay = el('crashOverlay');
  if (overlay && overlay.hidden) overlay.hidden = false;
}

const languageSelect = el('language');
const dialog = document.querySelector('dialog');
const toast = el('toast');
const toastText = el('toastText');
const toastUndo = el('toastUndo');
let toastTimer = 0;
let undoCallback = null;

function hideToast() {
  clearTimeout(toastTimer);
  toast.classList.remove('show');
  toastUndo.hidden = true;
  undoCallback = null;
  if (typeof toast.hidePopover === 'function') {
    try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
  }
}

function showToast(message, opts = {}) {
  if (!toast) return;
  clearTimeout(toastTimer);
  toastText.textContent = String(message ?? '');
  if (typeof opts.onUndo === 'function') {
    undoCallback = opts.onUndo;
    toastUndo.textContent = opts.undoLabel || currentStrings().undo;
    toastUndo.hidden = false;
  } else {
    undoCallback = null;
    toastUndo.hidden = true;
  }
  if (typeof toast.showPopover === 'function') {
    try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
    try { toast.showPopover(); } catch {}
  }
  toast.classList.add('show');
  const durationMs = opts.durationMs || (undoCallback ? 5000 : 1800);
  toastTimer = setTimeout(hideToast, durationMs);
}

toastUndo.addEventListener('click', () => {
  const cb = undoCallback;
  hideToast();
  if (cb) cb();
});

let choice = matchLanguage(new URLSearchParams(location.search).get('lang'));
try { choice ||= matchLanguage(localStorage.getItem(langStorageKey)); } catch {}

function activeLang() {
  return choice || detectLanguage(navigator.languages, navigator.language);
}

function currentStrings() {
  return messages[activeLang()] || messages.en;
}

function cloneState(s) {
  return {
    schemaVersion: 1,
    currency: s.currency,
    mode: s.mode,
    cashFlow: s.cashFlow,
    minTrade: s.minTrade,
    showPrices: Boolean(s.showPrices),
    wholeShares: Boolean(s.wholeShares),
    rows: s.rows.map(r => ({ ...r }))
  };
}

let rowSeq = 1;
function makeRowId() {
  return 'r' + (rowSeq++) + '-' + Math.random().toString(36).slice(2, 6);
}

function buildPresetState(presetKey) {
  const preset = Calc.PRESETS[presetKey] || Calc.PRESETS['classic-60-40'];
  return {
    schemaVersion: 1,
    currency: preset.currency,
    mode: 'buy-only',
    cashFlow: preset.cashFlow,
    minTrade: 0,
    showPrices: false,
    wholeShares: false,
    rows: preset.rows.map(r => ({ id: makeRowId(), name: r.name, value: r.value, target: r.target, price: r.price || 0 }))
  };
}

function loadInitialState() {
  try {
    const raw = localStorage.getItem(stateStorageKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.schemaVersion === 1 && Array.isArray(parsed.rows)) {
        const clean = {
          schemaVersion: 1,
          currency: Object.hasOwn(Calc.CURRENCIES, parsed.currency) ? parsed.currency : 'USD',
          mode: parsed.mode === 'both' ? 'both' : 'buy-only',
          cashFlow: Number.isFinite(Number(parsed.cashFlow)) ? Number(parsed.cashFlow) : 0,
          minTrade: Number.isFinite(Number(parsed.minTrade)) ? Math.max(0, Number(parsed.minTrade)) : 0,
          showPrices: Boolean(parsed.showPrices),
          wholeShares: Boolean(parsed.wholeShares),
          rows: parsed.rows.slice(0, 100).map((r, idx) => ({
            id: typeof r?.id === 'string' && r.id ? r.id : makeRowId(),
            name: String(r?.name ?? '').slice(0, 40) || `Asset ${idx + 1}`,
            value: Math.max(0, Number.isFinite(Number(r?.value)) ? Number(r.value) : 0),
            target: Math.max(0, Number.isFinite(Number(r?.target)) ? Number(r.target) : 0),
            price: Math.max(0, Number.isFinite(Number(r?.price)) ? Number(r.price) : 0)
          }))
        };
        return clean;
      }
    }
  } catch { /* Fall back safely on corrupt or blocked storage */ }
  return buildPresetState(Calc.defaultPresetForLocale(activeLang()));
}

function saveState() {
  try {
    localStorage.setItem(stateStorageKey, JSON.stringify(state));
  } catch { /* Ignore quota or private-mode restriction */ }
}

let state = loadInitialState();
let lastResult = null;
const rowRefs = new Map();

function renderRichText(node, text) {
  node.replaceChildren();
  const parts = String(text ?? '').split(/(\*\*[^*]+\*\*)/g);
  for (const part of parts) {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      const strong = document.createElement('strong');
      strong.textContent = part.slice(2, -2);
      node.append(strong);
    } else if (part) {
      node.append(part);
    }
  }
}

function populateStaticSelects() {
  languageSelect.replaceChildren();
  languageSelect.add(new Option('', 'auto'));
  for (const [code, text] of Object.entries(messages)) {
    languageSelect.add(new Option(text.name, code));
  }

  const curSelect = el('currencySelect');
  curSelect.replaceChildren();
  for (const info of Object.values(Calc.CURRENCIES)) {
    curSelect.add(new Option(info.label, info.code));
  }
  curSelect.value = state.currency;
}

function populatePresetSelect() {
  const t = currentStrings();
  const presetSelect = el('presetSelect');
  presetSelect.replaceChildren();
  presetSelect.add(new Option(t.presetPlaceholder, ''));
  presetSelect.add(new Option(t.presetClassic, 'classic-60-40'));
  presetSelect.add(new Option(t.presetThreeFund, 'three-fund'));
  presetSelect.add(new Option(t.presetAllWeather, 'all-weather'));
  presetSelect.add(new Option(t.presetTwCore, 'tw-core'));
  presetSelect.value = '';
}

function translate() {
  const code = activeLang();
  const t = messages[code];
  document.documentElement.lang = code;
  document.documentElement.dir = code === 'ar' ? 'rtl' : 'ltr';
  document.title = t.appTitle;
  el('appTitle').textContent = t.appTitle;
  el('betaTag').textContent = t.betaLabel;
  languageSelect.options[0].textContent = t.auto;
  languageSelect.value = choice || 'auto';
  for (const id of ['language', 'help', 'close']) {
    el(id).setAttribute('aria-label', t[id]);
  }
  el('currencySelect').setAttribute('aria-label', t.currency);
  el('presetSelect').setAttribute('aria-label', t.preset);
  for (const node of document.querySelectorAll('[data-aria-label]')) {
    node.setAttribute('aria-label', t[node.dataset.ariaLabel]);
  }
  for (const node of document.querySelectorAll('[data-text]')) {
    node.textContent = t[node.dataset.text];
  }
  for (const node of document.querySelectorAll('[data-rich]')) {
    renderRichText(node, t[node.dataset.rich]);
  }
  const otherApps = el('otherApps');
  if (otherApps) otherApps.setAttribute('aria-label', t.otherAppsAria);
  const fb = el('feedback');
  if (fb) {
    const ver = typeof RELEASE === 'string' ? RELEASE : '';
    const params = new URLSearchParams({ app: 'rebalance-calc', v: ver, lang: code });
    fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
  }
  populatePresetSelect();
  renderRows();
  syncControlsFromState();
  updateOutputs();
}

function syncControlsFromState() {
  const cur = Calc.getCurrency(state.currency);
  el('currencySelect').value = state.currency;
  el('cashPrefix').textContent = cur.symbol;
  el('minTradePrefix').textContent = cur.symbol;
  const cashInput = el('cashFlowInput');
  if (document.activeElement !== cashInput) {
    cashInput.value = String(state.cashFlow);
  }
  const minInput = el('minTradeInput');
  if (document.activeElement !== minInput) {
    minInput.value = String(state.minTrade);
  }
  el('showPricesToggle').checked = state.showPrices;
  el('wholeSharesToggle').checked = state.wholeShares;
  el('wholeSharesToggle').disabled = !state.showPrices;

  const holdingsCard = document.querySelector('.holdings-card');
  holdingsCard.classList.toggle('with-prices', state.showPrices);

  const isBuyOnly = state.mode !== 'both';
  el('modeBuyOnly').classList.toggle('active', isBuyOnly);
  el('modeBuyOnly').setAttribute('aria-pressed', String(isBuyOnly));
  el('modeBoth').classList.toggle('active', !isBuyOnly);
  el('modeBoth').setAttribute('aria-pressed', String(!isBuyOnly));
}

function makeLabeledWrap(cls, labelText, child) {
  const wrap = document.createElement('div');
  wrap.className = cls;
  if (labelText) {
    const lbl = document.createElement('span');
    lbl.className = 'row-field-label';
    lbl.textContent = labelText;
    wrap.append(lbl);
  }
  wrap.append(child);
  return wrap;
}

function renderRows() {
  const list = el('holdingsList');
  const t = currentStrings();
  list.replaceChildren();
  rowRefs.clear();

  if (state.rows.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'empty-state';
    empty.textContent = t.warnEmpty;
    list.append(empty);
    return;
  }

  state.rows.forEach((row, idx) => {
    const color = Calc.PALETTE[idx % Calc.PALETTE.length];
    const rowEl = document.createElement('div');
    rowEl.className = 'holding-row';
    rowEl.dataset.id = row.id;

    // Asset name
    const assetWrap = document.createElement('div');
    assetWrap.className = 'cell-asset';
    const dot = document.createElement('span');
    dot.className = 'asset-dot';
    dot.style.background = color;
    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.className = 'cell-input';
    nameInput.value = row.name;
    nameInput.maxLength = 40;
    nameInput.placeholder = t.assetPlaceholder;
    nameInput.setAttribute('aria-label', `${t.colAsset} ${idx + 1}`);
    nameInput.addEventListener('input', () => {
      row.name = nameInput.value;
      saveState();
      updateOutputs();
    });
    assetWrap.append(dot, nameInput);

    // Current value
    const valInput = document.createElement('input');
    valInput.type = 'text';
    valInput.inputMode = 'decimal';
    valInput.className = 'cell-input num';
    valInput.dir = 'ltr';
    valInput.value = String(row.value);
    valInput.setAttribute('aria-label', `${row.name || t.colAsset} ${t.colValue}`);
    valInput.addEventListener('input', () => {
      const n = Calc.parseNumber(valInput.value);
      row.value = Number.isFinite(n) && n >= 0 ? n : 0;
      saveState();
      updateOutputs();
    });
    const valWrap = makeLabeledWrap('cell-value', t.colValue, valInput);

    // Target %
    const targetInput = document.createElement('input');
    targetInput.type = 'text';
    targetInput.inputMode = 'decimal';
    targetInput.className = 'cell-input num';
    targetInput.dir = 'ltr';
    targetInput.value = String(row.target);
    targetInput.setAttribute('aria-label', `${row.name || t.colAsset} ${t.colTarget}`);
    targetInput.addEventListener('input', () => {
      const n = Calc.parseNumber(targetInput.value);
      row.target = Number.isFinite(n) && n >= 0 ? Math.min(1000, n) : 0;
      saveState();
      updateOutputs();
    });
    const targetWrap = makeLabeledWrap('cell-target', t.colTarget, targetInput);

    // Unit price (optional column)
    const priceInput = document.createElement('input');
    priceInput.type = 'text';
    priceInput.inputMode = 'decimal';
    priceInput.className = 'cell-input num';
    priceInput.dir = 'ltr';
    priceInput.value = row.price > 0 ? String(row.price) : '';
    priceInput.placeholder = '—';
    priceInput.setAttribute('aria-label', `${row.name || t.colAsset} ${t.colPrice}`);
    priceInput.addEventListener('input', () => {
      const n = Calc.parseNumber(priceInput.value);
      row.price = Number.isFinite(n) && n > 0 ? n : 0;
      saveState();
      updateOutputs();
    });
    const priceWrap = makeLabeledWrap('price-col', t.colPrice, priceInput);

    // Current % / Drift
    const driftWrap = document.createElement('div');
    driftWrap.className = 'cell-drift';
    const driftLbl = document.createElement('span');
    driftLbl.className = 'row-field-label';
    driftLbl.textContent = t.colDrift;
    const driftMain = document.createElement('span');
    driftMain.className = 'drift-main';
    driftMain.dir = 'ltr';
    const driftSub = document.createElement('span');
    driftSub.className = 'drift-sub';
    driftSub.dir = 'ltr';
    driftWrap.append(driftLbl, driftMain, driftSub);

    // Action badge + shares
    const actionWrap = document.createElement('div');
    actionWrap.className = 'cell-action';
    const actionLbl = document.createElement('span');
    actionLbl.className = 'row-field-label';
    actionLbl.textContent = t.colAction;
    const actionBox = document.createElement('div');
    const badge = document.createElement('span');
    badge.className = 'action-badge hold';
    badge.dir = 'ltr';
    const sharesSub = document.createElement('span');
    sharesSub.className = 'shares-sub';
    sharesSub.dir = 'ltr';
    actionBox.append(badge, sharesSub);
    actionWrap.append(actionLbl, actionBox);

    // After %
    const afterWrap = document.createElement('div');
    afterWrap.className = 'cell-after';
    const afterLbl = document.createElement('span');
    afterLbl.className = 'row-field-label';
    afterLbl.textContent = t.colAfter;
    const afterVal = document.createElement('span');
    afterVal.dir = 'ltr';
    afterWrap.append(afterLbl, afterVal);

    // Remove button
    const removeWrap = document.createElement('div');
    removeWrap.className = 'cell-remove';
    const removeBtn = document.createElement('button');
    removeBtn.type = 'button';
    removeBtn.className = 'remove-btn';
    removeBtn.textContent = '×';
    removeBtn.setAttribute('aria-label', `${t.removeAsset} ${row.name || idx + 1}`);
    removeBtn.addEventListener('click', () => removeRow(row.id));
    removeWrap.append(removeBtn);

    rowEl.append(assetWrap, valWrap, targetWrap, priceWrap, driftWrap, actionWrap, afterWrap, removeWrap);
    list.append(rowEl);
    rowRefs.set(row.id, { driftMain, driftSub, badge, sharesSub, afterVal, dot });
  });
}

function removeRow(id) {
  const prev = cloneState(state);
  const removed = state.rows.find(r => r.id === id);
  state.rows = state.rows.filter(r => r.id !== id);
  saveState();
  renderRows();
  updateOutputs();
  const t = currentStrings();
  showToast(t.removedToast.replace('{name}', removed?.name || ''), {
    onUndo: () => {
      state = prev;
      saveState();
      renderRows();
      syncControlsFromState();
      updateOutputs();
    }
  });
}

function renderStackedBar(container, segments) {
  container.replaceChildren();
  const total = segments.reduce((s, seg) => s + seg.pct, 0);
  if (total <= 0) return;
  for (const seg of segments) {
    if (seg.pct <= 0.05) continue;
    const piece = document.createElement('div');
    piece.className = 'bar-seg';
    piece.style.width = `${(seg.pct / total) * 100}%`;
    piece.style.background = seg.color;
    piece.title = `${seg.name}: ${Calc.formatPct(seg.pct, 1)}`;
    container.append(piece);
  }
}

function updateOutputs() {
  const t = currentStrings();
  const res = Calc.calculateRebalance({
    rows: state.rows,
    currency: state.currency,
    mode: state.mode,
    cashFlow: state.cashFlow,
    minTrade: state.minTrade,
    wholeShares: state.showPrices && state.wholeShares
  });
  lastResult = res;

  el('kpiCurrent').textContent = Calc.formatMoney(res.currentTotal, res.currency);
  el('kpiProjected').textContent = Calc.formatMoney(res.projectedTotal, res.currency);

  const banner = el('statusBanner');
  const statusText = el('statusText');
  const normalizeBtn = el('normalizeBtn');
  if (res.status === 'ok') {
    banner.hidden = true;
    normalizeBtn.hidden = true;
  } else {
    banner.hidden = false;
    normalizeBtn.hidden = res.status !== 'target-mismatch';
    const map = {
      'target-mismatch': t.warnTargetMismatch.replace('{sum}', Calc.formatPct(res.targetSum, 1)),
      'zero-target': t.warnZeroTarget,
      'negative-total': t.warnNegativeTotal,
      'empty': t.warnEmpty,
      'zero-total': t.warnZeroTotal
    };
    statusText.textContent = map[res.status] || '';
  }

  const effBadge = el('effectiveBadge');
  if (res.status === 'ok' && res.effectiveMode === 'sell-only') {
    effBadge.hidden = false;
    effBadge.textContent = t.modeSellOnlyBadge;
  } else {
    effBadge.hidden = true;
  }

  const targetSumEl = el('statTargetSum');
  targetSumEl.textContent = Calc.formatPct(res.targetSum, 1);
  targetSumEl.classList.toggle('warn', res.status === 'target-mismatch' || res.status === 'zero-target');

  el('statMaxDrift').textContent =
    `${Calc.formatPct(res.maxAbsDriftBefore, 1)} → ${Calc.formatPct(res.maxAbsDriftAfter, 1)}`;
  el('statTotalBuy').textContent = Calc.formatMoney(res.totalBuy, res.currency);
  el('statTotalSell').textContent = Calc.formatMoney(res.totalSell, res.currency);
  el('statUnallocated').textContent = Calc.formatMoney(res.unallocatedCash, res.currency);

  const zeroSellNote = el('zeroSellNote');
  const zeroSellLabel = el('zeroSellLabel');
  const zeroSellValue = el('zeroSellValue');
  if (res.status === 'ok' && state.mode === 'buy-only' && state.cashFlow >= 0) {
    zeroSellNote.hidden = false;
    if (res.zeroSellExtraCash === null) {
      zeroSellLabel.textContent = t.zeroSellImpossible;
      zeroSellValue.textContent = '—';
    } else if (res.zeroSellExtraCash <= (res.currency === 'JPY' || res.currency === 'TWD' || res.currency === 'KRW' ? 1 : 0.01)) {
      zeroSellLabel.textContent = t.zeroSellReady;
      zeroSellValue.textContent = '✓';
    } else {
      zeroSellLabel.textContent = t.zeroSellNeeded;
      zeroSellValue.textContent = '+' + Calc.formatMoney(res.zeroSellExtraCash, res.currency);
    }
  } else {
    zeroSellNote.hidden = true;
  }

  el('copyPlanBtn').disabled = res.status !== 'ok';
  el('sharePlanBtn').disabled = res.status !== 'ok';

  // Update individual row readouts in place so inputs keep focus & caret!
  for (const r of res.rows) {
    const refs = rowRefs.get(r.id);
    if (!refs) continue;
    refs.dot.style.background = r.color;
    refs.driftMain.textContent = Calc.formatPct(r.currentPct, 1);
    refs.driftSub.textContent = Calc.formatPct(r.driftPct, 1, true);
    refs.driftSub.className = 'drift-sub ' + (r.driftPct > 0.15 ? 'pos' : (r.driftPct < -0.15 ? 'neg' : ''));

    if (r.action === 'buy') {
      refs.badge.className = 'action-badge buy';
      refs.badge.textContent = `${t.actionBuy} ${Calc.formatMoney(r.trade, res.currency)}`;
    } else if (r.action === 'sell') {
      refs.badge.className = 'action-badge sell';
      refs.badge.textContent = `${t.actionSell} ${Calc.formatMoney(-r.trade, res.currency)}`;
    } else {
      refs.badge.className = 'action-badge hold';
      refs.badge.textContent = t.actionHold;
    }

    if (state.showPrices && r.price > 0 && r.action !== 'hold') {
      if (state.wholeShares && r.shares !== null) {
        refs.sharesSub.textContent = `${Math.abs(r.shares)} ${t.sharesShort}`;
      } else if (r.approxShares !== null) {
        refs.sharesSub.textContent = `${t.numApprox} ${Math.abs(r.approxShares).toFixed(2)} ${t.sharesShort}`;
      } else {
        refs.sharesSub.textContent = '';
      }
    } else {
      refs.sharesSub.textContent = '';
    }

    refs.afterVal.textContent = Calc.formatPct(r.afterPct, 1);
  }

  // Allocation comparison bars + legend
  renderStackedBar(el('barCurrent'), res.rows.map(r => ({ name: r.name, pct: r.currentPct, color: r.color })));
  renderStackedBar(el('barAfter'), res.rows.map(r => ({ name: r.name, pct: r.afterPct, color: r.color })));
  renderStackedBar(el('barTarget'), res.rows.map(r => ({ name: r.name, pct: r.target, color: r.color })));

  const legend = el('allocLegend');
  legend.replaceChildren();
  for (const r of res.rows) {
    const li = document.createElement('li');
    const sw = document.createElement('span');
    sw.className = 'swatch';
    sw.style.background = r.color;
    const lbl = document.createElement('span');
    lbl.textContent = `${r.name} ${Calc.formatPct(r.target, 1)}`;
    li.append(sw, lbl);
    legend.append(li);
  }
}

function buildPlanSummary() {
  if (!lastResult || lastResult.status !== 'ok') return '';
  const t = currentStrings();
  const r = lastResult;
  const modeText = r.effectiveMode === 'sell-only'
    ? t.modeSellOnlyBadge
    : (r.effectiveMode === 'both' ? t.modeBoth : t.modeBuyOnly);
  const lines = [
    `${t.planHeader} (${r.currency})`,
    `${t.planMode}: ${modeText}`,
    `${t.planCurrent}: ${Calc.formatMoney(r.currentTotal, r.currency)} | ${t.planCash}: ${Calc.formatMoney(r.cashFlow, r.currency, { signed: true })}`,
    `${t.planDrift}: ${Calc.formatPct(r.maxAbsDriftBefore, 1)} → ${Calc.formatPct(r.maxAbsDriftAfter, 1)}`,
    '---'
  ];
  for (const row of r.rows) {
    const act = row.action === 'buy'
      ? `${t.actionBuy} ${Calc.formatMoney(row.trade, r.currency)}`
      : (row.action === 'sell' ? `${t.actionSell} ${Calc.formatMoney(-row.trade, r.currency)}` : t.actionHold);
    const shareNote = state.showPrices && row.price > 0 && row.action !== 'hold'
      ? (state.wholeShares && row.shares !== null
          ? ` (${Math.abs(row.shares)} ${t.sharesShort})`
          : (row.approxShares !== null ? ` (${t.numApprox} ${Math.abs(row.approxShares).toFixed(2)} ${t.sharesShort})` : ''))
      : '';
    lines.push(`${row.name}: ${act}${shareNote} [${Calc.formatPct(row.currentPct, 1)} → ${Calc.formatPct(row.afterPct, 1)} / ${Calc.formatPct(row.target, 1)}]`);
  }
  lines.push('---');
  lines.push(`${t.planTotalBuy}: ${Calc.formatMoney(r.totalBuy, r.currency)} | ${t.planTotalSell}: ${Calc.formatMoney(r.totalSell, r.currency)} | ${t.planCashLeft}: ${Calc.formatMoney(r.unallocatedCash, r.currency)}`);
  lines.push(t.planNote);
  return lines.join('\n');
}

async function copyText(text) {
  const t = currentStrings();
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      showToast(t.copied);
      return;
    }
  } catch { /* fall through to legacy copy */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.append(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    showToast(ok ? t.copied : t.copyFailed);
  } catch {
    showToast(t.copyFailed);
  }
}

// Event bindings
el('version').textContent = RELEASE;
populateStaticSelects();

languageSelect.addEventListener('change', () => {
  choice = matchLanguage(languageSelect.value);
  try {
    if (choice) localStorage.setItem(langStorageKey, choice);
    else localStorage.removeItem(langStorageKey);
  } catch {}
  if (location.protocol !== 'file:') {
    const url = new URL(location.href);
    url.searchParams.delete('lang');
    history.replaceState(null, '', url);
  }
  translate();
});

window.addEventListener('languagechange', () => { if (!choice) translate(); });

el('help').addEventListener('click', () => dialog.showModal());
document.addEventListener('keydown', event => {
  const tag = event.target?.tagName;
  if (event.key === '?' && !event.ctrlKey && !event.metaKey && !event.altKey &&
      tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT' && !dialog.open) {
    event.preventDefault();
    dialog.showModal();
  }
});

el('cashFlowInput').addEventListener('input', event => {
  const n = Calc.parseNumber(event.target.value);
  state.cashFlow = Number.isFinite(n) ? n : 0;
  saveState();
  updateOutputs();
});

el('minTradeInput').addEventListener('input', event => {
  const n = Calc.parseNumber(event.target.value);
  state.minTrade = Number.isFinite(n) && n >= 0 ? n : 0;
  saveState();
  updateOutputs();
});

el('modeBuyOnly').addEventListener('click', () => {
  if (state.mode === 'buy-only') return;
  state.mode = 'buy-only';
  saveState();
  syncControlsFromState();
  updateOutputs();
});

el('modeBoth').addEventListener('click', () => {
  if (state.mode === 'both') return;
  state.mode = 'both';
  saveState();
  syncControlsFromState();
  updateOutputs();
});

el('currencySelect').addEventListener('change', event => {
  if (!Object.hasOwn(Calc.CURRENCIES, event.target.value)) return;
  state.currency = event.target.value;
  saveState();
  syncControlsFromState();
  updateOutputs();
});

el('presetSelect').addEventListener('change', event => {
  const key = event.target.value;
  if (!key || !Object.hasOwn(Calc.PRESETS, key)) return;
  const prev = cloneState(state);
  state = buildPresetState(key);
  event.target.value = '';
  saveState();
  renderRows();
  syncControlsFromState();
  updateOutputs();
  showToast(currentStrings().resetToast, {
    onUndo: () => {
      state = prev;
      saveState();
      renderRows();
      syncControlsFromState();
      updateOutputs();
    }
  });
});

el('showPricesToggle').addEventListener('change', event => {
  state.showPrices = event.target.checked;
  if (!state.showPrices) state.wholeShares = false;
  saveState();
  syncControlsFromState();
  updateOutputs();
});

el('wholeSharesToggle').addEventListener('change', event => {
  state.wholeShares = event.target.checked;
  saveState();
  updateOutputs();
});

el('addAssetBtn').addEventListener('click', () => {
  if (state.rows.length >= 100) return;
  const newRow = {
    id: makeRowId(),
    name: '',
    value: 0,
    target: 0,
    price: 0
  };
  state.rows.push(newRow);
  saveState();
  renderRows();
  updateOutputs();
  const input = document.querySelector(`.holding-row[data-id="${newRow.id}"] .cell-asset input`);
  input?.focus();
});

el('normalizeBtn').addEventListener('click', () => {
  const prev = cloneState(state);
  state.rows = Calc.normalizeTargets(state.rows);
  saveState();
  renderRows();
  updateOutputs();
  showToast(currentStrings().normalizedToast, {
    onUndo: () => {
      state = prev;
      saveState();
      renderRows();
      updateOutputs();
    }
  });
});

el('copyPlanBtn').addEventListener('click', () => {
  const text = buildPlanSummary();
  if (text) copyText(text);
});

el('sharePlanBtn').addEventListener('click', async () => {
  const text = buildPlanSummary();
  if (!text) return;
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: currentStrings().appTitle, text });
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }
  await copyText(text);
});

el('exportBtn').addEventListener('click', () => {
  const payload = {
    app: 'rebalance-calc',
    version: typeof RELEASE === 'string' ? RELEASE : 'v001',
    exportedAt: new Date().toISOString(),
    ...cloneState(state)
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.setAttribute('href', url);
  a.download = `rebalance-calc-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showToast(currentStrings().exported);
});

el('importBtn').addEventListener('click', () => el('importFile').click());
el('importFile').addEventListener('change', async event => {
  const file = event.target.files?.[0];
  event.target.value = '';
  if (!file) return;
  try {
    const text = await file.text();
    const validated = Calc.validatePortfolioImport(JSON.parse(text));
    const prev = cloneState(state);
    state = {
      ...validated,
      showPrices: validated.rows.some(r => r.price > 0)
    };
    saveState();
    renderRows();
    syncControlsFromState();
    updateOutputs();
    showToast(currentStrings().imported, {
      onUndo: () => {
        state = prev;
        saveState();
        renderRows();
        syncControlsFromState();
        updateOutputs();
      }
    });
  } catch {
    showToast(currentStrings().importFailed, { durationMs: 3200 });
  }
});

el('resetBtn').addEventListener('click', () => {
  const prev = cloneState(state);
  state = buildPresetState(Calc.defaultPresetForLocale(activeLang()));
  saveState();
  renderRows();
  syncControlsFromState();
  updateOutputs();
  showToast(currentStrings().resetToast, {
    onUndo: () => {
      state = prev;
      saveState();
      renderRows();
      syncControlsFromState();
      updateOutputs();
    }
  });
});

el('clearBtn').addEventListener('click', () => {
  const prev = cloneState(state);
  state = {
    ...cloneState(state),
    cashFlow: 0,
    rows: []
  };
  saveState();
  renderRows();
  syncControlsFromState();
  updateOutputs();
  showToast(currentStrings().clearedToast, {
    onUndo: () => {
      state = prev;
      saveState();
      renderRows();
      syncControlsFromState();
      updateOutputs();
    }
  });
});

el('crashReload').addEventListener('click', () => {
  el('crashOverlay').hidden = true;
  try {
    renderRows();
    syncControlsFromState();
    updateOutputs();
  } catch { /* stay visible if recovery fails */ }
});
el('crashReset').addEventListener('click', () => {
  try { localStorage.removeItem(stateStorageKey); } catch {}
  state = buildPresetState(Calc.defaultPresetForLocale(activeLang()));
  saveState();
  el('crashOverlay').hidden = true;
  renderRows();
  syncControlsFromState();
  updateOutputs();
});

translate();
