import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import { fixedHTML } from './history.mjs';
import { offlineHTML } from './offline.mjs';
import { isAllowedPreviewFile } from './preview.mjs';
import { validateDirectoryNames } from './directory-names.mjs';

const require = createRequire(import.meta.url);
const { messages, detectLanguage } = require('../locales.js');
const Calc = require('../calc.js');
const read = file => readFileSync(file, 'utf8').replaceAll('\r\n', '\n');

test('manual update instructions require a visible update control', () => {
  const page = read('index.html');
  assert.match(page, /id="update"[^>]*hidden[^>]*>[^<]*<\/button>\s*<p data-text="browserUpdates"/);
  assert.match(read('style.css'), /#update\[hidden\]\s*\{\s*display:\s*none/);
  assert.match(page, /id="offline"[\s\S]*?<\/a>\s*<p data-text="downloadHelp"/);
  assert.doesNotMatch(read('offline.html'), /data-text="(?:updates|browserUpdates|downloadHelp)"/);
});

test('Beta bilingual UI (en + zh-TW) complete labels and primary language fallback', () => {
  assert.deepEqual(Object.keys(messages).sort(), ['en', 'zh-TW']);
  for (const [lang, t] of Object.entries(messages)) {
    assert.equal(detectLanguage([lang]), lang);
    for (const field of Object.keys(messages.en)) assert.ok(t[field]?.trim(), lang + ' ' + field);
    for (const [, field] of read('index.html').matchAll(/data-(?:text|rich|aria-label)="([^"]+)"/g)) {
      assert.ok(t[field], lang + ' missing ' + field);
    }
  }
  assert.equal(detectLanguage(['pl-PL', 'zh-TW']), 'en');
  assert.equal(detectLanguage(['zh-Hant-CN']), 'zh-TW');
  assert.equal(detectLanguage(['zh-Hans-CN']), 'en');
  assert.equal(detectLanguage(['zh-HK']), 'zh-TW');
  assert.equal(detectLanguage([], 'en-US'), 'en');
});

test('one portable offline file with same version, full license, and strict link whitelist', () => {
  const html = read('offline.html');
  assert.equal(html, offlineHTML(), 'Rebuild with node tools/offline.mjs');
  assert.ok(html.includes(read('LICENSE').trimEnd()));
  assert.match(read('version.js').trim(), /^const RELEASE = 'v(?:\d{3}|[1-9]\d{3,})';$/);
  assert.ok(html.includes(read('version.js').trim()));
  const stripped = html
    .replace(/<a id="feedback" href="https:\/\/peterkuo\.github\.io\/webApps\/feedback\/\?[^"]*" target="_blank" rel="noopener noreferrer" data-text="feedback">[^<]*<\/a>/g, '')
    .replace(/<a id="otherApps" href="https:\/\/peterkuo\.github\.io\/webApps\/" target="_blank" rel="noopener noreferrer" data-text="otherApps">[^<]*<\/a>/g, '');
  assert.doesNotMatch(stripped, /(?:href|src)\s*=|goatcounter|google-site-verification/i);
  assert.match(html, /id="feedback" href="https:\/\/peterkuo\.github\.io\/webApps\/feedback\/\?app=rebalance-calc&amp;lang=en"/);
  assert.doesNotMatch(read('style.css'), /@import\b|url\(/i);
  assert.match(read('index.html'), /href="\.\/offline\.html" download="rebalance-calc\.html"/);
});

test('no duplicate HTML element IDs and no root-relative asset paths', () => {
  const html = read('index.html');
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map(m => m[1]);
  const seen = new Set();
  for (const id of ids) {
    assert.ok(!seen.has(id), 'Duplicate id: ' + id);
    seen.add(id);
  }
  for (const [, attr] of html.matchAll(/(?:href|src)="(\/[^"]*)"/g)) {
    assert.fail('Root-relative path forbidden: ' + attr);
  }
});

