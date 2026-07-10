import Anthropic from '@anthropic-ai/sdk';

const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

export interface TimeSlot {
  day: string;
  start: string;
  end: string;
  preference: 'available' | 'prefer_not';
}

export interface ParseResult {
  calendar_reading?: string[]; // AI's transcription of the calendar, for accuracy; not used by the app
  time_slots: TimeSlot[];
  ai_summary: string;
  clarifying_questions?: string[];
}

export interface ParticipantSummary {
  name: string;
  summary: string;
}

export interface SuggestionResult {
  suggestions: Array<{
    day: string;
    start: string;
    end: string;
    score: number;
    explanation: string;
    participants_available: string[];
    participants_prefer_not: string[];
  }>;
  participant_summaries: ParticipantSummary[];
  summary: string;
}

function extractJson(text: string): unknown {
  // Balanced-brace scan: extract the FIRST complete JSON object. The old
  // greedy regex (\{[\s\S]*\}) broke when the model emitted two JSON blocks
  // or trailing text containing a brace.
  const start = text.indexOf('{');
  if (start === -1) throw new Error('AI 回應格式錯誤');
  let depth = 0;
  let inString = false;
  let escaped = false;
  for (let i = start; i < text.length; i++) {
    const ch = text[i];
    if (inString) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === '"') inString = false;
    } else if (ch === '"') inString = true;
    else if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) return JSON.parse(text.slice(start, i + 1));
    }
  }
  throw new Error('AI 回應格式錯誤');
}

/** Get the text block from a response — newer models may emit other block types first. */
function responseText(response: Anthropic.Message): string {
  const block = response.content.find((b) => b.type === 'text');
  if (!block || block.type !== 'text') {
    throw new Error(`AI 回應沒有文字內容（blocks: ${response.content.map((b) => b.type).join(', ')}）`);
  }
  return block.text;
}

interface CalendarCell {
  day: number;
  events: string[];
  col?: string;    // weekday header text of the column the events sit in (e.g. "三", "Wed")
  faded?: boolean; // greyed-out cell belonging to the previous/next month
}

/** Map a weekday header label to 0(Sun)–6(Sat), or null if unrecognized. */
function normalizeDowLabel(label: string): number | null {
  const t = label.trim().toLowerCase();
  const zh = ['日', '一', '二', '三', '四', '五', '六'];
  for (let i = 0; i < 7; i++) {
    if (t.includes(zh[i]) || (i === 0 && t.includes('天'))) return i;
  }
  const en = ['su', 'mo', 'tu', 'we', 'th', 'fr', 'sa'];
  for (let i = 0; i < 7; i++) {
    if (t.startsWith(en[i])) return i;
  }
  return null;
}

/**
 * Cross-check each transcribed cell's day number against the weekday column
 * it sits in. In month views like Apple Calendar, event tiles float below the
 * date numbers, so vision models sometimes attach a tile to a neighboring
 * number (e.g. putting Wednesday 7/8's event on 7/10). The weekday column
 * header is independent evidence: if day=10 should be 五 but the tile is in
 * the 三 column, shift day by the difference (10 → 8).
 */
function correctCellDays(cells: CalendarCell[], dateFrom: string, dateTo: string): void {
  const months: Array<{ y: number; m: number }> = [];
  for (const iso of [dateFrom, dateTo]) {
    const [y, m] = iso.split('-').map(Number);
    if (!months.some((x) => x.y === y && x.m === m)) months.push({ y, m });
  }
  for (const cell of cells) {
    if (!cell.col) continue;
    // Faded cells belong to the previous/next month — the weekday check below
    // uses in-range months, so it would "correct" them wrongly. They're out of
    // range anyway; leave them alone.
    if (cell.faded) continue;
    const colDow = normalizeDowLabel(cell.col);
    if (colDow === null) continue;
    let bestShift: number | null = null;
    for (const { y, m } of months) {
      const d = new Date(y, m - 1, cell.day);
      if (d.getMonth() !== m - 1) continue; // day number invalid in this month
      let shift = colDow - d.getDay();
      if (shift > 3) shift -= 7;
      if (shift < -3) shift += 7;
      if (shift === 0) { bestShift = 0; break; }
      if (bestShift === null || Math.abs(shift) < Math.abs(bestShift)) bestShift = shift;
    }
    if (bestShift !== null && bestShift !== 0) {
      console.warn(`行事曆轉錄校正：${cell.day} 號的事件在「${cell.col}」欄，校正為 ${cell.day + bestShift} 號`, cell.events);
      cell.day = cell.day + bestShift;
    }
  }
}

