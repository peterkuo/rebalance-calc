'use strict';

(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.RebalanceCalc = api;
})(typeof globalThis !== 'undefined' ? globalThis : window, function () {
  const CURRENCIES = Object.freeze({
    USD: { code: 'USD', symbol: '$', decimals: 2, label: 'USD ($)' },
    TWD: { code: 'TWD', symbol: 'NT$', decimals: 0, label: 'TWD (NT$)' },
    EUR: { code: 'EUR', symbol: '€', decimals: 2, label: 'EUR (€)' },
    JPY: { code: 'JPY', symbol: '¥', decimals: 0, label: 'JPY (¥)' },
    GBP: { code: 'GBP', symbol: '£', decimals: 2, label: 'GBP (£)' },
    CAD: { code: 'CAD', symbol: 'CA$', decimals: 2, label: 'CAD (CA$)' },
    AUD: { code: 'AUD', symbol: 'A$', decimals: 2, label: 'AUD (A$)' },
    SGD: { code: 'SGD', symbol: 'S$', decimals: 2, label: 'SGD (S$)' },
    HKD: { code: 'HKD', symbol: 'HK$', decimals: 2, label: 'HKD (HK$)' },
    KRW: { code: 'KRW', symbol: '₩', decimals: 0, label: 'KRW (₩)' },
    CNY: { code: 'CNY', symbol: '¥', decimals: 2, label: 'CNY (¥)' }
  });

  const PALETTE = Object.freeze([
    '#235347', '#4f7d70', '#8aa89d', '#c39a54',
    '#5e728c', '#986a62', '#6e8460', '#847893',
    '#3e6678', '#b08463'
  ]);

  const PRESETS = Object.freeze({
    'classic-60-40': {
      currency: 'USD',
      cashFlow: 5000,
      rows: [
        { name: 'VTI', value: 54000, target: 45, price: 280 },
        { name: 'VXUS', value: 11500, target: 15, price: 62 },
        { name: 'BND', value: 28500, target: 30, price: 73 },
        { name: 'SGOV', value: 6000, target: 10, price: 100.5 }
      ]
    },
    'three-fund': {
      currency: 'USD',
      cashFlow: 2000,
      rows: [
        { name: 'VTI', value: 58000, target: 50, price: 280 },
        { name: 'VXUS', value: 24000, target: 30, price: 62 },
        { name: 'BND', value: 18000, target: 20, price: 73 }
      ]
    },
    'all-weather': {
      currency: 'USD',
      cashFlow: 3000,
      rows: [
        { name: 'VTI', value: 38000, target: 30, price: 280 },
        { name: 'TLT', value: 33000, target: 40, price: 92 },
        { name: 'IEF', value: 14000, target: 15, price: 94 },
        { name: 'GLD', value: 9500, target: 7.5, price: 245 },
        { name: 'DBC', value: 5500, target: 7.5, price: 22 }
      ]
    },
    'tw-core': {
      currency: 'TWD',
      cashFlow: 30000,
      rows: [
        { name: '0050', value: 580000, target: 50, price: 195 },
        { name: '00878', value: 270000, target: 30, price: 22.5 },
        { name: '00679B', value: 150000, target: 20, price: 29.8 }
      ]
    }
  });

  function getCurrency(code) {
    return Object.hasOwn(CURRENCIES, code) ? CURRENCIES[code] : CURRENCIES.USD;
  }

  function defaultCurrencyForLocale(lang) {
    if (lang === 'zh-TW') return 'TWD';
    if (lang === 'zh-CN') return 'CNY';
    if (lang === 'ja') return 'JPY';
    if (lang === 'ko') return 'KRW';
    if (['de', 'fr', 'es', 'it', 'pt'].includes(lang)) return 'EUR';
    return 'USD';
  }

  function defaultPresetForLocale(lang) {
    return lang === 'zh-TW' ? 'tw-core' : 'classic-60-40';
  }

  function parseNumber(raw) {
    if (typeof raw === 'number') return Number.isFinite(raw) ? raw : NaN;
    if (typeof raw !== 'string') return NaN;
    const cleaned = raw.replace(/[,\s_$€£¥₩NTCAHKS+]/gi, '').replace(/\u2212/g, '-').trim();
    if (cleaned === '' || cleaned === '-') return 0;
    const n = Number(cleaned);
    return Number.isFinite(n) ? n : NaN;
  }

  function roundToStep(value, decimals) {
    const factor = Math.pow(10, decimals);
    return Math.round((value + Number.EPSILON * (value >= 0 ? 1 : -1)) * factor) / factor;
  }

  function formatMoney(value, currencyCode = 'USD', opts = {}) {
    const cur = getCurrency(currencyCode);
    const decimals = Number.isInteger(opts.decimals) ? opts.decimals : cur.decimals;
    const num = Number.isFinite(value) ? value : 0;
    const abs = Math.abs(num);
    const formatted = abs.toLocaleString('en-US', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals
    });
    const sign = num < -Math.pow(10, -(decimals + 1)) ? '−' : (opts.signed && num > Math.pow(10, -(decimals + 1)) ? '+' : '');
    return `${sign}${cur.symbol}${formatted}`;
  }

  function formatPct(value, digits = 1, signed = false) {
    const num = Number.isFinite(value) ? value : 0;
    const epsilon = Math.pow(10, -(digits + 1)) / 2;
    const abs = Math.abs(num) < epsilon ? 0 : Math.abs(num);
    const sign = num <= -epsilon ? '−' : (signed && num >= epsilon ? '+' : '');
    return `${sign}${abs.toFixed(digits)}%`;
  }

  function normalizeTargets(rows) {
    const valid = rows.map(r => Math.max(0, Number.isFinite(r.target) ? r.target : 0));
    const sum = valid.reduce((a, b) => a + b, 0);
    if (sum <= 0) return rows.map(r => ({ ...r }));
    const scaled = valid.map(w => (w / sum) * 100);
    // Round to 2 decimals with exact 100.00 sum using largest remainder.
    const ints = scaled.map(v => Math.floor(v * 100 + 1e-9));
    let rem = 10000 - ints.reduce((a, b) => a + b, 0);
    const order = scaled
      .map((v, idx) => ({ idx, frac: v * 100 - ints[idx] }))
      .sort((a, b) => b.frac - a.frac);
    for (let i = 0; i < order.length && rem > 0; i++) {
      ints[order[i].idx] += 1;
      rem -= 1;
    }
    return rows.map((r, idx) => ({ ...r, target: ints[idx] / 100 }));
  }

  // Exact buy-only water-filling: equalizes post-buy (value / weight) across funded assets.
  function waterFillBuy(items, cash) {
    const alloc = new Array(items.length).fill(0);
    if (cash <= 0 || items.length === 0) return alloc;
    const active = items
      .map((it, idx) => ({ idx, value: it.value, weight: it.weight, ratio: it.value / it.weight }))
      .sort((a, b) => a.ratio - b.ratio);

    let remaining = cash;
    let wSum = 0;
    let level = active[0].ratio;

    for (let i = 0; i < active.length; i++) {
      wSum += active[i].weight;
      const curRatio = active[i].ratio;
      const nextRatio = i + 1 < active.length ? active[i + 1].ratio : Infinity;
      const needed = (nextRatio - curRatio) * wSum;
      if (!Number.isFinite(nextRatio) || remaining <= needed + 1e-12) {
        level = curRatio + remaining / wSum;
        remaining = 0;
        break;
      }
      remaining -= needed;
      level = nextRatio;
    }

    for (const a of active) {
      alloc[a.idx] = Math.max(0, level * a.weight - a.value);
    }
    return alloc;
  }

  // Exact sell-only water-filling for withdrawals in buy-only mode.
  function waterFillSell(values, weights, withdraw) {
    const alloc = new Array(values.length).fill(0);
    let remaining = withdraw;
    if (remaining <= 0) return alloc;

    // First liquidate assets with target === 0.
    const zeroTargetTotal = values.reduce((acc, v, i) => (weights[i] <= 0 ? acc + v : acc), 0);
    if (zeroTargetTotal > 0) {
      const take = Math.min(remaining, zeroTargetTotal);
      for (let i = 0; i < values.length; i++) {
        if (weights[i] <= 0 && values[i] > 0) {
          alloc[i] = -(take * (values[i] / zeroTargetTotal));
        }
      }
      remaining -= take;
    }
    if (remaining <= 1e-12) return alloc;

    const active = [];
    for (let i = 0; i < values.length; i++) {
      if (weights[i] > 0 && values[i] > 0) {
        active.push({ idx: i, value: values[i], weight: weights[i], ratio: values[i] / weights[i] });
      }
    }
    active.sort((a, b) => b.ratio - a.ratio);
    if (active.length === 0) return alloc;

    let wSum = 0;
    let level = active[0].ratio;
    for (let i = 0; i < active.length; i++) {
      wSum += active[i].weight;
      const curRatio = active[i].ratio;
      const nextRatio = i + 1 < active.length ? active[i + 1].ratio : 0;
      const canDrain = (curRatio - nextRatio) * wSum;
      if (remaining <= canDrain + 1e-12) {
        level = Math.max(0, curRatio - remaining / wSum);
        remaining = 0;
        break;
      }
      remaining -= canDrain;
      level = nextRatio;
    }
    for (const a of active) {
      const cut = Math.max(0, a.value - level * a.weight);
      alloc[a.idx] -= Math.min(a.value, cut);
    }
    return alloc;
  }

  function roundBuysWithinBudget(rawBuys, budget, decimals) {
    const scale = Math.pow(10, decimals);
    const budgetUnits = Math.floor(budget * scale + 1e-9);
    const floors = rawBuys.map(v => Math.max(0, Math.floor(v * scale + 1e-9)));
    let used = floors.reduce((a, b) => a + b, 0);
    let rem = Math.max(0, budgetUnits - used);
    if (rem > 0) {
      const order = rawBuys
        .map((v, idx) => ({ idx, frac: v * scale - floors[idx], raw: v }))
        .filter(x => x.raw > 0)
        .sort((a, b) => b.frac - a.frac);
      for (let i = 0; i < order.length && rem > 0; i++) {
        floors[order[i].idx] += 1;
        rem -= 1;
      }
    }
    return floors.map(u => u / scale);
  }

  function roundSellsWithinBudget(rawSellsNeg, withdraw, decimals) {
    const pos = rawSellsNeg.map(v => Math.max(0, -v));
    return roundBuysWithinBudget(pos, withdraw, decimals).map(v => (v === 0 ? 0 : -v));
  }

  function roundBalancedTrades(rawTrades, netCashFlow, decimals) {
    const scale = Math.pow(10, decimals);
    const rounded = rawTrades.map(v => Math.round(v * scale));
    const targetUnits = Math.round(netCashFlow * scale);
    let diff = targetUnits - rounded.reduce((a, b) => a + b, 0);
    if (diff !== 0) {
      const order = rawTrades
        .map((v, idx) => ({ idx, err: v * scale - rounded[idx], mag: Math.abs(v) }))
        .filter(x => x.mag > 0)
        .sort((a, b) => (diff > 0 ? b.err - a.err : a.err - b.err));
      for (let i = 0; i < order.length && diff !== 0; i++) {
        const step = diff > 0 ? 1 : -1;
        rounded[order[i].idx] += step;
        diff -= step;
      }
    }
    return rounded.map(u => (u === 0 ? 0 : u / scale));
  }

  function calculateRebalance(input) {
    const rows = Array.isArray(input?.rows) ? input.rows : [];
    const cur = getCurrency(input?.currency);
    const decimals = cur.decimals;
    const mode = input?.mode === 'both' ? 'both' : 'buy-only';
    const rawCashFlow = Number.isFinite(input?.cashFlow) ? input.cashFlow : 0;
    const minTrade = Math.max(0, Number.isFinite(input?.minTrade) ? input.minTrade : 0);
    const wholeShares = Boolean(input?.wholeShares);

    const sanitized = rows.map((r, i) => ({
      id: r.id || 'row-' + i,
      name: String(r.name ?? '').trim() || `Asset ${i + 1}`,
      value: Math.max(0, Number.isFinite(r.value) ? r.value : 0),
      target: Math.max(0, Number.isFinite(r.target) ? r.target : 0),
      price: Number.isFinite(r.price) && r.price > 0 ? r.price : 0,
      color: PALETTE[i % PALETTE.length]
    }));

    const currentTotal = roundToStep(sanitized.reduce((s, r) => s + r.value, 0), decimals);
    const targetSum = roundToStep(sanitized.reduce((s, r) => s + r.target, 0), 2);
    const projectedTotal = roundToStep(currentTotal + rawCashFlow, decimals);

    let status = 'ok';
    if (sanitized.length === 0) status = 'empty';
    else if (targetSum <= 0) status = 'zero-target';
    else if (Math.abs(targetSum - 100) > 0.05) status = 'target-mismatch';
    else if (projectedTotal < -Math.pow(10, -(decimals + 1))) status = 'negative-total';
    else if (projectedTotal === 0) status = 'zero-total';

    const weights = sanitized.map(r => (targetSum > 0 ? r.target / targetSum : 0));
    const currentPcts = sanitized.map(r => (currentTotal > 0 ? (r.value / currentTotal) * 100 : 0));
    const maxAbsDriftBefore = sanitized.length && currentTotal > 0
      ? Math.max(...sanitized.map((r, i) => Math.abs(currentPcts[i] - r.target)))
      : 0;

    // Zero-sell exact balance requirement calculation (independent of whether cashFlow is enough)
    let zeroSellTotalNeeded = null;
    let zeroSellExtraCash = null;
    if (status === 'ok' || status === 'target-mismatch') {
      const hasZeroTargetWithValue = sanitized.some((r, i) => r.value > 0 && weights[i] <= 0);
      if (!hasZeroTargetWithValue && weights.some(w => w > 0)) {
        let maxRatio = 0;
        for (let i = 0; i < sanitized.length; i++) {
          if (weights[i] > 0) {
            maxRatio = Math.max(maxRatio, sanitized[i].value / weights[i]);
          }
        }
        zeroSellTotalNeeded = roundToStep(maxRatio, decimals);
        zeroSellExtraCash = roundToStep(Math.max(0, maxRatio - projectedTotal), decimals);
      }
    }

    if (status !== 'ok') {
      return {
        status,
        effectiveMode: mode,
        currency: cur.code,
        currentTotal,
        cashFlow: rawCashFlow,
        projectedTotal,
        targetSum,
        totalBuy: 0,
        totalSell: 0,
        unallocatedCash: 0,
        maxAbsDriftBefore,
        maxAbsDriftAfter: maxAbsDriftBefore,
        zeroSellTotalNeeded,
        zeroSellExtraCash,
        rows: sanitized.map((r, i) => ({
          ...r,
          currentPct: currentPcts[i],
          driftPct: currentPcts[i] - r.target,
          targetValue: 0,
          rawTrade: 0,
          trade: 0,
          shares: null,
          approxShares: r.price > 0 ? 0 : null,
          afterValue: r.value,
          afterPct: currentPcts[i],
          afterDriftPct: currentPcts[i] - r.target,
          action: 'hold'
        }))
      };
    }

    const effectiveMode = mode === 'buy-only' && rawCashFlow < 0 ? 'sell-only' : mode;
    let trades = new Array(sanitized.length).fill(0);
    const targetValues = sanitized.map((r, i) => projectedTotal * weights[i]);

    if (effectiveMode === 'both') {
      const rawDeltas = sanitized.map((r, i) => targetValues[i] - r.value);
      trades = roundBalancedTrades(rawDeltas, rawCashFlow, decimals);
      if (minTrade > 0) {
        trades = trades.map(t => (Math.abs(t) < minTrade ? 0 : t));
      }
    } else if (effectiveMode === 'buy-only') {
      if (rawCashFlow > 0) {
        let excluded = new Set();
        let best = new Array(sanitized.length).fill(0);
        for (let iter = 0; iter <= sanitized.length; iter++) {
          const eligible = [];
          const idxMap = [];
          for (let i = 0; i < sanitized.length; i++) {
            if (weights[i] > 0 && !excluded.has(i)) {
              eligible.push({ value: sanitized[i].value, weight: weights[i] });
              idxMap.push(i);
            }
          }
          if (eligible.length === 0) {
            best = new Array(sanitized.length).fill(0);
            break;
          }
          const subRaw = waterFillBuy(eligible, rawCashFlow);
          const subRounded = roundBuysWithinBudget(subRaw, rawCashFlow, decimals);
          best = new Array(sanitized.length).fill(0);
          let dropped = false;
          for (let j = 0; j < idxMap.length; j++) {
            const origIdx = idxMap[j];
            if (minTrade > 0 && subRounded[j] > 0 && subRounded[j] < minTrade) {
              excluded.add(origIdx);
              dropped = true;
            } else {
              best[origIdx] = subRounded[j];
            }
          }
          if (!dropped) break;
        }
        trades = best;
      }
    } else if (effectiveMode === 'sell-only') {
      const withdraw = Math.abs(rawCashFlow);
      const rawSells = waterFillSell(
        sanitized.map(r => r.value),
        weights,
        withdraw
      );
      trades = roundSellsWithinBudget(rawSells, withdraw, decimals);
      if (minTrade > 0) {
        trades = trades.map(t => (Math.abs(t) < minTrade ? 0 : t));
      }
    }

    const eps = Math.pow(10, -(decimals + 1));
    const finalRows = sanitized.map((r, i) => {
      const rawTrade = trades[i];
      let trade = rawTrade;
      let shares = null;
      const approxShares = r.price > 0 ? rawTrade / r.price : null;

      if (wholeShares && r.price > 0 && Math.abs(rawTrade) > eps) {
        const whole = Math.floor((Math.abs(rawTrade) + 1e-9) / r.price);
        shares = rawTrade > 0 ? whole : -whole;
        trade = roundToStep(shares * r.price, decimals);
      }

      const afterValue = roundToStep(Math.max(0, r.value + trade), decimals);
      const action = trade > eps ? 'buy' : (trade < -eps ? 'sell' : 'hold');
      return {
        ...r,
        currentPct: currentPcts[i],
        driftPct: currentPcts[i] - r.target,
        targetValue: roundToStep(targetValues[i], decimals),
        rawTrade,
        trade,
        shares,
        approxShares,
        afterValue,
        action
      };
    });

    const totalBuy = roundToStep(finalRows.reduce((s, r) => s + (r.trade > 0 ? r.trade : 0), 0), decimals);
    const totalSell = roundToStep(finalRows.reduce((s, r) => s + (r.trade < 0 ? -r.trade : 0), 0), decimals);
    const investedAfter = roundToStep(finalRows.reduce((s, r) => s + r.afterValue, 0), decimals);
    const unallocatedCash = roundToStep(rawCashFlow - (totalBuy - totalSell), decimals);

    for (const r of finalRows) {
      r.afterPct = investedAfter > 0 ? (r.afterValue / investedAfter) * 100 : 0;
      r.afterDriftPct = r.afterPct - r.target;
    }

    const maxAbsDriftAfter = finalRows.length && investedAfter > 0
      ? Math.max(...finalRows.map(r => Math.abs(r.afterDriftPct)))
      : 0;

    return {
      status,
      effectiveMode,
      currency: cur.code,
      currentTotal,
      cashFlow: rawCashFlow,
      projectedTotal,
      investedAfter,
      targetSum,
      totalBuy,
      totalSell,
      unallocatedCash,
      maxAbsDriftBefore,
      maxAbsDriftAfter,
      zeroSellTotalNeeded,
      zeroSellExtraCash,
      rows: finalRows
    };
  }

  function validatePortfolioImport(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) {
      throw new Error('Invalid JSON object');
    }
    const rawRows = Array.isArray(data.rows) ? data.rows : null;
    if (!rawRows || rawRows.length === 0 || rawRows.length > 100) {
      throw new Error('Expected 1–100 holdings in "rows"');
    }
    const rows = rawRows.map((item, idx) => {
      if (!item || typeof item !== 'object') throw new Error(`Invalid row at index ${idx}`);
      const name = String(item.name ?? '').trim().slice(0, 40) || `Asset ${idx + 1}`;
      const value = Number(item.value);
      const target = Number(item.target);
      const price = item.price === null || item.price === undefined || item.price === '' ? 0 : Number(item.price);
      if (!Number.isFinite(value) || value < 0) throw new Error(`Invalid value for ${name}`);
      if (!Number.isFinite(target) || target < 0 || target > 1000) throw new Error(`Invalid target for ${name}`);
      if (!Number.isFinite(price) || price < 0) throw new Error(`Invalid price for ${name}`);
      return { id: 'imp-' + idx + '-' + Math.random().toString(36).slice(2, 7), name, value, target, price };
    });
    const currency = Object.hasOwn(CURRENCIES, data.currency) ? data.currency : 'USD';
    const mode = data.mode === 'both' ? 'both' : 'buy-only';
    const cashFlow = Number.isFinite(Number(data.cashFlow)) ? Number(data.cashFlow) : 0;
    const minTrade = Number.isFinite(Number(data.minTrade)) ? Math.max(0, Number(data.minTrade)) : 0;
    const wholeShares = Boolean(data.wholeShares);
    return { schemaVersion: 1, currency, mode, cashFlow, minTrade, wholeShares, rows };
  }

  return {
    CURRENCIES,
    PALETTE,
    PRESETS,
    getCurrency,
    defaultCurrencyForLocale,
    defaultPresetForLocale,
    parseNumber,
    roundToStep,
    formatMoney,
    formatPct,
    normalizeTargets,
    calculateRebalance,
    validatePortfolioImport
  };
});
