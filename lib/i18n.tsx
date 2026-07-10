'use client';

import { createContext, useContext, useEffect, useState } from 'react';

export type Lang = 'en' | 'zh';

const dict = {
  en: {
    // Home
    'home.cta.nav': 'Start scheduling',
    'home.badge': 'AI does the back-and-forth for you',
    'home.sub': 'Drop a screenshot or just say when you’re free — Down finds the time that works for everyone.',
    'home.cta': 'Find a time →',
    'home.f1.title': 'Screenshot upload',
    'home.f1.desc': 'Upload your calendar or class schedule — AI reads your busy times automatically.',
    'home.f2.title': 'Plain language',
    'home.f2.desc': '“Busy Tuesday morning, free otherwise” — that’s all it takes.',
    'home.f3.title': 'AI summary',
    'home.f3.desc': 'Once everyone’s in, get the top 3 time slots instantly.',
    // Create
    'create.back': '← Home',
    'create.title': 'Start a hangout 🗓️',
    'create.sub': 'You’ll get a link to share with your friends',
    'create.name': 'Your name',
    'create.name.ph': 'Morris',
    'create.eventTitle': 'Event name',
    'create.eventTitle.ph': 'Dinner, pickup game, study session...',
    'create.desc': 'Description (optional)',
    'create.desc.ph': 'Where, how many people, anything else...',
    'create.dates': 'Date range to survey',
    'create.to': 'to',
    'create.duration': 'Estimated duration',
    'create.hours': 'h',
    'create.durationHint': 'AI will look for open blocks of this length',
    'create.submit': 'Next: fill in my times →',
    'create.err.required': 'Please fill in the event name and your name',
    'create.err.dates': 'End date can’t be before start date',
    // Join
    'join.startedBy': 'Started by',
    'join.duration': '~{h} hours',
    'join.namePh': 'What’s your name?',
    'join.joinCta': 'Let’s find a time →',
    'join.editBadge': 'Editing',
    'join.title': 'When are you free? 🗓️',
    'join.title.edit': 'Update your availability ✏️',
    'join.sub': 'Pick whichever way is easiest',
    'join.sub.edit': 'Adjust the grid, or re-upload a screenshot / description',
    'join.tab.manual': '📅 Pick slots',
    'join.tab.screenshot': '📸 Screenshot',
    'join.tab.nlp': '💬 Just say it',
    'join.replaceNote': 'ℹ️ Uploading a new screenshot will re-analyze and replace your current selection',
    'join.upload': 'Tap to upload a calendar or schedule screenshot',
    'join.upload.formats': 'JPG and PNG supported',
    'join.notes': 'Extra notes (optional)',
    'join.notes.ph': '“Tuesday morning class has no attendance check, so I can skip it”',
    'join.nlp.label': 'Describe your availability for {dates} like you’d tell a friend',
    'join.nlp.ph': '“Free all day Mon & Wed, class Tuesday morning, can’t do Thursday before 3pm, weekends work but prefer not Saturday morning”',
    'join.nlp.hint': 'AI understands natural language — no special format needed',
    'join.submit': 'Submit my times ✓',
    'join.submit.edit': 'Save changes ✓',
    'join.analyzing': 'AI is reading your schedule...',
    'join.cancel': 'Cancel, back to results',
    'join.clarify.title': 'AI has a few questions',
    'join.clarify.sub': 'Answering makes the result more accurate — or just skip',
    'join.clarify.prelim': 'First pass: ',
    'join.clarify.ph': 'Your answer...',
    'join.clarify.skip': 'Skip',
    'join.clarify.confirm': 'Confirm ✓',
    'join.clarify.loading': 'Analyzing...',
    'join.done.updated': 'Updated!',
    'join.done.submitted': 'You’re in!',
    'join.done.avail': 'Your availability',
    'join.done.none': 'No available times found',
    'join.done.share': 'Share with friends so they can fill in too',
    'join.copy': 'Copy',
    'join.copied': 'Copied ✓',
    'join.editTime': '✏️ Edit times',
    'join.viewResult': 'See results →',
    'join.loadFail': 'Couldn’t load this event',
    'join.loadFail.hint': 'This event may not exist — it might have failed to create',
    'join.home': 'Home',
    // TimeGrid
    'grid.can': '✅ Works',
    'grid.preferNot': '🟡 Works, but rather not',
    'grid.clear': 'Clear all',
    'grid.count': '{n} slots selected ({a} work, {p} rather not)',
    'grid.legend.solid': 'Solid = works',
    'grid.legend.hollow': 'Hollow = rather not',
    // Result
    'result.back': '← Home',
    'result.loading': 'AI is finding your time...',
    'result.retry': 'Retry',
    'result.filled': '{a}/{b} filled in',
    'result.hours': '~{h} hours',
    'result.decided': 'It’s settled!',
    'result.decided.hint': 'Screenshot this and share it with everyone',
    'result.participants': 'Participants',
    'result.edit.tip': 'Click to edit this person’s times',
    'result.copyInvite': 'Copy invite link',
    'result.copied': 'Copied ✓',
    'result.everyone': 'Everyone’s availability',
    'result.legend.solid': 'Solid = works',
    'result.legend.hollow': 'Hollow = rather not',
    'result.legend.blank': 'Blank = not free',
    'result.suggestions': 'Suggested times',
    'result.notEnough': 'Not enough data to analyze yet',
    'result.waitMore': 'Come back when more people have filled in',
    'result.reanalyze': 'Re-analyze',
    'result.queryFail': 'Something went wrong',
  },
  zh: {
    'home.cta.nav': '發起一個約',
    'home.badge': 'AI 幫你喬，不用來回傳訊息',
    'home.sub': '截個圖、說幾句話，Down 幫你和朋友找出每個人都有空的時間。',
    'home.cta': '開始喬時間 →',
    'home.f1.title': '截圖上傳',
    'home.f1.desc': '上傳課表或行事曆截圖，AI 自動辨識忙碌時間，不用手動標記',
    'home.f2.title': '說人話',
    'home.f2.desc': '「週二早上有事，其他都可以」就這樣，AI 聽得懂',
    'home.f3.title': 'AI 彙整',
    'home.f3.desc': '所有人填完後，直接告訴你前三個最好的時段',
    'create.back': '← 回首頁',
    'create.title': '發起一個約 🗓️',
    'create.sub': '填完之後你會拿到一個連結，分享給想約的朋友',
    'create.name': '你的名字',
    'create.name.ph': 'Morris',
    'create.eventTitle': '活動名稱',
    'create.eventTitle.ph': '週末吃飯、打球、讀書...',
    'create.desc': '說明（可選）',
    'create.desc.ph': '要去哪裡、幾個人、有什麼需要說的...',
    'create.dates': '調查日期範圍',
    'create.to': '到',
    'create.duration': '活動估計時長',
    'create.hours': '小時',
    'create.durationHint': 'AI 會找出這個長度的連續空閒時段',
    'create.submit': '下一步：填我的時間 →',
    'create.err.required': '請填寫活動名稱和你的名字',
    'create.err.dates': '結束日期不能早於開始日期',
    'join.startedBy': '由',
    'join.duration': '活動約 {h} 小時',
    'join.namePh': '你叫什麼名字？',
    'join.joinCta': '進來喬時間 →',
    'join.editBadge': '修改模式',
    'join.title': '說說你什麼時候可以 🗓️',
    'join.title.edit': '更新你的可用時間 ✏️',
    'join.sub': '選一種你最方便的方式',
    'join.sub.edit': '可以在格子上加減，或重新上傳截圖／輸入說明',
    'join.tab.manual': '📅 手動選',
    'join.tab.screenshot': '📸 截圖上傳',
    'join.tab.nlp': '💬 說人話',
    'join.replaceNote': 'ℹ️ 上傳新截圖後 AI 會重新分析，取代現有選取',
    'join.upload': '點擊上傳課表或行事曆截圖',
    'join.upload.formats': '支援 JPG、PNG',
    'join.notes': '補充說明（可選）',
    'join.notes.ph': '「週二早上那堂不點名所以可以」',
    'join.nlp.label': '像跟朋友說話一樣描述你 {dates} 的時間',
    'join.nlp.ph': '「週一週三整天 OK，週二早上有課，週四下午三點前不行，週末都可以但週六早上不太想」',
    'join.nlp.hint': 'AI 會理解你說的話，不需要特殊格式',
    'join.submit': '提交我的時間 ✓',
    'join.submit.edit': '儲存修改 ✓',
    'join.analyzing': 'AI 正在分析你的時間...',
    'join.cancel': '取消，回結果頁',
    'join.clarify.title': 'AI 有幾個問題',
    'join.clarify.sub': '回答後可以讓分析更準確，也可以直接跳過',
    'join.clarify.prelim': '初步分析：',
    'join.clarify.ph': '你的回答...',
    'join.clarify.skip': '跳過',
    'join.clarify.confirm': '確認提交 ✓',
    'join.clarify.loading': '分析中...',
    'join.done.updated': '已更新！',
    'join.done.submitted': '提交成功！',
    'join.done.avail': '你的可用時間',
    'join.done.none': '沒有找到可用時間',
    'join.done.share': '分享給朋友填時間',
    'join.copy': '複製',
    'join.copied': '已複製 ✓',
    'join.editTime': '✏️ 修改時間',
    'join.viewResult': '查看結果 →',
    'join.loadFail': '載入活動失敗',
    'join.loadFail.hint': '找不到這個活動，可能建立時發生錯誤',
    'join.home': '回首頁',
    'grid.can': '✅ 可以',
    'grid.preferNot': '🟡 可以但不太想',
    'grid.clear': '清除全部',
    'grid.count': '已選 {n} 個時段（{a} 個可以、{p} 個不太想）',
    'grid.legend.solid': '實心 = 可以',
    'grid.legend.hollow': '空心 = 可以但不太想',
    'result.back': '← 回首頁',
    'result.loading': 'AI 正在幫你喬時間...',
    'result.retry': '重試',
    'result.filled': '{a}/{b} 人已填',
    'result.hours': '活動約 {h} 小時',
    'result.decided': '時間喬好了！',
    'result.decided.hint': '把這個截圖分享給所有人吧',
    'result.participants': '參與者',
    'result.edit.tip': '點擊修改此人的時間',
    'result.copyInvite': '複製邀請連結',
    'result.copied': '已複製 ✓',
    'result.everyone': '大家的可用時間',
    'result.legend.solid': '實心 = 可以',
    'result.legend.hollow': '空心 = 可以但不太想',
    'result.legend.blank': '空白 = 沒有空',
    'result.suggestions': '推薦時間',
    'result.notEnough': '還沒有足夠的資料可以分析',
    'result.waitMore': '等更多人填完時間再來看吧',
    'result.reanalyze': '重新分析',
    'result.queryFail': '查詢失敗',
  },
} as const;

