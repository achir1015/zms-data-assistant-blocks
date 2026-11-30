/**
 * 應用程式進入點（App）
 * 比喻：這裡是「總機」，把積木編輯區、執行環境、右側面板與各種裝置接在一起。
 */
(function () {
  'use strict';

  const $ = (sel) => document.querySelector(sel);
  const STORAGE_KEY = 'dab.workspace';

  // ===== 1. 工具箱（左側積木分類） =====
  function buildToolbox() {
    const K = BlockKit;
    const cat = (name, colour, contents, extra = {}) => ({ kind: 'category', name, colour, contents, ...extra });
    const b = (type, inputs) => ({ kind: 'block', type, ...(inputs ? { inputs } : {}) });
    const num = (n) => ({ shadow: { type: 'math_number', fields: { NUM: n } } });
    const txt = (t) => ({ shadow: { type: 'text', fields: { TEXT: t } } });
    return {
      kind: 'categoryToolbox',
      contents: [
        cat('控制', '#f97316', [...K.toolboxContents('控制'),
          b('controls_repeat_ext', { TIMES: num(10) }), b('controls_whileUntil'),
          b('controls_for', { FROM: num(1), TO: num(10), BY: num(1) }), b('controls_forEach'), b('controls_flow_statements')]),
        cat('邏輯', '#5b80a5', [b('controls_if'), b('logic_compare'), b('logic_operation'),
          b('logic_negate'), b('logic_boolean'), b('logic_ternary')]),
        cat('數學', '#5b67a5', [b('math_number'), b('math_arithmetic', { A: num(1), B: num(1) }), b('math_single', { NUM: num(9) }),
          b('math_round', { NUM: num(3.1) }), b('math_modulo', { DIVIDEND: num(64), DIVISOR: num(10) }),
          b('math_random_int', { FROM: num(1), TO: num(100) }), b('math_number_property', { NUMBER_TO_CHECK: num(0) }),
          b('math_on_list')]),
        cat('文字', '#5ba58c', [b('text'), b('text_join'), b('text_length', { VALUE: txt('abc') }),
          b('text_isEmpty', { VALUE: txt('') }), b('text_indexOf', { FIND: txt('a') }),
          b('text_changeCase', { TEXT: txt('abc') }), b('text_trim', { TEXT: txt(' abc ') }),
          b('text_prompt_ext', { TEXT: txt('請輸入：') })]),
        cat('清單', '#745ba5', [b('lists_create_with'), b('lists_length'), b('lists_isEmpty'),
          b('lists_getIndex'), b('lists_setIndex'), b('lists_sort'),
          b('lists_split', { DELIM: txt(',') })]),
        { kind: 'sep' },
        cat('變數', '#a55b80', [], { custom: 'VARIABLE' }),
        cat('函式', '#995ba5', [], { custom: 'PROCEDURE' }),
        { kind: 'sep' },
        cat('資料表', '#0ea5e9', K.toolboxContents('資料表')),
        cat('資料庫', '#8b5cf6', K.toolboxContents('資料庫')),
        cat('發票', '#f59e0b', K.toolboxContents('發票')),
        { kind: 'sep' },
        cat('遊戲舞台', '#10b981', K.toolboxContents('遊戲舞台')),
        cat('眼動鼠', '#ec4899', K.toolboxContents('眼動鼠')),
        cat('ESP32-S3', '#ef4444', K.toolboxContents('ESP32-S3')),
      ],
    };
  }

  // ===== 2. 建立積木編輯區 =====
  const workspace = Blockly.inject('blocklyDiv', {
    toolbox: buildToolbox(),
    media: 'vendor/blockly/media/',
    renderer: 'zelos', // 圓潤風格，接近 Scratch
    grid: { spacing: 24, length: 3, colour: '#e5e7eb', snap: true },
    zoom: { controls: true, wheel: true, startScale: 0.8, maxScale: 2, minScale: 0.4 },
    trashcan: true,
    move: { scrollbars: true, drag: true, wheel: false },
  });

  // ===== 3. 右側面板 =====
  const logEl = $('#log');
  function log(msg, type = '') {
    const line = document.createElement('div');
    line.className = 'log-line ' + type;
    const t = new Date().toLocaleTimeString('zh-TW', { hour12: false });
    line.textContent = `[${t}] ${msg}`;
    logEl.appendChild(line);
    logEl.scrollTop = logEl.scrollHeight;
    if (type === 'error') switchTab('log');
  }

  function showTable(table) {
    const wrap = document.createElement('div');
    wrap.className = 'table-card';
    const title = document.createElement('div');
    title.className = 'table-title';
    title.textContent = `${table.name}（${table.count} 列）`;
    const btn = document.createElement('button');
    btn.textContent = '⬇ CSV'; btn.className = 'mini';
    btn.onclick = () => runtime.buildContext().download(table.toCSV(), table.name + '.csv');
    title.appendChild(btn);
    const t = document.createElement('table');
    const thead = t.createTHead().insertRow();
    table.columns.forEach((c) => { const th = document.createElement('th'); th.textContent = c; thead.appendChild(th); });
    const tbody = t.createTBody();
    table.rows.slice(0, 500).forEach((r) => {
      const tr = tbody.insertRow();
      table.columns.forEach((c) => { tr.insertCell().textContent = r[c] === undefined ? '' : r[c]; });
    });
    wrap.append(title, t);
    const panel = $('#tables');
    panel.prepend(wrap);
    switchTab('tables');
  }

  let currentTab = 'stage';
  function switchTab(name) {
    currentTab = name;
    document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === name));
    document.querySelectorAll('.pane').forEach((p) => p.classList.toggle('active', p.id === 'pane-' + name));
    if (name === 'code') $('#code').textContent = generateCode();
  }
  document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => switchTab(t.dataset.tab)));

  // ===== 4. 領域物件與執行環境 =====
  const stage = new Stage($('#stage'));
  const serial = new SerialDevice();
  serial.onLine = (line) => log('ESP32 ⇠ ' + line);
  const runtime = new Runtime({
    stage, serial,
    db: new DatabaseConnection(),
    gaze: new GazeTracker(stage),
    invoiceBook: new InvoiceBook(),
    log, showTable,
  });

  function generateCode() {
    const G = BlockKit.G;
    G.init(workspace);
    const code = G.workspaceToCode(workspace);
    return BlockKit.asyncifyFunctions(code);
  }

  // ===== 5. 工具列按鈕 =====
  $('#btnRun').onclick = async () => {
    const code = generateCode();
    if (!code.trim()) { log('工作區是空的，請先從左邊拖拉積木進來，或從「範例」挑一個', 'warn'); return; }
    if (code.includes('ctx.stage.') || code.includes('ctx.sprite(')) switchTab('stage');
    $('#btnRun').disabled = true;
    document.body.classList.add('running');
    log('▶ 開始執行');
    await runtime.run(code);
    $('#btnRun').disabled = false;
    document.body.classList.remove('running');
  };
  $('#btnStop').onclick = () => runtime.stop();

  $('#btnSerial').onclick = async () => {
    try {
      if (serial.connected) log(await serial.disconnect(), 'ok');
      else log(await serial.connect(115200), 'ok');
      $('#btnSerial').textContent = serial.connected ? '🔌 中斷 ESP32' : '🔌 連接 ESP32';
    } catch (e) { log('ESP32：' + e.message, 'error'); }
  };

  // 範例選單
  const exampleSel = $('#examples');
  Object.keys(Examples).forEach((name) => {
    const o = document.createElement('option'); o.value = name; o.textContent = name; exampleSel.appendChild(o);
  });
  exampleSel.onchange = () => {
    const name = exampleSel.value;
    exampleSel.value = '';
    if (!name) return;
    if (workspace.getAllBlocks(false).length && !confirm(`載入範例「${name}」會取代目前的積木，確定嗎？`)) return;
    loadXml(Examples[name]);
    log(`已載入範例：${name}，按「▶ 執行」試試看`, 'ok');
  };

  function loadXml(xmlText) {
    workspace.clear();
    Blockly.Xml.domToWorkspace(Blockly.utils.xml.textToDom(xmlText), workspace);
    workspace.scrollCenter();
  }

  // 新專案、儲存檔案、開啟檔案
  $('#btnNew').onclick = () => {
    if (confirm('確定要清空所有積木，開始新專案嗎？')) { workspace.clear(); stage.reset(); }
  };
  $('#btnSave').onclick = () => {
    const data = JSON.stringify({ app: '資料助秘積木工具', version: 1, workspace: Blockly.serialization.workspaces.save(workspace) }, null, 2);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([data], { type: 'application/json' }));
    a.download = `積木專案_${new Date().toLocaleDateString('sv-SE')}.json`;
    a.click();
  };
  $('#btnOpen').onclick = () => $('#fileOpen').click();
  $('#fileOpen').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const data = JSON.parse(await f.text());
      workspace.clear();
      Blockly.serialization.workspaces.load(data.workspace || data, workspace);
      log(`已開啟專案：${f.name}`, 'ok');
    } catch (err) { log('檔案格式錯誤：' + err.message, 'error'); }
    e.target.value = '';
  };

  // 匯入 CSV（給「匯入的 CSV 檔」積木使用）
  $('#btnImportCsv').onclick = () => $('#fileCsv').click();
  $('#fileCsv').onchange = async (e) => {
    for (const f of e.target.files) {
      const table = DataTable.fromCSV(await f.text(), f.name);
      runtime.imports.set(f.name, table);
      showTable(table);
      log(`已匯入「${f.name}」，可用積木「匯入的 CSV 檔 ${f.name}」取用`, 'ok');
    }
    e.target.value = '';
  };
  $('#btnClearTables').onclick = () => { $('#tables').innerHTML = ''; };
  $('#btnClearLog').onclick = () => { logEl.innerHTML = ''; };
  $('#btnCopyCode').onclick = () => navigator.clipboard.writeText(generateCode()).then(() => log('已複製程式碼', 'ok'));

  // ===== 6. 自動儲存（存在瀏覽器裡，下次打開會還原） =====
  function autoSave() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(Blockly.serialization.workspaces.save(workspace))); } catch (e) { /* 忽略 */ }
  }
  workspace.addChangeListener((e) => { if (!e.isUiEvent) autoSave(); });
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) Blockly.serialization.workspaces.load(JSON.parse(saved), workspace);
    else loadXml(Examples[Object.keys(Examples)[0]]);
  } catch (e) { loadXml(Examples[Object.keys(Examples)[0]]); }

  // ===== 7. PWA：建立捷徑 / 安裝 =====
  let deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault(); deferredPrompt = e; $('#btnInstall').hidden = false;
  });
  $('#btnInstall').onclick = async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null; $('#btnInstall').hidden = true;
  };
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => { /* 離線功能非必要 */ });
  }

  if (!SerialDevice.supported) $('#btnSerial').title = '此瀏覽器不支援 Web Serial，請用電腦版 Chrome / Edge';
  log('歡迎使用資料助秘積木工具！從左邊拖拉積木，按「▶ 執行」開始。', 'ok');
  window.addEventListener('resize', () => Blockly.svgResize(workspace));

  // 給除錯用
  window.dab = { workspace, runtime, stage, generateCode, loadXml };
})();
