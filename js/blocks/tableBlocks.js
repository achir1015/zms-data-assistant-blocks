/**
 * 「資料表」分類積木：建立、篩選、排序、統計、顯示、下載
 */
(function () {
  'use strict';
  const K = BlockKit, O = K.Order, CAT = '資料表', C = '#0ea5e9';

  const OPS = [['等於', '='], ['不等於', '!='], ['大於', '>'], ['大於等於', '>='], ['小於', '<'], ['小於等於', '<='], ['包含', 'CONTAINS']];

  K.define(CAT, 'table_from_csv', {
    message0: '由 CSV 建立資料表 %1',
    args0: [{ type: 'field_multilinetext', name: 'CSV', text: '品名,類別,金額\n咖啡,飲料,120\n蛋糕,點心,90\n紅茶,飲料,60' }],
    output: 'DataTable', colour: C, tooltip: '第一行是欄位名稱，後面每一行是一筆資料',
  }, (b) => [`ctx.DataTable.fromCSV(${JSON.stringify(String(b.getFieldValue('CSV')))})`, O.FUNCTION_CALL]);

  K.define(CAT, 'table_empty', {
    message0: '空白資料表 欄位 %1',
    args0: [{ type: 'input_value', name: 'COLS', check: 'String' }],
    output: 'DataTable', colour: C, tooltip: '欄位以逗號分隔',
  }, (b) => [`ctx.DataTable.fromCSV(${K.val(b, 'COLS')})`, O.FUNCTION_CALL], { COLS: { text: '品名,金額' } });

  K.define(CAT, 'table_imported', {
    message0: '匯入的 CSV 檔 %1',
    args0: [{ type: 'input_value', name: 'NAME', check: 'String' }],
    output: 'DataTable', colour: C, tooltip: '先用右側「資料表」頁籤的「匯入 CSV」按鈕載入檔案，再填入檔名',
  }, (b) => [`ctx.imported(${K.val(b, 'NAME')})`, O.FUNCTION_CALL], { NAME: { text: '範例.csv' } });

  K.define(CAT, 'table_add_row', {
    message0: '在資料表 %1 加入一列 %2',
    args0: [
      { type: 'field_variable', name: 'VAR', variable: '表' },
      { type: 'input_value', name: 'ROW', check: 'String' },
    ],
    previousStatement: null, nextStatement: null, colour: C,
    tooltip: '格式：欄位=值, 欄位=值，例如 品名=咖啡, 金額=120',
  }, (b) => {
    const v = K.varName(b);
    return `${v} = ctx.table(${v}).addRow(ctx.parseRow(${K.val(b, 'ROW')}));\n`;
  }, { ROW: { text: '品名=奶茶, 類別=飲料, 金額=70' } });

  K.define(CAT, 'table_filter', {
    message0: '%1 篩選 欄位 %2 %3 %4',
    args0: [
      { type: 'input_value', name: 'T', check: 'DataTable' },
      { type: 'input_value', name: 'COL', check: 'String' },
      { type: 'field_dropdown', name: 'OP', options: OPS },
      { type: 'input_value', name: 'V' },
    ],
    inputsInline: true, output: 'DataTable', colour: C, tooltip: '只留下符合條件的資料列',
  }, (b) => [`ctx.table(${K.val(b, 'T', 'null')}).filter(${K.val(b, 'COL')}, ${K.str(b, 'OP')}, ${K.val(b, 'V')})`, O.FUNCTION_CALL],
  { COL: { text: '類別' }, V: { text: '飲料' } });

  K.define(CAT, 'table_sort', {
    message0: '%1 依欄位 %2 %3 排序',
    args0: [
      { type: 'input_value', name: 'T', check: 'DataTable' },
      { type: 'input_value', name: 'COL', check: 'String' },
      { type: 'field_dropdown', name: 'DIR', options: [['由小到大', 'ASC'], ['由大到小', 'DESC']] },
    ],
    inputsInline: true, output: 'DataTable', colour: C,
  }, (b) => [`ctx.table(${K.val(b, 'T', 'null')}).sort(${K.val(b, 'COL')}, ${K.str(b, 'DIR')})`, O.FUNCTION_CALL], { COL: { text: '金額' } });

  K.define(CAT, 'table_pick', {
    message0: '%1 只保留欄位 %2',
    args0: [{ type: 'input_value', name: 'T', check: 'DataTable' }, { type: 'input_value', name: 'COLS', check: 'String' }],
    inputsInline: true, output: 'DataTable', colour: C,
  }, (b) => [`ctx.table(${K.val(b, 'T', 'null')}).pick(${K.val(b, 'COLS')})`, O.FUNCTION_CALL], { COLS: { text: '品名,金額' } });

  K.define(CAT, 'table_head', {
    message0: '%1 的前 %2 列',
    args0: [{ type: 'input_value', name: 'T', check: 'DataTable' }, { type: 'input_value', name: 'N', check: 'Number' }],
    inputsInline: true, output: 'DataTable', colour: C,
  }, (b) => [`ctx.table(${K.val(b, 'T', 'null')}).head(${K.val(b, 'N', '5')})`, O.FUNCTION_CALL], { N: { num: 5 } });

  K.define(CAT, 'table_group_sum', {
    message0: '%1 依 %2 分組，加總 %3',
    args0: [
      { type: 'input_value', name: 'T', check: 'DataTable' },
      { type: 'input_value', name: 'G', check: 'String' },
      { type: 'input_value', name: 'S', check: 'String' },
    ],
    inputsInline: true, output: 'DataTable', colour: C, tooltip: '類似試算表的樞紐分析',
  }, (b) => [`ctx.table(${K.val(b, 'T', 'null')}).groupSum(${K.val(b, 'G')}, ${K.val(b, 'S')})`, O.FUNCTION_CALL],
  { G: { text: '類別' }, S: { text: '金額' } });

  K.define(CAT, 'table_aggregate', {
    message0: '%1 欄位 %2 的 %3',
    args0: [
      { type: 'input_value', name: 'T', check: 'DataTable' },
      { type: 'input_value', name: 'COL', check: 'String' },
      { type: 'field_dropdown', name: 'FN', options: [['總和', 'SUM'], ['平均', 'AVG'], ['最大', 'MAX'], ['最小', 'MIN'], ['筆數', 'COUNT']] },
    ],
    inputsInline: true, output: 'Number', colour: C,
  }, (b) => [`ctx.table(${K.val(b, 'T', 'null')}).aggregate(${K.val(b, 'COL')}, ${K.str(b, 'FN')})`, O.FUNCTION_CALL], { COL: { text: '金額' } });

  K.define(CAT, 'table_count', {
    message0: '%1 的列數',
    args0: [{ type: 'input_value', name: 'T', check: 'DataTable' }],
    output: 'Number', colour: C,
  }, (b) => [`ctx.table(${K.val(b, 'T', 'null')}).count`, O.MEMBER]);

  K.define(CAT, 'table_cell', {
    message0: '%1 第 %2 列 的 %3',
    args0: [
      { type: 'input_value', name: 'T', check: 'DataTable' },
      { type: 'input_value', name: 'R', check: 'Number' },
      { type: 'input_value', name: 'COL', check: 'String' },
    ],
    inputsInline: true, output: null, colour: C,
  }, (b) => [`ctx.table(${K.val(b, 'T', 'null')}).cell(${K.val(b, 'R', '1')}, ${K.val(b, 'COL')})`, O.FUNCTION_CALL],
  { R: { num: 1 }, COL: { text: '品名' } });

  K.define(CAT, 'table_column_list', {
    message0: '%1 的欄位 %2 全部值（清單）',
    args0: [{ type: 'input_value', name: 'T', check: 'DataTable' }, { type: 'input_value', name: 'COL', check: 'String' }],
    inputsInline: true, output: 'Array', colour: C,
  }, (b) => [`ctx.table(${K.val(b, 'T', 'null')}).columnValues(${K.val(b, 'COL')})`, O.FUNCTION_CALL], { COL: { text: '品名' } });

  K.define(CAT, 'table_for_each', {
    message0: '對 %1 的每一列 %2 %3 執行 %4',
    args0: [
      { type: 'input_value', name: 'T', check: 'DataTable' },
      { type: 'field_variable', name: 'VAR', variable: '列' },
      { type: 'input_dummy' },
      { type: 'input_statement', name: 'DO' },
    ],
    previousStatement: null, nextStatement: null, colour: C, tooltip: '逐列處理，像試算表一列一列往下看',
  }, (b) => {
    const v = K.varName(b);
    const body = K.G.statementToCode(b, 'DO');
    return `for (${v} of ctx.table(${K.val(b, 'T', 'null')}).rows) {\n  await ctx.checkpoint();\n${body}}\n`;
  });

  K.define(CAT, 'table_row_get', {
    message0: '資料列 %1 的欄位 %2',
    args0: [{ type: 'field_variable', name: 'VAR', variable: '列' }, { type: 'input_value', name: 'COL', check: 'String' }],
    inputsInline: true, output: null, colour: C,
  }, (b) => [`(${K.varName(b)} || {})[${K.val(b, 'COL')}]`, O.MEMBER], { COL: { text: '品名' } });

  K.define(CAT, 'table_show', {
    message0: '顯示資料表 %1',
    args0: [{ type: 'input_value', name: 'T' }],
    previousStatement: null, nextStatement: null, colour: C,
  }, (b) => `ctx.show(${K.val(b, 'T', 'null')});\n`);

  K.define(CAT, 'table_to_csv', {
    message0: '%1 轉成 CSV 文字',
    args0: [{ type: 'input_value', name: 'T', check: 'DataTable' }],
    output: 'String', colour: C,
  }, (b) => [`ctx.table(${K.val(b, 'T', 'null')}).toCSV()`, O.FUNCTION_CALL]);

  K.define(CAT, 'table_download', {
    message0: '下載 %1 為 CSV 檔，檔名 %2',
    args0: [{ type: 'input_value', name: 'T', check: 'DataTable' }, { type: 'input_value', name: 'NAME', check: 'String' }],
    inputsInline: true, previousStatement: null, nextStatement: null, colour: C,
  }, (b) => `await ctx.download(ctx.table(${K.val(b, 'T', 'null')}).toCSV(), ${K.val(b, 'NAME')});\n`, { NAME: { text: '報表.csv' } });
})();
