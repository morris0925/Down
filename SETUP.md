# Down — 啟動說明

## 快速開始

### 1. 設定 API Key

```bash
cp .env.local.example .env.local
```

編輯 `.env.local`，填入你的 Anthropic API Key：
```
ANTHROPIC_API_KEY=sk-ant-xxxxxxxxxxxx
```

在 https://console.anthropic.com 取得 API Key。

### 2. 安裝依賴（第一次）

```bash
npm install
```

### 3. 啟動開發伺服器

```bash
npm run dev
```

打開 http://localhost:3000

---

## 流程

1. **首頁** → 點「發起一個約」
2. **建立頁面** → 填活動名稱、你的名字、目標週次 → 下一步
3. **填時間頁面** → 選三種方式之一：
   - 📸 上傳行事曆或課表截圖（AI 自動辨識）
   - 💬 用自然語言描述（「週一下午都可以，週三有課」）
   - 📅 手動點選時間格
4. **分享連結** → 複製連結給朋友
5. **朋友填時間** → 同上
6. **結果頁** → AI 彙整所有人的時間，輸出 Top 3 建議
7. **確認時間** → 按下「就這個時間！」

---

## 資料儲存

資料存在專案根目錄的 `down-db.json`，重啟不會遺失。

## 技術架構

- **Frontend**: Next.js 16 + TypeScript + Tailwind CSS
- **Backend**: Next.js API Routes
- **Database**: JSON 檔案 (`down-db.json`)
- **AI**: Claude Haiku 4.5 (截圖辨識 + NLP + 彙整建議)
