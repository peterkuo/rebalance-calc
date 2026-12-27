# rebalance-calc 專案規則

此為獨立的 GitHub Pages 純前端靜態 Web App（投資組合再平衡器 Portfolio Rebalancer，#086），遵循相鄰 `../webapp-kit/AGENTS.md` 及其共用章節；無法存取時參考 [完整規則快照](docs/WEBAPP-RULES.md)。

## 專案定位與邊界
- **對標**：Passiv / Portfolio Visualizer（去除券商 API 串接、帳號登入與付費門檻）。
- **核心原則**：100% 純前端本機運算、零外部 CDN、免登入、零廣告、離線單檔完整可用。
- **語系狀態（Beta）**：`v001 · Beta` 首版採 **英文（`en`，預設）＋繁體中文（`zh-TW`）雙語 UI**；公開目錄名稱已填齊 `tools/directory-names.json` 18 語系。待轉正移除 `Beta` 標記前，依 `publishing.md` §5 與 `PERSONA-QA.md` 補齊完整 18 語系並執行 5 角色黑盒假人驗貨。
- **地區分類**：**(C) 可泛化工具**（無硬法規／硬格式限制；支援 11 種幣別格式化與預設範例，不標記 `data-region`）。
- **分享歸類（R053）**：屬於「成果／帶參數試算工具」，主頁提供「複製交易清單」與「分享摘要」（僅在點擊當下輸出純文字試算結果，不將資產金額塞入網址參數或統計）。

## 開發與驗收指令
- 準備預覽與離線單檔：`node tools/prepare-preview.mjs`
- 單元與靜態驗證：`node --test tools/verify.mjs`
- 本機預覽：`node tools/preview.mjs`
- 新 App 首發建倉與 GitHub Pages 發布採 **GH 單線解耦規範**，統一由常駐窗口「GH 發布員」處理；本專案本機完成後標註「待 GH 發布」。

## 儲存鍵與相容性
- `rebalance-calc.language`：手動選擇的介面語言。
- `rebalance-calc.state.v1`：投資組合與試算選項（含 `schemaVersion: 1`，僅用 `localStorage.getItem/setItem/removeItem`，以符合 `history.mjs` 舊版隔離檢查）。
