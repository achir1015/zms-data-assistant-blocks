# 資料助秘積木工具

以 Scratch 式積木（Google Blockly）為基礎的**線上版資料處理工具**，全部繁體中文介面，打開網頁就能用，也能「建立捷徑」安裝到桌面或手機主畫面。

🔗 線上版：<https://achir1015.github.io/zms-data-assistant-blocks/>

## 可以做什麼

| 分類 | 用途 | 範例 |
|---|---|---|
| 📊 資料表 | 像試算表一樣處理 CSV：篩選、排序、分組加總、統計、下載 | 銷售資料分析 |
| 🗄️ 資料庫 | 寫 SQL 查詢。可用瀏覽器內的「模擬資料庫」練習，或連到自己的 MariaDB 後端 API | 資料庫 SQL 查詢 |
| 🧾 發票 | 開立發票、自動算未稅／稅額／總計、檢查發票號碼與統一編號、存入發票簿 | 發票開立與統計 |
| 🎮 遊戲舞台 | Scratch 式舞台（中心 0,0），角色用 emoji，支援鍵盤、滑鼠、碰撞、分數 | 接蘋果遊戲 |
| 👁️ 眼動鼠 | 注視點、「停留點擊」（看著目標夠久就觸發），支援眼動鼠硬體或網路攝影機（實驗） | 眼動鼠停留點擊 |
| 🔌 ESP32-S3 | 透過 USB（Web Serial）一行一指令控制板子：LED、腳位、類比讀取 | ESP32-S3 LED 閃爍 |

## 使用方式

1. 打開線上版網址（建議電腦版 Chrome 或 Edge）。
2. 上方「📚 範例…」選一個範例，按「▶ 執行」。
3. 從左側分類拖拉積木到中間，組合成自己的程式。
4. 右側頁籤：🎮 舞台、📊 資料表、📝 輸出、🧩 程式碼（看積木翻譯成的 JavaScript）。
5. 積木會自動存在這台電腦的瀏覽器裡；要帶到別台電腦，用「💾 儲存」下載專案檔，再用「📂 開啟」。
6. 網址列右側出現安裝圖示，或上方出現「📌 建立捷徑」時，點下去就能安裝成桌面 App。

## 程式架構（領域建模）

比喻：把整個工具想成一間「資料小餐廳」——

- **領域模型 `js/domain/`**：餐廳裡的「東西」本身，懂得自己的規則。
  - `DataTable` 資料表（像一張工作表，所有操作都回傳新表）
  - `Invoice` / `InvoiceBook` 發票與發票簿（會自己算稅、驗證統編）
  - `Stage` / `Sprite` 舞台與角色
- **連接層 `js/adapters/`**：負責跟外面世界打交道的「服務生」。
  - `DatabaseGateway`：`DemoGateway`（瀏覽器內 AlaSQL）與 `HttpApiGateway`（呼叫您的後端），介面相同可互換
  - `SerialDevice`：Web Serial 連 ESP32-S3
  - `GazeTracker`：注視點來源（滑鼠／眼動鼠硬體、WebGazer 攝影機）
- **積木 `js/blocks/`**：菜單。每塊積木只負責「點菜」，翻譯成呼叫領域物件的程式碼。
- **執行環境 `js/runtime/Runtime.js`**：導演。執行翻譯好的程式、提供 `ctx` 助手、處理停止。
- **介面 `js/ui/`**：店面。工具列、右側面板、範例、自動儲存。

## 連接真正的 MariaDB

瀏覽器**不能直接連 MariaDB**（MariaDB 用 TCP 3306 專用協定，而且帳密不能放在網頁裡）。
所以需要一個「後端 API」當中間人，本專案提供兩種範例：

### 方案 A：Node.js（自己的電腦／NAS／雲端主機）

```bash
cd server/node
npm install
cp .env.example .env    # 修改資料庫帳密、通行碼、允許的網址
node --env-file=.env server.js
```

`server/node/schema.sql` 是範例資料表（與網頁內模擬資料庫相同結構）。

### 方案 B：Google Apps Script（免架伺服器）

照 `server/gas/Code.gs` 開頭的步驟部署成網頁應用程式，用 Apps Script 內建的 JDBC 連 MariaDB。

### 在積木中使用

```
連線 MariaDB 後端 API 網址 [https://您的網址/api/query] 通行碼 [您的通行碼]
顯示資料表 ( SQL 查詢 [SELECT * FROM sales WHERE price > ?] 參數 [50] )
```

安全建議：後端預設「唯讀模式」只允許 SELECT；請建立只有 SELECT 權限的資料庫帳號；SQL 參數一律用 `?`，不要用文字串接。

API 協定：`POST`，內容為純文字 JSON `{"sql": "...", "params": [...], "token": "..."}`，回應 `{"ok": true, "rows": [...]}`。

## ESP32-S3

1. 用 Arduino IDE 燒錄 `firmware/esp32s3/DataAssistantSerial/DataAssistantSerial.ino`（開發板選 ESP32S3 Dev Module）。
2. 用 USB 線接上電腦，在網頁按「🔌 連接 ESP32」選擇裝置（只支援電腦版 Chrome／Edge）。
3. 使用「ESP32-S3」分類的積木。指令協定：`PING`、`LED:1`、`PIN:2:1`、`ADC:1`，每行一個指令。

## 本機開發

純靜態網站，不需要編譯：

```bash
python3 -m http.server 8000
# 打開 http://localhost:8000
```

## 第三方授權

- [Blockly](https://github.com/google/blockly)（Apache-2.0）與 @blockly/field-multilineinput（Apache-2.0）
- [AlaSQL](https://github.com/AlaSQL/alasql)（MIT）
- [WebGazer.js](https://webgazer.cs.brown.edu/)（GPL-3.0，僅在選用攝影機注視點時從官方網址動態載入，未包含在本專案）
