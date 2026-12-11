# Changelog

所有重要版本異動與更新摘錄皆記錄於此。

## [1.1.0] - 2026-12-11

- **新增版本號與更新日誌機制**：以 `1.0.0` 為上次公開發布基準累計版本號，標題畫面於製作者 GitHub 連結下方顯示目前版本號，並更新 GitHub Actions 發布流程以 `magic-meow-sweets-v<版本號>.apk` 命名且自動帶入本版本更新項目摘錄。
- **支援直屏與橫屏自動旋轉**：解除 Android 畫面方向鎖定（改為 `fullSensor`），並讓遊戲視野、頂部 HUD、標題／結算畫面、暫停視窗與升級卡片在直向與橫向旋轉時自動響應居中、不變形。
- **解決頂部介面與狀態列重疊**：啟用 Android 全螢幕沉浸模式隱藏系統狀態列與導覽列，並於網頁與 Phaser 頂部 HUD 加入安全區域（`env(safe-area-inset-top)`，取不到時至少保留 `36px`）避開前鏡頭挖孔，讓暫停鈕與靜音鈕更易點擊不誤觸。
- **修復高 DPI 字體與畫面模糊**：採用原生裝置像素比高解析度渲染，所有 Phaser 文字統一加上 `resolution: Math.min(window.devicePixelRatio || 2, 3)`，並確認視窗與覆蓋層以實際像素清晰繪製。
- **更換 Android App 圖示**：將預設 Capacitor Logo 更換為魔法喵喵大頭像（完整支援各密度 `mipmap` 與 Android 自適應圖示前景／漸層背景）。

## [1.0.0]

- 首次公開發布《魔法喵喵甜點大作戰》（Magical Meow: Sweets Battle）。
- 支援英／繁中／日三語介面切換、單手浮動搖桿操作、多款甜點魔法武器與升星系統、暫停情報視窗，以及 Android Debug APK 自動建置與發布。