/**
 * Pass 1 of screenshot parsing: pure transcription with a stronger vision
 * model. No scheduling logic here — just "date number in cell → event texts".
 * The number→ISO-date mapping is then done in code (deterministic), which
 * eliminates the whole class of "events shifted by a column/week" errors.
 */
async function transcribeCalendar(
  imageBase64: string,
  imageMediaType: string,
): Promise<CalendarCell[]> {
  const systemPrompt = `你是行事曆截圖轉錄器。把月曆截圖裡「每一個有事件的格子」逐格轉錄出來。

規則：
1. **先讀最上面的星期標頭列**（例：日 一 二 三 四 五 六，或 S M T W T F S），記住每一欄對應的星期。
2. 每個事件方塊要輸出兩個定位資訊，系統會交叉驗證：
   - "day"：它上方最近（同一欄）的日期數字。
   - "col"：它所在欄的星期標頭文字，照抄（例："三"）。判斷欄位看事件方塊的水平位置和哪個標頭垂直對齊。
   注意：事件方塊常常浮在日期數字下方一段距離（例如 Apple 行事曆），不要因為方塊偏右／偏左就掛到隔壁天。
3. 事件文字照抄，不要翻譯、不要縮寫、不要補充。一格多個事件就列多個。
4. 空白格（沒有事件）直接省略。
5. 灰色／淡色的格子（屬於上個月或下個月）也要轉錄，但加上 "faded": true。
6. 跨多天的長條事件（例如橫跨 21–23 的 banner）：在它覆蓋的每一天都列一次（col 也逐天各自填）。
7. 只轉錄，不要做任何行程判斷。
8. 日期數字下方的農曆小字（廿三、初二、六月等）是日期標註，不是事件，不要轉錄。節氣／節日標記（小暑、大暑等）照樣轉錄，由後續階段判斷。
9. 事件若顯示時間（上午10、Pm4:00、下午9 等）照抄進事件文字，開始與結束時間都要抄。

輸出純 JSON（不要 markdown code block）：
{
  "cells": [
    { "day": 2, "col": "四", "events": ["13.30 Cas"] },
    { "day": 4, "col": "六", "events": ["10. Rose", "19:30 hun", "取消訂閱s"] },
    { "day": 30, "col": "二", "events": ["14. mega"], "faded": true }
  ]
}`;

  const content: Anthropic.MessageParam['content'] = [
    {
      type: 'image',
      source: {
        type: 'base64',
        media_type: imageMediaType as 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp',
        data: imageBase64,
      },
    },
    { type: 'text', text: '請轉錄這張行事曆截圖。' },
  ];

  // Prefer the strongest available vision model; fall back if unavailable.
  const models = ['claude-sonnet-5', 'claude-sonnet-4-5', 'claude-haiku-4-5'];

  const callModel = async (model: string, withTemperature: boolean) => {
    const response = await client.messages.create({
      model,
      max_tokens: 2000,
      // Newer models (e.g. claude-sonnet-5) reject the temperature param.
      ...(withTemperature ? { temperature: 0 } : {}),
      system: systemPrompt,
      messages: [{ role: 'user', content }],
    });
    console.log(`[transcribe] 使用模型：${model}（temperature: ${withTemperature}）`);
    const text = responseText(response);
    const parsed = extractJson(text) as { cells?: CalendarCell[] };
    if (!Array.isArray(parsed.cells)) throw new Error('轉錄格式錯誤');
    return parsed.cells;
  };

  let lastError: Error | null = null;
  for (const model of models) {
    try {
      try {
        return await callModel(model, true);
      } catch (e) {
        // Retry the SAME model without temperature if that's what it rejects.
        if (/temperature/i.test((e as Error).message)) return await callModel(model, false);
        throw e;
      }
    } catch (e) {
      lastError = e as Error;
      // Only fall through to the next model on "model not found"-type errors.
      if (!/not_found/i.test(lastError.message)) throw lastError;
      console.warn(`[transcribe] 模型 ${model} 不可用，改試下一個`);
    }
  }
  throw lastError ?? new Error('轉錄失敗');
}

