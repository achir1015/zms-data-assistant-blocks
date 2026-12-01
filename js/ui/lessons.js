/* 語音動態教學的課程內容（tools/make_voice.py 也會讀這個檔，產生每一句的語音 MP3）。
 * sel：要用聚光框指出的地方；do：開始講這一句之前先做的動作
 *   example:範例名稱、run、stop、cat:分類名稱、closecat、mode:stage／device、tab:分頁、pv:第幾個結果、full、unfull */
window.DAB_LESSONS = [
  { id: 'start', title: '認識畫面', desc: '工具列、積木分類、編輯區、舞台', steps: [
    { sel: '.topbar', do: 'mode:stage', say: '歡迎使用資料助秘積木工具！我是小柯。最上面是工具列，有執行、停止、範例、專案，還有連接 ESP32 和語音教學。' },
    { sel: '.blocklyToolbox', do: 'cat:資料表', say: '左邊是積木分類。點一個分類，旁邊就會滑出這一類的積木，例如資料表、圖表、資料庫、發票、遊戲舞台和 ESP32。' },
    { sel: '#blocklyDiv', do: 'closecat', say: '中間是積木編輯區。把積木從左邊拖進來，一塊一塊接起來，就像疊樂高一樣，程式就完成了。不要的積木拖到右下角的垃圾桶。' },
    { sel: '#pv', do: 'tab:sprites', say: '右邊是結果預覽，和 Scratch 的舞台一樣。上面的綠旗是執行、紅色八角形是停止，右上角可以切換小舞台、一般舞台和全螢幕。' },
    { sel: '.sub', do: 'tab:sprites', say: '舞台下方是角色與舞台，會顯示每個角色的位置和大小；旁邊還有輸出紀錄、程式碼和匯入資料。程式碼分頁可以看到積木翻譯成的 JavaScript，很適合學程式。' },
  ] },
  { id: 'first', title: '第一個程式', desc: '載入範例、按綠旗執行、看結果', steps: [
    { sel: '#examples', do: 'example:🧾 發票開立與統計', say: '我們先載入一個範例：發票開立與統計。範例選單裡還有資料分析、資料庫查詢、接蘋果遊戲、眼動鼠和 ESP32。' },
    { sel: '#blocklyDiv', do: '', say: '這些積木會開一張發票、加入咖啡豆和濾紙兩個品項，自動算出未稅金額、百分之五的稅額和總計，再檢查發票號碼和統一編號是不是正確。' },
    { sel: '#pv-run', do: 'run', say: '按一下綠旗執行。' },
    { sel: '#pv', do: 'pvlast', say: '執行的結果會一張一張排在舞台上：發票的樣子、輸出的文字、發票簿資料表都有。' },
    { sel: '.pv-bar', do: '', say: '用下面的左右箭頭或卡片切換每一個結果；資料表可以按「匯出」存成 CSV，用 Excel 打開中文也不會亂碼。' },
  ] },
  { id: 'preview', title: '全螢幕預覽', desc: '像 Scratch 一樣放大舞台', steps: [
    { sel: '#pv-fs', do: '', say: '右上角這個按鈕是全螢幕預覽，可以把結果放到整個螢幕，上課投影或報告的時候最好用。' },
    { sel: '#pv', do: 'full', say: '現在是全螢幕。滑鼠不動幾秒，上下的控制列會自動藏起來；按鍵盤的 PageUp、PageDown 可以切換結果。' },
    { sel: '#pv-exit', do: '', say: '按右上角的離開全螢幕，或按鍵盤左上角的 Esc 鍵，就回到原來的畫面。' },
    { sel: '#pv-small', do: 'unfull', say: '旁邊這兩個按鈕可以切換小舞台和一般舞台。小舞台讓積木區變大，寫長程式的時候比較方便。' },
  ] },
  { id: 'data', title: '資料表與圖表', desc: '整理 CSV、分組加總、畫圖', steps: [
    { sel: '#examples', do: 'example:📊 銷售資料分析（CSV）', say: '接著看資料分析。這個範例有一份銷售資料，像試算表一樣有品名、類別和金額。' },
    { sel: '#blocklyDiv', do: 'cat:資料表', say: '資料表分類有新增一列、篩選、排序、分組加總、平均和最大最小值，也能逐列處理。想用自己的資料，可以在下方「匯入資料」分頁匯入 CSV 檔。' },
    { sel: '.blocklyToolbox', do: 'cat:圖表', say: '圖表分類可以把資料表畫成長條圖、折線圖或環圈圖，畫好的圖也會出現在舞台上，可以全螢幕、也可以匯出成圖片。' },
    { sel: '#pv-run', do: 'run', say: '按綠旗執行看看結果。' },
  ] },
  { id: 'db', title: '資料庫與 SQL', desc: '查詢 MariaDB、權限', steps: [
    { sel: '.blocklyToolbox', do: 'cat:資料庫', say: '資料庫分類可以寫 SQL 查詢。電腦版內建 MariaDB，裡面有客戶、銷貨、商品和發票簿四個資料表；線上版則用瀏覽器裡的模擬資料庫練習，寫好的 SQL 兩邊都能用。' },
    { sel: '#examples', do: 'example:🗄️ 資料庫 SQL 查詢', say: 'SQL 裡用問號代表參數，參數放在清單裡，這樣可以防止 SQL 注入，比較安全。' },
    { sel: '#pv-run', do: 'run', say: '執行後，查詢結果會變成一張資料表顯示在舞台上。' },
    { sel: '#btnUser', do: 'closecat', say: '電腦版有帳號和權限。系統管理員可以設定誰只能查詢、誰可以修改資料，也能設定外部資料庫連線，例如連到資料助秘進銷存、會計或人事差勤系統。' },
  ] },
  { id: 'game', title: '遊戲與眼動鼠', desc: '角色、鍵盤、停留點擊、視訊', steps: [
    { sel: '#examples', do: 'example:🍎 接蘋果遊戲（方向鍵）', say: '再來玩遊戲。這個範例是接蘋果：用鍵盤的左右方向鍵移動籃子，接到蘋果就加分。' },
    { sel: '#pv-run', do: 'run', say: '按綠旗開始。角色區會即時顯示每個角色的 x 和 y 座標，舞台中心是零零。' },
    { sel: '#pv-stop', do: 'stop', say: '按紅色停止結束遊戲。沒有在執行的時候，可以直接用滑鼠在舞台上拖曳角色。' },
    { sel: '.blocklyToolbox', do: 'cat:眼動鼠', say: '眼動鼠分類是為漸凍人和行動不便的朋友設計的：盯著按鈕一段時間就等於按下去，叫做停留點擊。視訊分類可以打開鏡頭，把自己的畫面當舞台背景。' },
  ] },
  { id: 'device', title: 'ESP32-S3 與裝置模式', desc: 'MicroPython、上傳到開發板', steps: [
    { sel: '.blocklyToolbox', do: 'cat:ESP32-S3', say: 'ESP32-S3 分類有常用的模組：彩色燈、按鈕、蜂鳴器、伺服馬達、超音波、溫濕度和 OLED 小螢幕，預設接腳是照 Goouuu ESP32-S3 和它的擴充板設定的。用 USB 線接上電腦，按上方的連接 ESP32 就能即時控制。' },
    { sel: '.blocklyToolbox', do: 'cat:樹莓派', say: '樹莓派分類可以控制樹莓派的 GPIO，還有接在 BrickPi 上的樂高馬達和感測器。範例選單裡有好幾個 ESP32 和樹莓派的範本，載入後改一改接腳就能用。' },
    { sel: '.mode-tabs', do: 'mode:device', say: '右上角可以從舞台切換到裝置模式。裝置模式會把積木翻譯成 MicroPython 文字程式，左邊改積木，右邊的程式馬上跟著變。' },
    { sel: '.dev-bar', do: 'mode:device', say: '先選開發板和連接埠，再按連接。開發板要先燒錄 MicroPython 韌體。' },
    { sel: '#dpane-code .dev-tools', do: 'mode:device', say: '按上傳執行，程式就會送進板子立刻執行；按存成 main.py，板子以後一插電就會自動執行。也可以複製程式貼到 Thonny。' },
    { sel: '.mode-tabs', do: 'mode:stage', say: '序列埠監控可以看到板子印出來的文字。要回到舞台，按這裡的舞台就可以了。' },
  ] },
  { id: 'save', title: '儲存專案與建立捷徑', desc: '專案、捷徑、更新', steps: [
    { sel: '#btnProject', do: 'closecat', say: '做好的積木記得儲存。按專案，可以開新專案、開啟和儲存。電腦版存在資料庫裡，還可以分享給其他使用者；線上版會下載成專案檔。積木也會自動暫存，下次打開還在。' },
    { sel: '#btnInstall', do: '', say: '按建立捷徑，桌面就會出現資料助秘積木的小圖示，之後點兩下就能打開。' },
    { sel: '#btnMore', do: '', say: '這個選單裡有檢查更新和使用說明。有新版本的時候，程式會自動提醒您。教學到這裡結束，祝您玩得開心！' },
  ] },
];