export type TKey = keyof typeof dict.en;

export const DOW = {
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  zh: ['日', '一', '二', '三', '四', '五', '六'],
};

const I18nContext = createContext<{
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: TKey, vars?: Record<string, string | number>) => string;
}>({ lang: 'en', setLang: () => {}, t: (k) => k });

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Lang>('en');

  useEffect(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem('down-lang') : null;
    if (saved === 'zh' || saved === 'en') setLangState(saved);
  }, []);

  const setLang = (l: Lang) => {
    setLangState(l);
    try { window.localStorage.setItem('down-lang', l); } catch { /* ignore */ }
  };

  const t = (key: TKey, vars?: Record<string, string | number>) => {
    let s: string = dict[lang][key] ?? dict.en[key] ?? key;
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
    return s;
  };

  return (
    <I18nContext.Provider value={{ lang, setLang, t }}>
      {children}
      <LangToggle />
    </I18nContext.Provider>
  );
}

export function useI18n() {
  return useContext(I18nContext);
}

function LangToggle() {
  const { lang, setLang } = useContext(I18nContext);
  return (
    <button
      onClick={() => setLang(lang === 'en' ? 'zh' : 'en')}
      className="fixed bottom-4 right-4 z-50 px-3 py-1.5 rounded-full text-xs font-medium transition-all hover:opacity-80 cursor-pointer shadow-sm"
      style={{ background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text-muted)' }}
      aria-label="Switch language"
    >
      {lang === 'en' ? '中文' : 'EN'}
    </button>
  );
}
