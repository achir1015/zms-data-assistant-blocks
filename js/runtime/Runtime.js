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
      this.oled = new OledScreen();               // 0.96 吋 OLED 的畫面（舞台模式由電腦畫好再傳給板子）
      this.safety = { limit: 90, timeoutMs: 0 };  // 機器人安全：角度上限、看門狗逾時（0＝不檢查）
    }

    /** 給產生的程式碼使用的「助手」物件 */
    buildContext() {
      const rt = this;
      return {
        DataTable, Invoice, TaxRules, Chart,
        db: rt.db, stage: rt.stage, serial: rt.serial, pi: rt.pi, gaze: rt.gaze, invoiceBook: rt.invoiceBook, quad: rt.quadApi(), biped: rt.bipedApi(),
        robot: {
          safety: (limit, timeoutMs) => { rt.safety = { limit: Math.max(5, Math.min(90, Number(limit) || 90)), timeoutMs: Math.max(0, Number(timeoutMs) || 0) }; },
          estop: async () => { await rt.robotSafe('緊急停止'); throw new StopSignal(); },
        },
        rateLoop: (hz, fn) => rt.rateLoop(hz, fn),
        // 「輸出」：寫到輸出紀錄，也放進結果預覽的「輸出」卡
        print: (v) => { const s = Runtime.format(v); rt.log(s); if (rt.preview) rt.preview.addOutputLine(s); },
        // 「顯示」：資料表、圖表、發票都放進結果預覽
        show: (t) => {
          if (t instanceof DataTable) rt.showTable(t);
          else if (t instanceof Chart) rt.preview.addChart(t);
          else if (t instanceof Invoice) rt.preview.addInvoice(t);
          else rt.buildContext().print(t);
        },
        chart: (c) => { rt.preview.addChart(c); },
        // OLED：畫在電腦上 → 結果預覽同步顯示；有接 ESP32 就整張圖傳過去
        oled: {
          clear: async () => { rt.oled.clear(); await rt.pushOled(); },
          text: async (row, s) => { rt.oled.text(row, Runtime.format(s)); await rt.pushOled(); },
        },
        showInvoice: (inv) => { rt.preview.addInvoice(inv); },
        bigText: (v) => { rt.preview.addBigText(Runtime.format(v)); },
        setSeller: (name, ubn) => { rt.preview.seller = { name: String(name || ''), ubn: String(ubn || '') }; },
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
        // 線上版：瀏覽器下載；電腦版：存到「文件\資料助秘積木」並在檔案總管顯示
        download: async (text, filename) => {
          const p = await Platform.saveText(String(text), String(filename || '資料.csv'));
          rt.log('已儲存檔案：' + p, 'ok');
        },
        sprite: (name) => {
          const s = rt.stage.get(name);
          if (!s) throw new Error(`找不到角色「${name}」，請先用「新增角色」積木建立`);
          return s;
        },
      };
    }

    // ================= 機器人安全（概念參考 XGO-Duck：拒絕非數字、限制角度、逾時解除動作、緊急停止）=================
    /** 檢查目標角度：不是有限數字就拒絕；超過安全範圍就夾到範圍內 */
    safeAngles(arr) {
      const lim = this.safety.limit;
      return arr.map((v) => {
        if (Array.isArray(v)) return this.safeAngles(v);
        const n = Number(v);
        if (!Number.isFinite(n)) throw new Error('安全保護：關節角度不是正常的數字（' + v + '），已拒絕這個動作');
        return Math.max(-lim, Math.min(lim, n));
      });
    }

    /** 緊急停止：機器人改成安全姿勢（四足趴下、雙足蹲低），有接硬體也一起送出 */
    async robotSafe(reason) {
      const sends = [];
      if (this.quad) sends.push('QSSC:' + this.quad.moveTo(Quadruped.POSES.lie, 400));
      if (this.biped) sends.push('QSSC:' + this.biped.moveTo(Biped.POSES.safe, 400));
      if (!sends.length) return;
      this.log('🛑 ' + (reason || '緊急停止') + '：機器人已改成安全姿勢', 'warn');
      if (this.serial && this.serial.connected) {
        for (const s of sends) { try { await this.serial.ask(s, 1); } catch (e) { /* 盡量送出 */ } }
      }
    }

    /** 固定頻率的控制迴圈（例如每秒 50 次）；開啟看門狗時，一圈超過時間限制就解除動作並停止 */
    async rateLoop(hz, body) {
      const period = 1000 / Math.max(1, Math.min(200, Number(hz) || 50));
      let count = 0, last = performance.now();
      for (;;) {
        const t0 = performance.now();
        await this.checkpoint();
        await body();
        const used = performance.now() - t0;
        if (this.safety.timeoutMs && used > this.safety.timeoutMs) {
          await this.robotSafe(`看門狗：這一圈花了 ${Math.round(used)} 毫秒，超過 ${this.safety.timeoutMs} 毫秒`);
          throw new StopSignal();
        }
        count++;
        const now = performance.now();
        if (now - last >= 3000) { this.log(`控制迴圈實際頻率：每秒 ${(count * 1000 / (now - last)).toFixed(1)} 次（目標 ${Math.round(1000 / period)}）`); count = 0; last = now; }
        const rest = period - (performance.now() - t0);
        if (rest > 0) await this.wait(rest / 1000); else await new Promise((r) => setTimeout(r, 0));
      }
    }

    /** 雙足鴨：和四足一樣，先在結果預覽動、有接 ESP32 就送到舵機控制板 */
    async bipedMove(pose, ms) {
      if (!this.biped) this.biped = new Biped();
      const cmd = this.biped.moveTo(this.safeAngles(pose), ms);
      if (this.preview) this.preview.showRobot(this.biped, '🦆', '雙足鴨機器人');
      if (this.serial && this.serial.connected) {
        const r = await this.serial.ask('QSSC:' + cmd, 2);
        if (r && r !== 'OK') this.log('雙足鴨：' + r, 'warn');
      }
      await this.wait(Math.max(20, Number(ms) || 400) / 1000);
    }

    bipedApi() {
      const rt = this;
      return {
        pose: (name, ms) => rt.bipedMove(Biped.POSES[name] || Biped.POSES.stand, ms),
        joint: async (name, deg, ms) => {
          const p = (rt.biped || (rt.biped = new Biped())).target();
          p[Biped.JOINTS.indexOf(name)] = deg;
          await rt.bipedMove(p, ms);
        },
        walk: async (dir, steps, ms) => {
          const frames = Biped.gait(dir);
          for (let i = 0; i < Math.max(1, Math.round(Number(steps) || 1)); i++) {
            for (const f of frames) await rt.bipedMove(f, (Number(ms) || 800) / frames.length);
          }
          await rt.bipedMove(Biped.POSES.stand, 300);
        },
      };
    }

    /** 四足機器人：先在結果預覽動起來；有接 ESP32 就把舵機控制板指令轉送過去；等動作做完再往下 */
    async quadMove(pose, ms) {
      if (!this.quad) this.quad = new Quadruped();
      const cmd = this.quad.moveTo(this.safeAngles(pose), ms);
      if (this.preview) this.preview.showRobot(this.quad, '🐕', '四足機器人');
      if (this.serial && this.serial.connected) {
        const r = await this.serial.ask('QSSC:' + cmd, 2);
        if (r && r !== 'OK') this.log('四足機器人：' + r, 'warn');
      }
      await this.wait(Math.max(50, Number(ms) || 500) / 1000);
    }

    quadApi() {
      const rt = this;
      const Q = () => (rt.quad || (rt.quad = new Quadruped()));
      return {
        setup: async (tx, baud) => {
          if (rt.serial && rt.serial.connected) {
            const r = await rt.serial.ask(`QINIT:${Math.round(tx)}:${Math.round(baud)}`, 2);
            if (r !== 'OK') throw new Error('舵機控制板設定失敗：' + (r || '沒有回應，請更新 ESP32 韌體'));
          }
          rt.preview.showRobot(Q(), '🐕', '四足機器人');
          return `機器人：舵機控制板接 TX GPIO${tx}、鮑率 ${baud}${rt.serial && rt.serial.connected ? '' : '（沒接 ESP32，只在結果預覽模擬）'}`;
        },
        pose: (name, ms) => rt.quadMove(Quadruped.POSES[name] || Quadruped.POSES.stand, ms),
        joint: async (leg, joint, deg, ms) => {
          const p = Q().target();
          p[Quadruped.LEGS.indexOf(leg)][Quadruped.JOINTS.indexOf(joint)] = Number(deg) || 0;
          await rt.quadMove(p, ms);
        },
        walk: async (dir, steps, ms) => {
          const frames = Quadruped.gait(dir);
          for (let i = 0; i < Math.max(1, Math.round(Number(steps) || 1)); i++) {
            for (const f of frames) { await rt.quadMove(f, (Number(ms) || 600) / frames.length); }
          }
          await rt.quadMove(Quadruped.POSES.stand, 300);
        },
      };
    }

    async pushOled() {
      if (!this.oled) this.oled = new OledScreen();
      if (this.preview) this.preview.showOled(this.oled.canvas);
      if (this.serial && this.serial.connected) {
        const r = await this.serial.ask('OLED:IMG:' + this.oled.toHex(), 2);
        if (r && r !== 'OK') this.log('OLED：' + r, 'warn');
      }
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
      this.safety = { limit: 90, timeoutMs: 0 };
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

    /** 停止：機器人在動的話先改成安全姿勢（緊急停止） */
    stop() {
      if (this.running && (this.quad || this.biped)) this.robotSafe('已按停止').catch(() => 0);
      this.stopRequested = true;
    }
  }

  global.Runtime = Runtime;
})(window);
