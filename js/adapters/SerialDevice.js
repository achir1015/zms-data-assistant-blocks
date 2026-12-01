/**
 * ESP32-S3 序列埠裝置（Web Serial）
 * 比喻：USB 線就像「對講機」，一端是瀏覽器、一端是 ESP32-S3。
 * 我們約定每句話以「換行」結尾（一行一個指令），例如送出 "LED:1"，板子回 "OK"。
 * 支援瀏覽器：電腦版 Chrome / Edge（需 https 或 localhost）。
 */
(function (global) {
  'use strict';

  class SerialDevice {
    constructor() {
      this.port = null;
      this.reader = null;
      this.writer = null;
      this.buffer = '';      // 尚未湊成一整行的文字
      this.lines = [];       // 已收到的完整行（排隊等人讀）
      this.waiters = [];     // 正在等待下一行的讀取者
      this.onLine = null;    // 收到每一行時的回呼（給輸出紀錄用）
    }

    static get supported() { return 'serial' in navigator; }

    get connected() { return !!this.port; }

    /** 連接（會跳出瀏覽器選擇裝置視窗，必須由使用者點擊觸發） */
    async connect(baudRate = 115200) {
      if (!SerialDevice.supported) throw new Error('此瀏覽器不支援 Web Serial，請改用電腦版 Chrome 或 Edge');
      if (this.port) return '已連線';
      const port = await navigator.serial.requestPort();
      await port.open({ baudRate: Number(baudRate) || 115200 });
      this.port = port;
      this.writer = port.writable.getWriter();
      this.readLoop();
      return '已連接 ESP32';
    }

    async readLoop() {
      const decoder = new TextDecoder();
      while (this.port && this.port.readable) {
        this.reader = this.port.readable.getReader();
        try {
          for (;;) {
            const { value, done } = await this.reader.read();
            if (done) break;
            this.buffer += decoder.decode(value, { stream: true });
            let idx;
            while ((idx = this.buffer.indexOf('\n')) >= 0) {
              const line = this.buffer.slice(0, idx).replace(/\r$/, '');
              this.buffer = this.buffer.slice(idx + 1);
              this.pushLine(line);
            }
          }
        } catch (e) {
          break;
        } finally {
          this.reader.releaseLock();
        }
      }
    }

    pushLine(line) {
      if (this.onLine) this.onLine(line);
      const w = this.waiters.shift();
      if (w) w(line); else this.lines.push(line);
      if (this.lines.length > 500) this.lines.shift(); // 避免無限累積
    }

    /** 送出一行文字 */
    async writeLine(text) {
      if (!this.writer) throw new Error('尚未連接 ESP32');
      await this.writer.write(new TextEncoder().encode(String(text) + '\n'));
    }

    /** 讀取下一行；超過秒數沒收到就回傳空字串 */
    readLine(timeoutSec = 2) {
      if (this.lines.length) return Promise.resolve(this.lines.shift());
      return new Promise((resolve) => {
        const timer = setTimeout(() => {
          const i = this.waiters.indexOf(done);
          if (i >= 0) this.waiters.splice(i, 1);
          resolve('');
        }, Number(timeoutSec) * 1000);
        const done = (line) => { clearTimeout(timer); resolve(line); };
        this.waiters.push(done);
      });
    }

    /** 送出指令並等待回覆（一問一答） */
    async ask(command, timeoutSec = 2) {
      this.lines = [];
      await this.writeLine(command);
      return this.readLine(timeoutSec);
    }

    /** DHT11／DHT22 溫濕度：回傳 [溫度, 濕度] */
    async dht(pin, type) {
      // DHT11 兩次量測要隔 1 秒以上：1.5 秒內再讀（先讀溫度再讀濕度）就用上一次的結果
      this._dht = this._dht || {};
      const c = this._dht[pin];
      if (c && performance.now() - c.t < 1500) return c.v;
      const r = await this.ask(`DHT:${pin}:${type}`, 3);
      const m = /^(-?[\d.]+),([\d.]+)$/.exec(String(r).trim());
      if (!m) throw new Error(`讀不到溫濕度（腳位 ${pin}）：請檢查接線，或確認韌體是最新版（回覆：${r || '沒有回應'}）`);
      const v = [Number(m[1]), Number(m[2])];
      this._dht[pin] = { t: performance.now(), v };
      return v;
    }

    /** 裝置模式：用 MicroPython 的 raw REPL 把程式送進開發板（和 Thonny 一樣） */
    async upload(code, save) {
      if (!this.writer) throw new Error('尚未連接開發板');
      const enc = new TextEncoder();
      const w = (s) => this.writer.write(typeof s === 'string' ? enc.encode(s) : s);
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      if (save) {
        code = `f=open('main.py','w')\nf.write(${JSON.stringify(code)})\nf.close()\nprint('已存成 main.py，按 RST 或重新插電就會自動執行')\n`;
      }
      await w('\r\x03\x03'); await sleep(200);
      await w('\r\x01'); await sleep(400);          // 進入 raw REPL
      this.lines = [];
      const data = enc.encode(code);
      for (let i = 0; i < data.length; i += 256) { await w(data.slice(i, i + 256)); await sleep(10); }
      await w('\x04');                               // 開始執行
      if (save) { await sleep(700); await w('\r\x02'); await sleep(100); await w('\x04'); }
    }

    async halt() { if (this.writer) await this.writer.write(new TextEncoder().encode('\r\x03\x03')); }

    async disconnect() {
      try {
        if (this.reader) await this.reader.cancel();
        if (this.writer) { this.writer.releaseLock(); }
        if (this.port) await this.port.close();
      } finally {
        this.port = null; this.writer = null; this.reader = null;
      }
      return '已中斷連線';
    }
  }

  global.SerialDevice = SerialDevice;
})(window);