test('keyboard shortcuts trigger the download link', () => {
  let keydown, calls = 0;
  runInNewContext(read('download.js'), {document:{
    addEventListener(type, fn) { if (type === 'keydown') keydown = fn; },
    getElementById(id) { assert.equal(id, 'offline'); return { click() { calls++; } }; }
  }});
  for (const [ctrlKey, metaKey] of [[false, true], [true, false], [false, false]]) {
    keydown({ ctrlKey, metaKey, key: 's', cancelable: true, preventDefault() {} });
  }
  assert.equal(calls, 2);
});

test('cache and home screen assets are local and include calc.js', () => {
  const files = new Set();
  const self = { registration: { scope: 'https://example.org/rebalance-calc/' }, addEventListener() {} };
  runInNewContext(read('sw.js') + '\nfor (const f of files) seen.add(f);',
    { self, seen: files, importScripts() {}, RELEASE: 'test' });
  assert.ok(files.has('./calc.js'), 'sw.js must cache ./calc.js');
  for (const f of files) assert.ok(f.startsWith('./') && existsSync(f), f);
  for (const [, url] of read('index.html').matchAll(/(?:href|src)="(\.\/[^"]+)"/g)) assert.ok(files.has(url), url);
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.scope, './');
  assert.equal(manifest.start_url, './');
  for (const icon of manifest.icons) assert.ok(files.has(icon.src), icon.src);
});

