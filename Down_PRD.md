# Down — Product Requirements Document
**Version 1.0 | June 2026**
**Owner: Morris | Timeline: July – September 2026**

---

## 1. Vision

> **"Are you Down?"**

約時間從來不是技術問題，是協調問題。
每次都有人要負責問、負責整理、負責催人——那個人很累。

**Down 讓 AI 當那個人。**

你只需要說你什麼時候可以、什麼時候不太想動，Down 幫你和朋友找出最好的時間。沒有格子要填，沒有人要催，沒有人要統整。

---

## 2. Problem

### 現有方案的根本問題

| 工具 | 問題 |
|---|---|
| When2meet | 要填格子，阻力大；不理解「有空」的品質差異 |
| Calendly | 單向預約，不適合多人平等協調 |
| 群組訊息喬時間 | 需要一個人負責統整，過程拖很久 |
| 行事曆 API 串接 | 需要授權、安裝，門檻高 |

### 核心洞察

「有空」≠「適合約」

大家的行事曆上有課、有會議，但課可以翹、會議可以請假、作業截止前那幾天就是不想出門——這些 **soft constraint** 才是真正影響約時間的因素，但現有工具完全無法處理。

---

## 3. Target Users

**主要用戶：大學生 / 剛出社會的年輕人**
- 行程複雜但不規律（課表 + 打工 + 社團）
- 常需要多人協調（吃飯、出遊、讀書、聚會）
- 對填格子這類高摩擦流程有明顯抵觸
- 習慣用手機截圖、自然語言溝通

**次要用戶：有固定小圈子需要定期聚的人**
- 讀書會、電影之夜、定期聚餐

---

## 4. Core User Journey

```
發起人                          參與者
   │                               │
   ▼                               │
建立 Session                       │
（說明要做什麼、大概哪週）           │
   │                               │
   ▼                               │
提交自己的時間                      │
（截圖 + constraint）               │
   │                               │
   ▼                               │
產生邀請連結 ──────────────────► 點連結進來
                                    │
                                    ▼
                               提交自己的時間
                               （截圖 + constraint）
                                    │
                                    ▼
                               標記「✅ 可以」
                               或「🟡 可以但不 prefer」
                                    │
   ◄────────────────────────────────┘
   │
   ▼
AI 彙整所有人的時間
   │
   ▼
輸出 Top 3 建議時間
（附上說明：為什麼這個時間最好）
   │
   ▼
發起人選定，通知所有人
```

---

## 5. Feature Scope

### Phase 1 — MVP（7月，4週）
**目標：可以 demo 的完整流程**

#### F1.1 Session 建立
- 輸入活動名稱、描述、目標週次
- 發起人提交自己的時間（截圖 + 自然語言 constraint）
- 產生唯一邀請連結

#### F1.2 截圖辨識（核心 AI 功能）
- 上傳課表截圖或行事曆截圖
- Claude Vision 辨識出每個時間段
- 輸出結構化的可用時間 JSON
- 用自然語言補充例外（「週二早上那堂不點名」）
- AI 合併截圖資訊 + 文字 constraint，輸出最終可用時間

#### F1.3 參與者提交
- 無需註冊，點連結直接進入
- 輸入名字
- 三種輸入方式，用戶自選：
  - 📸 截圖（課表 / 行事曆）
  - 💬 自然語言（「12.-4. 都不行」、「週一整天 ok，週三下午有事」）
  - 📅 填格子（精確選取時間段）
- 無格式限制，用戶怎麼跟朋友說，就怎麼跟 Down 說
- AI 統一 parse 成 TimeSlot，輸出標記：✅ 可以 / 🟡 可以但不 prefer

#### F1.4 AI 彙整與輸出
- 彙整所有參與者的可用時間
- 優先順序邏輯：
  - 所有人都「可以」→ 最高優先
  - 有人「不 prefer」→ 次選
  - 有人未填 → 排除
- 輸出 Top 3 建議時間，附上說明
- 發起人可以選定一個，發送「確認通知」給所有參與者

#### F1.5 技術基礎
- Next.js 14 + TypeScript + Tailwind
- Supabase（Session、Participant、Availability 資料表）
- Claude Haiku 4.5 API（Vision + 文字理解）
- Vercel 部署

