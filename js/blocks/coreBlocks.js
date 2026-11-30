/**
 * 內建積木的調整與「控制」分類
 * - 「輸出」積木改成寫到右側的輸出紀錄（而不是跳出 alert 視窗）
 * - 函式改成非同步（async），這樣函式裡也能使用資料庫、ESP32、等待等積木
 * - 每個迴圈都會插入 ctx.checkpoint()，讓「停止」按鈕隨時有效、畫面不會卡死
 */
(function () {
  'use strict';
  const K = BlockKit, G = K.G, O = K.Order, CAT = '控制', C = '#f97316';

  // 迴圈檢查點：避免無窮迴圈把網頁卡住
  G.INFINITE_LOOP_TRAP = 'await ctx.checkpoint();\n';

  // 「輸出」積木 → 輸出紀錄
  G.forBlock['text_print'] = (b) => `ctx.print(${K.val(b, 'TEXT')});\n`;

  // 「詢問」積木 → 保留 prompt，但數字模式自動轉數字（沿用預設）

  // 函式呼叫加上 await
  const origCallReturn = G.forBlock['procedures_callreturn'];
  G.forBlock['procedures_callreturn'] = function (b, gen) {
    const [code] = origCallReturn.call(this, b, gen);
    return [`(await ${code})`, O.ATOMIC];
  };
  const origCallNoReturn = G.forBlock['procedures_callnoreturn'];
  G.forBlock['procedures_callnoreturn'] = function (b, gen) {
    return 'await ' + origCallNoReturn.call(this, b, gen);
  };

  /** 把產生的 function 定義改成 async function（在 app.js 產生程式碼後呼叫） */
  K.asyncifyFunctions = (code) => code.replace(/^function /gm, 'async function ');

  K.define(CAT, 'ctrl_wait', {
    message0: '等待 %1 秒',
    args0: [{ type: 'input_value', name: 'SEC', check: 'Number' }],
    previousStatement: null, nextStatement: null, colour: C,
  }, (b) => `await ctx.wait(${K.val(b, 'SEC', '1')});\n`, { SEC: { num: 1 } });

  K.define(CAT, 'ctrl_forever', {
    message0: '重複執行 %1 %2',
    args0: [{ type: 'input_dummy' }, { type: 'input_statement', name: 'DO' }],
    previousStatement: null, colour: C, tooltip: '一直重複，直到按下「停止」',
  }, (b) => `while (true) {\n  await ctx.checkpoint();\n  await ctx.wait(0.016);\n${G.statementToCode(b, 'DO')}}\n`);

  K.define(CAT, 'ctrl_print', {
    message0: '輸出 %1',
    args0: [{ type: 'input_value', name: 'V' }],
    previousStatement: null, nextStatement: null, colour: C,
  }, (b) => `ctx.print(${K.val(b, 'V')});\n`, { V: { text: '哈囉，資料助秘！' } });

  K.define(CAT, 'ctrl_stop', {
    message0: '停止程式',
    previousStatement: null, colour: C,
  }, () => 'throw { isStop: true };\n');

  K.define(CAT, 'ctrl_now', {
    message0: '目前 %1',
    args0: [{ type: 'field_dropdown', name: 'P', options: [['日期 (yyyy-mm-dd)', 'date'], ['時間 (hh:mm:ss)', 'time'], ['毫秒計時', 'ms']] }],
    output: null, colour: C,
  }, (b) => {
    const p = b.getFieldValue('P');
    if (p === 'date') return ["new Date().toLocaleDateString('sv-SE')", O.FUNCTION_CALL];
    if (p === 'time') return ["new Date().toLocaleTimeString('zh-TW', { hour12: false })", O.FUNCTION_CALL];
    return ['Math.round(performance.now())', O.FUNCTION_CALL];
  });
})();
