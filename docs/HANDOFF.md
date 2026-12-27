# rebalance-calc 專案交接

> **狀態：本機已驗收提交，待 GH 發布員單線建倉與 Pages 發布**

## 目標與使用情境
- **Top 100 #086｜財務投資與消費理財**：投資組合再平衡器（Portfolio Rebalancer），對標 Passiv / Portfolio Visualizer。
- 80/20 純淨核心：免串接券商 API、免登入、免付費解鎖，直接輸入標的現有市值、目標比例與加減碼現金流，即時算出「只買不賣（注水法 Water-filling）」或「買賣平衡」精確金額與零賣出完全平衡尚需加碼額。
- 主要裝置：全裝置（桌面 `1280×800` 並排雙欄＋手機 `390×844` 卡片式單欄直向優先），無需相機／麥克風／定位等硬體權限，免 HTTPS 即可完整測試。
- 地區分類：**(C) 可泛化工具**（支援 11 種幣別格式化；不標記 `data-region`）。
- R053 分享歸類：屬成果／帶參數試算工具，主頁提供「複製交易清單」與「分享摘要」（輸出純文字試算報告，絕不將持股金額寫進網址參數或統計）。

## 使用者已確認的偏好、專案例外及原因
- **首發授權與 GH 單線解耦**：使用者明確授權本對話完成實作、自動化測試驗收、本機 Git 首次提交、填妥 `tools/directory-names.json` 18 語系、登記 Local 清單並釋放鎖；嚴禁執行 `gh repo create`、空等 `gh-throttle.mjs` 或修改 `webApps` 公開清單，統一交由常駐窗口「**GH 發布員**」單線排隊發布。
- **`v001 · Beta` 雙語暫緩項目**（依 `publishing.md` §5）：Beta 期 UI 先提供 `en`（預設）＋ `zh-TW`（18 語目錄名稱已填妥）；轉正移除 `Beta` 前再補齊全 18 語系 UI 與執行 5 角色黑盒假人驗貨（`PERSONA-QA.md`）。

## 檔案分工、資料保存、版本與快取機制
- `index.html`：語意結構、OG 標籤、Top Layer `#toast`（`popover="manual"` + `#toastUndo`）、`?` 說明對話框與 `#otherApps`/`#feedback` 連結。
- `style.css`：無印風低彩度 archival ledger 設計系統（共用語意變數、等寬數字、RTL 邏輯屬性、`--top-gap` 安全區留白、無外部字型/CDN）。
- `calc.js`：純運算核心（zero DOM，Node 可測），實作注水法只買不賣、負現金流只賣不買、買賣平衡、最小交易額迭代過濾、整股無條件捨去、TWD/JPY/KRW 整數進位、零賣出完全平衡需求與 JSON 匯入驗證。
- `locales.js`：`en`、`zh-TW` 雙語字典與首選語言回退邏輯。
- `app.js`：輸入欄位原地更新（避免失焦跳游標）、5 秒 Undo Toast、JSON 匯出/匯入、剪貼簿／原生分享、全域錯誤逃生畫面、`localStorage`（`rebalance-calc.language`、`rebalance-calc.state.v1`，`schemaVersion: 1`，僅用 `getItem/setItem/removeItem`）。
- `version.js`：`v001`（頁首低調顯示 `v001 · Beta by TaiOne`，不可點擊純文字）。
- `sw.js`：離線快取含 `./calc.js`，維持瀏覽器自動查版與主畫面獨立安裝手動更新隔離。

## 單檔離線版產生與驗收、授權和素材來源
- `node tools/prepare-preview.mjs` 產生 `offline.html`（內嵌 `style.css`、`version.js`、`locales.js`、`calc.js`、`app.js` 與完整 `LICENSE`）。
- `tools/icons.mjs` 自製幾何天平與配置長條圖 PNG 圖示（180/192/512，無第三方素材）。
- 外部連結白名單僅放行 `#feedback`（精確前綴 `https://peterkuo.github.io/webApps/feedback/?`）與 `#otherApps`（精確網址 `https://peterkuo.github.io/webApps/`）。

## 本機預覽、測試、建置及發布指令
```sh
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```
- Local 測試清單：已登記至 `webapp-kit` `catalog.local`（執行 `node tools/catalog.mjs --add rebalance-calc` 與 `--refresh`）。

## GitHub 儲存庫、分支、Pages 來源、正式網址（待 GH 發布員處理）
- 預計儲存庫：`<owner>/rebalance-calc`（Public，分支 `main`，Pages 來源 `main` 根目錄）
- 預計正式網址：`https://peterkuo.github.io/rebalance-calc/`
- 預計 About：`Calculate buy-only or buy-and-sell portfolio rebalancing trades locally in your browser. Zero broker logins, ads, or uploads.`
- 公開目錄投遞：尚未發布、尚未投遞 `directory-queue`（待 GH 發布員建倉推送、Pages 驗收後統一投遞，建議公開名稱沿用 `tools/directory-names.json`，加註 `Beta` 標籤）。
- GoatCounter 統計路徑：`/rebalance-calc/`（僅正式站頂層連線可見時送出一次，不含持股與網址參數）。

## 已測項目與結果、實機待測項目
- `node --test tools/verify.mjs`：**16 / 16 PASS**（`2026-12-27`）
- `node ..\webapp-kit\tools\stability-lint.mjs rebalance-calc`：**0 error(s), 1 warn(s)**（已修 `R105` `[hidden] !important`，保留 `header-language-select` 提醒）
- `node ..\webapp-kit\tools\stability-smoke.mjs rebalance-calc`：**8 / 8 gates PASS**（走 `concurrency-gate.mjs`）
- 無頭 Edge `#normalizeBtn` 實測：初始隱藏態 `display: none`，目標失衡態 `display: flex`
- 體檢紀錄：見 [docs/REVIEW.md](REVIEW.md)（`2026-12-27` 補齊本機 `git init -b main` 與首次提交 `v001 · Beta`，已投遞 `directory-queue` `pending`，無遠端倉留待 GH 發布員單線建倉與 Pages 發布）。
- 待實機驗證：iOS Safari / iPadOS 加入主畫面、Android Chrome 安裝與獨立更新流程、實機觸控鍵盤打字與匯出／分享面板。

## 已知限制與下一步
- 目前為 `v001 · Beta`（僅本機提交，待 GH 發布員單線建倉與 Pages 發布）。
- 未來轉正式版前待辦：補齊 16 個其他 UI 語系、執行 5 角色 Persona QA、視需求評估是否支援多組已命名投資組合與 CSV 匯出。

## GitHub 發布紀錄（GH 發布員）
- **發布時間**：2026-12-27T10:07:27.719Z
- **GitHub 儲存庫**：https://github.com/peterkuo/rebalance-calc（Public，分支 `main`）
- **Pages 來源**：`main` 根目錄（`/`）
- **正式網址**：https://peterkuo.github.io/rebalance-calc/
- **發布版號**：v001
- **公關佇列**：已透過 `publish-app.mjs rebalance-calc --sync --queue` 投遞至 `webApps` 待合批收錄。
