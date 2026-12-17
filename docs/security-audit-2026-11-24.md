# 資安檢查紀錄 — 2026-11-24

範圍：本機專案 `neura-muse-app` 與 GitHub `666jackson/neura-muse-app`（含完整 git 歷史，28 個 commit）。

狀態：程式碼已修正、`npm run build` 通過、Worker 上傳 API 已用模擬環境測試。**尚未 commit、尚未部署。**

---

## 一、API 金鑰外洩檢查

結論：**沒有發現金鑰外洩。**

- 掃描整個 git 歷史，沒有找到 Supabase JWT（anon / service_role）、`sb_secret_` / `sb_publishable_` 金鑰、R2 / AWS 金鑰（`AKIA…`、secret access key）或真實的 Supabase 專案網址（只有範例 `xyzcompany.supabase.co`）。
- 舊 commit 曾提交過 `dist/` 與 `node_modules/`，內容已檢查，沒有金鑰。
- `.dev.vars`、`.env*`、`scripts/.env.migrate` 都被 `.gitignore` 排除，從未進過版本庫。
- 前端只會拿到 Supabase anon key（設計上本來就可以公開），由 Worker 在執行時透過 `/api/config.js` 提供，不會打包進 build。
- service_role key 與 R2 憑證只給 `scripts/` 使用，放在已被 gitignore 的 `scripts/.env.migrate`。

---

## 二、發現的問題與修正

| # | 嚴重度 | 問題 | 修正 | 檔案 |
|---|---|---|---|---|
| 1 | 高 | `uploads` 資料表的 insert 政策是 `with check (true)`，任何人都能冒用別人的 `user_id`、塞入任意資料 | 只能寫入自己的 `user_id` 或 null；`image_url` 必須是 `https://` 開頭且 ≤ 2048 字元；`analysis_result` ≤ 16KB | `supabase/schema.sql`、`supabase/security-hardening.sql` |
| 2 | 高 | `storage.objects` 有公開的 SELECT 政策，任何人都能列出 bucket 裡所有檔案（含所有粉絲上傳圖） | 移除 `public read character assets` 政策。公開 bucket 的公開網址不需要這條政策也能讀取 | 同上 |
| 3 | 高 | 匿名上傳的 `uploads` bucket 沒有檔案類型與大小限制，可能被拿來放惡意檔案 | bucket 限制為 png / jpeg / webp / gif / avif、上限 10MB；檔名只允許 `[A-Za-z0-9._-]` 且 ≤ 200 字元。前端同步檢查（排除 SVG，每次最多 20 張） | 同上、`src/components/UploadLab.jsx` |
| 4 | 中 | `is_admin()`（SECURITY DEFINER）和 `touch_updated_at()` 沒有固定 `search_path` | 加上 `set search_path = ''` | 同上 |
| 5 | 中 | `/api/r2-upload` 沒有檢查 Content-Type，管理員帳號被盜時可以上傳 HTML / SVG，在媒體網域造成 XSS | 每個 bucket 只接受特定媒體類型（白名單）；路徑必須符合安全格式（擋 `..`、開頭的 `/`）；只接受同源請求；上限 100MB；先檢查 JWT 格式；缺少環境變數時回傳 500；錯誤訊息不再回傳內部細節（改記在 Workers log）；API 回應加上 `nosniff` / `no-store` | `worker/index.js` |
| 6 | 中 | 靜態網站沒有任何安全標頭 | 新增 `public/_headers`：CSP（`script-src 'self'`）、HSTS、X-Frame-Options DENY、nosniff、Referrer-Policy、Permissions-Policy、COOP；`sw.js` / `registerSW.js` 設為 no-cache。已確認打包後沒有 `eval` / `new Function`，嚴格 CSP 不會讓網站壞掉 | `public/_headers` |
| 7 | 中 | `react-router` 有開放重新導向漏洞（GHSA-wrjc-x8rr-h8h6） | 升級 `react-router-dom` 到 v7.18.6（v6 的 API 相容），並執行 `npm audit fix` | `package.json`、`package-lock.json` |
| 8 | 中 | `public/prototypes/` 的兩個原型頁會用 `new Function` 執行程式碼、從 unpkg 載入外部腳本，而且跟網站同源（共用存著管理員 token 的 localStorage） | 移到 `design/prototypes/`，不再部署，檔案保留 | `design/prototypes/` |
| 9 | 低 | `.claude/settings.local.json` 沒有被 gitignore 排除 | 已加入 `.gitignore` | `.gitignore` |

另外更新了 `README.md`：部署方式改為 Cloudflare Workers，並新增「Security」章節。

---

## 三、驗證結果

- `npm run build`：通過。
- Worker 單元測試（Node 20 + 模擬的 Supabase / R2）：

| 測試 | 預期 | 結果 |
|---|---|---|
| 上傳 `characters/covers/123-a.png`（image/png） | 200 | 200 |
| 上傳 text/html | 415 | 415 |
| 上傳 image/svg+xml | 415 | 415 |
| 路徑 `../x.mp4` | 400 | 400 |
| 路徑 `/x.mp4` | 400 | 400 |
| bucket `uploads`（不允許走 R2） | 400 | 400 |
| Origin 為其他網域 | 403 | 403 |
| 上傳 `.glb`（application/octet-stream） | 200 | 200 |
| `/api/config.js` 帶 `X-Content-Type-Options: nosniff` | 有 | 有 |

- `wrangler deploy --dry-run`：**沒有跑**。wrangler 需要 Node.js ≥ 22.12，這台機器是 Node 20.20.2。

---

## 四、待辦事項（需要手動處理）

- [ ] 到 Supabase SQL Editor 執行 `supabase/security-hardening.sql`（資料庫的修正要跑過才會生效，可重複執行）
- [ ] Supabase 後台 → Authentication：關閉「Allow new users to sign up」
- [ ] Supabase 後台 → Authentication：開啟 leaked password protection
- [ ] 改用 Node.js ≥ 22.12，執行 `npm run deploy`（`SUPABASE_URL`、`SUPABASE_ANON_KEY`、`R2_PUBLIC_BASE` 三個 secret 已設定過就不用重設）
- [ ] 部署後打開網站，確認首頁、影片、管理後台上傳都正常，瀏覽器 console 沒有 CSP 錯誤
- [ ] commit 這次的修改並 push 到 GitHub（本機原本就比 `origin/main` 多一個 commit：`0f1ffbb feat: deploy on Cloudflare Workers instead of Vercel`）

---

## 五、尚未處理的已知弱點（只影響開發環境）

`npm audit` 剩下的弱點：

- `esbuild <= 0.24.2`（經由 `vite <= 6.4.3`、`vite-plugin-pwa`）：開發伺服器可能被其他網站讀取回應。只在本機跑 `npm run dev` 時有影響。
- `glob` / `minimatch`（經由 `workbox-build`）：只在 build 階段使用。

這些都不會進到正式網站。要修就得升級到 vite 7 或 8 並一起更新 `@vitejs/plugin-react`、`vite-plugin-pwa`，會有破壞性變更，所以這次先不動。在那之前，跑 `npm run dev` 時不要同時瀏覽不信任的網站。

---

## 六、補充說明

- 匿名上傳目前沒有頻率限制，可能被大量灌檔。需要的話可以之後加上 Cloudflare Turnstile，或改成走 Worker 並加 rate limit。
- 管理後台的路由只在前端擋，真正的權限控管在 Supabase RLS 和 Worker 的 `is_admin()` 檢查，這部分已確認是正確的。
