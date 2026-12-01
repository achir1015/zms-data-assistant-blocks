/**
 * 結果預覽層（Result Preview）
 * 比喻：像電視的「節目單」——每次執行積木，產生的結果（遊戲舞台、資料表、圖表、發票、輸出文字）
 * 一張一張排在預覽區，上方是節目卡片、下方是遙控器（上一個／下一個／執行／停止／匯出／⛶ 全螢幕）。
 * 全螢幕預覽和「資料助秘歌詞字幕編輯」一樣：整個預覽區放大到整個螢幕，滑鼠不動幾秒控制列自動隱藏，Esc 離開。
 */
(function (global) {
  'use strict';
  const { h } = UI;

  class ResultPreview {
    /**
     * @param {Object} o
     * @param {HTMLElement} o.root  #pv 整個預覽區
     * @param {Stage} o.stage       遊戲舞台（固定是第一個結果）
     * @param {Function} o.onRun / o.onStop 遙控器上的執行、停止
     */
    constructor(o) {
      Object.assign(this, o);
      this.items = [];
      this.index = 0;
      this.full = false;
      this.seller = { name: '', ubn: '' };
      this.chips = this.root.querySelector('#pv-chips');
      this.view = this.root.querySelector('#pv-view');
      this.titleEl = this.root.querySelector('#pv-title');
      this.countEl = this.root.querySelector('#pv-count');
      this.tip = h('div', { class: 'pv-tip', hidden: true });
      this.root.querySelector('.pv-stage').append(this.tip);
      this.bind();
      this.stageItem = this.add({
        kind: 'stage', icon: '🎮', title: '遊戲舞台', keep: true,
        render: (view) => { view.append(this.stage.canvas); this.fitStage(); },
        resize: () => this.fitStage(),
        exportFn: () => this.savePng(this.stage.canvas, '遊戲舞台.png'),
      }, false);
      this.show(0);
      this.renderSprites();
      // 執行中：角色區每 0.3 秒跟著更新 x、y（積木移動角色時）
      setInterval(() => {
        const pane = document.getElementById('pane-sprites');
        if (this.stage.running && pane && pane.classList.contains('active')) this.renderSprites();
      }, 300);
    }

    // ------------------------------------------------------------ 遙控器與鍵盤
    bind() {
      const $ = (s) => this.root.querySelector(s);
      $('#pv-prev').onclick = () => this.go(-1);
      $('#pv-next').onclick = () => this.go(1);
      $('#pv-run').onclick = () => this.onRun && this.onRun();
      $('#pv-stop').onclick = () => this.onStop && this.onStop();
      $('#pv-export').onclick = () => this.exportCurrent();
      $('#pv-fs').onclick = () => this.toggleFull();
      $('#pv-exit').onclick = () => this.exitFull();
      $('#pv-small').onclick = () => this.setSize('small');
      $('#pv-normal').onclick = () => this.setSize('normal');
      this.stage.onChange = () => this.renderSprites();
      new ResizeObserver(() => this.resize()).observe(this.view);
      document.addEventListener('keydown', (e) => {
        if (!this.full) return;
        if (e.key === 'Escape') { e.preventDefault(); this.exitFull(); return; }
        const cur = this.items[this.index];
        const onStage = cur && cur.kind === 'stage';
        if (e.key === 'PageDown' || (!onStage && e.key === 'ArrowRight')) { e.preventDefault(); this.go(1); }
        if (e.key === 'PageUp' || (!onStage && e.key === 'ArrowLeft')) { e.preventDefault(); this.go(-1); }
      });
      // 全螢幕時：滑鼠不動 2.5 秒就把上下控制列藏起來，畫面只留結果
      let idle = 0;
      this.root.addEventListener('pointermove', () => {
        if (!this.full) return;
        this.root.classList.remove('pv-idle');
        clearTimeout(idle);
        idle = setTimeout(() => this.full && this.root.classList.add('pv-idle'), 2500);
      });
      document.addEventListener('fullscreenchange', () => {
        if (!document.fullscreenElement && this.full && !this.nativeFull) this.exitFull(true);
        setTimeout(() => this.resize(), 120);
      });
    }

    // ------------------------------------------------------------ 結果清單
    add(item, focus = true) {
      item.id = item.id || 'r' + Math.random().toString(36).slice(2, 8);
      this.items.push(item);
      this.renderChips();
      if (focus) this.show(this.items.length - 1);
      return item;
    }

    /** 每次按「執行」：清掉上一次的結果（舞台保留） */
    beginRun() {
      this.items.filter((it) => !it.keep).forEach((it) => it.dispose && it.dispose());
      this.items = this.items.filter((it) => it.keep);
      this.output = null;
      this.ran = true;
      this.renderChips();
      this.show(0);
    }

    renderChips() {
      this.chips.innerHTML = '';
      this.items.forEach((it, i) => {
        this.chips.append(h('button', {
          class: 'pv-chip' + (i === this.index ? ' on' : ''), title: it.title,
          onclick: () => this.show(i),
        }, it.icon + ' ' + it.title));
      });
      const n = this.items.length;
      this.countEl.textContent = n > 1 ? `${this.index + 1} / ${n}` : '';
      const empty = this.root.querySelector('#pv-hint');
      if (empty) empty.hidden = n > 1 || !!this.ran;
    }

    show(i) {
      if (!this.items.length) return;
      this.index = Math.max(0, Math.min(this.items.length - 1, i));
      const it = this.items[this.index];
      this.view.replaceChildren();          // 舞台的 canvas 只是暫時拿下來，下次再放回去
      this.view.dataset.kind = it.kind;
      this.tip.hidden = true;
      it.render(this.view, this.full);
      this.titleEl.textContent = it.icon + ' ' + it.title;
      this.root.querySelector('#pv-export').disabled = !it.exportFn;
      this.renderChips();
      const c = this.chips.children[this.index];
      // 只左右捲動標籤列（scrollIntoView 會連整頁一起捲，手機上工具列會被推到瀏海後面）
      if (c) {
        const box = this.chips, l = c.offsetLeft - box.offsetLeft, r = l + c.offsetWidth;
        if (l < box.scrollLeft) box.scrollLeft = l;
        else if (r > box.scrollLeft + box.clientWidth) box.scrollLeft = r - box.clientWidth;
      }
    }

    go(d) { if (this.items.length > 1) this.show((this.index + d + this.items.length) % this.items.length); }

    resize() {
      const it = this.items[this.index];
      if (it && it.resize) it.resize(this.full);
    }

    exportCurrent() {
      const it = this.items[this.index];
      if (it && it.exportFn) Promise.resolve(it.exportFn()).catch((e) => UI.toast('匯出失敗：' + e.message, 'err'));
    }

    async savePng(canvas, name) {
      if (Platform.desktop) {
        const r = await Platform.api('save_file', { name, b64: canvas.toDataURL('image/png').split(',')[1] });
        UI.toast('已儲存：' + r.path, 'ok');
      } else {
        const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
        const p = await Platform.saveBlob(blob, name);
        if (Platform.mobileApp) UI.toast('已儲存：' + p, 'ok');
      }
    }

    /** 小舞台／一般舞台（和 Scratch 右上角的兩個按鈕一樣） */
    setSize(mode) {
      this.root.querySelector('#pv-small').classList.toggle('on', mode === 'small');
      this.root.querySelector('#pv-normal').classList.toggle('on', mode !== 'small');
      if (this.onSize) this.onSize(mode);
    }

    setRunning(on) {
      this.root.classList.toggle('running', !!on);
      this.root.querySelector('#pv-running').hidden = !on;
      this.stage.running = !!on;
    }

    // ------------------------------------------------------------ 角色區（舞台下方：選取的角色資訊＋角色縮圖＋舞台）
    renderSprites() {
      const info = document.getElementById('sp-info'), list = document.getElementById('sp-list'), card = document.getElementById('sp-stagecard');
      if (!info) return;
      const st = this.stage;
      const sprites = [...st.sprites.values()];
      if (!st.selected && sprites.length) st.selected = sprites[0].name;
      const s = st.get(st.selected);
      const focused = document.activeElement && info.contains(document.activeElement);
      if (!focused) {
        info.innerHTML = '';
        if (!s) {
          info.append(h('p', { class: 'hint' }, '舞台上還沒有角色。用「遊戲舞台 → 新增角色」積木加入角色，執行後就會出現在這裡；沒在執行時也可以直接在舞台上拖曳角色。'));
        } else {
          const num = (label, key, title) => h('label', { class: 'sp-f', title }, label, h('input', {
            type: 'number', value: Math.round(s[key]), onchange: (e) => { s[key] = Number(e.target.value) || 0; st.changed(); },
          }));
          info.append(
            h('label', { class: 'sp-f name' }, '角色', h('input', { type: 'text', value: s.name, readonly: true, title: '角色名稱由積木決定' })),
            num('↔ x', 'x', '水平位置（-240～240）'), num('↕ y', 'y', '垂直位置（-180～180）'),
            h('label', { class: 'sp-f' }, '顯示', h('button', { class: 'mini' + (s.visible ? ' on' : ''), title: '顯示／隱藏', onclick: () => { s.visible = !s.visible; st.changed(); } }, s.visible ? '👁 顯示' : '🙈 隱藏')),
            num('尺寸', 'size', '角色大小（像素）'));
        }
      }
      list.innerHTML = '';
      sprites.forEach((sp) => list.append(h('button', {
        class: 'sp-card' + (sp.name === st.selected ? ' on' : '') + (sp.visible ? '' : ' hid'), title: `${sp.name}（x: ${Math.round(sp.x)}, y: ${Math.round(sp.y)}）`,
        onclick: () => { st.selected = sp.name; this.renderSprites(); },
      }, h('span', { class: 'emo' }, sp.costume), h('small', {}, sp.name))));
      card.innerHTML = '';
      card.append(...[h('div', { class: 'sp-stage-title' }, '舞台'),
        h('div', { class: 'sp-swatch', style: { background: st.background } }),
        h('small', {}, st.video ? (st.videoMode === 'on' ? '📷 視訊（鏡像）' : '📷 視訊（翻轉）') : '背景 ' + st.background),
        st.score !== null ? h('small', {}, '分數 ' + st.score) : null].filter(Boolean));
    }

    // ------------------------------------------------------------ 全螢幕預覽
    toggleFull() { if (this.full) this.exitFull(); else this.enterFull(); }

    async enterFull() {
      if (this.full) return;
      this.full = true;
      this.root.classList.add('pv-full');
      document.body.classList.add('has-pv-full');
      if (Platform.desktop) {
        // 電腦版：把程式視窗切成全螢幕（WebView 裡的網頁全螢幕只會填滿視窗）
        this.nativeFull = true;
        Platform.api('native', { what: 'fullscreen', on: true }).catch(() => { this.nativeFull = false; });
      } else if (this.root.requestFullscreen) {
        this.root.requestFullscreen().catch(() => 0);
      }
      this.show(this.index);
      UI.toast('全螢幕預覽：按 Esc 或右上角 ✕ 離開；PageUp／PageDown 切換結果', 'ok');
      this.root.dispatchEvent(new Event('pointermove'));
    }

    exitFull(fromBrowser) {
      if (!this.full) return;
      this.full = false;
      this.root.classList.remove('pv-full', 'pv-idle');
      document.body.classList.remove('has-pv-full');
      if (this.nativeFull) { this.nativeFull = false; Platform.api('native', { what: 'fullscreen', on: false }).catch(() => 0); }
      if (!fromBrowser && document.fullscreenElement) document.exitFullscreen().catch(() => 0);
      this.show(this.index);
    }

    // ------------------------------------------------------------ 舞台
    fitStage() {
      const cv = this.stage.canvas;
      if (cv.parentNode !== this.view) return;
      const W = this.view.clientWidth - 16, H = this.view.clientHeight - 16;
      const w = Math.max(160, Math.min(W, H * 4 / 3));
      cv.style.width = Math.floor(w) + 'px';
      cv.style.height = Math.floor(w * 3 / 4) + 'px';
    }

    // ------------------------------------------------------------ 各種結果
    addTable(table) {
      const t = table;
      return this.add({
        kind: 'table', icon: '📊', title: `${t.name}（${t.count} 列）`,
        render: (view) => {
          const wrap = h('div', { class: 'pv-table' });
          const tb = h('table');
          const head = tb.createTHead().insertRow();
          head.append(h('th', { class: 'rn' }, '#'));
          t.columns.forEach((c) => head.append(h('th', {}, c)));
          const body = tb.createTBody();
          t.rows.slice(0, 1000).forEach((r, i) => {
            const tr = body.insertRow();
            tr.append(h('td', { class: 'rn' }, String(i + 1)));
            t.columns.forEach((c) => {
              const v = r[c];
              tr.append(h('td', { class: typeof v === 'number' ? 'num' : '' }, v === undefined || v === null ? '' : (typeof v === 'number' ? v.toLocaleString('zh-TW') : String(v))));
            });
          });
          wrap.append(tb);
          if (t.count > 1000) wrap.append(h('p', { class: 'pv-note' }, `共 ${t.count} 列，預覽只顯示前 1000 列；下載 CSV 可以拿到全部資料。`));
          if (!t.count) wrap.append(h('p', { class: 'pv-note' }, '（沒有資料）'));
          view.append(wrap);
        },
        exportFn: async () => {
          const p = await Platform.saveText(t.toCSV(), (t.name || '資料').replace(/[\\/:*?"<>|（）()]/g, '').slice(0, 40) + '.csv');
          UI.toast('已匯出 CSV：' + p, 'ok');
        },
      });
    }

    addChart(chart) {
      let canvas = null, hits = [];
      const draw = () => { if (canvas && canvas.isConnected) hits = ChartPainter.paint(canvas, chart); };
      return this.add({
        kind: 'chart', icon: '📈', title: chart.title,
        render: (view) => {
          canvas = h('canvas', { class: 'pv-chart', role: 'img', 'aria-label': `${chart.typeName}：${chart.title}` });
          view.append(canvas);
          requestAnimationFrame(draw);
          canvas.addEventListener('pointermove', (e) => {
            const r = canvas.getBoundingClientRect();
            const hit = ChartPainter.hitTest(hits, e.clientX - r.left, e.clientY - r.top);
            if (!hit) { this.tip.hidden = true; canvas.style.cursor = ''; return; }
            canvas.style.cursor = 'pointer';
            const pct = hit.pct !== undefined ? `（${Math.round(hit.pct * 1000) / 10}%）` : '';
            this.tip.innerHTML = `<b>${UI.esc(hit.label)}</b><br>${UI.esc(hit.series)}：${ChartPainter.fmt(hit.value)}${pct}`;
            this.tip.hidden = false;
            const sr = this.root.querySelector('.pv-stage').getBoundingClientRect();
            this.tip.style.left = Math.min(sr.width - 180, e.clientX - sr.left + 14) + 'px';
            this.tip.style.top = Math.max(4, e.clientY - sr.top - 44) + 'px';
          });
          canvas.addEventListener('pointerleave', () => { this.tip.hidden = true; });
        },
        resize: draw,
        exportFn: () => this.savePng(canvas, chart.title + '.png'),
      });
    }

    addInvoice(inv) {
      const seller = { ...this.seller };
      return this.add({
        kind: 'invoice', icon: '🧾', title: '發票 ' + inv.number,
        render: (view) => view.append(InvoiceView.render(inv, seller)),
      });
    }

    /** OLED 預覽：同一次執行只有一張，內容更新時重畫（像真的螢幕一樣，黑底亮點） */
    showOled(src) {
      const paint = () => {
        const cv = this.view.querySelector('canvas.pv-oled');
        if (!cv) return;
        const box = this.view.getBoundingClientRect();
        const scale = Math.max(2, Math.floor(Math.min((box.width - 40) / 128, (box.height - 40) / 64)));
        cv.width = 128 * scale; cv.height = 64 * scale;
        const g = cv.getContext('2d');
        g.imageSmoothingEnabled = false;
        g.drawImage(src, 0, 0, cv.width, cv.height);
        // 把白點染成 OLED 常見的淡藍白色
        g.globalCompositeOperation = 'multiply';
        g.fillStyle = '#cfe8ff'; g.fillRect(0, 0, cv.width, cv.height);
        g.globalCompositeOperation = 'source-over';
      };
      if (!this.oledItem || !this.items.includes(this.oledItem)) {
        this.oledItem = this.add({
          kind: 'oled', icon: '📟', title: 'OLED 預覽',
          render: (view) => { view.append(h('div', { class: 'pv-oledbox' }, h('canvas', { class: 'pv-oled' }), h('small', {}, '0.96 吋 OLED 128×64（SDA 42、SCL 41）'))); requestAnimationFrame(paint); },
          resize: paint,
          exportFn: () => this.savePng(src, 'OLED畫面.png'),
        }, !this.stageBusy);
      } else if (this.items[this.index] === this.oledItem) paint();
    }

    /** 機器人模擬（四足俯視圖、雙足鴨正面＋側面）：每種機器人一張，關節動的時候即時重畫 */
    showRobot(robot, icon, title) {
      this.robotItems = this.robotItems || {};
      let item = this.robotItems[title];
      const paint = () => { if (this.items[this.index] === item) { const cv = this.view.querySelector('canvas.pv-robot'); if (cv) robot.draw(cv); } };
      robot.onChange = paint;
      if (!item || !this.items.includes(item)) {
        item = this.robotItems[title] = this.add({
          kind: 'chart', icon, title,
          render: (view) => { view.append(h('canvas', { class: 'pv-chart pv-robot', role: 'img', 'aria-label': title + '模擬圖' })); requestAnimationFrame(paint); },
          resize: paint,
          exportFn: () => this.savePng(this.view.querySelector('canvas.pv-robot'), title + '.png'),
        }, !this.stageBusy);
      }
    }

    addBigText(text) {
      return this.add({
        kind: 'big', icon: '🔤', title: String(text).slice(0, 16) || '大字卡',
        render: (view) => view.append(h('div', { class: 'pv-big' }, String(text))),
      });
    }

    /** 「輸出」積木的文字：同一次執行集中在一張「輸出」卡（不會每一行都搶走畫面） */
    addOutputLine(text, type) {
      if (!this.output) {
        const lines = [];
        this.output = this.add({
          kind: 'output', icon: '📝', title: '輸出', lines,
          render: (view) => {
            const box = h('div', { class: 'pv-output' });
            lines.forEach((l) => box.append(h('div', { class: 'pv-line ' + (l.type || '') }, l.text)));
            view.append(box);
            box.scrollTop = box.scrollHeight;
          },
        }, this.items.length === 1 && !this.stageBusy);
      }
      this.output.lines.push({ text: String(text), type });
      if (this.output.lines.length > 2000) this.output.lines.shift();
      if (this.items[this.index] === this.output) {
        const box = this.view.querySelector('.pv-output');
        if (box) { box.append(h('div', { class: 'pv-line ' + (type || '') }, String(text))); box.scrollTop = box.scrollHeight; }
      }
    }
  }

  /** 發票預覽：電子發票證明聯的版面（練習用，不是真的發票） */
  const InvoiceView = {
    period(date) {
      const d = new Date(date + 'T00:00:00');
      if (isNaN(d)) return '';
      const roc = d.getFullYear() - 1911;
      const m = d.getMonth() + 1;
      const a = m % 2 ? m : m - 1;
      return `${roc}年${String(a).padStart(2, '0')}-${String(a + 1).padStart(2, '0')}月`;
    },
    randomCode(no) {
      let x = 0;
      for (const ch of String(no)) x = (x * 31 + ch.charCodeAt(0)) % 10000;
      return String(x).padStart(4, '0');
    },
    /** 用發票號碼產生固定的條碼圖樣（裝飾用，不是可掃描的條碼） */
    barcode(text) {
      const c = h('canvas', { width: 300, height: 40, class: 'inv-bar' });
      const g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, 300, 40); g.fillStyle = '#111';
      let x = 6, seed = 7;
      for (const ch of String(text)) {
        seed = (seed * 131 + ch.charCodeAt(0)) % 9973;
        for (let k = 0; k < 6; k++) {
          const w = ((seed >> k) & 1) + 1;
          if (k % 2 === 0) g.fillRect(x, 2, w * 1.6, 36);
          x += w * 1.6 + 1;
        }
      }
      return c;
    },
    render(inv, seller) {
      const money = (v) => Number(v || 0).toLocaleString('zh-TW');
      const no = inv.number || '';
      const dt = (inv.date || '') + ' ' + new Date().toLocaleTimeString('zh-TW', { hour12: false });
      const problems = inv.validate();
      const card = h('div', { class: 'inv-card' },
        h('div', { class: 'inv-seller' }, seller.name || '資料助秘商店'),
        h('div', { class: 'inv-head' }, '電子發票證明聯'),
        h('div', { class: 'inv-sub' }, '（積木練習預覽，非正式發票）'),
        h('div', { class: 'inv-period' }, this.period(inv.date)),
        h('div', { class: 'inv-no' }, no.slice(0, 2) + '-' + no.slice(2)),
        h('div', { class: 'inv-row' }, h('span', {}, dt)),
        h('div', { class: 'inv-row' }, h('span', {}, '隨機碼 ' + this.randomCode(no)), h('span', {}, '總計 ' + money(inv.total))),
        h('div', { class: 'inv-row' }, h('span', {}, '賣方 ' + (seller.ubn || '—')), h('span', {}, inv.buyerUBN ? '買方 ' + inv.buyerUBN : '')),
        this.barcode(no + inv.date));
      const detail = h('div', { class: 'inv-detail' },
        h('div', { class: 'inv-dt' }, '交易明細'),
        h('table', {},
          h('thead', {}, h('tr', {}, h('th', {}, '品名'), h('th', {}, '數量'), h('th', {}, '單價'), h('th', {}, '小計'))),
          h('tbody', {}, inv.items.map((it) => h('tr', {}, h('td', {}, it.品名), h('td', { class: 'num' }, money(it.數量)), h('td', { class: 'num' }, money(it.單價)), h('td', { class: 'num' }, money(it.數量 * it.單價)))))),
        h('div', { class: 'inv-sum' },
          h('div', {}, h('span', {}, '未稅金額'), h('b', {}, money(inv.untaxed))),
          h('div', {}, h('span', {}, `稅額（${Math.round(inv.taxRate * 100)}%）`), h('b', {}, money(inv.tax))),
          h('div', { class: 'total' }, h('span', {}, '總計'), h('b', {}, money(inv.total) + ' 元'))),
        h('div', { class: 'inv-check ' + (problems.length ? 'bad' : 'good') }, problems.length ? '⚠ ' + problems.join('；') : '✔ 檢查通過：號碼格式、統一編號、品項都正確'));
      return h('div', { class: 'inv-wrap' }, card, detail);
    },
  };

  global.ResultPreview = ResultPreview;
  global.InvoiceView = InvoiceView;
})(window);
