/**
 * 裝置模式面板：開發板／連接埠選擇、MicroPython 程式碼（有行號）、上傳執行、存成 main.py、序列埠監控。
 * 參考 CodeSkool（客製化 Scratch）的「Stage ↔ Device」切換：積木寫好，右邊就是可以直接送進板子的文字程式。
 */
(function (global) {
  'use strict';
  const { $, h } = UI;

  const Device = {
    workspace: null, serial: null, code: '',

    init(o) {
      Object.assign(this, o);
      const sel = $('#dev-board');
      Object.entries(MicroPy.BOARDS).forEach(([k, b]) => sel.append(h('option', { value: k }, b.name)));
      sel.value = MicroPy.board;
      sel.onchange = () => { MicroPy.setBoard(sel.value); this.refresh(); };

      UI.$$('.dtab').forEach((t) => t.addEventListener('click', () => this.tab(t.dataset.dtab)));
      $('#dev-refresh').onclick = () => this.listPorts(true);
      $('#dev-connect').onclick = () => this.toggleConnect();
      $('#dev-upload').onclick = () => this.upload(false);
      $('#dev-save').onclick = () => this.upload(true);
      $('#dev-halt').onclick = () => this.halt();
      $('#dev-copy').onclick = () => navigator.clipboard.writeText(this.code).then(() => UI.toast('已複製 MicroPython 程式，可以貼到 Thonny', 'ok'));
      $('#dev-download').onclick = async () => { const p = await Platform.saveText(this.code, 'main.py', 'text/x-python'); UI.toast('已儲存：' + p, 'ok'); };
      const send = async () => {
        const inp = $('#dev-send');
        if (!inp.value) return;
        try { await this.serial.writeLine(inp.value); this.out('⇢ ' + inp.value, 'me'); inp.value = ''; } catch (e) { UI.toast(e.message, 'err'); }
      };
      $('#dev-sendbtn').onclick = send;
      $('#dev-send').addEventListener('keydown', (e) => { if (e.key === 'Enter') send(); });
      $('#dev-clear').onclick = () => { $('#dev-serial').innerHTML = ''; };

      let t = 0;
      this.workspace.addChangeListener((e) => {
        if (e.isUiEvent || $('#dev').hidden) return;
        clearTimeout(t); t = setTimeout(() => this.refresh(), 250);
      });
      // 板子傳來的每一行 → 序列埠監控
      const prev = this.serial.onLine;
      this.serial.onLine = (line) => { this.out(line); if (prev) prev(line); };
    },

    show() { this.refresh(); this.listPorts(false); this.updateBtn(); },

    tab(name) {
      UI.$$('.dtab').forEach((t) => t.classList.toggle('active', t.dataset.dtab === name));
      UI.$$('.dpane').forEach((p) => p.classList.toggle('active', p.id === 'dpane-' + name));
      if (name === 'serial') this.poll();
    },

    refresh() {
      try { this.code = MicroPy.generate(this.workspace); } catch (e) { this.code = '# 翻譯失敗：' + e.message; }
      const box = $('#dev-code');
      box.innerHTML = '';
      this.code.replace(/\n$/, '').split('\n').forEach((line, i) => {
        box.append(h('div', { class: 'cl' + (/^\s*#/.test(line) ? ' cm' : '') }, h('span', { class: 'ln' }, String(i + 1)), h('code', {}, line || ' ')));
      });
    },

    async listPorts(manual) {
      const sel = $('#dev-port');
      if (!Platform.desktop) {
        sel.innerHTML = '';
        sel.append(h('option', { value: '' }, SerialDevice.supported ? '（按「連接」後在瀏覽器視窗選擇）' : '此瀏覽器不支援，請用電腦版 Chrome／Edge'));
        return;
      }
      try {
        const ports = await Platform.get('serial_ports');
        const cur = sel.value;
        sel.innerHTML = '';
        if (!ports.length) sel.append(h('option', { value: '' }, '（找不到 USB 裝置）'));
        ports.forEach((p) => sel.append(h('option', { value: p.device }, `${p.device}　${p.hint || p.desc}`)));
        if (cur && ports.some((p) => p.device === cur)) sel.value = cur;
        if (manual) UI.toast(`找到 ${ports.length} 個 USB 序列埠`, ports.length ? 'ok' : 'err');
      } catch (e) { if (manual) UI.toast(e.message, 'err'); }
    },

    updateBtn() {
      const b = $('#dev-connect');
      b.textContent = this.serial.connected ? '⏏ 中斷' : '🔌 連接';
      b.classList.toggle('primary', !this.serial.connected);
    },

    async toggleConnect() {
      try {
        if (this.serial.connected) { this.out(await this.serial.disconnect(), 'sys'); }
        else { this.out(await this.serial.connect(115200, $('#dev-port').value), 'sys'); this.poll(); }
      } catch (e) { UI.toast(e.message, 'err'); }
      this.updateBtn();
      if (this.onConnChange) this.onConnChange();
    },

    async ensure() {
      if (!this.serial.connected) await this.toggleConnect();
      if (!this.serial.connected) throw new Error('請先連接開發板');
    },

    async upload(save) {
      if (MicroPy.isPi()) {
        // 樹莓派不是用 USB 序列埠上傳：存成 main.py，複製到樹莓派用 python3 執行
        this.refresh();
        const p = await Platform.saveText(this.code, 'main.py', 'text/x-python').catch((e) => { UI.toast(e.message, 'err'); return ''; });
        if (p) UI.alert(`已存成 ${p}。\n\n把它複製到樹莓派（隨身碟、網路芳鄰或 scp 都可以），在樹莓派的終端機執行：\npython3 main.py\n\n用到 BrickPi 樂高積木時，樹莓派要先安裝 Dexter Industries 的 brickpi3 套件。`, '🍓 樹莓派程式');
        return;
      }
      try {
        Platform.need('DEV', 2, 'ESP32 裝置（上傳程式）');
        await this.ensure();
        this.refresh();
        this.out(save ? '💾 存成 main.py…' : '⬆ 上傳並執行…', 'sys');
        await this.serial.upload(this.code, save);
        this.out(save ? '✅ 已存成 main.py，板子重新開機後會自動執行' : '✅ 已在板子上開始執行（印出的文字會顯示在這裡）', 'sys');
        this.tab('serial');
      } catch (e) { this.out('❌ ' + e.message, 'err'); UI.toast(e.message, 'err'); this.tab('serial'); }
    },

    async halt() {
      try { await this.serial.halt(); this.out('⏹ 已停止板子上的程式', 'sys'); } catch (e) { UI.toast(e.message, 'err'); }
    },

    /** 電腦版：序列埠的資料要由畫面去讀（每 0.2 秒拿一行） */
    async poll() {
      if (!Platform.desktop || this._polling) return;
      this._polling = true;
      try {
        while (this.serial.connected && !$('#dev').hidden) {
          if (this.serial.busy) { await new Promise((r) => setTimeout(r, 200)); continue; }
          const line = await this.serial.readLine(0.5).catch(() => '');
          if (!line) await new Promise((r) => setTimeout(r, 120));
        }
      } finally { this._polling = false; }
    },

    out(text, cls = '') {
      const box = $('#dev-serial');
      box.append(h('div', { class: 'sl ' + cls }, text));
      while (box.childNodes.length > 800) box.firstChild.remove();
      box.scrollTop = box.scrollHeight;
    },
  };

  global.Device = Device;
})(window);
