/**
 * 「ESP32-S3」分類積木（Web Serial 一行一指令協定，韌體範例在 firmware/esp32s3）
 * 指令約定：
 *   PING          → PONG
 *   LED:1 / LED:0 → OK
 *   PIN:腳位:1/0  → OK
 *   ADC:腳位      → 數值（0~4095）
 */
(function () {
  'use strict';
  const K = BlockKit, O = K.Order, CAT = 'ESP32-S3', C = '#ef4444';

  K.define(CAT, 'serial_connect', {
    message0: '連接 ESP32-S3 鮑率 %1',
    args0: [{ type: 'field_dropdown', name: 'BAUD', options: [['115200', '115200'], ['9600', '9600'], ['57600', '57600'], ['921600', '921600']] }],
    previousStatement: null, nextStatement: null, colour: C, tooltip: '會跳出選擇 USB 裝置視窗；也可以先按上方「連接 ESP32」按鈕',
  }, (b) => `ctx.print(await ctx.serial.connect(${b.getFieldValue('BAUD')}));\n`);

  K.define(CAT, 'serial_send', {
    message0: '傳送給 ESP32 %1',
    args0: [{ type: 'input_value', name: 'TEXT' }],
    previousStatement: null, nextStatement: null, colour: C,
  }, (b) => `await ctx.serial.writeLine(${K.val(b, 'TEXT')});\n`, { TEXT: { text: 'PING' } });

  K.define(CAT, 'serial_read', {
    message0: '從 ESP32 讀一行（最多等 %1 秒）',
    args0: [{ type: 'input_value', name: 'SEC', check: 'Number' }],
    output: 'String', colour: C,
  }, (b) => [`(await ctx.serial.readLine(${K.val(b, 'SEC', '2')}))`, O.ATOMIC], { SEC: { num: 2 } });

  K.define(CAT, 'serial_ask', {
    message0: '問 ESP32 %1 並等回覆 %2 秒',
    args0: [{ type: 'input_value', name: 'TEXT' }, { type: 'input_value', name: 'SEC', check: 'Number' }],
    inputsInline: true, output: 'String', colour: C,
  }, (b) => [`(await ctx.serial.ask(${K.val(b, 'TEXT')}, ${K.val(b, 'SEC', '2')}))`, O.ATOMIC], { TEXT: { text: 'PING' }, SEC: { num: 2 } });

  K.define(CAT, 'serial_led', {
    message0: 'ESP32 板載 LED %1',
    args0: [{ type: 'field_dropdown', name: 'V', options: [['開', '1'], ['關', '0']] }],
    previousStatement: null, nextStatement: null, colour: C,
  }, (b) => `await ctx.serial.ask('LED:${b.getFieldValue('V')}', 1);\n`);

  K.define(CAT, 'serial_pin', {
    message0: 'ESP32 腳位 %1 設為 %2',
    args0: [{ type: 'input_value', name: 'PIN', check: 'Number' }, { type: 'field_dropdown', name: 'V', options: [['高電位', '1'], ['低電位', '0']] }],
    inputsInline: true, previousStatement: null, nextStatement: null, colour: C,
  }, (b) => `await ctx.serial.ask('PIN:' + ${K.val(b, 'PIN', '2')} + ':${b.getFieldValue('V')}', 1);\n`, { PIN: { num: 2 } });

  K.define(CAT, 'serial_adc', {
    message0: '讀取 ESP32 類比腳位 %1 的數值',
    args0: [{ type: 'input_value', name: 'PIN', check: 'Number' }],
    output: 'Number', colour: C,
  }, (b) => [`Number(await ctx.serial.ask('ADC:' + ${K.val(b, 'PIN', '1')}, 2))`, O.FUNCTION_CALL], { PIN: { num: 1 } });

  K.define(CAT, 'serial_disconnect', {
    message0: '中斷 ESP32 連線',
    previousStatement: null, nextStatement: null, colour: C,
  }, () => 'ctx.print(await ctx.serial.disconnect());\n');
})();
