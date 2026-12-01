/**
 * 資料庫連接層（Database Gateway）
 * 比喻：積木就像「點餐的客人」，Gateway 是「櫃台服務生」。
 * 客人只說「我要查 SELECT ...」，不用管廚房（MariaDB）在哪裡。
 * 想換廚房（模擬資料庫 ↔ 真的 MariaDB API ↔ Google Apps Script），只要換一位服務生，積木完全不用改。
 *
 * 為什麼瀏覽器不能直接連 MariaDB？
 *   MariaDB 走的是 TCP 3306 連接埠的專用協定，瀏覽器基於安全只能發 HTTP/WebSocket，
 *   而且把資料庫帳密放在網頁裡，等於把金庫鑰匙貼在門口。所以中間一定要有一個「後端 API」。
 *
 * 所有 Gateway 都實作同一個介面：
 *   async query(sql: string, params: any[]): DataTable
 *   describe(): string
 */
(function (global) {
  'use strict';

  /** 模擬資料庫：在瀏覽器裡用 AlaSQL 執行 SQL，內建範例資料，適合練習與展示 */
  class DemoGateway {
    constructor() {
      this.db = new alasql.Database('dab_demo');
      this.seed();
    }

    describe() { return '模擬資料庫（瀏覽器內，練習用）'; }

    /**
     * 建立範例資料表。表名與欄位用英文，因為實務上 MariaDB 多半如此，
     * 這樣在模擬資料庫寫好的 SQL，換成真的 MariaDB 也能直接沿用。
     *   customers 客戶：id 編號、name 名稱、ubn 統編、city 城市
     *   sales 銷貨：sale_no 單號、sale_date 日期、customer_id 客戶編號、item 品名、qty 數量、price 單價
     */
    seed() {
      const db = this.db;
      db.exec('CREATE TABLE IF NOT EXISTS customers (id INT, name STRING, ubn STRING, city STRING)');
      db.exec('CREATE TABLE IF NOT EXISTS sales (sale_no STRING, sale_date STRING, customer_id INT, item STRING, qty INT, price INT)');
      if (db.exec('SELECT COUNT(*) AS n FROM customers')[0].n === 0) {
        db.tables.customers.data = [
          { id: 1, name: '晨光咖啡', ubn: '04595257', city: '台北' },
          { id: 2, name: '海風書店', ubn: '12345675', city: '高雄' },
          { id: 3, name: '山嵐工作室', ubn: '', city: '台中' },
        ];
        db.tables.sales.data = [
          { sale_no: 'S001', sale_date: '2026-11-01', customer_id: 1, item: '咖啡豆', qty: 10, price: 450 },
          { sale_no: 'S002', sale_date: '2026-11-03', customer_id: 2, item: '筆記本', qty: 50, price: 60 },
          { sale_no: 'S003', sale_date: '2026-11-08', customer_id: 1, item: '濾紙', qty: 20, price: 80 },
          { sale_no: 'S004', sale_date: '2026-11-15', customer_id: 3, item: '設計服務', qty: 1, price: 12000 },
          { sale_no: 'S005', sale_date: '2026-11-20', customer_id: 2, item: '書籤', qty: 200, price: 15 },
        ];
      }
    }

    async query(sql, params = []) {
      const res = this.db.exec(String(sql), params);
      if (Array.isArray(res)) return DataTable.fromObjects(res, '查詢結果');
      return DataTable.fromObjects([{ 影響筆數: res }], '執行結果');
    }
  }

  /**
   * HTTP API 服務生：把 SQL 送到您自己的後端（server/node 或 server/gas 範例）
   * 協定：POST {baseUrl}  內容 {"sql": "...", "params": [...], "token": "..."}
   *       回應 {"ok": true, "rows": [...]} 或 {"ok": false, "error": "..."}
   * 使用 text/plain 送出，可避免瀏覽器 CORS 預檢，Google Apps Script 也能直接接收。
   */
  class HttpApiGateway {
    constructor(baseUrl, token = '') {
      this.baseUrl = String(baseUrl).trim();
      this.token = String(token || '');
    }

    describe() { return `後端 API：${this.baseUrl}`; }

    async query(sql, params = []) {
      const resp = await fetch(this.baseUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({ sql: String(sql), params, token: this.token }),
      });
      if (!resp.ok) throw new Error(`後端回應錯誤 HTTP ${resp.status}`);
      const data = await resp.json();
      if (!data.ok) throw new Error('資料庫錯誤：' + (data.error || '未知錯誤'));
      return DataTable.fromObjects(data.rows || [], '查詢結果');
    }
  }

  /** 資料庫連線管理：記住目前用哪位服務生 */
  class DatabaseConnection {
    constructor() { this.gateway = null; this.demo = null; }

    /** 模擬資料庫只建一次：同一次開啟期間新增的資料會留著（重新整理才恢復範例） */
    useDemo() { this.gateway = this.demo || (this.demo = new DemoGateway()); return this.gateway.describe(); }

    /** 電腦版內建 MariaDB；線上版沒有，改用模擬資料庫 */
    useLocal() {
      if (!global.Platform || !Platform.desktop) return this.useDemo() + '（線上版沒有內建 MariaDB，已改用模擬資料庫）';
      this.gateway = new Platform.ServerGateway('');
      return this.gateway.describe();
    }

    /** 管理員設定好的外部連線（例如資料助秘進銷存的 MariaDB） */
    useConn(name) {
      if (!global.Platform || !Platform.desktop) throw new Error('「資料庫連線」只有電腦版可以使用（帳號密碼存在電腦端，不放在網頁裡）');
      this.gateway = new Platform.ServerGateway(String(name || '').trim());
      return this.gateway.describe();
    }

    /** 列出資料表 */
    async tables() {
      if (!this.gateway) this.useDefault();
      if (this.gateway instanceof DemoGateway) {
        return DataTable.fromObjects(Object.keys(this.gateway.db.tables).map((t) => ({ 資料表: t, 筆數: this.gateway.db.tables[t].data.length })), '資料表清單');
      }
      if (this.gateway instanceof HttpApiGateway) return this.gateway.query('SHOW TABLES', []);
      const names = await Platform.get('tables', { conn: this.gateway.conn || '' });
      return DataTable.fromObjects(names.map((n) => ({ 資料表: n })), '資料表清單');
    }

    useDefault() { return global.Platform && Platform.desktop ? this.useLocal() : this.useDemo(); }

    useApi(url, token) {
      if (!/^https?:\/\//.test(String(url))) throw new Error('API 網址需以 http:// 或 https:// 開頭');
      this.gateway = new HttpApiGateway(url, token);
      return this.gateway.describe();
    }

    async query(sql, params) {
      if (!this.gateway) this.useDefault(); // 沒有指定：電腦版用內建 MariaDB，線上版用模擬資料庫
      return this.gateway.query(sql, params);
    }
  }

  global.DemoGateway = DemoGateway;
  global.HttpApiGateway = HttpApiGateway;
  global.DatabaseConnection = DatabaseConnection;
})(window);