test('Help distinguishes browser and installed updates from fixed offline files', () => {
  const page = read('index.html');
  const file = read('offline.html');
  assert.match(page, /id="update".*data-text="checkUpdate"/);
  assert.match(page, /id="update"[\s\S]*?data-text="browserUpdates"[\s\S]*?id="offline"[\s\S]*?data-text="downloadHelp"/);
  assert.match(file, /data-text="fixedVersion"/);
  assert.doesNotMatch(file, /data-text="updates"|serviceWorker|location\.reload|id="offline"|id="update"|\bfetch\(/);
  for (const t of Object.values(messages)) {
    for (const key of ['checking', 'latest', 'updated', 'updateFailed', 'checkUpdate']) assert.ok(t[key]?.trim());
    assert.ok(t.updates.includes(t.checkUpdate) && t.downloadHelp.includes('HTML'));
    assert.ok(t.updates && t.browserUpdates && t.updates !== t.browserUpdates && t.fixedVersion.includes('HTML'));
  }
  assert.equal(messages['zh-TW'].checkUpdate, '檢查更新並安裝');
  assert.match(page, /<dialog\b(?:(?!<\/dialog>)[\s\S])*id="update"/);
  assert.match(messages['zh-TW'].fixedVersion, /即使連網也不會自動更新/);
});

test('a download keeps the blank HTML for the displayed release', async () => {
  const file = read('offline.html');
  for (const match of [true, false]) {
    const link = { href: './offline.html' };
    const urls = [];
    runInNewContext(read('version.js') + '\n' + read('download.js'), {
      document: { getElementById: () => link, addEventListener() {} },
      installedMode: true, window: { caches: {} },
      navigator: { serviceWorker: { ready: Promise.resolve({ scope: 'https://example.org/app/' }) } },
      caches: { match: async (url, options) => {
        assert.equal(options.cacheName, 'webapp:https://example.org/app/:manual');
        return new Response(match ? file : file.replace(read('version.js').trim(), "const RELEASE = 'other';"));
      }},
      URL: { createObjectURL(blob) { urls.push(blob); return 'blob:snapshot'; } }
    });
    await new Promise(resolve => setImmediate(resolve));
    assert.equal(link.href, match ? 'blob:snapshot' : './offline.html');
    if (match) assert.equal(await urls[0].text(), file);
  }
});

test('opening and worker replacement keep the installed release until a manual request', async () => {
  const events = {}, calls = [], replies = [];
  let online = 2, installed = 2;
  const version = n => new Response("const RELEASE = 'v00" + n + "';");
  const cache = {
    match: async () => version(installed),
    addAll: async requests => {
      calls.push('install');
      assert.ok(requests.length > 5);
      if (online === 4) throw Error('incomplete download');
      installed = online;
    }
  };
  const self = { registration: { scope: 'https://example.org/app/' },
    addEventListener(type, fn) { events[type] = fn; }, skipWaiting() {}, clients: { claim() {} } };
  runInNewContext(read('sw.js'), { self, Request: class {},
    caches: { open: async () => cache, keys: async () => ['webapp:https://example.org/other/:manual'] },
    fetch: async url => { calls.push(url); return version(online); } });
  let ready;
  const event = { waitUntil(p) { ready = p; }, ports: [{ postMessage: n => replies.push(n) }] };
  for (const stage of ['install', 'activate']) {
    events[stage](event);
    await ready;
  }
  assert.deepEqual(calls, []);
  for (online of [2, 3, 4]) {
    events.message({ ...event, data: 'check-and-update' });
    await ready;
  }
  assert.deepEqual(calls, ['./version.js', './version.js', 'install', './version.js', 'install']);
  assert.deepEqual(replies, [2, 3, null]);
  assert.equal(installed, 3);
});

test('reserve extra space below the top inset', () => {
  assert.match(read('index.html'), /viewport-fit=cover/);
  const css = read('style.css');
  assert.match(css, /calc\(env\(safe-area-inset-top,\s*0px\) \+ var\(--top-gap\)\)/);
  assert.match(css, /--top-gap:\s*[1-9]\d*px/);
});

test('all 18 localized public directory names are valid', () => {
  const names = JSON.parse(read('tools/directory-names.json'));
  assert.equal(Object.keys(names).length, 18);
  validateDirectoryNames(names, 'rebalance-calc');
});

test('one public GoatCounter visit, isolated from private URLs and offline use', () => {
  const entry = 'https://peterkuo.github.io/rebalance-calc/';
  const code = read('site.js').split('// Count public page visits only.')[1].split('// End page count.')[0];
  function simulate(url, online = true, frame = false) {
    const hits = [], handlers = new Set();
    const document = {
      visibilityState: 'hidden', title: 'private',
      addEventListener: (_, fn) => handlers.add(fn),
      removeEventListener: (_, fn) => handlers.delete(fn)
    };
    const self = {};
    runInNewContext(code.slice(code.indexOf('\n')), {
      location: new URL(url), navigator: { onLine: online }, window: { self, top: frame ? {} : self },
      document, fetch: (u, options) => { hits.push([new URL(u), options]); return Promise.reject(Error('blocked')); }
    });
    assert.equal(hits.length, 0);
    document.visibilityState = 'visible';
    for (let i = 0; i < 2; i++) for (const fn of handlers) fn();
    return hits;
  }
  for (const suffix of ['?lang=zh-TW&secret=123#private', 'index.html']) {
    const hits = simulate(entry + suffix);
    assert.equal(hits.length, 1);
    const [[u, options]] = hits;
    assert.equal(u.origin + u.pathname, 'https://taione.goatcounter.com/count');
    assert.deepEqual([...u.searchParams.keys()], ['p', 't', 'rnd']);
    assert.equal(u.searchParams.get('p'), '/rebalance-calc/');
    assert.equal(u.searchParams.get('t'), 'rebalance-calc');
    assert.equal(options.credentials, 'omit');
    assert.equal(options.referrerPolicy, 'origin');
  }
  for (const addr of ['file:///rebalance-calc/index.html', 'http://localhost/rebalance-calc/',
    'https://example.org/rebalance-calc/', entry + 'other.html', entry + 'offline.html']) {
    assert.equal(simulate(addr).length, 0);
  }
  assert.equal(simulate(entry, false).length, 0);
  assert.equal(simulate(entry, true, true).length, 0);
});

test('history stays on demand and archive builder validates offline output', () => {
  const page = read('index.html'), worker = read('sw.js');
  assert.match(page, /<dialog\b[^>]*aria-labelledby="guide"[\s\S]*?id="versions"[\s\S]*?<\/dialog>/);
  assert.ok(worker.includes("'./versions.js'"));
  assert.doesNotMatch(worker, /\.\/history\//);
  assert.doesNotMatch(read('offline.html'), /id="versions"|\.\/history\/|src="\.\/versions\.js"/);

  const html = read('offline.html'), license = read('LICENSE');
  const version = html.match(/const RELEASE = '(v\d+)';/)[1];
  assert.match(fixedHTML(html, version, license), /Content-Security-Policy/);
  assert.throws(() => fixedHTML(html + 'fetch(url)', version, license));
  assert.throws(() => fixedHTML(html, version, ''));
  assert.throws(() => fixedHTML(html + 'localStorage.clear()', version, license));
});

test('preview server allows every local asset referenced by index.html and sw.js', () => {
  const files = new Set();
  const self = { registration: { scope: 'https://example.org/rebalance-calc/' }, addEventListener() {} };
  runInNewContext(read('sw.js') + '\nfor (const f of files) seen.add(f);',
    { self, seen: files, importScripts() {}, RELEASE: 'test' });
  for (const [, url] of read('index.html').matchAll(/(?:href|src)="(\.\/[^"]+)"/g)) files.add(url);
  for (const f of files) {
    if (f === './') continue;
    assert.ok(isAllowedPreviewFile(f.replace(/^\.\//, '')), 'preview.mjs must allow ' + f);
  }
});

test('interactive controls with ids in index.html are wired in scripts', () => {
  const html = read('index.html');
  const scripts = readdirSync('.').filter(f => f.endsWith('.js') && f !== 'sw.js').map(read).join('\n');
  const dialogFormCloseIds = new Set(
    [...html.matchAll(/<form[^>]*method="dialog"[^>]*>[\s\S]*?<\/form>/gi)]
      .flatMap(m => [...m[0].matchAll(/<button\b[^>]*\bid="([^"]+)"/gi)].map(b => b[1]))
  );
  for (const [, tag, id] of html.matchAll(/<(button|select|input)\b[^>]*\bid="([^"]+)"/gi)) {
    if (dialogFormCloseIds.has(id)) continue;
    const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const wired = new RegExp(`(['"\`#])${escaped}\\b`).test(scripts);
    assert.ok(wired, `Orphan <${tag} id="${id}"> in index.html is never referenced by any script`);
  }
});

test('rebalancing math: buy-only water-filling, buy & sell, withdrawal, rounding, normalization', () => {
  // 1. Default 60/40 preset with $5,000 cash contribution in buy-only mode
  const preset = Calc.PRESETS['classic-60-40'];
  const buyOnly = Calc.calculateRebalance({
    rows: preset.rows,
    currency: 'USD',
    mode: 'buy-only',
    cashFlow: 5000
  });
  assert.equal(buyOnly.status, 'ok');
  assert.equal(buyOnly.effectiveMode, 'buy-only');
  assert.equal(buyOnly.totalSell, 0);
  assert.equal(buyOnly.totalBuy, 5000);
  assert.equal(buyOnly.unallocatedCash, 0);
  assert.equal(buyOnly.rows.find(r => r.name === 'VTI').trade, 0);
  assert.ok(buyOnly.maxAbsDriftAfter < buyOnly.maxAbsDriftBefore);
  // Zero-sell exact balance: VTI=54000 / 0.45 = 120000; projected=105000 => extraNeeded=15000
  assert.equal(buyOnly.zeroSellTotalNeeded, 120000);
  assert.equal(buyOnly.zeroSellExtraCash, 15000);

  // 2. Buy-only with enough cash hits exact targets
  const fullBuy = Calc.calculateRebalance({
    rows: preset.rows,
    currency: 'USD',
    mode: 'buy-only',
    cashFlow: 20000
  });
  assert.equal(fullBuy.totalSell, 0);
  assert.equal(fullBuy.totalBuy, 20000);
  assert.equal(fullBuy.zeroSellExtraCash, 0);
  assert.ok(fullBuy.maxAbsDriftAfter < 0.01);

  // 3. Buy & sell hits exact targets with zero cash flow
  const both = Calc.calculateRebalance({
    rows: preset.rows,
    currency: 'USD',
    mode: 'both',
    cashFlow: 0
  });
  assert.equal(both.status, 'ok');
  assert.equal(both.totalBuy, 9000);
  assert.equal(both.totalSell, 9000);
  assert.equal(both.unallocatedCash, 0);
  assert.ok(both.maxAbsDriftAfter < 0.01);

  // 4. Buy-only with negative cash flow switches to sell-only withdrawal
  const wd = Calc.calculateRebalance({
    rows: preset.rows,
    currency: 'USD',
    mode: 'buy-only',
    cashFlow: -5000
  });
  assert.equal(wd.effectiveMode, 'sell-only');
  assert.equal(wd.totalBuy, 0);
  assert.equal(wd.totalSell, 5000);
  assert.equal(wd.rows.find(r => r.name === 'VTI').trade, -5000);

  // 5. Whole shares floor keeps buy within budget
  const ws = Calc.calculateRebalance({
    rows: preset.rows,
    currency: 'USD',
    mode: 'buy-only',
    cashFlow: 5000,
    wholeShares: true
  });
  assert.ok(ws.totalBuy <= 5000);
  assert.ok(ws.unallocatedCash >= 0);
  for (const r of ws.rows) {
    if (r.action === 'buy') assert.ok(Number.isInteger(r.shares));
  }

  // 6. Min trade filter skips tiny orders and redistributes in buy-only
  const mt = Calc.calculateRebalance({
    rows: [
      { name: 'A', value: 4990, target: 50 },
      { name: 'B', value: 4000, target: 50 }
    ],
    currency: 'USD',
    mode: 'buy-only',
    cashFlow: 1000,
    minTrade: 200
  });
  assert.equal(mt.rows.find(r => r.name === 'A').trade, 0);
  assert.equal(mt.rows.find(r => r.name === 'B').trade, 1000);

  // 7. Target mismatch & normalize
  const bad = Calc.calculateRebalance({
    rows: [{ name: 'A', value: 100, target: 60 }, { name: 'B', value: 100, target: 20 }],
    currency: 'USD',
    mode: 'both',
    cashFlow: 0
  });
  assert.equal(bad.status, 'target-mismatch');
  const norm = Calc.normalizeTargets([{ name: 'A', value: 100, target: 60 }, { name: 'B', value: 100, target: 20 }]);
  assert.equal(norm[0].target + norm[1].target, 100);
  assert.equal(norm[0].target, 75);

  // 8. TWD zero-decimal rounding & withdrawal > total error
  const tw = Calc.calculateRebalance({
    rows: Calc.PRESETS['tw-core'].rows,
    currency: 'TWD',
    mode: 'buy-only',
    cashFlow: 30000
  });
  assert.equal(tw.totalBuy, 30000);
  assert.ok(Number.isInteger(tw.rows[0].trade));
  const neg = Calc.calculateRebalance({
    rows: [{ name: 'A', value: 100, target: 100 }],
    currency: 'USD',
    mode: 'both',
    cashFlow: -200
  });
  assert.equal(neg.status, 'negative-total');

  // 9. Zero-target asset held reports impossible zero-sell balance
  const zeroHeld = Calc.calculateRebalance({
    rows: [{ name: 'A', value: 500, target: 100 }, { name: 'OLD', value: 100, target: 0 }],
    currency: 'USD',
    mode: 'buy-only',
    cashFlow: 100
  });
  assert.equal(zeroHeld.zeroSellExtraCash, null);

  // 10. Import JSON validation
  const okImport = Calc.validatePortfolioImport({
    currency: 'USD', mode: 'buy-only', cashFlow: 500,
    rows: [{ name: 'VTI', value: 1000, target: 100 }]
  });
  assert.equal(okImport.rows.length, 1);
  assert.throws(() => Calc.validatePortfolioImport({ rows: [] }));
  assert.throws(() => Calc.validatePortfolioImport({ rows: [{ name: 'X', value: -5, target: 100 }] }));
});
