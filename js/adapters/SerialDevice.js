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
