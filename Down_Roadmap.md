# Down Roadmap

_更新:2026-07-18_

## 願景

讓「喬時間」這件事不再需要來回傳訊息。三個支柱:辨識可靠度、被找到(SEO)、行事曆整合。

## Phase 0 — 地基(本週)

- [ ] **自訂網域**:vercel.app 子網域難做 SEO。候選:aredown.com($11.25/年)、usedown.app、downmeet.com、down.tw。買好後設 `VERCEL_PROJECT_PRODUCTION_URL` 會自動接上 metadata。
- [x] **SEO 技術基礎**:sitemap.ts、robots.ts(擋 /api、/join 私人頁)、metadata 強化(雙語 description、keywords、Twitter card)、JSON-LD structured data。
- [x] **英文落地頁 `/when2meet-alternative`**:搶「when2meet alternative」關鍵字。Rallly/Koalendar/Cal.com/Doodle 都用這招,SERP 證實可行。
- [ ] 上 Google Search Console + 提交 sitemap(需網域)。

## Phase 1 — 辨識可靠度(1–2 週)

目標:辨識失敗的場景收集起來、變成測試、修掉。

- [ ] **失敗回饋機制**:解析結果頁加「辨識錯了」按鈕,把原始截圖 + 轉錄結果存起來(Supabase,遵守 45 天清除)。沒有失敗樣本就沒得修。
- [ ] Morris 手上已知的失敗截圖 → 加進 `scripts/test-parse-edge-cases.ts` 測試組(`npm run test:parse` 本機跑)。
- [ ] 依失敗模式分類修:轉錄錯(sonnet-5 prompt / correctCellDays 校正)vs 排程邏輯錯(haiku 純文字路徑)。
- [ ] 解析信心低時主動要求用戶確認,而不是靜默給錯結果。

## Phase 2 — SEO 內容與流量(2–4 週,和 Phase 1 並行)

現實目標:**不是** 搶「when2meet」第 2 名(導航型查詢,搶不到),而是:

1. 「when2meet alternative」及變體(英文)— 落地頁已建,之後補比較內容。
2. 中文市場幾乎無競爭:「when2meet 中文」「喬時間 工具」「約時間 app」— 建中文落地頁。
3. **外部連結**(比站內 SEO 重要):
   - [ ] 提交 AlternativeTo.net 的 when2meet 頁面(SERP 第 3 名,免費曝光)
   - [ ] Product Hunt / Hacker News Show HN / Dcard、PTT 軟體版
- [ ] locale 路由(/en、/zh)+ hreflang — 目前 i18n 是 client-side,真正的雙語 SEO 需要 server-side locale 路由(較大重構,先排後面)。

## Phase 3 — 行事曆整合(1–2 個月)

由淺入深:

1. [ ] **ICS 匯出**(1 天):喬定的時間一鍵加入 Apple/Google 行事曆(.ics 下載 + Google Calendar 連結)。最便宜的「整合」,先做。
2. [ ] **Google Calendar 讀取**(1–2 週):OAuth + freebusy API,免截圖直接讀空檔。需要 Google verification(敏感 scope,審核要排時間)。
3. [ ] **Apple Calendar**:無公開 web API。選項:CalDAV(app-specific password,體驗差)或引導用戶用截圖/訂閱 .ics。先觀望。
4. [ ] 喬定後自動發會議邀請給所有人(ICS email)。

## 原則

- 辨識錯誤是信任問題,永遠最高優先。
- SEO 是複利,早種早收,但別在內容上花超過工程 30% 的時間。
- 行事曆整合先做「輸出」(ICS)再做「輸入」(OAuth),投報比高一個數量級。