---

### Phase 2 — Polish（8月，4週）
**目標：從「能用」到「驚艷」**

#### F2.1 視覺設計升級
- 完整設計系統（顏色、字型、元件）
- 動畫與微互動（提交成功、AI 思考中、結果揭曉）
- 深色模式

#### F2.2 AI 解釋層
- 輸出結果時，AI 附上自然語言說明
  - 「週四晚上 7 點大家都可以，而且沒有人標記為不 prefer」
  - 「週五下午 Tom 有點趕，但如果實在要排這個時間也 OK」
- 讓用戶感覺 AI 真的「理解」了每個人的情況

#### F2.3 Session 狀態管理
- 發起人可以看到誰填了、誰還沒填
- 一鍵催促未填的人（複製提醒訊息）
- Session 有截止時間設定

#### F2.4 結果頁優化
- 視覺化呈現所有人的時間重疊
- 熱力圖式的時間格（顏色深淺 = 適合程度）
- 分享結果截圖（方便貼到群組）

---

### Phase 3 — Differentiation（9月，4週）
**目標：讓它真的有記憶點，準備作品集**

#### F3.1 Recurring 行程記憶
- 用戶可以儲存自己的「固定行程模板」
- 下次約時間直接載入，只需要補充臨時 constraint
- 需要帳號（Google OAuth）

#### F3.2 智慧 Constraint 建議
- AI 根據過去的模式，主動問：「你上次說考試週不想約，這週有考試嗎？」
- 幫用戶想到他們可能忘記的 constraint

#### F3.3 Demo 模式
- 一鍵進入 Demo Session（預填假資料）
- 專為作品集展示設計
- 可以模擬 5 個人提交後 AI 彙整的完整流程

#### F3.4 Landing Page
- 產品介紹頁
- Demo 影片嵌入
- 作品集展示用

---

## 6. Technical Architecture

```
┌─────────────────────────────────────────────┐
│                  Frontend                    │
│         Next.js 14 + TypeScript             │
│              Tailwind CSS                    │
│                                             │
│  /              Landing Page                │
│  /create        建立 Session                │
│  /join/[id]     參與者提交頁                 │
│  /result/[id]   結果頁                      │
│  /demo          Demo 模式                   │
└──────────────────┬──────────────────────────┘
                   │ API Routes
┌──────────────────▼──────────────────────────┐
│              Next.js API Routes              │
│                                             │
│  POST /api/session/create                   │
│  POST /api/session/[id]/submit              │
│  GET  /api/session/[id]/result              │
│  POST /api/ai/parse-schedule    ← AI        │
│  POST /api/ai/synthesize        ← AI        │
└──────────┬──────────────────┬───────────────┘
           │                  │
┌──────────▼──────┐  ┌────────▼────────────────┐
│    Supabase     │  │    Claude Haiku 4.5      │
│                 │  │                          │
│  sessions       │  │  Vision: 截圖辨識        │
│  participants   │  │  Text: Constraint 理解   │
│  availabilities │  │  Synthesis: 彙整輸出     │
└─────────────────┘  └──────────────────────────┘
```

### 資料結構

```typescript
// Session
{
  id: string           // UUID
  title: string        // 「週末吃飯」
  description: string  // 可選
  target_week: string  // "2026-W28"
  created_by: string   // 發起人名字
  status: 'open' | 'closed' | 'decided'
  decided_time: string // 最終選定的時間
  created_at: timestamp
}

// Participant
{
  id: string
  session_id: string
  name: string
  submitted_at: timestamp
}

// Availability
{
  id: string
  participant_id: string
  session_id: string
  time_slots: TimeSlot[]  // AI 辨識後的結果
  raw_constraints: string // 用戶輸入的自然語言
  ai_summary: string      // AI 對這個人時間的理解摘要
}

// TimeSlot
{
  day: string           // "Monday"
  start: string         // "14:00"
  end: string           // "17:00"
  preference: 'available' | 'prefer_not'
}
```

---

## 7. AI 設計

