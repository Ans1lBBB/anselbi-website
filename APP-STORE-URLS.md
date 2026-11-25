# App Store Connect 網址指南

部署完成後，請依下列**單一入口**填寫 App Store Connect。官網會依訪客語系自動導向對應頁面，**不要**再填 `/zh-tw/`、`/en/`、`/ja/` 等分語系路徑。

## 通用原則（全 App 共用）

| 用途 | 填寫 | 說明 |
|------|------|------|
| **隱私權政策 URL** | `https://www.anselbi.com/privacy` | 自動辨識語系 |
| **行銷／支援／官網** | `https://www.anselbi.com` | 自動辨識語系 |
| **app-ads.txt（AdMob）** | `https://www.anselbi.com/app-ads.txt` | 必須在 App Store 所列網域根目錄 |

`anselbi.com` 與 `www.anselbi.com` 皆可；ASC 與 App 內連結統一用 **`https://www.anselbi.com`**。

---

## 各 App

### 小主日記（RubyDays）

| 欄位 | 填寫 |
|------|------|
| 隱私權政策 URL | `https://www.anselbi.com/privacy` |
| 行銷 URL | `https://www.anselbi.com` |
| 支援 URL | `https://www.anselbi.com` |

商店語系僅 **繁中／簡中**；全球可下載。ASO 見 [`APP-STORE-ASO.md`](./APP-STORE-ASO.md)。

### ProfitFairy／艾奧斯海／iMessage 貼圖等

同上兩網址。若舊版 App 內仍指向 GitHub Pages，下次改版一併改為上表。

---

## AdMob app-ads.txt

`https://www.anselbi.com/app-ads.txt`

若 AdMob 仍綁舊 `ans1lbbb.github.io` 網域，改為 `anselbi.com` 後重新驗證。

---

## 舊 GitHub Pages（僅轉址，非官網）

| Repo | 用途 |
|------|------|
| `Ans1lBBB/RubyDays` | 舊 ASC 隱私權連結 `…/privacy.html` → 轉到 `https://www.anselbi.com/privacy` |
| 其他舊 Pages | 僅保留轉址，直到各 App 改版後可 Archive |

**唯一官網**：`https://www.anselbi.com`  
**唯一隱私權入口**：`https://www.anselbi.com/privacy`
