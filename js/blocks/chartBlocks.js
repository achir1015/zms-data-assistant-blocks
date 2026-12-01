/**
 * 「圖表」分類積木：把資料表畫成長條圖、折線圖、環圈圖，顯示在「結果預覽」。
 */
(function () {
  'use strict';
  const K = BlockKit, CAT = '圖表', C = '#14b8a6';
  const TYPE = { type: 'field_dropdown', name: 'TYPE', options: [['長條圖', 'bar'], ['折線圖', 'line'], ['環圈圖', 'donut']] };

  K.define(CAT, 'chart_table', {
    message0: '畫 %1 標題 %2 資料表 %3 類別欄位 %4 數值欄位 %5',
    args0: [TYPE,
      { type: 'input_value', name: 'TITLE', check: 'String' },
      { type: 'input_value', name: 'T' },
      { type: 'input_value', name: 'X', check: 'String' },
      { type: 'input_value', name: 'Y', check: 'String' }],
    previousStatement: null, nextStatement: null, colour: C,
    tooltip: '數值欄位可以放好幾個，用逗號分開，例如「金額,數量」就會畫兩條線（或兩組長條）',
  }, (b) => `ctx.chart(ctx.Chart.fromTable('${b.getFieldValue('TYPE')}', ${K.val(b, 'TITLE')}, ctx.table(${K.val(b, 'T', 'null')}), ${K.val(b, 'X')}, ${K.val(b, 'Y')}));\n`,
  { TITLE: { text: '各類別金額' }, X: { text: '類別' }, Y: { text: '金額' } });

  K.define(CAT, 'chart_lists', {
    message0: '畫 %1 標題 %2 名稱清單 %3 數值清單 %4',
    args0: [TYPE,
      { type: 'input_value', name: 'TITLE', check: 'String' },
      { type: 'input_value', name: 'L' },
      { type: 'input_value', name: 'V' }],
    previousStatement: null, nextStatement: null, colour: C,
    tooltip: '名稱與數值可以放清單，也可以直接打文字，用逗號分開',
  }, (b) => `ctx.chart(ctx.Chart.fromLists('${b.getFieldValue('TYPE')}', ${K.val(b, 'TITLE')}, ${K.val(b, 'L', '[]')}, ${K.val(b, 'V', '[]')}));\n`,
  { TITLE: { text: '本週來客數' }, L: { text: '一,二,三,四,五' }, V: { text: '32,45,28,51,60' } });

  K.define(CAT, 'preview_title', {
    message0: '結果預覽 顯示大字 %1',
    args0: [{ type: 'input_value', name: 'V' }],
    previousStatement: null, nextStatement: null, colour: C,
    tooltip: '在結果預覽放一張「大字卡」，適合顯示總計、結論；全螢幕時字會更大',
  }, (b) => `ctx.bigText(${K.val(b, 'V')});\n`, { V: { text: '本月營業額 12,345 元' } });
})();
