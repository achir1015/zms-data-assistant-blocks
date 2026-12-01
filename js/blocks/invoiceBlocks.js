/**
 * 「發票」分類積木：開立、加品項、計算、驗證、存入發票簿
 */
(function () {
  'use strict';
  const K = BlockKit, O = K.Order, CAT = '發票', C = '#f59e0b';

  K.define(CAT, 'invoice_create', {
    message0: '新發票 號碼 %1 日期 %2 買方統編 %3 金額為 %4',
    args0: [
      { type: 'input_value', name: 'NO', check: 'String' },
      { type: 'input_value', name: 'DATE', check: 'String' },
      { type: 'input_value', name: 'UBN', check: 'String' },
      { type: 'field_dropdown', name: 'TAX', options: [['含稅價', 'true'], ['未稅價', 'false']] },
    ],
    output: 'Invoice', colour: C, tooltip: '買方統編可留空白（一般消費者）',
  }, (b) => [`new ctx.Invoice({ number: ${K.val(b, 'NO')}, date: ${K.val(b, 'DATE')}, buyerUBN: ${K.val(b, 'UBN')}, taxIncluded: ${b.getFieldValue('TAX')} })`, O.NEW],
  { NO: { text: 'AB12345678' }, DATE: { text: '2026-11-30' }, UBN: { text: '04595257' } });

  K.define(CAT, 'invoice_add_item', {
    message0: '在發票 %1 加入品項 %2 數量 %3 單價 %4',
    args0: [
      { type: 'field_variable', name: 'VAR', variable: '發票' },
      { type: 'input_value', name: 'NAME', check: 'String' },
      { type: 'input_value', name: 'QTY', check: 'Number' },
      { type: 'input_value', name: 'PRICE', check: 'Number' },
    ],
    inputsInline: true, previousStatement: null, nextStatement: null, colour: C,
  }, (b) => `ctx.invoice(${K.varName(b)}).addItem(${K.val(b, 'NAME')}, ${K.val(b, 'QTY', '1')}, ${K.val(b, 'PRICE', '0')});\n`,
  { NAME: { text: '咖啡豆' }, QTY: { num: 2 }, PRICE: { num: 450 } });

  K.define(CAT, 'invoice_prop', {
    message0: '發票 %1 的 %2',
    args0: [
      { type: 'input_value', name: 'INV', check: 'Invoice' },
      { type: 'field_dropdown', name: 'P', options: [['總計', 'total'], ['未稅金額', 'untaxed'], ['稅額', 'tax'], ['號碼', 'number'], ['日期', 'date'], ['品項數', 'count']] },
    ],
    inputsInline: true, output: null, colour: C,
  }, (b) => {
    const p = b.getFieldValue('P');
    const inv = `ctx.invoice(${K.val(b, 'INV', 'null')})`;
    return [p === 'count' ? `${inv}.items.length` : `${inv}.${p}`, O.MEMBER];
  });

  K.define(CAT, 'invoice_items_table', {
    message0: '發票 %1 的品項明細（資料表）',
    args0: [{ type: 'input_value', name: 'INV', check: 'Invoice' }],
    output: 'DataTable', colour: C,
  }, (b) => [`ctx.DataTable.fromObjects(ctx.invoice(${K.val(b, 'INV', 'null')}).items, '品項明細')`, O.FUNCTION_CALL]);

  K.define(CAT, 'invoice_validate', {
    message0: '檢查發票 %1 的問題',
    args0: [{ type: 'input_value', name: 'INV', check: 'Invoice' }],
    output: 'String', colour: C, tooltip: '沒有問題時回傳「通過」',
  }, (b) => [`(ctx.invoice(${K.val(b, 'INV', 'null')}).validate().join('；') || '通過')`, O.LOGICAL_OR]);

  K.define(CAT, 'invoice_save', {
    message0: '把發票 %1 存入發票簿',
    args0: [{ type: 'input_value', name: 'INV', check: 'Invoice' }],
    previousStatement: null, nextStatement: null, colour: C, tooltip: '線上版存在這台電腦的瀏覽器裡；電腦版存在 MariaDB 的 invoice_book 資料表（SQL 也查得到）',
  }, (b) => `ctx.print('發票簿現在有 ' + (await ctx.invoiceBook.save(ctx.invoice(${K.val(b, 'INV', 'null')}))) + ' 張發票');\n`);

  K.define(CAT, 'invoice_show', {
    message0: '預覽發票 %1',
    args0: [{ type: 'input_value', name: 'INV', check: 'Invoice' }],
    previousStatement: null, nextStatement: null, colour: C,
    tooltip: '在「結果預覽」顯示這張發票的樣子（電子發票證明聯的版面，練習用）',
  }, (b) => `ctx.showInvoice(ctx.invoice(${K.val(b, 'INV', 'null')}));\n`);

  K.define(CAT, 'invoice_seller', {
    message0: '設定賣方 名稱 %1 統編 %2',
    args0: [{ type: 'input_value', name: 'NAME', check: 'String' }, { type: 'input_value', name: 'UBN', check: 'String' }],
    inputsInline: true, previousStatement: null, nextStatement: null, colour: C,
    tooltip: '發票預覽上方的賣方名稱與統一編號（電腦版預設用「公司設定」的資料）',
  }, (b) => `ctx.setSeller(${K.val(b, 'NAME')}, ${K.val(b, 'UBN')});\n`, { NAME: { text: '資料助秘商店' }, UBN: { text: '04595257' } });

  K.define(CAT, 'invoice_book_table', {
    message0: '發票簿（資料表）',
    output: 'DataTable', colour: C,
  }, () => ['(await ctx.invoiceBook.toTable())', O.ATOMIC]);

  K.define(CAT, 'invoice_book_clear', {
    message0: '清空發票簿',
    previousStatement: null, nextStatement: null, colour: C,
  }, () => 'await ctx.invoiceBook.clear();\n');

  K.define(CAT, 'ubn_check', {
    message0: '統一編號 %1 合法？',
    args0: [{ type: 'input_value', name: 'UBN', check: 'String' }],
    output: 'Boolean', colour: C,
  }, (b) => [`ctx.TaxRules.isValidUBN(${K.val(b, 'UBN')})`, O.FUNCTION_CALL], { UBN: { text: '04595257' } });

  K.define(CAT, 'invoice_no_check', {
    message0: '發票號碼 %1 格式正確？',
    args0: [{ type: 'input_value', name: 'NO', check: 'String' }],
    output: 'Boolean', colour: C,
  }, (b) => [`ctx.TaxRules.isValidInvoiceNumber(${K.val(b, 'NO')})`, O.FUNCTION_CALL], { NO: { text: 'AB12345678' } });
})();