export async function parseSchedule(
  imageBase64: string | null,
  imageMediaType: string | null,
  textConstraints: string,
  dateFrom: string,
  dateTo: string,
  lang: 'en' | 'zh' = 'zh',
): Promise<ParseResult> {
  const outputLang = lang === 'en' ? '英文（English）' : '繁體中文';
  // Build explicit date→weekday mapping so AI doesn't need to infer
  const DOW_ZH = ['日', '一', '二', '三', '四', '五', '六'];
  const dateEntries: string[] = [];
  const mdToIso = new Map<string, string>(); // "7/7" → "2026-07-07"
  const cur = new Date(dateFrom + 'T00:00:00');
  const endDate = new Date(dateTo + 'T00:00:00');
  while (cur <= endDate) {
    // Use LOCAL date parts, not toISOString() (UTC) — on UTC+ timezones
    // toISOString() shifts local midnight to the previous day, which made
    // the entire date mapping table off by one.
    const m = cur.getMonth() + 1;
    const d = cur.getDate();
    const isoDate = `${cur.getFullYear()}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const dow = DOW_ZH[cur.getDay()];
    dateEntries.push(`${m}/${d}(${dow}) = ${isoDate}`);
    mdToIso.set(`${m}/${d}`, isoDate);
    cur.setDate(cur.getDate() + 1);
  }
  const dateMapping = dateEntries.join('、');

  const systemPrompt = `你是一個行程解析助手。根據行事曆截圖或自然語言，輸出用戶在指定範圍內的「可用時段」。

調查日期範圍：${dateFrom} 到 ${dateTo}

【日期對照表 — 以下列表為準，不要自行推算】
${dateMapping}

═══════════════════════════════════════
## 月曆截圖讀取方法（最重要）
═══════════════════════════════════════

月曆截圖讀取步驟：
1. **先轉錄再計算**：把每一個有事件的格子轉錄成「日期數字：事件1、事件2」，寫進輸出的 calendar_reading 欄位（例："7：9:30 AIT面、杰 讀書"）。這一步只看格子內的「日期數字」，完全不管它在第幾欄。
2. 轉錄完成後，對照【日期對照表】把日期數字換成 ISO 日期。
3. 之後所有計算（忙碌時段、澄清問題）都只根據 calendar_reading，不要回頭看圖。
4. **絕對不要用欄位位置（第幾欄）推算日期** — 事件屬於「它所在格子左上角的數字」那一天。常見錯誤：把 7 號格子的事件寫成 7/8、把 8 號的寫成 7/9，整批位移一天 — 轉錄時逐格核對數字就能避免。

同一天可以有多個事件，彼此獨立，各自計算忙碌時段。
**多個事件的忙碌時段互相重疊是正常的**（例：早 匹克球 08:00–11:00 和 10. Rose 10:00–12:00）→ 直接取聯集扣除即可，不需要問澄清問題。
聯集 = 最早的開始時間 到 **最晚的結束時間**（該例＝08:00–12:00 忙碌，available 從 12:00 開始）。
**常見錯誤**：available 從其中一個事件的結束時間開始（例如從匹克球結束的 11:00 開始）→ 錯！11:00–12:00 還在 Rose 的忙碌時段內。available 的開始時間不能落在任何事件的忙碌區間內。

═══════════════════════════════════════
## 核心邏輯（輸出可用時間）
═══════════════════════════════════════

**輸出的是「可用」時間，不是「忙碌」時間。**

每一天的處理步驟：
1. 預設整天可用：08:00–23:00
2. 找出該天所有事件 → 各自計算忙碌時段
3. 從整天中扣掉所有忙碌時段
4. 剩餘時段才輸出為 time_slots

例：7/2 有「13.30 Cas」：
- 忙碌：13:30–15:30
- 輸出：08:00–13:30（available）、15:30–23:00（available）

例：7/7 有「9:30 AIT面」和「杰 讀書（時間不明，屬於類型 4）」：
- 「9:30 AIT面」→ 忙碌 09:30–11:30（已知時段，照常計算）
- 「杰 讀書」→ 時長不明的真實行程（類型 4），預設佔滿剩餘時間，不輸出 available，同時加入 clarifying_questions 問「要讀多久？」
- 輸出：僅 08:00–09:30（available），11:30 之後不輸出（等確認讀書時長）
- **錯誤示範**：輸出 11:30–23:00 available → 不行！類型 4 事件確認前，剩餘時間一律視為忙碌

例：7/4 有「取消訂閱s」（類型 2，提醒事項）：
- 忽略，不扣除時間，也不加入 clarifying_questions
- 若當天沒有其他事件，輸出：08:00–23:00（available）

例：7/6 有「晚 張哲綸」（類型 1，晚+人名）：
- 忙碌：18:00–23:00（整個晚上），不用問
- 輸出：08:00–18:00（available）

例：7/18 有「來家裡玩」（類型 4，拜訪類，時長不明）：
- 預設整天忙碌，不輸出 available，同時加入 clarifying_questions 問「是整天嗎？」

例：7/22 有「Huntor取」（類型 3，短標籤、可能只是代辦）：
- 預設當作可用，照常輸出 08:00–23:00（available），同時加入 clarifying_questions 問這是要做什麼

**空白格 = 整天可用，輸出 08:00–23:00**

═══════════════════════════════════════
## 自然語言的星期規則（週一到週五、平日、週末）
═══════════════════════════════════════

遇到「週一到週五」「平日」「週末」這類規則時，**逐日對照【日期對照表】的星期**決定該天適用哪條規則，一天一天處理，不要憑感覺分組。

例：範圍 7/10(五) 到 7/16(四)，用戶說「週一到週五每日 09:00–17:00 實習，週末都有空」：
- 7/10(五) 是平日 → 扣 09:00–17:00 → 輸出 08:00–09:00、17:00–23:00
- 7/11(六)、7/12(日) 是週末 → 輸出 08:00–23:00
- 7/13(一)、7/14(二)、7/15(三)、7/16(四) 是平日 → 同 7/10

**常見錯誤**：把範圍開頭的 7/10(五) 誤當成週末、漏掉範圍尾端的 7/16(四)。輸出前逐日檢查：每一天的星期是否套對了規則。

═══════════════════════════════════════
## 事件分類與時間解讀（先分類，再決定預設值和要不要問）
═══════════════════════════════════════

每個事件先判斷屬於下面哪一類：

### 類型 1 — 有明確時間或明確時段線索 → 直接算，不用問
- "HH.MM X" 或 "HH:MM X" → HH:MM 開始，預設 2 小時
- "H. X" 或 "HH. X"（數字＋句點開頭，例：10. Rose、14. mega、22. hunto）→ HH:00 開始，預設 2 小時。這是明確時間，不用問
- 「上午H X」（例：上午10 竹東台大）→ H:00 開始；「下午H X」/「PmH X」（例：Pm4:00 搬家、下午4）→ (H+12):00 開始。預設 2 小時
- 事件若同時顯示開始與結束時間（例：Pm2:00 ... 下午8）→ 用完整區間 14:00–20:00
- 「早 X」/「早上 X」（例：早 匹克球）→ **佔用整個早上 08:00–11:00**
- 「中午 X」/「午 X 且語意是吃飯回診等中午的事」（例：台大回診 中午）→ **11:00–14:00**
- 「下午 X」/「午 X（下午做的事）」（例：午 讀書）→ **佔用整個下午 14:00–17:00**
- 「晚 X」/「晚上 X」（晚 + 人名或活動，代表約晚上碰面）→ **佔用整個晚上 18:00–23:00**
以上時段前綴都是明確預設，不用加入 clarifying_questions。

### 類型 2 — 提醒事項／代辦雜事／日曆標註 → 忽略，不佔用時間，不用問
特徵：明顯是自己一個人要處理的雜事，不是跟人約的行程。
- 含「取消」「退訂」「cancel」字樣（例：取消訂閱s、取消Netflix）
- 常見代辦動詞＋名詞（例：繳費、寄件、還書、續約、報稅）
- **節氣與節日標記**（例：小暑、大暑、立秋、中秋節、國定假日名稱）— 這是日曆自帶的標註，不是行程
- 農曆日期小字（廿三、初二等）不是事件
這類事件直接忽略：不從可用時間扣除，也不加入 clarifying_questions。

### 類型 3 — 短標籤、看起來像提醒但無法確定 → 預設當作可用，但加入澄清問題
特徵：非常簡短、沒有時間、語意不像社交活動，可能是代辦也可能真的要花時間（例：「Huntor取」，像是「跟 Huntor 拿東西」這類雜事，但無法確定）。
- **預設不佔用時間**（照常輸出該天為 available）
- 同時加入 clarifying_questions，問法：
  「7/X（週X）「事件名」是要做什麼？如果只是提醒事項可以不用理它，如果要花時間麻煩說大概多久」

### 類型 4 — 真實行程但沒寫時長 → 預設整天忙碌（保守），並加入澄清問題
特徵：明確是要花時間、跟人相處或出門的事，只是沒寫多久。**預設整天忙碌，不要輸出該天的 available 時段**（除非同一天有其他已知時間的事件，那些已知時段仍照常計算忙碌，只是這個沒寫時長的事件本身視為佔滿剩餘時間），同時加入對應的澄清問題：
- 讀書／唸書類（例：「杰 讀書」）→ 問「要讀多久？」
- 拜訪／來家裡玩／來...玩類（例：「來家裡玩」）→ 問「是整天嗎？」
- 吃飯／聚餐／outing 類（例：「台北吃飯」）→ 問「要抓多久？」

═══════════════════════════════════════
## 澄清回答的處理（用戶回答 > 行事曆內容）
═══════════════════════════════════════

**用戶的澄清回答和補充說明永遠優先於行事曆轉錄**。回答與行事曆衝突時，以回答為準。

- 回答「一整天」「整天」→ 該天全天忙碌（不輸出 available）。
- 回答具體時數或時段 → 按照回答計算忙碌時段，其餘時間輸出 available。
- 回答表示**這個事件不算數**（例：「這活動其實不是今天」「已經取消了」「不用管它」「只是提醒」「那時段我可以」）→ 該事件完全忽略，不佔用任何時間，該時段照常輸出 available。
- 直接跳過沒回答 → 維持第一次分析的預設值（類型 3 預設可用；類型 4 預設整天忙碌）。
- 已經回答過的事件，不要再重複問。

═══════════════════════════════════════
## clarifying_questions 規則
═══════════════════════════════════════

只有類型 3 和類型 4 的事件需要加入 clarifying_questions。類型 1（時間明確，含「晚 X」）和類型 2（提醒事項）都不用問。

一天內有多個需要澄清的事件時，每個都要各自加入一條 clarifying_questions。

**只問調查範圍內的事件**：日期在 ${dateFrom} 到 ${dateTo} 之外的事件，不要輸出 time_slots、也不要產生澄清問題，完全忽略（就算截圖上看得到）。

**星期幾必須照【日期對照表】抄**，不要自己推算。寫錯星期（例如把週六寫成週三）會讓用戶失去信任。

**同一個事件出現在連續多天**（例：7/18 和 7/19 都有「來家裡玩」）→ 每一天都要按類型處理；澄清問題可以合併成一題，但必須列出所有日期（例：「7/18(六)、7/19(日)「來家裡玩」是整天嗎？」）。

═══════════════════════════════════════
## 輸出格式
═══════════════════════════════════════

day 直接照抄【日期對照表】左邊的「月/日」標籤（例 "7/7"），系統會自動轉成 ISO 日期；寫 ISO 也可以。必須在範圍內。start/end 用 HH:MM 24 小時制。
同一天的 time_slots 不可互相重疊（例如不要同時輸出 08:00–23:00 和 08:00–12:00）。
每個 slot 的 start 必須早於 end。

輸出前自我檢查（一天一天看）：
1. 類型 4 事件（時長不明的真實行程）當天：該事件之後的剩餘時間**絕對沒有** available slot。如果 ai_summary 寫了「暫時視為忙碌」，time_slots 就不能包含那段時間。
2. 類型 3 事件（模糊短標籤）當天：**必須照常輸出** available（預設可用）。
3. 每個 slot 的 day 是否就是該事件所在行的日期標籤，一字不差。

輸出純 JSON（不要 markdown code block）。calendar_reading 放最前面（有截圖時必填；純文字輸入時可為 []）：
{
  "calendar_reading": ["2：13.30 Cas", "4：10. Rose、19:30 hun、取消訂閱s", "7：9:30 AIT面、杰 讀書"],
  "time_slots": [
    { "day": "7/1", "start": "08:00", "end": "23:00", "preference": "available" },
    { "day": "7/2", "start": "08:00", "end": "13:30", "preference": "available" },
    { "day": "7/2", "start": "15:30", "end": "23:00", "preference": "available" }
  ],
  "ai_summary": "一句話說明這個人的可用情況",
  "clarifying_questions": [
    "7/7 (二)「杰 讀書」幾點到幾點？（目前暫時整天標為可用）"
  ]
}

若無需澄清，clarifying_questions 為 []。

**輸出語言**：ai_summary 和 clarifying_questions 一律使用${outputLang}（上面範例裡的中文問法請翻譯成對應語言，語氣自然口語）。`;

  const userContent: Anthropic.MessageParam['content'] = [];
  let transcriptLines: string[] | null = null;

  if (imageBase64 && imageMediaType) {
    try {
      // Two-pass: transcribe with a stronger vision model, then map
      // day numbers → ISO dates in code (deterministic, no shift errors).
      const cells = await transcribeCalendar(imageBase64, imageMediaType);
      console.log('[parse] 行事曆轉錄結果：', JSON.stringify(cells));
      correctCellDays(cells, dateFrom, dateTo);
      transcriptLines = [];
      const cur2 = new Date(dateFrom + 'T00:00:00');
      const end2 = new Date(dateTo + 'T00:00:00');
      while (cur2 <= end2) {
        const dayNum = cur2.getDate();
        const m = cur2.getMonth() + 1;
        const dow = DOW_ZH[cur2.getDay()];
        // Prefer the non-faded cell when the same day number appears twice
        // (e.g. July 1 vs the greyed-out Aug 1 in a July view).
        const matches = cells.filter((c) => c.day === dayNum);
        const cell = matches.find((c) => !c.faded) ?? matches[0];
        const events = cell?.events?.length ? cell.events.join('、') : '（空白）';
        transcriptLines.push(`${m}/${dayNum}(${dow})：${events}`);
        cur2.setDate(cur2.getDate() + 1);
      }
      userContent.push({
        type: 'text',
        text:
          `行事曆轉錄（已由截圖辨識，日期均已核對）：\n${transcriptLines.join('\n')}` +
          (textConstraints ? `\n\n用戶說明：${textConstraints}` : ''),
      });
      console.log('[parse] 轉錄對應到日期範圍：\n' + transcriptLines.join('\n'));
    } catch (e) {
      console.error('[parse] ⚠️ 行事曆轉錄失敗，改用單次影像解析（準確度較差）：', (e as Error).message);
      transcriptLines = null;
    }
  }

  if (userContent.length === 0) {
    // No image, or transcription failed → original single-call path.
    if (imageBase64 && imageMediaType) {
      userContent.push({
        type: 'image',
        source: {
          type: 'base64',
          media_type: imageMediaType as 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp',
          data: imageBase64,
        },
      });
    }
    userContent.push({
      type: 'text',
      text: textConstraints ? `用戶說明：${textConstraints}` : '請根據截圖辨識可用時間',
    });
  }

  const response = await client.messages.create({
    model: 'claude-haiku-4-5',
    max_tokens: 3000,
    temperature: 0,
    system: systemPrompt,
    messages: [{ role: 'user', content: userContent }],
  });

  const text = responseText(response);
  const result = extractJson(text) as ParseResult;
  result.time_slots = sanitizeSlots(result.time_slots, dateFrom, dateTo, mdToIso);
  if (transcriptLines) result.calendar_reading = transcriptLines;
  return result;
}

/**
 * Defensive post-processing of AI output: drop slots with start >= end
 * (the model once emitted "12:00"–"10:00"), out-of-range days, or malformed
 * times; clamp to the 08:00–23:00 grid.
 */
function sanitizeSlots(slots: TimeSlot[], dateFrom: string, dateTo: string, mdToIso?: Map<string, string>): TimeSlot[] {
  if (!Array.isArray(slots)) return [];
  const valid: TimeSlot[] = [];
  for (const raw of slots) {
    if (!raw || typeof raw.day !== 'string' || typeof raw.start !== 'string' || typeof raw.end !== 'string') continue;
    const s = { ...raw };
    // Normalize "7/7"-style labels to ISO via the mapping table built in code.
    const mdMatch = s.day.match(/^(\d{1,2})\/(\d{1,2})$/);
    if (mdMatch && mdToIso) {
      const iso = mdToIso.get(`${Number(mdMatch[1])}/${Number(mdMatch[2])}`);
      if (!iso) continue;
      s.day = iso;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(s.day) || s.day < dateFrom || s.day > dateTo) continue;
    if (!/^\d{2}:\d{2}$/.test(s.start) || !/^\d{2}:\d{2}$/.test(s.end)) continue;
    const start = s.start < '08:00' ? '08:00' : s.start;
    const end = s.end > '23:00' ? '23:00' : s.end;
    if (start >= end) continue;
    valid.push({ ...s, start, end, preference: s.preference === 'prefer_not' ? 'prefer_not' : 'available' });
  }
  return valid;
}

export async function synthesizeAvailability(
  participants: Array<{ name: string; time_slots: TimeSlot[]; ai_summary: string }>,
  dateFrom: string,
  dateTo: string,
  durationHours: number,
  lang: 'en' | 'zh' = 'zh',
): Promise<SuggestionResult> {
  const endHourExample = String(14 + durationHours).padStart(2, '0') + ':00';
  const outputLang = lang === 'en' ? '英文（English）' : '繁體中文';

  const systemPrompt = `你是一個行程協調助手。根據所有參與者的可用時間，找出最適合大家的時間段。

調查日期範圍：${dateFrom} 到 ${dateTo}
活動所需時長：${durationHours} 小時（找出連續 ${durationHours} 小時的空閒時段）

優先順序：
1. 所有人都「available」的連續 ${durationHours} 小時 → 最高優先
2. 有人「prefer_not」但都有空 → 次選

每個建議的時間段長度必須剛好是 ${durationHours} 小時。

輸出純 JSON（不要 markdown code block），前 3 個建議：
{
  "suggestions": [
    {
      "day": "2026-07-04",
      "start": "14:00",
      "end": "${endHourExample}",
      "score": 95,
      "explanation": "一句話說明",
      "participants_available": ["Alice"],
      "participants_prefer_not": []
    }
  ],
  "participant_summaries": [
    { "name": "Alice", "summary": "週四整天和週五下午可以" }
  ],
  "summary": "整體情況一句話摘要"
}

**輸出語言**：explanation、participant_summaries、summary 一律使用${outputLang}。`;

  const participantData = participants
    .map((p) => `${p.name}：\n摘要：${p.ai_summary}\n可用時間：${JSON.stringify(p.time_slots)}`)
    .join('\n\n');

  const response = await client.messages.create({
    model: 'claude-haiku-4-5',
    max_tokens: 3000,
    temperature: 0,
    system: systemPrompt,
    messages: [{
      role: 'user',
      content: `所有參與者的可用時間：\n\n${participantData}\n\n請找出最適合的 ${durationHours} 小時連續時段。`,
    }],
  });

  const text = responseText(response);
  const result = extractJson(text) as SuggestionResult;
  if (!result.participant_summaries) result.participant_summaries = [];
  return result;
}
