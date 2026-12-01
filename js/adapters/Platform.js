/**
 * 平台（Platform）：分辨「線上版」與「電腦版」，並提供電腦版專用的連接層。
 *
 * 比喻：同一份菜單（積木），在路邊攤（線上版，瀏覽器自己做）和餐廳（電腦版，有廚房＝內建 MariaDB）都能點。
 * 電腦版網址會帶 ?k=金鑰，由程式核心（Python）提供 /api/…：
 *   ServerGateway      積木的 SQL → 內建 MariaDB（依使用者權限：查詢／維護）
 *   ServerInvoiceBook  發票簿 → MariaDB 的 invoice_book 資料表（SQL 也查得到）
 *   NativeSerial       ESP32 → 程式核心用 pyserial 開 COM 埠（WebView2 沒有 Web Serial）
 */
(function (global) {
  'use strict';

  const qs = new URLSearchParams(location.search);
  const KEY = qs.get('k') || sessionStorage.getItem('dab_k') || '';
  if (KEY) sessionStorage.setItem('dab_k', KEY);

  const P = {
    desktop: !!KEY,
    key: KEY,
    sid: sessionStorage.getItem('dab_sid') || '',
    user: null,        // 登入的使用者 { uid, name, is_admin, perms }
    state: null,       // /api/state
    onLoggedOut: null,
  };

  P.setSession = (s) => { P.sid = s || ''; if (s) sessionStorage.setItem('dab_sid', s); else sessionStorage.removeItem('dab_sid'); };

  async function req(name, opts, q) {
    const url = '/api/' + name + '?k=' + encodeURIComponent(KEY) + (q || '');
    let r;
    try {
      r = await fetch(url, Object.assign({ headers: { 'X-Session': P.sid } }, opts));
    } catch (e) {
      throw new Error('無法連到程式核心（可能已關閉），請重新開啟程式');
    }
    let j = null;
    try { j = await r.json(); } catch (e) { /* 非 JSON */ }
    if (!r.ok || !j || j.ok === false) {
      const msg = (j && j.error) || ('錯誤 ' + r.status);
      if (r.status === 401 && P.onLoggedOut) P.onLoggedOut();
      throw new Error(msg);
    }
    return j.data;
  }
  P.api = (name, body) => req(name, { method: 'POST', body: JSON.stringify(body || {}), headers: { 'X-Session': P.sid, 'Content-Type': 'application/json' } });
  P.get = (name, params) => req(name, { method: 'GET' }, params ? '&' + new URLSearchParams(params).toString() : '');

  /** 權限：線上版沒有帳號，一律可用；電腦版依使用者等級（0 無、1 查詢、2 維護） */
  P.level = (func) => {
    if (!P.desktop) return 2;
    if (!P.user) return 0;
    if (P.user.is_admin) return 2;
    return Number((P.user.perms || {})[func] || 0);
  };
  P.can = (func, lvl = 1) => P.level(func) >= lvl;
  P.need = (func, lvl, what) => {
    if (!P.can(func, lvl)) throw new Error(`您沒有「${what || func}」的權限，請洽系統管理員`);
  };

  // 手機 App 外殼：iPhone／iPad（window.ZMSIOS，由 App 注入）、Android（window.ZMSAndroid）
  P.ios = !!global.ZMSIOS;
  P.android = !!global.ZMSAndroid;
  P.mobileApp = P.ios || P.android;

  /** 存檔（Blob）：Android App → 「下載/資料助秘積木」＋分享選單；iPhone／iPad App → 分享選單；網頁 → 瀏覽器下載 */
  P.saveBlob = async (blob, filename) => {
    if (P.android && global.ZMSAndroid.saveBegin) {
      const A = global.ZMSAndroid;
      const b = JSON.parse(A.saveBegin(filename, blob.type || 'application/octet-stream'));
      if (b.status !== 'ok') throw new Error(b.message);
      const CH = 3 * 256 * 1024;
      for (let off = 0; off < blob.size; off += CH) {
        const u8 = new Uint8Array(await blob.slice(off, off + CH).arrayBuffer());
        let bin = '';
        for (let i = 0; i < u8.length; i += 0x8000) bin += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
        const r = JSON.parse(A.saveChunk(b.id, btoa(bin)));
        if (r.status !== 'ok') throw new Error(r.message);
      }
      const e = JSON.parse(A.saveEnd(b.id));
      if (e.status !== 'ok') throw new Error(e.message);
      return e.path;
    }
    if (P.ios) {
      const r = await fetch('/__save?name=' + encodeURIComponent(filename), { method: 'POST', body: blob });
      if (!r.ok) throw new Error('存檔失敗');
      return filename + '（已開啟分享選單）';
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
    return filename;
  };

  /** 下載文字檔：電腦版存到「文件\資料助秘積木」並在檔案總管顯示；其他版本照 saveBlob */
  P.saveText = async (text, filename, mime = 'text/csv') => {
    if (P.desktop) {
      const r = await P.api('save_file', { name: filename, text });
      return r.path;
    }
    const bom = /csv/.test(mime) ? '﻿' : '';
    return P.saveBlob(new Blob([bom + text], { type: mime + ';charset=utf-8' }), filename);
  };

  /** 開外部網址（手機 App 交給系統瀏覽器） */
  P.openUrl = (url) => {
    if (P.desktop) return P.api('native', { what: 'open_url', url }).catch(() => global.open(url, '_blank'));
    if (P.android && global.ZMSAndroid.openUrl) return global.ZMSAndroid.openUrl(url);
    if (P.ios && global.ZMSIOS.openUrl) return global.ZMSIOS.openUrl(url);
    return global.open(url, '_blank', 'noopener');
  };

  /** 電腦版選檔 → [{name, text}]（線上版回傳 null，改用 <input type=file>） */
  P.pickTextFiles = async (kind) => {
    if (!P.desktop) return null;
    const paths = await P.api('native', { what: 'pick_file', kind });
    const out = [];
    for (const p of paths || []) out.push(await P.api('open_text', { path: p }));
    return out;
  };

  // ------------------------------------------------------------------ 資料庫：電腦版內建 MariaDB
  class ServerGateway {
    constructor(conn = '') { this.conn = conn; }
    describe() { return this.conn ? `資料庫連線「${this.conn}」` : '本機積木資料庫（MariaDB）'; }
    async query(sql, params = []) {
      const r = await P.api('sql', { sql: String(sql), params: Array.isArray(params) ? params : [params], conn: this.conn });
      if (r.kind === 'write') return new DataTable(['影響筆數', '新編號'], [{ 影響筆數: r.affected, 新編號: r.lastid || '' }], '執行結果');
      const t = new DataTable(r.columns, r.rows, '查詢結果');
      if (r.truncated) t.name += '（只顯示前 5000 列）';
      return t;
    }
  }

  // ------------------------------------------------------------------ 發票簿：電腦版存在 MariaDB
  class ServerInvoiceBook {
    async save(invoice) {
      const r = await P.api('invoice_save', {
        number: invoice.number, date: invoice.date, buyerUBN: invoice.buyerUBN, items: invoice.items,
        untaxed: invoice.untaxed, tax: invoice.tax, total: invoice.total,
      });
      return r.count;
    }
    async load() {
      const rows = await P.get('invoices');
      return rows.map((o) => new Invoice({ number: o.number, date: o.date, buyerUBN: o.buyerUBN, items: o.items }));
    }
    async clear() { await P.api('invoice_clear'); }
    async toTable() {
      const rows = await P.get('invoices');
      return DataTable.fromObjects(rows.map((o) => ({
        發票號碼: o.number, 日期: o.date, 買方統編: o.buyerUBN, 品項數: (o.items || []).length,
        未稅: o.untaxed, 稅額: o.tax, 總計: o.total, 開立人: o.by,
      })), '發票簿');
    }
  }

  // ------------------------------------------------------------------ ESP32：電腦版用程式核心開 COM 埠
  class NativeSerial {
    constructor() { this.device = ''; this.onLine = null; this.pickPort = null; }
    static get supported() { return true; }
    get connected() { return !!this.device; }
    async connect(baudRate = 115200, device = '') {
      P.need('DEV', 1, 'ESP32 裝置');
      if (this.device) return '已連線：' + this.device;
      const ports = await P.get('serial_ports');
      if (!ports.length) throw new Error('找不到任何 USB 序列埠。請確認 ESP32 已用「可以傳資料」的 USB 線接上電腦');
      let dev = device && ports.some((p) => p.device === device) ? device : ports[0].device;
      if (!device && ports.length > 1 && this.pickPort) dev = await this.pickPort(ports);
      if (!dev) throw new Error('已取消連線');
      const r = await P.api('serial_open', { device: dev, baud: Number(baudRate) || 115200 });
      this.device = r.device;
      return '已連接 ESP32（' + r.device + '）';
    }
    async writeLine(text, clear = false) {
      if (!this.device) throw new Error('尚未連接 ESP32');
      await P.api('serial_write', { text: String(text), clear });
    }
    async readLine(timeoutSec = 2) {
      if (!this.device) throw new Error('尚未連接 ESP32');
      const r = await P.api('serial_read', { timeout: Number(timeoutSec) || 2 });
      if (r.line && this.onLine) this.onLine(r.line);
      return r.line;
    }
    async ask(command, timeoutSec = 2) {
      await this.writeLine(command, true);
      return this.readLine(timeoutSec);
    }
    async dht(pin, type) { return SerialDevice.prototype.dht.call(this, pin, type); }

    /** 裝置模式：MicroPython 程式送進板子（save＝存成 main.py） */
    async upload(code, save) {
      if (!this.device) throw new Error('尚未連接開發板');
      this.busy = true;
      try { await P.api('serial_upload', { code, save: !!save }); } finally { this.busy = false; }
    }
    async halt() { await P.api('serial_halt'); }
    async disconnect() {
      if (this.device) await P.api('serial_close').catch(() => 0);
      this.device = '';
      return '已中斷連線';
    }
  }

  P.ServerGateway = ServerGateway;
  P.ServerInvoiceBook = ServerInvoiceBook;
  P.NativeSerial = NativeSerial;
  global.Platform = P;
})(window);
