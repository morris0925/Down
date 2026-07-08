/**
 * Edge-case test harness for lib/claude.ts's parseSchedule().
 *
 * Every case below is taken directly from Morris's real calendar screenshot
 * (July 2026) plus a couple of regression sanity checks. Run this after any
 * prompt change to lib/claude.ts to make sure the six previously-reported
 * bad behaviors are still fixed.
 *
 * Run (Node 22+, no build step needed):
 *   node --experimental-strip-types --experimental-transform-types scripts/test-parse-edge-cases.ts
 *
 * Requires a valid ANTHROPIC_API_KEY in .env.local.
 */
import { readFileSync } from 'fs';

// Minimal .env.local loader so this can run standalone. Must run BEFORE
// lib/claude.ts is imported, since it constructs the Anthropic client at
// module load time using process.env.ANTHROPIC_API_KEY.
try {
  const envFile = readFileSync(new URL('../.env.local', import.meta.url), 'utf-8');
  for (const line of envFile.split('\n')) {
    const m = line.match(/^([A-Z_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
  }
} catch { /* ignore, assume env already set */ }

const { parseSchedule } = await import('../lib/claude.ts');

interface TestCase {
  name: string;
  text: string;
  expect: string;
  dateFrom?: string; // defaults to 2026-07-01
  dateTo?: string;   // defaults to 2026-07-31
  check: (r: { time_slots: unknown[]; ai_summary: string; clarifying_questions?: string[] }) => string | null; // return failure reason, or null if pass
}

const cases: TestCase[] = [
  {
    name: 'A. 取消訂閱s（提醒事項，含「取消」）',
    text: '7/4(六) 的行事曆事件：10. Rose、19:30 hun、取消訂閱s',
    expect: '不該被當成忙碌事件排除時間；不用問澄清問題',
    check: (r) => {
      if ((r.clarifying_questions ?? []).some((q) => q.includes('取消訂閱'))) return '不應該針對「取消訂閱s」產生澄清問題';
      if ((r.clarifying_questions ?? []).some((q) => q.includes('Rose'))) return '「10. Rose」是明確時間（10:00 開始），不應產生澄清問題';
      const slots = (r.time_slots as { day: string; start: string; end: string }[]).filter((s) => s.day === '2026-07-04');
      if (slots.length === 0) return '7/4 應該要有 available 時段（日期可能對映錯誤）';
      if (slots.find((s) => s.start < '12:00' && s.end > '10:00')) return '10:00–12:00 (10. Rose) 應忙碌';
      // 19:30 hun → 預設 2 小時，忙碌 19:30–21:30（21:30 之後可用是正確的）
      if (slots.find((s) => s.start < '21:30' && s.end > '19:30')) return '19:30–21:30 (19:30 hun) 應忙碌';
      return null;
    },
  },
  {
    name: 'B. 晚 張哲綸（晚+人名 → 整晚忙碌，不用問）',
    text: '7/6(一) 的行事曆事件：10:30 jose、晚 張哲綸',
    expect: '預設佔用整個晚上（18:00 之後不可用），不需要澄清問題',
    check: (r) => {
      const hasClarify = (r.clarifying_questions ?? []).some((q) => q.includes('張哲綸'));
      if (hasClarify) return '不應該針對「晚 張哲綸」產生澄清問題（應直接預設整晚忙碌）';
      const slots = r.time_slots as { day: string; start: string; end: string }[];
      if (!slots.some((s) => s.day === '2026-07-06')) return '7/6 應該要有 available 時段（日期可能對映錯誤）';
      // 任何與 18:00–23:00 重疊的 available slot 都算錯（不只 start >= 18:00）
      const eveningSlot = slots.find((s) => s.day === '2026-07-06' && s.end > '18:00');
      if (eveningSlot) return `晚上應該是忙碌，但找到 available slot: ${JSON.stringify(eveningSlot)}`;
      // 10:30 jose → 10:30–12:30 忙碌
      const joseOverlap = slots.find((s) => s.day === '2026-07-06' && s.start < '12:30' && s.end > '10:30');
      if (joseOverlap) return `10:30–12:30 (jose) 應該忙碌: ${JSON.stringify(joseOverlap)}`;
      return null;
    },
  },
  {
    name: 'C. 杰 讀書（真實行程但時長不明 → 問多久）',
    text: '7/7(二) 的行事曆事件：9:30 AIT面、杰 讀書',
    expect: '應該問「要讀多久？」，且該時段不預設為 available',
    check: (r) => {
      const hasClarify = (r.clarifying_questions ?? []).some((q) => q.includes('讀書') || q.includes('讀多久'));
      if (!hasClarify) return '應該針對「杰 讀書」的時長產生澄清問題';
      // 類型 4 預設佔滿剩餘時間：11:30 之後不應該有 available
      const slots = (r.time_slots as { day: string; start: string; end: string }[]).filter((s) => s.day === '2026-07-07');
      const afterSlot = slots.find((s) => s.end > '11:30');
      if (afterSlot) return `確認讀書時長前，11:30 後不應輸出 available: ${JSON.stringify(afterSlot)}`;
      return null;
    },
  },
  {
    name: 'D. 來家裡玩（拜訪類 → 問是否整天）',
    text: '7/18(六) 的行事曆事件：來家裡玩',
    expect: '應該問「是整天嗎？」',
    check: (r) => {
      const hasClarify = (r.clarifying_questions ?? []).some((q) => q.includes('來家裡玩') || q.includes('整天'));
      if (!hasClarify) return '應該針對「來家裡玩」產生「是否整天」的澄清問題';
      // 類型 4 預設整天忙碌
      const daySlot = (r.time_slots as { day: string }[]).find((s) => s.day === '2026-07-18');
      if (daySlot) return `確認前 7/18 不應輸出 available: ${JSON.stringify(daySlot)}`;
      return null;
    },
  },
  {
    name: 'E. Huntor取（模糊短標籤，可能只是代辦 → 問是什麼事，預設可用）',
    text: '7/22(三) 的行事曆事件：Huntor取',
    expect: '應該問這是什麼事／是否只是提醒事項；預設仍視為可用',
    check: (r) => {
      const hasClarify = (r.clarifying_questions ?? []).some((q) => q.includes('Huntor'));
      if (!hasClarify) return '應該針對「Huntor取」產生澄清問題';
      const dayHasAvailable = (r.time_slots as { day: string }[]).some((s) => s.day === '2026-07-22');
      if (!dayHasAvailable) return '在確認前，「Huntor取」不應該讓整天變成不可用（預設應為可用）';
      return null;
    },
  },
  {
    name: 'F. 台北吃飯（聚餐類 → 問估多久）',
    text: '7/27(一) 的行事曆事件：台北吃飯',
    expect: '應該問「要抓多久？」（用戶通常會回答一整天）',
    check: (r) => {
      const hasClarify = (r.clarifying_questions ?? []).some((q) => q.includes('台北吃飯') || q.includes('多久'));
      if (!hasClarify) return '應該針對「台北吃飯」產生時長澄清問題';
      // 類型 4 預設整天忙碌
      const daySlot = (r.time_slots as { day: string }[]).find((s) => s.day === '2026-07-27');
      if (daySlot) return `確認前 7/27 不應輸出 available: ${JSON.stringify(daySlot)}`;
      return null;
    },
  },
  {
    name: 'I. 早 匹克球（早+活動 → 整個早上 08:00–11:00 忙碌，不用問）',
    text: '7/10(五) 的行事曆事件：早 匹克球、10. Rose',
    expect: '早上忙碌（匹克球 08–11 ∪ Rose 10–12 = 08:00–12:00），12:00 起可用，不需澄清',
    check: (r) => {
      if ((r.clarifying_questions ?? []).some((q) => q.includes('匹克球'))) return '不應該針對「早 匹克球」產生澄清問題';
      const slots = (r.time_slots as { day: string; start: string; end: string }[]).filter((s) => s.day === '2026-07-10');
      const morning = slots.find((s) => s.start < '12:00');
      if (morning) return `早上應該忙碌: ${JSON.stringify(morning)}`;
      if (slots.length === 0) return '下午／晚上應該要有 available 時段';
      return null;
    },
  },
  {
    name: 'J. 午 讀書（下午的事 → 14:00–17:00 忙碌，不用問）',
    text: '7/15(三) 的行事曆事件：午 讀書',
    expect: '下午 14:00–17:00 忙碌，其餘（早上、中午前、傍晚起）可用，不需澄清',
    check: (r) => {
      if ((r.clarifying_questions ?? []).some((q) => q.includes('讀書'))) return '不應該針對「午 讀書」產生澄清問題（有「午」前綴，時段明確）';
      const slots = (r.time_slots as { day: string; start: string; end: string }[]).filter((s) => s.day === '2026-07-15');
      const afternoon = slots.find((s) => s.start < '17:00' && s.end > '14:00');
      if (afternoon) return `14:00–17:00 應該忙碌: ${JSON.stringify(afternoon)}`;
      const hasMorning = slots.some((s) => s.start <= '08:00');
      const hasEvening = slots.some((s) => s.end >= '22:00');
      if (!hasMorning || !hasEvening) return `早上和晚上應該可用，實際: ${JSON.stringify(slots)}`;
      return null;
    },
  },
  {
    name: 'L. 平日實習規則（週一到週五 9–17，範圍從週五開始）',
    text: '週一到週五每日09:00–17:00 在工研院實習，週末都有空',
    dateFrom: '2026-07-10',
    dateTo: '2026-07-16',
    expect: '7/10(五)、7/13–7/16(一~四) 都扣 09:00–17:00；7/11、7/12 整天可用',
    check: (r) => {
      const slots = r.time_slots as { day: string; start: string; end: string }[];
      const weekdays = ['2026-07-10', '2026-07-13', '2026-07-14', '2026-07-15', '2026-07-16'];
      for (const d of weekdays) {
        const bad = slots.find((s) => s.day === d && s.start < '17:00' && s.end > '09:00');
        if (bad) return `${d} 是平日，09:00–17:00 應忙碌: ${JSON.stringify(bad)}`;
        if (!slots.some((s) => s.day === d)) return `${d} 早晚應該仍有 available 時段`;
      }
      for (const d of ['2026-07-11', '2026-07-12']) {
        const full = slots.find((s) => s.day === d && s.start === '08:00' && s.end === '23:00');
        if (!full) return `${d} 是週末，應整天可用`;
      }
      return null;
    },
  },
  {
    name: 'M. 台大回診 中午（中午的事 → 11:00–14:00 忙碌，不用問）',
    text: '7/20(一) 的行事曆事件：台大回診 中午',
    expect: '11:00–14:00 忙碌，其餘可用，不需澄清',
    check: (r) => {
      if ((r.clarifying_questions ?? []).some((q) => q.includes('回診'))) return '「中午」時段明確，不應產生澄清問題';
      const slots = (r.time_slots as { day: string; start: string; end: string }[]).filter((s) => s.day === '2026-07-20');
      if (slots.length === 0) return '7/20 其餘時間應可用';
      const noon = slots.find((s) => s.start < '14:00' && s.end > '11:00');
      if (noon) return `11:00–14:00 應忙碌: ${JSON.stringify(noon)}`;
      return null;
    },
  },
  {
    name: 'O. 澄清回答否定事件（「其實不是今天」→ 該時段恢復可用）',
    text: '行事曆轉錄（已由截圖辨識，日期均已核對）：\n7/10(五)：Pm4:00 搬家\n\n用戶說明：問：7/10(五)「Pm4:00 搬家」預計搬到幾點？\n答：這個活動其實不是今天，這段時間我可以',
    expect: '搬家事件被否定 → 7/10 整天可用，不再產生澄清問題',
    check: (r) => {
      if ((r.clarifying_questions ?? []).some((q) => q.includes('搬'))) return '用戶已回答，不應再問搬家';
      const slot = (r.time_slots as { day: string; start: string; end: string }[]).find((s) => s.day === '2026-07-10');
      if (!slot || slot.start !== '08:00' || slot.end !== '23:00') return `7/10 應整天可用，實際: ${JSON.stringify(slot)}`;
      return null;
    },
  },
  {
    name: 'N. 節氣標記（大暑 → 忽略，整天可用）',
    text: '7/23(四) 的行事曆事件：大暑',
    expect: '節氣不是行程，整天可用，不需澄清',
    check: (r) => {
      if ((r.clarifying_questions ?? []).some((q) => q.includes('大暑'))) return '節氣不應產生澄清問題';
      const slot = (r.time_slots as { day: string; start: string; end: string }[]).find((s) => s.day === '2026-07-23');
      if (!slot || slot.start !== '08:00' || slot.end !== '23:00') return `7/23 應整天可用，實際: ${JSON.stringify(slot)}`;
      return null;
    },
  },
  {
    name: 'K. 整月綜合（模擬完整截圖，多天互動）',
    text: [
      '7/2(四)：13.30 Cas',
      '7/4(六)：10. Rose、19:30 hun、取消訂閱s',
      '7/6(一)：10.30 jose、晚 張哲綸',
      '7/7(二)：9:30 AIT面、杰 讀書',
      '7/9(四)：（空白）',
      '7/22(三)：Huntor取',
    ].join('\n'),
    expect: '多天同時解析仍遵守各類型規則',
    check: (r) => {
      const slots = r.time_slots as { day: string; start: string; end: string }[];
      const qs = r.clarifying_questions ?? [];
      if (qs.some((q) => q.includes('取消訂閱'))) return '「取消訂閱s」不應產生澄清問題';
      if (qs.some((q) => q.includes('張哲綸'))) return '「晚 張哲綸」不應產生澄清問題';
      if (!qs.some((q) => q.includes('讀書'))) return '「杰 讀書」應產生澄清問題';
      if (!qs.some((q) => q.includes('Huntor'))) return '「Huntor取」應產生澄清問題';
      // 7/4：取消訂閱s 忽略；10. Rose → 10–12 忙、19:30 hun → 19:30–21:30 忙
      if (slots.find((s) => s.day === '2026-07-04' && s.start < '12:00' && s.end > '10:00')) return '7/4 10:00–12:00 應忙碌';
      // 7/6 晚上忙碌
      if (slots.find((s) => s.day === '2026-07-06' && s.end > '18:00')) return '7/6 晚上應忙碌';
      // 7/9 空白 → 整天可用
      const d9 = slots.find((s) => s.day === '2026-07-09');
      if (!d9 || d9.start !== '08:00' || d9.end !== '23:00') return `7/9 應整天可用，實際: ${JSON.stringify(d9)}`;
      // 7/22 Huntor取 → 預設可用
      if (!slots.some((s) => s.day === '2026-07-22')) return '7/22 預設應可用';
      return null;
    },
  },
  {
    name: 'G. Regression: 空白格',
    text: '7/9(四) 沒有任何行程',
    expect: '整天可用 08:00–23:00',
    check: (r) => {
      const slot = (r.time_slots as { day: string; start: string; end: string }[]).find((s) => s.day === '2026-07-09');
      if (!slot || slot.start !== '08:00' || slot.end !== '23:00') return `預期整天可用，實際: ${JSON.stringify(slot)}`;
      return null;
    },
  },
  {
    name: 'H. Regression: 明確時間單一事件',
    text: '7/2(四) 的行事曆事件：13.30 Cas',
    expect: '扣除 13:30–15:30，其餘可用',
    check: (r) => {
      const slots = (r.time_slots as { day: string; start: string; end: string }[]).filter((s) => s.day === '2026-07-02');
      if (slots.length === 0) return '7/2 應該要有 available 時段（日期可能對映錯誤）';
      const overlapsBusy = slots.some((s) => s.start < '15:30' && s.end > '13:30');
      if (overlapsBusy) return `不應該有橫跨 13:30-15:30 的 available slot: ${JSON.stringify(slots)}`;
      return null;
    },
  },
];

async function main() {
  let pass = 0;
  for (const c of cases) {
    console.log(`\n=== ${c.name} ===`);
    console.log(`期望: ${c.expect}`);
    try {
      const result = await parseSchedule(null, null, c.text, c.dateFrom ?? '2026-07-01', c.dateTo ?? '2026-07-31');
      console.log('time_slots:', JSON.stringify(result.time_slots));
      console.log('ai_summary:', result.ai_summary);
      console.log('clarifying_questions:', JSON.stringify(result.clarifying_questions ?? []));
      const failure = c.check(result);
      if (failure) {
        console.log('❌ FAIL:', failure);
      } else {
        console.log('✅ PASS');
        pass++;
      }
    } catch (e) {
      console.log('❌ ERROR:', (e as Error).message);
    }
  }
  console.log(`\n${pass}/${cases.length} passed`);
}

main();
