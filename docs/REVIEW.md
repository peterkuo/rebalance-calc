# rebalance-calc Review（`v001 · Beta`）

- **日期**：2026-12-27
- **範圍**：全站 580/580 收官體檢修繕（`R105` `[hidden] !important` / `#normalizeBtn` `LIVE_HIDDEN_BUG`）

## 發現與修繕項目

1. **`R105` `[hidden] !important` 與 `#normalizeBtn` `LIVE_HIDDEN_BUG`**：`style.css` 缺少全域 `[hidden] { display: none !important; }`，導致 `button { display: inline-flex; }` 覆蓋 `#normalizeBtn`（及 `#toastUndo` 等具 `hidden` 屬性之 flex 按鈕）的預設隱藏行為。已於 `style.css` 補上 `@media screen { [hidden] { display: none !important; } }`（避開干擾 `@media print`），消除 `stability-lint` 錯誤並經無頭 Edge 實證正常顯示／隱藏切換。
2. **本機 Git 初始化**：接手時資料夾尚未初始化 `.git`，經全數自動化驗收通過後已補執行 `git init -b main` 並建立乾淨首次提交（`v001 · Beta`），留待常駐窗口「GH 發布員」單線建倉、啟用 Pages 與正式上架。
3. **保留未更動之非阻斷警示（1 項 warn）**：
   - `index.html:39`（`header-language-select`）：頂列保留 `<select id="language">` 供 `en` / `zh-TW` 快速切換（涉及版面調整，留待後續設計確認）。

## 驗證結果（`v001 · Beta`）

- `node tools/prepare-preview.mjs`：`Preview v001`（重建 `offline.html`，PASS；因尚無 `origin/main` 遠端倉，依 `prepare-preview.mjs` 首發規則維持 `v001`）
- `node --test tools/verify.mjs`：**16 / 16 PASS**
- `node ..\webapp-kit\tools\stability-lint.mjs rebalance-calc`：**0 error(s), 1 warn(s)**
- `node ..\webapp-kit\tools\stability-smoke.mjs rebalance-calc`：**8 / 8 gates PASS**
- 無頭 Edge `#normalizeBtn` 實測：初始 `target=100%` 時 `bannerDisplay: "none", btnDisplay: "none"`；調整目標造成失衡時 `bannerDisplay: "flex", btnDisplay: "flex"`。

## 未驗項目與限制

- 尚未建立 GitHub 遠端倉與 Pages，未進行線上正式站與實機（iOS Safari / Android Chrome）驗收。
- Beta 期介面為 `en` + `zh-TW` 雙語；轉正前須補齊其餘 16 語系與 5 角色 Persona QA。
