/**
 * 資料助秘積木工具 —— MariaDB 後端 API 範例（Node.js + Express）
 *
 * 比喻：這支程式是「櫃台服務生」，積木網頁（客人）把 SQL 交給它，
 * 它拿著鑰匙（資料庫帳密，只存在伺服器上）去廚房（MariaDB）取資料，再端回去。
 *
 * 協定（和網頁端 HttpApiGateway 約定好）：
 *   POST /api/query   內容（純文字 JSON）：{ "sql": "...", "params": [...], "token": "..." }
 *   回應：{ "ok": true, "rows": [...] } 或 { "ok": false, "error": "..." }
 *
 * 啟動：
 *   1. npm install
 *   2. 複製 .env.example 為 .env 並修改
 *   3. node --env-file=.env server.js   （Node 20.6 以上）
 */
const express = require('express');
const mariadb = require('mariadb');

const cfg = {
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  token: process.env.API_TOKEN || '',
  origins: (process.env.ALLOW_ORIGIN || '*').split(',').map((s) => s.trim()),
  readOnly: process.env.READ_ONLY !== '0',
  port: Number(process.env.PORT || 3000),
};

// 連線池：像餐廳固定留幾位廚師待命，不用每次重新請人
const pool = mariadb.createPool({
  host: cfg.host, port: cfg.port, user: cfg.user, password: cfg.password, database: cfg.database,
  connectionLimit: 5, charset: 'utf8mb4',
  bigIntAsNumber: true, decimalAsNumber: true, dateStrings: true,
});

const app = express();
app.use(express.text({ type: '*/*', limit: '1mb' }));

// CORS：只允許指定網站呼叫
app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (cfg.origins.includes('*') || cfg.origins.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin || '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

/** 唯讀模式檢查：只允許 SELECT / SHOW / DESCRIBE，且不允許一次多句 */
function isAllowed(sql) {
  if (!cfg.readOnly) return true;
  const s = sql.trim().replace(/;+\s*$/, '');
  if (s.includes(';')) return false;
  return /^(SELECT|SHOW|DESCRIBE|DESC|EXPLAIN)\b/i.test(s);
}

app.post('/api/query', async (req, res) => {
  let body;
  try { body = JSON.parse(req.body || '{}'); } catch (e) { return res.json({ ok: false, error: '請求格式錯誤' }); }
  const { sql = '', params = [], token = '' } = body;
  if (cfg.token && token !== cfg.token) return res.status(401).json({ ok: false, error: '通行碼錯誤' });
  if (!isAllowed(sql)) return res.status(403).json({ ok: false, error: '目前為唯讀模式，只允許 SELECT 查詢' });
  let conn;
  try {
    conn = await pool.getConnection();
    const result = await conn.query(String(sql), Array.isArray(params) ? params : []);
    const rows = Array.isArray(result) ? [...result] : [{ 影響筆數: result.affectedRows, 新增編號: result.insertId }];
    res.json({ ok: true, rows });
  } catch (e) {
    res.json({ ok: false, error: e.sqlMessage || e.message });
  } finally {
    if (conn) conn.release();
  }
});

app.get('/', (req, res) => res.send('資料助秘積木工具 API 運作中'));

app.listen(cfg.port, () => console.log(`API 已啟動：http://localhost:${cfg.port}/api/query（唯讀：${cfg.readOnly}）`));
