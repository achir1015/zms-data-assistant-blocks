/**
 * 「資料庫」分類積木：選擇連線方式（模擬 / 後端 API），執行 SQL
 */
(function () {
  'use strict';
  const K = BlockKit, O = K.Order, CAT = '資料庫', C = '#8b5cf6';

  K.define(CAT, 'db_use_demo', {
    message0: '使用模擬資料庫（練習用，內建 customers、sales 表）',
    previousStatement: null, nextStatement: null, colour: C,
  }, () => 'ctx.print(ctx.db.useDemo());\n');

  K.define(CAT, 'db_use_local', {
    message0: '使用本機積木資料庫（電腦版內建 MariaDB）',
    previousStatement: null, nextStatement: null, colour: C,
    tooltip: '電腦版才有；線上版會自動改用模擬資料庫。資料表：customers、sales、products、invoice_book',
  }, () => 'ctx.print(ctx.db.useLocal());\n');

  K.define(CAT, 'db_use_conn', {
    message0: '使用資料庫連線 %1',
    args0: [{ type: 'input_value', name: 'NAME', check: 'String' }],
    previousStatement: null, nextStatement: null, colour: C,
    tooltip: '由系統管理員在「帳號選單 → 外部資料庫連線」設定，例如資料助秘進銷存、會計、人事差勤的 MariaDB（帳號密碼不會出現在積木裡）',
  }, (b) => `ctx.print(ctx.db.useConn(${K.val(b, 'NAME')}));\n`, { NAME: { text: '進銷存' } });

  K.define(CAT, 'db_tables', {
    message0: '目前資料庫有哪些資料表',
    output: 'DataTable', colour: C,
  }, () => ['(await ctx.db.tables())', O.ATOMIC]);

  K.define(CAT, 'db_use_api', {
    message0: '連線 MariaDB 後端 API 網址 %1 通行碼 %2',
    args0: [{ type: 'input_value', name: 'URL', check: 'String' }, { type: 'input_value', name: 'TOKEN', check: 'String' }],
    previousStatement: null, nextStatement: null, colour: C,
    tooltip: '後端範例在 GitHub 專案的 server/ 資料夾（Node.js 或 Google Apps Script）',
  }, (b) => `ctx.print(ctx.db.useApi(${K.val(b, 'URL')}, ${K.val(b, 'TOKEN')}));\n`,
  { URL: { text: 'https://您的網域/api/query' }, TOKEN: { text: '' } });

  K.define(CAT, 'db_query', {
    message0: 'SQL 查詢 %1 參數 %2',
    args0: [{ type: 'input_value', name: 'SQL', check: 'String' }, { type: 'input_value', name: 'P', check: 'Array' }],
    output: 'DataTable', colour: C, tooltip: 'SQL 中用 ? 代表參數，參數放在清單裡，可防止 SQL 注入',
  }, (b) => [`(await ctx.db.query(${K.val(b, 'SQL')}, ${K.val(b, 'P', '[]')}))`, O.ATOMIC],
  { SQL: { text: 'SELECT * FROM sales WHERE price > ?' }, P: { block: { type: 'lists_create_with', extraState: { itemCount: 1 }, inputs: { ADD0: { shadow: { type: 'math_number', fields: { NUM: 50 } } } } } } });

  K.define(CAT, 'db_exec', {
    message0: '執行 SQL 指令 %1 參數 %2',
    args0: [{ type: 'input_value', name: 'SQL', check: 'String' }, { type: 'input_value', name: 'P', check: 'Array' }],
    previousStatement: null, nextStatement: null, colour: C, tooltip: '用於 INSERT / UPDATE / DELETE',
  }, (b) => `await ctx.db.query(${K.val(b, 'SQL')}, ${K.val(b, 'P', '[]')});\n`,
  { SQL: { text: "INSERT INTO customers VALUES (?, ?, '', '台南')" }, P: { block: { type: 'lists_create_with', extraState: { itemCount: 2 }, inputs: { ADD0: { shadow: { type: 'math_number', fields: { NUM: 4 } } }, ADD1: { shadow: { type: 'text', fields: { TEXT: '府城茶行' } } } } } } });
})();
