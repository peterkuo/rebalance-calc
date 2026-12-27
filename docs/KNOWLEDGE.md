# rebalance-calc 專案知識庫

> 最後壓縮日期：2026-12-26
> 本檔為 `rebalance-calc` 專案專屬知識（純標準 Markdown、隨專案 Git 保存）。

## ⚠️ 待裁決衝突／待確認是否過時

（目前無）

## 🎯 第一層：願景、憲法與真人原話（神聖不可動區）

### 專案願景與「為什麼要做」
- 對標 Passiv / Portfolio Visualizer（#086），提供免串接券商 API、免登入、零廣告、100% 純前端離線可用的投資組合再平衡試算器。

### 🏛️ 不可動憲法原則
- 100% 本機運算，絕不將持股金額、現金流或資產明細放入網址參數或統計端點。
- 預設以「只買不賣（Water-filling 注水法）」為核心入口，兼顧「買賣平衡」與負現金流自動只賣超配標的。

### 🗣️ 真人關鍵原話摘錄
- `2026-12-26`：「需串接券商 API 或付費解鎖再平衡指令 → 輸入目標股債配置與現有市值、自動算出『只買不賣』或『買賣平衡』精確金額」

## 💡 第二層：給人看的技術真相與決策依據

- `2026-12-26`｜只買不賣演算法選擇｜採用精確注水法（Water-filling）而非單純依缺口等比例分配，可確保投入資金優先補齊落後比率最深的標的、最小化最大偏離度且絕不超補；當現金為負（提領）時對稱切換為只賣超配標的。
- `2026-12-26`｜雙語 Beta 與 18 語目錄｜依 `publishing.md` §5，Beta 試作版 UI 先做 `en`＋`zh-TW`，`tools/directory-names.json` 仍先填齊 18 語系以利後續 GH 發布員上架公開清單。
- `2026-12-26`｜舊版隔離與 storage 規範｜`tools/history.mjs` 要求僅使用 `localStorage.getItem/setItem/removeItem`（禁用 `clear()`），因此重設與清空採覆寫 state 或 `removeItem`。

## ⭐ 第三層：核心決策與踩坑解法

### 關鍵決策
- `2026-12-26`｜輸入原地更新｜修改市值／目標／價格時只更新計算欄位與長條圖，不重建整列 DOM，避免輸入失焦、游標跳動與手機鍵盤收合。
- `2026-12-26`｜單檔離線連結白名單｜`offline.html` 僅保留精確 `#feedback` 與 `#otherApps` 連結，由 `verify.mjs` 與 `history.mjs` 同步精確白名單檢查。

### 踩坑與解法
- `2026-12-27`｜`R105` `#normalizeBtn` `LIVE_HIDDEN_BUG`｜`button` 宣告 `display: inline-flex` 會壓過瀏覽器預設 `[hidden]` 樣式，導致 `#normalizeBtn` 等 flex 按鈕隱而不藏；於 `style.css` 加上 `@media screen { [hidden] { display: none !important; } }` 即可修復且不干擾 `@media print`。

### 🚫 故意不做／已否決方案
- 不串接券商 API 或即時報價 API（避免金鑰、CORS、後端依賴與斷網失效）。
- 不將持股金額編碼進分享網址（嚴守隱私零洩漏底線）。

## 📥 第四層：近期討論收件區（待壓縮）

（目前無）
