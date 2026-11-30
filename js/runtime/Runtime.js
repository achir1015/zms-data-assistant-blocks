/**
 * 執行環境（Runtime）
 * 比喻：積木組好之後會「翻譯」成 JavaScript 劇本，Runtime 就是「導演」，
 * 拿著劇本叫各個演員（資料表、資料庫、舞台、ESP32）上場，也負責喊「卡！」（停止）。
 *
 * 產生的程式碼都透過 ctx（助手）呼叫領域物件，例如：await ctx.db.query('SELECT ...')
 */
(function (global) {
  'use strict';

  const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;

  /** 停止訊號：拋出它來中斷正在跑的程式 */
  class StopSignal extends Error { constructor() { super('已停止'); this.isStop = true; } }

  class Runtime {
    /**
     * @param {Object} deps 依賴（由 app.js 注入，方便日後替換或測試）
     * @param {Stage} deps.stage
     * @param {DatabaseConnection} deps.db
     * @param {SerialDevice} deps.serial
     * @param {GazeTracker} deps.gaze
     * @param {InvoiceBook} deps.invoiceBook
     * @param {(msg:string, type?:string)=>void} deps.log 輸出紀錄
     * @param {(table:DataTable)=>void} deps.showTable 顯示資料表
     */
    constructor(deps) {
      Object.assign(this, deps);
      this.imports = deps.imports || new Map(); // 使用者匯入的 CSV 檔：檔名 → 資料表
      this.running = false;
      this.stopRequested = false;
      this.lastYield = 0;
    }

    /** 給產生的程式碼使用的「助手」物件 */
    buildContext() {
      const rt = this;
      return {
        DataTable, Invoice, TaxRules,
        db: rt.db, stage: rt.stage, serial: rt.serial, gaze: rt.gaze, invoiceBook: rt.invoiceBook,
        print: (v) => rt.log(Runtime.format(v)),
        show: (t) => { if (t instanceof DataTable) rt.showTable(t); else rt.log(Runtime.format(t)); },
        wait: (sec) => rt.wait(sec),
        checkpoint: () => rt.checkpoint(),
        /** 確保值是資料表，否則給清楚的錯誤訊息 */
        table: (v) => {
          if (v instanceof DataTable) return v;
          throw new Error('這裡需要放入「資料表」，但收到的是：' + Runtime.format(v));
        },
        invoice: (v) => {
          if (v instanceof Invoice) return v;
          throw new Error('這裡需要放入「發票」，但收到的是：' + Runtime.format(v));
        },
        /** 「欄位=值, 欄位=值」文字 → 物件 */
        parseRow: (text) => {
          const row = {};
          String(text).split(/[,，]/).forEach((pair) => {
            const [k, ...rest] = pair.split(/[=＝:：]/);
            if (k && k.trim()) row[k.trim()] = DataTable.autoValue(rest.join('=').trim());
          });
          return row;
        },
        /** 取得使用者在介面上匯入的 CSV 檔 */
        imported: (name) => {
          const t = rt.imports.get(String(name));
          if (!t) throw new Error(`找不到匯入的檔案「${name}」。目前有：${[...rt.imports.keys()].join('、') || '（尚未匯入）'}`);
          return t;
        },
        /** 下載文字檔（CSV 加上 BOM，Excel 開啟中文不會亂碼） */
        download: (text, filename) => {
          const blob = new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' });
          const a = document.createElement('a');
          a.href = URL.createObjectURL(blob);
          a.download = String(filename || '資料.csv');
          a.click();
          setTimeout(() => URL.revokeObjectURL(a.href), 1000);
        },
        sprite: (name) => {
          const s = rt.stage.get(name);
          if (!s) throw new Error(`找不到角色「${name}」，請先用「新增角色」積木建立`);
          return s;
        },
      };
    }

    /** 把任何值轉成好讀的文字 */
    static format(v) {
      if (v === undefined) return '（無）';
      if (v === null) return '（空）';
      if (Array.isArray(v)) return '[' + v.map(Runtime.format).join(', ') + ']';
      if (typeof v === 'number') return Number.isInteger(v) ? String(v) : String(Math.round(v * 1000) / 1000);
      return String(v);
    }

    /** 等待幾秒（等待期間也能被停止） */
    async wait(sec) {
      const end = performance.now() + Math.max(0, Number(sec) || 0) * 1000;
      while (performance.now() < end) {
        if (this.stopRequested) throw new StopSignal();
        await new Promise((r) => setTimeout(r, Math.min(50, end - performance.now())));
      }
      this.lastYield = performance.now();
    }

    /** 檢查點：迴圈每一圈都會呼叫，讓畫面有機會更新、也能接收停止 */
    async checkpoint() {
      if (this.stopRequested) throw new StopSignal();
      const now = performance.now();
      if (now - this.lastYield > 25) {
        this.lastYield = now;
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    async run(code) {
      if (this.running) this.stop();
      this.running = true;
      this.stopRequested = false;
      this.lastYield = performance.now();
      const fn = new AsyncFunction('ctx', code);
      try {
        await fn(this.buildContext());
        this.log('✅ 程式執行完畢', 'ok');
      } catch (e) {
        if (e && e.isStop) this.log('⏹ 已停止', 'warn');
        else { this.log('❌ 錯誤：' + (e && e.message ? e.message : e), 'error'); console.error(e); }
      } finally {
        this.running = false;
      }
    }

    stop() { this.stopRequested = true; }
  }

  global.Runtime = Runtime;
})(window);