### AI Call 1：截圖辨識
**Input:** 截圖 image + 用戶補充的文字 constraint
**Task:** 辨識出每個時間段，結合文字 constraint，輸出結構化的可用時間
**Output:** `TimeSlot[]` JSON

```
Prompt 設計重點：
- 辨識課表或行事曆上的所有時間段
- 標記為「忙碌」的時間
- 時間假設規則：
  - 有開始時間但沒結束時間 → 假設佔用 2 小時
  - 沒有開始時間的全天事件（如「回新竹」、「清遷」）→ 假設整天不行
- 根據用戶的文字 constraint 調整
  （「週二早上不點名」→ 將週二早上從忙碌改為可用）
  （「週四下午其實 15:00 就結束了」→ 覆蓋預設的 2 小時假設）
- 輸出只包含「可以」和「可以但不 prefer」的時間
- 格式化為 JSON，方便後續處理
```

### AI Call 2：彙整與建議
**Input:** 所有參與者的 `TimeSlot[]` + 各自的 `ai_summary`
**Task:** 找出最適合的時間，輸出 Top 3 + 自然語言說明
**Output:** 建議時間列表 + 說明文字

```
優先順序邏輯：
1. 所有人都「可以」→ Score 100
2. 有 N 人「不 prefer」→ Score 100 - (N * 20)
3. 有人沒填（視為不可）→ 排除

說明文字要：
- 具體說明為什麼推薦這個時間
- 提到有誰不 prefer 和原因
- 語氣自然，像朋友在說話
```

---

## 8. Design Direction

**視覺風格：Dark + Electric**
- 深色背景，給人「夜晚約朋友出去」的感覺
- 主色調：Electric Indigo（#6366F1）或接近的鮮豔色
- 強調流暢的動畫，AI 處理中有視覺反饋
- 字型：大標題用有個性的 sans-serif，內文用清晰的 mono 或 sans

**Signature 設計元素：**
- AI 「思考中」的動畫要有記憶點（不是普通的 loading spinner）
- 結果揭曉要有儀式感（像開獎一樣）
- 時間格的熱力圖顏色要直觀美觀

**Copywriting 基調：**
- 口語、年輕、不正式
- 「你 down 嗎？」「大家都 down 了」「AI 幫你喬好了」
- 避免企業感的文字

---

## 9. Timeline

| 週次 | 時間 | 目標 |
|---|---|---|
| Week 1-2 | 7/1–7/14 | 資料庫設計、API Routes 骨架、截圖辨識 POC |
| Week 3-4 | 7/15–7/31 | 完整 MVP 流程可跑通，基本 UI |
| Week 5-6 | 8/1–8/14 | 視覺設計升級、動畫、AI 解釋層 |
| Week 7-8 | 8/15–8/31 | Session 狀態管理、結果頁優化、Bug Fix |
| Week 9-10 | 9/1–9/14 | Recurring 行程、Demo 模式 |
| Week 11-12 | 9/15–9/30 | Landing Page、作品集包裝、Demo 影片錄製 |

---

## 10. Success Metrics（作品集標準）

- [ ] 完整流程可以 end-to-end demo（5 分鐘內講完故事）
- [ ] 截圖辨識準確率 > 85%
- [ ] AI 彙整結果有自然語言說明
- [ ] 視覺設計讓看的人說「哇這個好看」
- [ ] Demo 模式可以一鍵展示，不需要真實用戶配合
- [ ] 部署在 Vercel，有公開 URL

---

## 11. Out of Scope

- 行事曆 API 串接（Google Calendar、Apple Calendar）
- 推播通知
- 付費功能
- 多語言支援
- 行動 App（Web only）

---

## 12. Resolved Decisions

1. **截圖辨識失敗 fallback：** 請用戶改用填格子 + 自然語言補充 constraint
2. **參與者沒有截圖：** 填格子 + 自然語言描述（「我週一週三不行，其他都可以」）即可
3. **Session 過期機制：** 存一個月，或到預約目標日當天自動關閉，以先到者為準
4. **Demo 模式 persona：** Phase 3 再決定，暫不列入 MVP scope

---

*Down — Because scheduling shouldn't be a full-time job.*
