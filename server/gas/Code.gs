/**
 * 資料助秘積木工具 —— Google Apps Script 版後端（JDBC 連 MariaDB）
 *
 * 比喻：不想自己架伺服器？就請 Google 當「櫃台服務生」。
 * Apps Script 內建 Jdbc 服務，可以用 MySQL 協定連到 MariaDB。
 *
 * 部署步驟：
 *   1. 到 https://script.google.com 新增專案，貼上本檔案。
 *   2. 「專案設定 → 指令碼屬性」新增：
 *        DB_URL      例：jdbc:mysql://您的主機:3306/shop?useUnicode=true&characterEncoding=UTF-8
 *        DB_USER     資料庫帳號（建議唯讀帳號）
 *        DB_PASSWORD 資料庫密碼
 *        API_TOKEN   通行碼（積木裡要填一樣的值）
 *        READ_ONLY   1 = 只允許 SELECT
 *   3. 「部署 → 新增部署作業 → 網頁應用程式」，執行身分選「我」，存取權選「所有人」。
 *   4. 把網址（.../exec）填入積木「連線 MariaDB 後端 API」。
 *
 * 注意：MariaDB 必須能從網際網路連線，並允許 Google Apps Script 的 IP 範圍。
 */

function doPost(e) {
  const props = PropertiesService.getScriptProperties();
  let body;
  try {
    body = JSON.parse(e.postData.contents || '{}');
  } catch (err) {
    return json_({ ok: false, error: '請求格式錯誤' });
  }
  const token = props.getProperty('API_TOKEN') || '';
  if (token && body.token !== token) return json_({ ok: false, error: '通行碼錯誤' });

  const sql = String(body.sql || '');
  if (props.getProperty('READ_ONLY') !== '0' && !isReadOnlySql_(sql)) {
    return json_({ ok: false, error: '目前為唯讀模式，只允許 SELECT 查詢' });
  }

  let conn;
  try {
    conn = Jdbc.getConnection(props.getProperty('DB_URL'), props.getProperty('DB_USER'), props.getProperty('DB_PASSWORD'));
    const stmt = conn.prepareStatement(sql);
    (body.params || []).forEach(function (p, i) {
      if (typeof p === 'number') stmt.setDouble(i + 1, p);
      else stmt.setString(i + 1, String(p));
    });
    if (stmt.execute()) {
      return json_({ ok: true, rows: resultSetToRows_(stmt.getResultSet()) });
    }
    return json_({ ok: true, rows: [{ 影響筆數: stmt.getUpdateCount() }] });
  } catch (err) {
    return json_({ ok: false, error: String(err.message || err) });
  } finally {
    if (conn) conn.close();
  }
}

function doGet() {
  return ContentService.createTextOutput('資料助秘積木工具 API 運作中');
}

/** 把 JDBC 結果集轉成物件陣列（像把一張表抄成一列一列的卡片） */
function resultSetToRows_(rs) {
  const meta = rs.getMetaData();
  const n = meta.getColumnCount();
  const cols = [];
  for (let i = 1; i <= n; i++) cols.push(meta.getColumnLabel(i));
  const rows = [];
  while (rs.next()) {
    const row = {};
    for (let i = 1; i <= n; i++) {
      const v = rs.getString(i);
      row[cols[i - 1]] = v !== null && /^-?\d+(\.\d+)?$/.test(v) ? Number(v) : v;
    }
    rows.push(row);
  }
  rs.close();
  return rows;
}

function isReadOnlySql_(sql) {
  const s = sql.trim().replace(/;+\s*$/, '');
  return s.indexOf(';') < 0 && /^(SELECT|SHOW|DESCRIBE|DESC|EXPLAIN)\b/i.test(s);
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
