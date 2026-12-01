/**
 * 應用程式進入點（App）
 * 比喻：這裡是「總機」，把積木編輯區、執行環境、結果預覽、裝置模式、帳號（電腦版）接在一起。
 */
(function () {
  'use strict';

  const { $, $$, h } = UI;
  const P = Platform;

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
        cat('圖表', '#14b8a6', K.toolboxContents('圖表')),
        cat('資料庫', '#8b5cf6', K.toolboxContents('資料庫')),
        cat('發票', '#f59e0b', K.toolboxContents('發票')),
        { kind: 'sep' },
        cat('遊戲舞台', '#10b981', K.toolboxContents('遊戲舞台')),
        cat('視訊', '#0fb5c4', K.toolboxContents('視訊')),
        cat('眼動鼠', '#ec4899', K.toolboxContents('眼動鼠')),
        cat('ESP32-S3', '#ef4444', K.toolboxContents('ESP32-S3')),
        cat('樹莓派', '#c51a4a', K.toolboxContents('樹莓派')),
        cat('機器人', '#7c3aed', K.toolboxContents('機器人')),
      ],
    };
  }

  // ===== 2. 積木編輯區 =====
  const workspace = Blockly.inject('blocklyDiv', {
    toolbox: buildToolbox(),
    media: 'vendor/blockly/media/',
    renderer: 'zelos',                // 圓潤風格，接近 Scratch
    grid: { spacing: 24, length: 3, colour: '#e5e7eb', snap: true },
    zoom: { controls: true, wheel: true, startScale: 0.8, maxScale: 2, minScale: 0.4 },
    trashcan: true,
    move: { scrollbars: true, drag: true, wheel: false },
  });
  MicroPy.fillFallbacks();

  // ===== 3. 輸出紀錄與下方分頁 =====
  const logEl = $('#log');
  function log(msg, type = '') {
    const line = h('div', { class: 'log-line ' + type });
    const t = new Date().toLocaleTimeString('zh-TW', { hour12: false });
    line.textContent = `[${t}] ${msg}`;
    logEl.appendChild(line);
    while (logEl.childNodes.length > 1500) logEl.firstChild.remove();
    logEl.scrollTop = logEl.scrollHeight;
    if (type === 'error') { switchTab('log'); if (preview) preview.addOutputLine(msg, 'error'); }
  }

  function switchTab(name) {
    $$('.tab').forEach((t) => t.classList.toggle('active', t.dataset.tab === name));
    $$('.pane').forEach((p) => p.classList.toggle('active', p.id === 'pane-' + name));
    if (name === 'code') $('#code').textContent = generateCode();
    if (name === 'sprites') preview.renderSprites();
  }
  $$('.tab').forEach((t) => t.addEventListener('click', () => switchTab(t.dataset.tab)));

  // ===== 4. 領域物件、結果預覽、執行環境 =====
  const stage = new Stage($('#stage'));
  const serial = P.desktop ? new P.NativeSerial() : new SerialDevice();
  serial.onLine = (line) => log('ESP32 ⇠ ' + line);
  if (P.desktop) serial.pickPort = pickPort;

  const preview = new ResultPreview({
    root: $('#pv'), stage,
    onRun: () => run(),
    onStop: () => runtime.stop(),
    onSize: (mode) => setPanelWidth(mode === 'small' ? 380 : 560),
  });

  const runtime = new Runtime({
    stage, serial, preview, pi: new PiDevice(),
    db: new DatabaseConnection(),
    gaze: new GazeTracker(stage),
    invoiceBook: P.desktop ? new P.ServerInvoiceBook() : new InvoiceBook(),
    log,
    showTable: (t) => { preview.addTable(t); },
  });

  function generateCode() {
    const G = BlockKit.G;
    G.init(workspace);
    return BlockKit.asyncifyFunctions(G.workspaceToCode(workspace));
  }

  // ===== 5. 執行／停止 =====
  async function run() {
    if (runtime.running) return;
    if (!P.can('PROJ', 1)) { UI.toast('您沒有執行積木的權限', 'err'); return; }
    if (mode === 'device') { Device.upload(false); return; }
    const code = generateCode();
    if (!code.trim()) { log('工作區是空的，請先從左邊拖拉積木進來，或從「範例」挑一個', 'warn'); return; }
    const usesStage = /ctx\.(stage\.|sprite\(|gaze)/.test(code);
    preview.beginRun();
    preview.stageBusy = usesStage;
    if (usesStage) { preview.show(0); switchTab('sprites'); }
    $('#btnRun').disabled = true;
    preview.setRunning(true);
    document.body.classList.add('running');
    log('▶ 開始執行');
    await runtime.run(code);
    $('#btnRun').disabled = false;
    preview.setRunning(false);
    document.body.classList.remove('running');
    preview.renderSprites();
  }
  $('#btnRun').onclick = run;
  $('#btnStop').onclick = () => { runtime.stop(); if (mode === 'device') Device.halt(); };
  document.addEventListener('keydown', (e) => {
    if (e.key === 'F5') { e.preventDefault(); run(); }
    // Esc：程式執行中＝停止（機器人會先改成安全姿勢）；全螢幕或對話框開著時交給它們處理
    if (e.key === 'Escape' && runtime.running && !preview.full && !document.querySelector('.dlg-back')) runtime.stop();
  });

  // ===== 6. 舞台／裝置 模式切換 =====
  let mode = 'stage';
  function setMode(m) {
    mode = m;
    $$('.mode').forEach((b) => b.classList.toggle('on', b.dataset.mode === m));
    $('#pv').hidden = m !== 'stage';
    $('.sub').hidden = m !== 'stage';
    $('#dev').hidden = m !== 'device';
    $('#btnRun').textContent = m === 'device' ? '⬆ 上傳執行' : '▶ 執行';
    if (m === 'device') Device.show();
    setTimeout(() => { Blockly.svgResize(workspace); preview.resize(); }, 50);
  }
  $$('.mode').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
  Device.init({ workspace, serial, onConnChange: updateSerialBtn });

  function updateSerialBtn() { $('#btnSerial').textContent = serial.connected ? '🔌 中斷 ESP32' : '🔌 連接 ESP32'; }
  $('#btnSerial').onclick = async () => {
    try {
      if (serial.connected) log(await serial.disconnect(), 'ok');
      else log(await serial.connect(115200), 'ok');
    } catch (e) { log('ESP32：' + e.message, 'error'); }
    updateSerialBtn(); Device.updateBtn();
  };

  /** 電腦版：有好幾個 COM 埠時讓使用者選 */
  function pickPort(ports) {
    return new Promise((res) => {
      let v = '';
      const sel = h('select', { class: 'wide' }, ports.map((p) => h('option', { value: p.device }, `${p.device}　${p.hint || p.desc}`)));
      UI.dialog({
        title: '🔌 選擇 ESP32 的連接埠', width: '460px',
        body: h('div', {}, h('p', { class: 'msg' }, '找到好幾個 USB 序列埠，請選擇 ESP32 接的那一個（標示「ESP32」的通常就是）：'), sel),
        buttons: [{ text: '取消' }, { text: '連接', cls: 'primary', onclick: () => { v = sel.value; } }],
        onClose: () => res(v),
      });
    });
  }

  // ===== 7. 範例 =====
  const exampleSel = $('#examples');
  Object.keys(Examples).forEach((name) => exampleSel.append(h('option', { value: name }, name)));
  exampleSel.onchange = async () => {
    const name = exampleSel.value;
    exampleSel.value = '';
    if (!name) return;
    if (workspace.getAllBlocks(false).length && !(await UI.confirm(`載入範例「${name}」會取代目前的積木，確定嗎？`, '載入範例'))) return;
    loadExample(name);
  };
  function loadExample(name) {
    loadXml(Examples[name]);
    project = { id: null, name: '' };
    showProjectName();
    log(`已載入範例：${name}，按綠旗「▶ 執行」試試看`, 'ok');
  }
  function loadXml(xmlText) {
    workspace.clear();
    Blockly.Xml.domToWorkspace(Blockly.utils.xml.textToDom(xmlText), workspace);
    workspace.scrollCenter();
  }

  // ===== 8. 專案：新專案、開啟、儲存（電腦版存在 MariaDB，線上版存成檔案） =====
  let project = { id: null, name: '' };
  const projKey = () => 'dab.project' + (P.user ? '.' + P.user.uid : '');
  function showProjectName() {
    $('#projName').textContent = project.name ? '「' + project.name + '」' : '';
    try { localStorage.setItem(projKey(), JSON.stringify(project)); } catch (e) { /* */ }
  }
  const wsData = () => Blockly.serialization.workspaces.save(workspace);
  function loadWs(data) {
    workspace.clear();
    Blockly.serialization.workspaces.load(data.workspace || data, workspace);
    workspace.scrollCenter();
  }

  async function newProject() {
    if (workspace.getAllBlocks(false).length && !(await UI.confirm('確定要清空所有積木，開始新專案嗎？（沒儲存的積木會不見）', '開新專案'))) return;
    workspace.clear(); stage.reset(); preview.beginRun();
    project = { id: null, name: '' }; showProjectName();
  }
  async function saveProject(asNew) {
    if (!P.desktop) { exportFile(); return; }
    try {
      P.need('PROJ', 2, '積木專案（儲存）');
      let name = project.name;
      if (!name || asNew || !project.id) {
        name = await UI.prompt('專案名稱：', name || '我的積木專案', asNew ? '另存新專案' : '儲存專案');
        if (!name) return;
      }
      const r = await P.api('project_save', { id: asNew ? null : project.id, name, data: wsData() });
      project = { id: r.id, name }; showProjectName();
      UI.toast('已儲存專案「' + name + '」', 'ok');
    } catch (e) { UI.toast(e.message, 'err'); }
  }
  async function openProjectDialog() {
    if (!P.desktop) { importFile(); return; }
    let rows;
    try { rows = await P.get('projects'); } catch (e) { UI.toast(e.message, 'err'); return; }
    const list = h('div', { class: 'proj-list' });
    const draw = () => {
      list.innerHTML = '';
      if (!rows.length) list.append(h('p', { class: 'hint' }, '還沒有儲存的專案。做好積木後按「📁 專案 → 儲存」。'));
      rows.forEach((r) => list.append(h('div', { class: 'proj-row' },
        h('div', { class: 'pn' }, h('b', {}, r.name), h('small', {}, `${r.mine ? '我的' : r.owner_name + ' 分享'}　${r.updated_at}${r.shared ? '　👥 已分享' : ''}`)),
        h('button', { class: 'mini primary', onclick: async () => { try { const p = await P.get('project', { id: r.id }); loadWs(p.data); project = { id: p.id, name: p.name }; showProjectName(); close(); UI.toast('已開啟「' + p.name + '」', 'ok'); } catch (e) { UI.toast(e.message, 'err'); } } }, '開啟'),
        r.mine ? h('button', { class: 'mini', title: '分享給其他使用者（他們可以開啟，不能修改）', onclick: async () => { try { const p = await P.get('project', { id: r.id }); await P.api('project_save', { id: r.id, name: r.name, data: p.data, shared: !r.shared }); r.shared = r.shared ? 0 : 1; draw(); } catch (e) { UI.toast(e.message, 'err'); } } }, r.shared ? '取消分享' : '分享') : null,
        r.mine ? h('button', { class: 'mini danger', onclick: async () => { if (!(await UI.confirm(`確定要刪除專案「${r.name}」？刪除後無法復原。`, '刪除'))) return; try { await P.api('project_delete', { id: r.id }); rows = rows.filter((x) => x !== r); if (project.id === r.id) { project = { id: null, name: '' }; showProjectName(); } draw(); } catch (e) { UI.toast(e.message, 'err'); } } }, '刪除') : null)));
    };
    draw();
    const close = UI.dialog({ title: '📂 開啟專案', width: '620px', body: list, buttons: [{ text: '關閉' }] });
  }
  function exportFile() {
    const data = JSON.stringify({ app: '資料助秘積木工具', version: 1, name: project.name, workspace: wsData() }, null, 2);
    P.saveText(data, `${project.name || '積木專案'}_${new Date().toLocaleDateString('sv-SE')}.json`, 'application/json')
      .then((p) => UI.toast('已匯出專案檔：' + p, 'ok'));
  }
  async function importFile() {
    if (P.desktop) {
      try {
        const files = await P.pickTextFiles('project');
        if (files && files[0]) openProjectText(files[0].text, files[0].name);
      } catch (e) { UI.toast(e.message, 'err'); }
      return;
    }
    $('#fileOpen').click();
  }
  function openProjectText(text, fname) {
    try {
      const data = JSON.parse(text);
      loadWs(data);
      project = { id: null, name: data.name || fname.replace(/\.json$/i, '') }; showProjectName();
      log(`已開啟專案檔：${fname}`, 'ok');
    } catch (err) { log('檔案格式錯誤：' + err.message, 'error'); }
  }
  $('#fileOpen').onchange = async (e) => {
    const f = e.target.files[0]; if (!f) return;
    openProjectText(await f.text(), f.name);
    e.target.value = '';
  };
  $('#btnProject').onclick = (e) => UI.menu(e.currentTarget, [
    { text: '🆕 新專案', run: newProject },
    { text: P.desktop ? '📂 開啟專案…' : '📂 開啟專案檔…', run: openProjectDialog },
    { text: P.desktop ? '💾 儲存' : '💾 儲存（下載專案檔）', run: () => saveProject(false) },
    { text: '📄 另存新專案…', run: () => saveProject(true), hidden: !P.desktop },
    null,
    { text: '📥 匯入專案檔（.json）…', run: importFile, hidden: !P.desktop },
    { text: '📤 匯出專案檔（.json）', run: exportFile, hidden: !P.desktop },
  ]);
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); saveProject(false); }
  });

  // ===== 9. 匯入 CSV =====
  function addImport(name, text) {
    const table = DataTable.fromCSV(text, name);
    runtime.imports.set(name, table);
    $('#imports').prepend(h('div', { class: 'imp' }, h('b', {}, '📄 ' + name), h('small', {}, `${table.count} 列 × ${table.columns.length} 欄`),
      h('button', { class: 'mini', onclick: () => preview.addTable(table) }, '在舞台預覽')));
    preview.addTable(table);
    log(`已匯入「${name}」，可用積木「匯入的 CSV 檔 ${name}」取用`, 'ok');
  }
  $('#btnImportCsv').onclick = async () => {
    if (P.desktop) {
      try { (await P.pickTextFiles('csv') || []).forEach((f) => addImport(f.name, f.text)); } catch (e) { UI.toast(e.message, 'err'); }
      return;
    }
    $('#fileCsv').click();
  };
  $('#fileCsv').onchange = async (e) => {
    for (const f of e.target.files) addImport(f.name, await f.text());
    e.target.value = '';
  };
  $('#btnClearLog').onclick = () => { logEl.innerHTML = ''; };
  $('#btnCopyCode').onclick = () => navigator.clipboard.writeText(generateCode()).then(() => UI.toast('已複製程式碼', 'ok'));

  // ===== 10. 自動儲存（每個使用者各自一份，下次打開會還原） =====
  const wsKey = () => 'dab.workspace' + (P.user ? '.' + P.user.uid : '');
  let saveT = 0;
  workspace.addChangeListener((e) => {
    if (e.isUiEvent) return;
    clearTimeout(saveT);
    saveT = setTimeout(() => { try { localStorage.setItem(wsKey(), JSON.stringify(wsData())); } catch (err) { /* */ } }, 400);
  });
  function restoreWorkspace() {
    try {
      const saved = localStorage.getItem(wsKey());
      if (saved) loadWs(JSON.parse(saved));
      else loadXml(Examples[Object.keys(Examples)[0]]);
      project = JSON.parse(localStorage.getItem(projKey()) || 'null') || { id: null, name: '' };
    } catch (e) { loadXml(Examples[Object.keys(Examples)[0]]); project = { id: null, name: '' }; }
    showProjectName();
  }

  // ===== 11. 右側面板寬度（拖曳分隔線、小舞台／一般舞台） =====
  function setPanelWidth(w) {
    const max = Math.max(360, window.innerWidth - 420);
    w = Math.max(320, Math.min(max, w));
    document.documentElement.style.setProperty('--panel-w', w + 'px');
    localStorage.setItem('dab.panelW', String(w));
    setTimeout(() => { Blockly.svgResize(workspace); preview.resize(); }, 30);
  }
  (function splitter() {
    const sp = $('#splitter');
    let drag = false;
    sp.addEventListener('pointerdown', (e) => { drag = true; sp.setPointerCapture(e.pointerId); document.body.classList.add('dragging'); });
    sp.addEventListener('pointermove', (e) => { if (drag) setPanelWidth(window.innerWidth - e.clientX); });
    sp.addEventListener('pointerup', () => { drag = false; document.body.classList.remove('dragging'); });
    const saved = Number(localStorage.getItem('dab.panelW'));
    if (saved) setPanelWidth(saved);
  })();
  window.addEventListener('resize', () => Blockly.svgResize(workspace));

  // ===== 12. 建立捷徑、說明、檢查更新、關於 =====
  let deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredPrompt = e; });
  $('#btnInstall').onclick = async () => {
    if (P.desktop) {
      try { await P.api('shortcut'); UI.toast('已在桌面建立「資料助秘積木工具」捷徑', 'ok'); } catch (e) { UI.toast(e.message, 'err'); }
      return;
    }
    if (deferredPrompt) {
      deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      deferredPrompt = null;
      return;
    }
    const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    UI.alert(ios
      ? '用 Safari 打開這個網頁，按下方的「分享」按鈕（方框加箭頭），再選「加入主畫面」，桌面就會出現資料助秘積木的小圖示。'
      : '用 Chrome 或 Edge 打開這個網頁，按網址列右邊的「安裝」小圖示（或選單 →「安裝資料助秘積木工具」／「建立捷徑」），桌面就會出現小圖示，之後沒有網路也能開。', '📌 建立捷徑');
  };
  if ((window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || P.mobileApp) $('#btnInstall').hidden = true;

  $('#btnMore').onclick = (e) => UI.menu(e.currentTarget, [
    { text: '🔊 語音教學', run: () => Guide.menu() },
    { text: '❓ 使用說明（GitHub）', run: () => openUrl('https://github.com/achir1015/zms-data-assistant-blocks#readme') },
    { text: '🔄 檢查更新', run: checkUpdate },
    null,
    { text: 'ℹ 關於', run: about },
  ]);
  const openUrl = (url) => P.openUrl(url);
  const PAGES = 'https://achir1015.github.io/zms-data-assistant-blocks/';
  const REPO_API = 'https://api.github.com/repos/achir1015/zms-data-assistant-blocks/releases/latest';
  const vnum = (v) => String(v).replace(/^v/i, '').split('.').map((x) => +x || 0).reduce((t, x) => t * 1000 + x, 0);

  /** 手機 App：網頁打包在 App 裡，要比對 GitHub 發佈頁有沒有新的 .ipa／.apk */
  async function checkUpdateApp(silent) {
    const cur = P.android ? (window.ZMSAndroid.getVersion ? window.ZMSAndroid.getVersion() : DAB_VERSION) : (window.ZMSIOS.version || DAB_VERSION);
    try {
      const rel = await (await fetch(REPO_API, { headers: { Accept: 'application/vnd.github+json' } })).json();
      const asset = (rel.assets || []).find((a) => (P.android ? /-android\.apk$/ : /-ios\.ipa$/).test(a.name));
      const ver = String(rel.tag_name || '').replace(/^v/i, '');
      if (!asset || vnum(ver) <= vnum(cur)) { if (silent !== true) UI.alert(`您使用的是最新版本 ${cur}。`, '🔄 檢查更新'); return; }
      const ok = await UI.confirm(`有新版本 ${ver}（目前 ${cur}）。` + (P.android ? '要下載安裝嗎？下載完成後點通知列的檔案安裝。' : '要打開安裝頁嗎？在安裝頁按「安裝」就會更新，積木會保留。'), P.android ? '下載新版' : '打開安裝頁', '🔄 有新版本');
      if (ok) openUrl(P.android ? asset.browser_download_url : PAGES + 'ios/');
    } catch (e) { if (silent !== true) UI.alert('目前無法連線檢查更新（可能沒有網路）。', '🔄 檢查更新'); }
  }

  async function checkUpdate(silent) {
    if (P.desktop) { Desktop.checkUpdate(silent === true); return; }
    if (P.mobileApp) { checkUpdateApp(silent); return; }
    // 線上版：比對網站上的 version.json，有新版就重新整理（離線快取也會換成新版）
    try {
      const r = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
      const j = await r.json();
      if (j.version && j.version !== DAB_VERSION) {
        if (await UI.confirm(`有新版本 ${j.version}（目前 ${DAB_VERSION}）。要現在更新嗎？積木會自動保留。`, '立即更新', '🔄 有新版本')) {
          const regs = navigator.serviceWorker ? await navigator.serviceWorker.getRegistrations() : [];
          await Promise.all(regs.map((g) => g.update().catch(() => 0)));
          if (window.caches) await Promise.all((await caches.keys()).map((k) => caches.delete(k)));
          location.reload();
        }
      } else if (silent !== true) UI.alert(`您使用的是最新版本 ${DAB_VERSION}。`, '🔄 檢查更新');
    } catch (e) { if (silent !== true) UI.alert('目前無法連線檢查更新（可能沒有網路）。', '🔄 檢查更新'); }
  }

  function about() {
    UI.dialog({
      title: 'ℹ 關於資料助秘積木工具', width: '500px',
      body: h('div', { class: 'about' },
        h('img', { src: 'icons/icon-192.png', width: 88, height: 88, alt: '' }),
        h('h3', {}, '資料助秘積木工具 ' + DAB_VERSION + (P.desktop ? '（電腦版）' : P.ios ? '（iPhone／iPad 版）' : P.android ? '（Android 版）' : '（線上版）')),
        h('p', {}, '用「拖拉積木」的方式處理資料、查資料庫、開發票、做小遊戲、控制 ESP32-S3。'),
        h('p', {}, '開發：吳玉柱 先生 與 Claude AI Opus 5.5'),
        h('p', { class: 'hint' }, '第三方元件：Blockly（Apache-2.0）、AlaSQL（MIT）、MariaDB（GPL-2.0，電腦版內附）')),
      buttons: [{ text: '關閉', cls: 'primary' }],
    });
  }

  if ('serviceWorker' in navigator && !P.desktop && !P.mobileApp && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(() => { /* 離線功能非必要 */ });
  }

  // Android 返回鍵：先關教學、對話框、選單、全螢幕，再回到舞台模式；都沒有就讓 App 處理（按兩次離開）
  window.__zmsBack = function () {
    if (document.querySelector('.guide-bubble')) { Guide.stop(); return true; }
    const dlg = document.querySelector('.dlg-back');
    if (dlg) { const x = dlg.querySelector('.dlg-x'); if (x) x.click(); else dlg.remove(); return true; }
    const menu = document.querySelector('.pop-menu');
    if (menu) { menu.remove(); return true; }
    if (preview.full) { preview.exitFull(); return true; }
    if (runtime.running) { runtime.stop(); return true; }
    if (mode === 'device') { setMode('stage'); return true; }
    return false;
  };

  // 關閉或離開頁面：停止程式、鏡頭、序列埠（不要留下在背景跑的東西）
  window.addEventListener('pagehide', () => {
    try { runtime.stop(); stage.stopVideo(); if (serial.connected) serial.disconnect(); } catch (e) { /* */ }
  });

  // ===== 13. 啟動 =====
  $('#ver').textContent = 'v' + DAB_VERSION + (P.desktop ? '　電腦版' : P.ios ? '　iPhone／iPad 版' : P.android ? '　Android 版' : '　線上版');
  if (P.mobileApp) document.body.classList.add('mobile-app');
  // 整頁不該捲動（畫面固定，只有積木區與預覽區自己捲）：被程式捲走時拉回來，工具列才不會躲到瀏海後面
  window.addEventListener('scroll', function () { if (window.scrollY || window.scrollX) window.scrollTo(0, 0); });
  async function start() {
    if (P.desktop) {
      await Desktop.start({ onLogin: afterLogin });       // 登入畫面（第一次使用：建立管理員）
    } else {
      afterLogin();
      setTimeout(() => checkUpdate(true), 4000);
    }
  }
  function afterLogin() {
    restoreWorkspace();
    if (!SerialDevice.supported && !P.desktop) $('#btnSerial').title = '此瀏覽器不支援 Web Serial，請用電腦版 Chrome / Edge';
    $('#btnSerial').hidden = !P.can('DEV', 1) || (!P.desktop && !SerialDevice.supported);
    log('歡迎使用資料助秘積木工具！從左邊拖拉積木，按綠旗「▶ 執行」開始。', 'ok');
    Guide.autoStart();
  }

  // 給語音教學、測試、除錯用
  window.dab = { workspace, runtime, stage, preview, serial, generateCode, loadXml, loadExample, run, switchTab, setMode, newProject, saveProject };
  start();
})();
