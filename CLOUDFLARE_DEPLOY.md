# 《Pantheon Party》Cloudflare Workers + Durable Objects 部署指南 / Deployment Guide

> **架構概覽 / Architecture Overview**
> - **前端 / Frontend**: 靜態 React + Vite SPA 部署至 GitHub Pages (`https://cyber-pantheon-2026.github.io/pantheon-party/`)。
> - **多人房間伺服器 / Authoritative Room Server**: Cloudflare Workers + **Hibernating WebSocket Durable Objects** (`PartyRoom`)，直接共用 `shared/` 決定性規則引擎，負責 4 人滿房開局（自動補齊 AI）、防作弊回合驗證、斷線重連狀態還原與伺服器端 AI / 移動步進計時 (`alarm()`)。

---

## 1. 一鍵本機開發 / 1-Command Local Development

在專案根目錄 (`website/pantheon-party`) 下啟動 Worker 本機開發伺服器（預設監聽 `http://127.0.0.1:8787`）：

```bash
cd worker && npm install && npx wrangler dev
```

驗證本機伺服器運作正常：

```bash
# 健康檢查 / Health check
curl http://127.0.0.1:8787/health
# -> {"ok":true,"service":"pantheon-party-worker"}

# 建立新房間 / Create a room
curl -X POST http://127.0.0.1:8787/api/rooms
# -> {"roomCode":"K7M4P","wsPath":"/ws/room/K7M4P"}
```

搭配前端本機連線開發（另開一個終端機）：

```bash
VITE_PARTY_WS_URL=http://127.0.0.1:8787 npm run dev
```

執行 Worker 型別檢查與單元測試：

```bash
cd worker && npm run typecheck && npm run test
```

---

## 2. 部署至 Cloudflare 正式環境 / Production Deployment

### 前置條件 / Prerequisites
- 擁有 Cloudflare 帳號並啟用 **Workers Paid ($5/mo)** 方案（使用 SQLite-backed Durable Objects 與 Hibernating WebSockets 所需）。
- 已設定 `worker/wrangler.toml`（本專案已預先配置好 `PARTY_ROOM` 綁定與 `v1` `new_sqlite_classes` migration）。

### 一鍵登入並部署 / Login & Deploy

```bash
cd worker && npx wrangler login && npx wrangler deploy
```

部署完成後，Wrangler 會輸出正式 Worker 網址，例如：

```text
https://pantheon-party-worker.<your-subdomain>.workers.dev
```

立刻測試正式環境：

```bash
curl https://pantheon-party-worker.<your-subdomain>.workers.dev/health
```

---

## 3. 在 GitHub Actions 設定 `VITE_PARTY_WS_URL` / Wiring GitHub Pages Frontend

`.github/workflows/deploy.yml` 已預先在 `Build` 步驟注入 `VITE_PARTY_WS_URL: ${{ vars.VITE_PARTY_WS_URL }}`，部署好 Worker 後無需修改任何部署腳本：

1. 開啟 GitHub Repo → **Settings** → **Secrets and variables** → **Actions**。
2. 切換到 **Variables** 分頁（因為前端環境變數會編譯進公開 bundle，建議放 Variables；若改用 Secret 請同步更新 workflow 中的 `vars.` 為 `secrets.`）。
3. 點擊 **New repository variable**：
   - **Name**: `VITE_PARTY_WS_URL`
   - **Value**: `https://pantheon-party-worker.<your-subdomain>.workers.dev`（亦支援 `wss://...`，`src/net/partyClient.ts` 會自動轉換 HTTP/WS 協定）
4. 觸發一次 **Actions → Deploy Pantheon Party to GitHub Pages → Run workflow**（或推送至 `main`）。

> **啟用多人按鈕 / Enabling Multiplayer UI**
> `src/net/partyClient.ts` 已完整匯出 `isMultiplayerConfigured()`、`createPartyRoom()` 與支援自動重連 / 心跳的 `PartyRoomClient`。當準備正式開放多人模式時，僅需在 `LobbyScreen.tsx` 移除多人按鈕的 `[SOON]` 鎖定狀態並接上 `PartyRoomClient` 即可零重構上線。

---

## 4. 費用估算 / $5/mo Cloudflare Workers + Durable Objects Cost Breakdown

採用 **Cloudflare Workers Paid 方案（固定基本費 $5 USD / 月）**，搭配本專案使用的 **Hibernating WebSockets**，對回合制桌遊極度省費：

| 項目 / Resource | $5/mo 方案內含額度 / Included Quota | 超額單價 / Overage Rate | 《Pantheon Party》實際耗用特性 / Notes |
| --- | --- | --- | --- |
| **Workers Requests** | **10,000,000 次 / 月** | $0.30 / 百萬次 | 僅用於 `/health`、建房 `/api/rooms` 與 WS 握手升級 |
| **Durable Objects Requests** | **1,000,000 次 / 月** | $0.15 / 百萬次 | WebSocket 訊息按 20:1 折算計費（20 則 WS 訊息 = 1 次 DO 請求！） |
| **Durable Objects Duration** | **400,000 GB-s / 月** | $12.50 / 百萬 GB-s | **Hibernating WebSockets 關鍵優勢**：玩家思考或等待期間連線休眠，**0 GB-s 計費**！只在收到訊息或 `alarm()` 執行瞬間計費 |
| **SQLite DO Storage** | 5 GB 儲存 + 25B 讀 / 50M 寫 | 極低用量 | 每房僅存一份精簡 `room_snapshot` JSON，幾乎不佔額度 |

### 實務容量參考 / Practical Capacity Estimate
- 一場 4 人 30 回合對局約產生 **300–600 則 WebSocket 訊息**（折算僅約 **15–30 次 DO 請求**）與不到 **1 GB-s** 活躍執行時間。
- 單靠 **$5/mo 基本方案額度** 即可輕鬆支撐每月 **數萬場多人對局** 而幾乎不會產生超額費用；加上前端託管於免費的 GitHub Pages，整套全球低延遲連線架構的月營運成本可穩定控制在 **$5 USD / 月**！
