<p align="center">
  <img src="icons/icon-192.png" width="96" alt="資料助秘積木工具圖示">
</p>
<img width="800" height="480" alt="image" src="https://github.com/user-attachments/assets/5d8e38d5-8730-4cdb-9d82-e15d1da375ee" />
說明


https://github.com/user-attachments/assets/f794af4c-8d40-421c-a017-61648aec159a


<h1 align="center">資料助秘積木工具</h1>

<p align="center">
  用「拖拉積木」的方式處理資料、查資料庫、開發票、做小遊戲、控制 ESP32-S3<br>
  不用安裝，打開網頁就能用。全部繁體中文。
</p>

<p align="center">
  🔗 <b>線上版：<a href="https://achir1015.github.io/zms-data-assistant-blocks/">https://achir1015.github.io/zms-data-assistant-blocks/</a></b>
</p>

---

![資料表分析畫面](docs/screenshots/table.png)

## 📥 下載安裝

| 平台 | 下載 |
|---|---|
| 🌐 線上版（不用安裝） | <https://achir1015.github.io/zms-data-assistant-blocks/> |
| 🪟 Windows 11 | [ZMSBlocks-Setup-1.0.0.exe](https://github.com/achir1015/zms-data-assistant-blocks/releases/latest) |
| 🍎 macOS（Apple 公證） | [ZMSBlocks-1.0.0-mac.dmg](https://github.com/achir1015/zms-data-assistant-blocks/releases/latest) |
| 📱 iPhone／iPad | 用 Safari 開 [線上安裝頁](https://achir1015.github.io/zms-data-assistant-blocks/ios/)（限已登記的裝置） |
| 🤖 Android | [ZMSBlocks-1.0.0-android.apk](https://github.com/achir1015/zms-data-assistant-blocks/releases/latest) |

電腦版內建 MariaDB 與使用者權限；手機版和線上版是同一份網頁，不用網路也能用（資料存在手機裡）。

## 📖 這是什麼？

**資料助秘積木工具**是以 Scratch 式積木（Google Blockly）為基礎的線上工具。

打個比方：寫程式就像煮菜。傳統寫程式要自己背食譜、記火候；這個工具則像**樂高積木**，每一塊積木就是一個步驟，例如「篩選資料」、「查詢資料庫」、「開一張發票」，把積木一塊塊接起來，程式就完成了。

它適合：

- 想用 SQL、CSV 整理營業資料，但不想寫一大堆程式碼的人
- 想快速做出遊戲或**眼動鼠**輔具原型的人
- 想用電腦控制 **ESP32-S3** 開發板的人
- 教學：學生可以從積木慢慢看懂背後的 JavaScript

## ✨ 功能一覽

| 分類 | 可以做什麼 | 內建範例 |
|---|---|---|
| 📊 **資料表** | 像試算表一樣處理 CSV：新增、篩選、排序、分組加總、統計（總和／平均／最大／最小）、逐列處理、下載 CSV（Excel 開啟不亂碼） | 銷售資料分析 |
| 📈 **圖表** | 把資料表畫成**長條圖、折線圖、環圈圖**，滑鼠移上去看數值，可匯出 PNG；「大字卡」顯示總計與結論 | 銷售圖表 |
| 🗄️ **資料庫** | 寫 SQL 查詢與新增資料。線上版用瀏覽器內的「模擬資料庫」；**電腦版內建 MariaDB**，也能連資料助秘進銷存、會計、人事差勤的資料庫（依帳號權限） | 資料庫 SQL 查詢 |
| 🧾 **發票** | 開立發票、加品項，自動算**未稅、稅額（5%）、總計**；檢查**發票號碼**與**統一編號**；在舞台**預覽電子發票證明聯版面**；存入發票簿 | 發票開立與統計 |
| 🎮 **遊戲舞台** | Scratch 式舞台，角色用 emoji，支援鍵盤、滑鼠、碰撞判斷、分數；舞台下方「角色區」顯示 x、y、大小，可直接拖曳角色 | 接蘋果遊戲 |
| 📷 **視訊** | 打開鏡頭當舞台背景（開啟／翻轉／透明度），做變裝秀、體感遊戲原型 | 視訊變裝秀 |
| 👁️ **眼動鼠** | 讀取注視點、**停留點擊**（盯著目標一段時間就算點擊），支援眼動鼠硬體或網路攝影機（實驗） | 眼動鼠停留點擊 |
| 🍓 **樹莓派** | GPIO（LED、按鈕、PWM、伺服、超音波、CPU 溫度）與 **BrickPi 樂高**馬達／感測器 | LED＋按鈕、BrickPi 小車 |
| 🤖 **機器人** | **四足仿生獸**（12 伺服）、**雙足鴨**（15 伺服，XGO-Duck 概念），結果預覽即時模擬；安全保護、看門狗、緊急停止、固定頻率控制迴圈 | 四足走路、雙足鴨 |
| 🔌 **ESP32-S3** | 舞台模式：USB 即時控制 LED、腳位、類比數值。**裝置模式：積木翻成 MicroPython，一鍵上傳到 ESP32-S3／Pico**（也可存成 main.py 開機自動執行） | ESP32-S3 LED 閃爍 |
| 🧩 **基本積木** | 邏輯、迴圈、數學、文字、清單、變數、函式、等待、重複執行 | — |

另外還有：

- 🖥 **結果預覽層**：右側和 Scratch 一樣是「舞台」——綠旗執行、紅色停止、小舞台／一般舞台／**⛶ 全螢幕預覽**；每次執行的結果（舞台、資料表、圖表、發票、輸出文字）一張一張排在舞台下方切換，全螢幕時控制列會自動隱藏，適合上課投影
- 🔌 **舞台／裝置切換**：像 CodeSkool 一樣，右上角切到「裝置」就看到有行號的 MicroPython 程式、選開發板與連接埠、上傳執行、序列埠監控
- 🔊 **語音動態教學**：小柯用真人語音一步一步示範（聚光框指出按鈕、自動切換畫面）
- 📌 **建立捷徑**：Chrome／Edge 可以安裝成桌面 App，手機可以加到主畫面，**沒有網路也能開**；電腦版一鍵在桌面建立捷徑
- 💾 **自動儲存**：積木會自動暫存，下次打開還在；電腦版可以把專案存在資料庫、分享給其他使用者
- 🔄 **檢查更新**：線上版自動提醒新版本；電腦版一鍵下載安裝新版
- 🧩 **看程式碼**：「程式碼」頁籤可以看到積木翻譯成的 JavaScript，很適合學習

## 💻 電腦版（Windows 11）

到 [Releases](https://github.com/achir1015/zms-data-assistant-blocks/releases) 下載 `ZMSBlocks-Setup-版本.exe`，安裝後桌面會有「資料助秘積木工具」捷徑。電腦版多了：

| 功能 | 說明 |
|---|---|
| 內建 MariaDB | 打開程式自動啟動、關閉程式自動停止，不用另外安裝資料庫（埠 3638）。積木的 SQL 跑在「積木資料庫」，碰不到帳號密碼等系統資料 |
| 帳號與權限 | 第一次開啟建立系統管理員；可新增老師、學生等帳號，每個功能分「無／查詢／維護」：積木專案、共用專案、資料庫、發票、ESP32 裝置、系統管理 |
| 外部資料庫連線 | 管理員設定資料助秘進銷存、會計、人事差勤等 MariaDB 連線（可設唯讀），積木用「使用資料庫連線 [名稱]」查詢，帳號密碼不會出現在積木裡 |
| 專案存在資料庫 | 開啟、儲存、另存、分享給其他使用者 |
| ESP32 | WebView 沒有 Web Serial，改由程式核心直接開 COM 埠；裝置模式可上傳 MicroPython |
| 備份還原、操作紀錄、版本更新 | 在右上角帳號選單 |

資料放在 `%LOCALAPPDATA%\ZMSBlocks`（更新、解除安裝都不會刪除）；下載的 CSV、圖片放在「文件\資料助秘積木」。

## 🖼️ 畫面截圖

| 發票開立與統計 | 接蘋果遊戲 |
|---|---|
| ![發票](docs/screenshots/invoice.png) | ![遊戲](docs/screenshots/game.png) |

| 眼動鼠停留點擊 |
|---|
| ![眼動鼠](docs/screenshots/gaze.png) |

## 🚀 快速開始

1. 打開[線上版](https://achir1015.github.io/zms-data-assistant-blocks/)（建議使用**電腦版 Chrome 或 Edge**）。
2. 點上方「📚 範例…」，挑一個範例。
3. 按綠色的「▶ 執行」。
4. 從左邊分類拖拉積木到中間，改成你想要的樣子，再執行一次。

### 畫面配置

| 位置 | 內容 |
|---|---|
| 上方工具列 | ▶ 執行、⏹ 停止、📚 範例、📁 專案、🔌 連接 ESP32、🔊 語音教學、📌 建立捷徑、☰（說明、檢查更新、關於） |
| 左側 | 積木分類 |
| 中間 | 積木編輯區（拖拉積木的地方） |
| 右側上方 | 🎮 舞台／🔌 裝置 切換；舞台＝結果預覽層（綠旗、停止、小舞台、一般舞台、⛶ 全螢幕、結果切換列） |
| 右側下方 | 🐱 角色與舞台｜📝 輸出紀錄｜🧩 程式碼｜📥 匯入資料 |

### 小技巧

- **匯入自己的 CSV**：到右下「📥 匯入資料」頁籤按「📥 匯入 CSV」，再用積木「匯入的 CSV 檔 [檔名]」取用。
- **全螢幕預覽**：按舞台右上角 ⛶；PageUp／PageDown 切換結果，Esc 離開。
- **新增一列資料**：格式是 `欄位=值, 欄位=值`，例如 `品名=奶茶, 金額=70`。
- **停止程式**：遊戲類的「重複執行」會一直跑，按「⏹ 停止」即可。
- **舞台座標**：與 Scratch 相同，中心是 (0, 0)，x 範圍 -240～240，y 範圍 -180～180。

## 🗄️ 連接真正的 MariaDB

### 為什麼需要「後端 API」？

比喻：積木網頁像**點餐的客人**，MariaDB 像**廚房**。客人不能自己走進廚房，必須透過**櫃台服務生**（後端 API）幫忙點菜、端菜。原因有兩個：

1. 瀏覽器只能說 HTTP，而 MariaDB 說的是另一種語言（TCP 3306 專用協定）。
2. 資料庫的帳號密碼如果放在網頁裡，等於**把金庫鑰匙貼在大門上**。

所以本專案設計了可替換的「資料庫連接層」：

```
積木 ──► DatabaseConnection ──┬─► DemoGateway（模擬資料庫，瀏覽器內練習用）
                              └─► HttpApiGateway ──► 您的後端 API ──► MariaDB
```

換廚房時只要換服務生，**積木完全不用改**。在模擬資料庫寫好的 SQL，接上真的 MariaDB 也能直接用（範例資料表結構相同）。

### 方案 A：Node.js 後端（自己的電腦／NAS／雲端主機）

```bash
cd server/node
npm install
cp .env.example .env             # 修改資料庫帳密、通行碼、允許的網址
node --env-file=.env server.js   # Node.js 20.6 以上
```

- `server/node/schema.sql`：範例資料庫（customers 客戶、sales 銷貨、invoices 發票）
- 預設為**唯讀模式**，只允許 `SELECT`

### 方案 B：Google Apps Script（不用架伺服器）

依照 `server/gas/Code.gs` 檔案開頭的步驟，部署成「網頁應用程式」，用 Apps Script 內建的 JDBC 連線 MariaDB。
（MariaDB 需要能從網際網路連線，並允許 Google 的 IP 範圍。）

### 在積木中使用

```
連線 MariaDB 後端 API 網址 [https://您的網址/api/query] 通行碼 [您的通行碼]
顯示資料表 ( SQL 查詢 [SELECT * FROM sales WHERE price > ?] 參數 [50] )
```

### API 規格

| 項目 | 內容 |
|---|---|
| 方法 | `POST` |
| 內容 | 純文字 JSON：`{"sql": "...", "params": [...], "token": "..."}` |
| 成功回應 | `{"ok": true, "rows": [ {...}, {...} ]}` |
| 失敗回應 | `{"ok": false, "error": "錯誤訊息"}` |

> 使用 `text/plain` 送出，可以避開瀏覽器的 CORS 預檢，Google Apps Script 也能直接接收。

### 🔒 安全建議

- 建立**只有 SELECT 權限**的資料庫帳號給 API 使用
- SQL 的參數一律用 `?` 傳入，**不要用文字串接**（防止 SQL 注入）
- `.env` 檔案**不要**上傳到 GitHub（已列在 `.gitignore`）
- `ALLOW_ORIGIN` 只填自己的網址

## 🔌 ESP32-S3 開發

推薦開發板：**Goouuu ESP32-S3 N16R8**（16MB Flash／8MB PSRAM、雙 Type-C、板載 WS2812 彩色燈 GPIO48、BOOT 鍵 GPIO0），搭配 Goouuu 擴充板（DHT11 在 GPIO2、0.96 吋 OLED SDA GPIO42／SCL GPIO41）。其他 ESP32-S3、ESP32、Raspberry Pi Pico 也能用。

有兩種玩法，右側上方切換：

| 模式 | 怎麼運作 | 板子要燒什麼 |
|---|---|---|
| 🎮 **舞台模式**（即時控制） | 電腦一邊執行積木，一邊用 USB 送指令給板子（可以同時用資料表、圖表、資料庫） | `firmware/esp32s3` 的 Arduino 韌體 |
| 🔌 **裝置模式**（板子自己跑） | 積木翻成 MicroPython，一鍵上傳執行或存成 `main.py`（拔掉電腦也會跑） | [MicroPython 韌體](https://micropython.org/download/ESP32_GENERIC_S3/)（N16R8 選 SPIRAM_OCT 版） |

### 舞台模式：燒錄 Arduino 韌體

1. 用 Arduino IDE 開啟 `firmware/esp32s3/DataAssistantSerial/DataAssistantSerial.ino`（不需要安裝任何額外函式庫）
2. 開發板選 **ESP32S3 Dev Module**，PSRAM 選 **OPI PSRAM**；若接板子的原生 USB 孔，**USB CDC On Boot** 設為 Enabled
3. 燒錄後用 USB 線接上電腦，按「🔌 連接 ESP32」（線上版需電腦版 Chrome／Edge；電腦版直接選 COM 埠）

### 積木與常用模組（預設接腳可以直接改）

| 積木 | 模組 | 預設接腳 |
|---|---|---|
| 板載 LED 開／關、板載彩色燈 紅綠藍 | WS2812（Goouuu 板載） | GPIO48 |
| 腳位設為高／低電位 | LED、繼電器 | — |
| 讀取數位腳位（按鈕按下＝0） | 按鈕、BOOT 鍵、人體感應 PIR、紅外線避障 | GPIO0（BOOT） |
| 讀取類比腳位 | 光敏電阻、可變電阻、土壤濕度 | GPIO1 |
| 類比輸出（PWM）% | LED 呼吸燈、馬達調速 | GPIO10 |
| 蜂鳴器播放音調 | 無源蜂鳴器 | GPIO4 |
| 伺服馬達轉到幾度 | SG90／MG90S | GPIO5 |
| 超音波距離 | HC-SR04 | Trig GPIO6、Echo GPIO7 |
| DHT11／DHT22 溫度、濕度 | 溫濕度感測器（Goouuu 擴充板） | GPIO2 |
| OLED 清除、第幾行顯示文字 | 0.96 吋 SSD1306（舞台模式可顯示中文，並同步出現在結果預覽） | SDA 42、SCL 41 |

範例選單裡有 9 個「ESP32 範本」：Goouuu 擴充板溫濕度 OLED、彩虹燈、呼吸燈、按 BOOT 鍵開燈、倒車雷達、伺服馬達掃描、溫濕度監測畫圖表、光控夜燈、人體感應警報。

### 指令協定（舞台模式，一行一個指令，像對講機一問一答）

| 網頁送出 | ESP32 回覆 | 說明 |
|---|---|---|
| `PING` | `PONG` | 測試連線 |
| `LED:1` / `LED:0` | `OK` | 開／關板載燈 |
| `RGB:紅:綠:藍` | `OK` | 板載彩色燈（0～255） |
| `PIN:腳位:1/0` | `OK` | 數位輸出 |
| `DREAD:腳位` | `0`／`1` | 數位讀取（內建上拉） |
| `ADC:腳位` | `0`～`4095` | 類比讀取 |
| `PWM:腳位:百分比` | `OK` | PWM 輸出 |
| `TONE:腳位:頻率:毫秒` | `OK` | 蜂鳴器 |
| `SERVO:腳位:角度` | `OK` | 伺服馬達 |
| `SONAR:Trig:Echo` | 公分 | 超音波測距 |
| `DHT:腳位:11或22` | `溫度,濕度` | 溫濕度 |
| `OLED:CLR`／`OLED:IMG:2048個十六進位字` | `OK` | OLED 清除／顯示整張點陣圖 |

想加新功能？在韌體的 `handleCommand()` 加一個指令，在 `js/blocks/esp32Blocks.js` 加一塊積木，再到 `js/blocks/micropython.js` 加它的 MicroPython 翻譯即可。積木清單參考了 [Scratch 3 OneGPIO](https://github.com/MrYsLab/s3onegpio) 的概念，Goouuu 擴充板接腳參考 [GOOUUU-ESP32-S3-N16R8](https://github.com/Controltierra/GOOUUU-ESP32-S3-N16R8)，程式都是本專案自己寫的。

## 🍓 樹莓派（Raspberry Pi）與 BrickPi 樂高

「樹莓派」積木分類可以控制樹莓派的 GPIO（LED、按鈕、PWM、伺服馬達、超音波、CPU 溫度），以及接在 **BrickPi** 擴充板上的樂高 Mindstorms 馬達（A～D 埠）和感測器（1～4 埠：觸碰、超音波、顏色、光線）。

| 模式 | 怎麼用 |
|---|---|
| 🎮 舞台模式 | 在樹莓派執行 `python3 firmware/raspberrypi/dab_pi_server.py`（會印出 IP），積木用「連線樹莓派 IP」連過去，就能一邊在電腦上看資料、畫圖表，一邊控制樹莓派（請用電腦版；線上版是 https，瀏覽器不准連家裡的 http 裝置） |
| 🔌 裝置模式 | 開發板選「Raspberry Pi 樹莓派」，積木翻成 Python（gpiozero／brickpi3），按「⬆ 上傳執行」會存成 main.py，複製到樹莓派用 `python3 main.py` 執行 |

GPIO 用 BCM 編號（例如 LED 接 GPIO17＝實體第 11 腳）。BrickPi 要先安裝 Dexter Industries 的 `brickpi3` 套件。範例選單有「LED 閃爍＋按鈕＋CPU 溫度」與「BrickPi 樂高小車（碰到就後退）」兩個範本。積木清單參考 [BrickPi Scratch](https://github.com/DexterInd/BrickPi_Scratch) 的概念，程式為本專案自行撰寫。

## 🤖 機器人：四足仿生獸與雙足鴨

「機器人」積木分類用 **ESP32-S3 ＋ 32 路舵機控制板**（UART 指令 `#通道P脈寬T毫秒`）控制多顆伺服馬達。**沒接硬體也能在結果預覽看到模擬動畫**，適合先在電腦上把動作排好。

| 機器人 | 關節 | 模擬圖 | 積木 |
|---|---|---|---|
| 🐕 四足仿生獸（蜘蛛型） | 12 顆：右前、右後、左前、左後 × 髖（前後擺）、大腿（抬腳）、小腿 → 控制板 1～12 | 俯視圖（和實機從上往下看一樣） | 擺姿勢（初始／站立／坐下／趴下／打招呼）、走路（前進／後退／左轉／右轉）、單一關節 |
| 🦆 雙足鴨（XGO-Duck 概念） | 15 顆：左右腳各 5（髖轉向、髖側擺、髖前後、膝、踝）、頸、抬頭、轉頭、歪頭、嘴巴 → 1～15 | 側面＋正面 | 站直／蹲下／點頭／左右看／呱呱叫、走路、單一關節 |

**安全設計**（參考 XGO-Duck 的做法）：

- 「安全保護」積木：關節角度上限（超過就夾住）、**控制迴圈一圈超過 N 毫秒就解除動作（看門狗）**
- 角度不是正常數字（例如除以 0）一律拒絕
- 按 **⏹ 停止**、**Esc** 或「🛑 緊急停止」積木 → 四足趴下、雙足鴨蹲低，再停止程式
- 「控制迴圈：每秒 N 次」積木：固定頻率執行（XGO-Duck 的策略是每秒 50 次），輸出紀錄會顯示實際頻率

建議照三個階段學（和 XGO-Duck 一樣）：先看模擬 → 固定姿勢測試通訊與零點 → 在有支撐的地方跑短動作，並隨時準備斷電。範例選單有「四足仿生獸 站立、打招呼、走路」與「雙足鴨 控制迴圈＋看門狗」兩個範本；裝置模式也能翻成 MicroPython 讓 ESP32 自己跑。

概念參考：[JeffBla/Quadruped-Robot](https://github.com/JeffBla/Quadruped-Robot)（pic18f＋32 路舵機控制板的四足仿生獸）、[XGO-Duck](https://www.aiposthub.com/xgo-duck-arduino-uno-q-robot/)（Luwu Dynamics 開源雙足鴨，15 顆伺服馬達、雙處理器與安全機制）。動作表、步態與程式皆為本專案自行撰寫。

## 👁️ 眼動鼠說明

- **滑鼠／眼動鼠硬體（預設）**：大部分眼動儀、頭控滑鼠都會直接移動系統游標，所以注視點就是游標位置，免設定。
- **網路攝影機（實驗）**：使用 WebGazer.js 以鏡頭估計視線，需要同意開啟攝影機，並先看著游標點擊畫面幾次做校正。
- **停留點擊**：積木「注視角色 [按鈕] 超過 [1.5] 秒？」，舞台上會出現藍色進度圈，滿一圈就觸發。

## 🏗️ 程式架構（領域建模）

把整個工具想成一間「資料小餐廳」：

| 層 | 資料夾 | 比喻 | 內容 |
|---|---|---|---|
| 領域模型 | `js/domain/` | 餐廳裡的**東西本身**，懂得自己的規則 | `DataTable` 資料表、`Invoice`／`InvoiceBook` 發票與發票簿、`Stage`／`Sprite` 舞台與角色 |
| 連接層 | `js/adapters/` | 跟外面打交道的**服務生** | `DatabaseGateway` 資料庫、`SerialDevice` ESP32、`GazeTracker` 注視點 |
| 積木 | `js/blocks/` | **菜單** | 每塊積木只負責「點菜」，翻譯成呼叫領域物件的程式碼 |
| 執行環境 | `js/runtime/` | **導演** | 執行翻譯好的程式、提供 `ctx` 助手、處理停止 |
| 介面 | `js/ui/` | **店面** | 工具列、右側面板、範例、自動儲存、建立捷徑 |

### 資料夾結構

```
zms-data-assistant-blocks/
├── index.html                 # 主畫面
├── manifest.webmanifest       # 建立捷徑（PWA）設定
├── sw.js                      # 離線快取
├── favicon.ico
├── css/app.css
├── icons/                     # 網址列與捷徑圖示
├── js/
│   ├── domain/                # 領域模型：資料表、發票、舞台
│   ├── adapters/              # 連接層：資料庫、ESP32、注視點
│   ├── runtime/Runtime.js     # 執行環境
│   ├── blocks/                # 積木定義（每個分類一個檔案）
│   └── ui/                    # 介面與範例
├── server/
│   ├── node/                  # MariaDB 後端（Node.js）
│   └── gas/                   # MariaDB 後端（Google Apps Script）
├── firmware/esp32s3/          # ESP32-S3 Arduino 韌體
├── vendor/                    # 第三方函式庫（Blockly、AlaSQL）
└── docs/screenshots/          # README 截圖
```

### 如何新增一塊積木？

以「資料表 → 取最後 N 列」為例。先在 `js/domain/DataTable.js` 加上領域方法：

```js
/** 取最後 N 列 */
tail(n) {
  const t = this.clone();
  t.rows = t.rows.slice(-Math.max(0, Number(n) || 0));
  return t;
}
```

再到 `js/blocks/tableBlocks.js` 加上積木：

```js
K.define('資料表', 'table_tail', {
  message0: '%1 的最後 %2 列',
  args0: [
    { type: 'input_value', name: 'T', check: 'DataTable' },
    { type: 'input_value', name: 'N', check: 'Number' },
  ],
  inputsInline: true, output: 'DataTable', colour: '#0ea5e9',
}, (b) => [`ctx.table(${K.val(b, 'T', 'null')}).tail(${K.val(b, 'N', '5')})`, K.Order.FUNCTION_CALL],
{ N: { num: 5 } });
```

重點是：**規則放在領域模型，積木只負責呼叫**。

## 💻 本機開發

純靜態網站，不需要編譯：

```bash
git clone https://github.com/achir1015/zms-data-assistant-blocks.git
cd zms-data-assistant-blocks
python3 -m http.server 8000
# 打開 http://localhost:8000
```

> 修改後如果瀏覽器還是顯示舊版，那是離線快取造成的：把 `sw.js` 裡的 `CACHE = 'dab-v1'` 版本號加 1。

## 🌐 部署到 GitHub Pages

到 repo 的 **Settings → Pages**，Source 選 **Deploy from a branch**，Branch 選 `main`、資料夾 `/ (root)`，按 Save，約 1～2 分鐘後就能從線上網址開啟。

## ❓ 常見問題

**Q：「連接 ESP32」按了沒反應？**
A：Web Serial 只支援電腦版 Chrome／Edge，且網址必須是 https 或 localhost。也請確認 USB 線可以傳資料，不是只能充電的線。

**Q：資料會上傳到哪裡嗎？**
A：不會。資料表、發票簿、積木都只存在您自己電腦的瀏覽器裡。只有在連線到您自己的後端 API 時，SQL 才會送到您的伺服器。

**Q：模擬資料庫的資料重新整理後不見了？**
A：模擬資料庫是練習用的，每次重新整理都會恢復成範例資料。要長期保存請接 MariaDB，或用「下載 CSV」。

**Q：模擬資料庫可以用中文表名嗎？**
A：模擬資料庫（AlaSQL）不支援中文表名與欄位名，所以範例使用英文（customers、sales），這也符合一般 MariaDB 的命名習慣。

## 🗺️ 未來規劃

- [ ] 更多資料庫積木：新增／修改資料的表單、交易（transaction）
- [ ] 發票：匯出報表、圖表
- [ ] 圖表積木（長條圖、折線圖）
- [ ] ESP32-S3：Wi-Fi／藍牙連線、感測器積木（溫濕度、超音波）
- [ ] 眼動鼠：虛擬鍵盤、校正精靈
- [ ] 整合 Scratch MCP，讓 AI 協助組積木

## 📜 第三方授權

- [Blockly](https://github.com/google/blockly)、[@blockly/field-multilineinput](https://www.npmjs.com/package/@blockly/field-multilineinput)：Apache-2.0
- [AlaSQL](https://github.com/AlaSQL/alasql)：MIT
- 電腦版：[MariaDB](https://mariadb.org/)（GPL-2.0，內附執行檔）、[pywebview](https://github.com/r0x0r/pywebview)（BSD-3）、[PyMySQL](https://github.com/PyMySQL/PyMySQL)（MIT）、[pyserial](https://github.com/pyserial/pyserial)（BSD-3）
- 語音教學：用 [IndexTTS](https://github.com/index-tts/index-tts) 照真人錄音樣本預先產生
- 介面參考：Scratch 的舞台與角色區、CodeSkool 的舞台／裝置切換（只參考操作方式，程式全部自己寫）

開發：吳玉柱 先生 與 Claude AI Opus 5.5
- [WebGazer.js](https://webgazer.cs.brown.edu/)：GPL-3.0（只有在選擇「網路攝影機」注視點時才從官方網址動態載入，未包含在本專案內）
