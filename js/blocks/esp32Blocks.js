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

  // ===== 常用模組（積木清單參考 Scratch 3 OneGPIO 擴充的概念；指令由本專案韌體 firmware/esp32s3 處理）=====
  const P = (name) => ({ type: 'input_value', name, check: 'Number' });
  const pin = (n) => ({ num: n });

  K.define(CAT, 'serial_rgb', {
    message0: '板載彩色燈 紅 %1 綠 %2 藍 %3',
    args0: [P('R'), P('G'), P('B')],
    inputsInline: true, previousStatement: null, nextStatement: null, colour: C,
    tooltip: 'Goouuu ESP32-S3 N16R8、DevKitC 板上的 WS2812 彩色燈（GPIO48），每個顏色 0～255',
  }, (b) => `await ctx.serial.ask('RGB:' + Math.round(${K.val(b, 'R', '0')}) + ':' + Math.round(${K.val(b, 'G', '0')}) + ':' + Math.round(${K.val(b, 'B', '0')}), 1);\n`,
  { R: { num: 0 }, G: { num: 40 }, B: { num: 80 } });

  K.define(CAT, 'serial_dread', {
    message0: '讀取數位腳位 %1（按鈕按下＝0）',
    args0: [P('PIN')],
    output: 'Number', colour: C,
    tooltip: '按鈕、人體感應（PIR）、紅外線避障、觸碰開關。內建上拉電阻：按鈕一腳接腳位、一腳接 GND。BOOT 鍵是 GPIO0',
  }, (b) => [`Number(await ctx.serial.ask('DREAD:' + ${K.val(b, 'PIN', '0')}, 2))`, O.FUNCTION_CALL], { PIN: pin(0) });

  K.define(CAT, 'serial_pwm', {
    message0: '腳位 %1 類比輸出（PWM） %2 %%',
    args0: [P('PIN'), P('PCT')],
    inputsInline: true, previousStatement: null, nextStatement: null, colour: C,
    tooltip: '0～100%，例如 LED 呼吸燈、調整馬達速度',
  }, (b) => `await ctx.serial.ask('PWM:' + ${K.val(b, 'PIN', '2')} + ':' + Math.round(${K.val(b, 'PCT', '50')}), 1);\n`, { PIN: pin(10), PCT: { num: 50 } });

  K.define(CAT, 'serial_tone', {
    message0: '蜂鳴器腳位 %1 播放音調 %2 赫茲 %3 毫秒',
    args0: [P('PIN'), P('FREQ'), P('MS')],
    inputsInline: true, previousStatement: null, nextStatement: null, colour: C,
    tooltip: '無源蜂鳴器。Do＝262、Re＝294、Mi＝330、Fa＝349、Sol＝392、La＝440、Si＝494；頻率 0＝停止',
  }, (b) => `await ctx.serial.ask('TONE:' + ${K.val(b, 'PIN', '4')} + ':' + Math.round(${K.val(b, 'FREQ', '440')}) + ':' + Math.round(${K.val(b, 'MS', '300')}), 1);\n`,
  { PIN: pin(4), FREQ: { num: 440 }, MS: { num: 300 } });

  K.define(CAT, 'serial_servo', {
    message0: '伺服馬達腳位 %1 轉到 %2 度',
    args0: [P('PIN'), P('ANGLE')],
    inputsInline: true, previousStatement: null, nextStatement: null, colour: C,
    tooltip: 'SG90／MG90S 伺服馬達，0～180 度（橘線接腳位、紅線 5V、咖啡線 GND）',
  }, (b) => `await ctx.serial.ask('SERVO:' + ${K.val(b, 'PIN', '5')} + ':' + Math.round(${K.val(b, 'ANGLE', '90')}), 1);\n`, { PIN: pin(5), ANGLE: { num: 90 } });

  K.define(CAT, 'serial_sonar', {
    message0: '超音波距離（公分） Trig 腳位 %1 Echo 腳位 %2',
    args0: [P('TRIG'), P('ECHO')],
    inputsInline: true, output: 'Number', colour: C,
    tooltip: 'HC-SR04 超音波感測器；量不到時是 -1（Echo 是 5V 輸出，建議用分壓電阻或 3.3V 版本）',
  }, (b) => [`Number(await ctx.serial.ask('SONAR:' + ${K.val(b, 'TRIG', '6')} + ':' + ${K.val(b, 'ECHO', '7')}, 2))`, O.FUNCTION_CALL],
  { TRIG: pin(6), ECHO: pin(7) });

  K.define(CAT, 'serial_dht', {
    message0: '%1 腳位 %2 的 %3',
    args0: [{ type: 'field_dropdown', name: 'TYPE', options: [['DHT11', '11'], ['DHT22', '22']] }, P('PIN'),
      { type: 'field_dropdown', name: 'WHAT', options: [['溫度（°C）', '0'], ['濕度（%）', '1']] }],
    inputsInline: true, output: 'Number', colour: C,
    tooltip: 'DHT11／DHT22 溫濕度感測器；兩次讀取最好間隔 2 秒',
  }, (b) => [`(await ctx.serial.dht(${K.val(b, 'PIN', '2')}, ${b.getFieldValue('TYPE')}))[${b.getFieldValue('WHAT')}]`, O.MEMBER],
  { PIN: pin(2) });

  K.define(CAT, 'oled_clear', {
    message0: 'OLED 清除畫面',
    previousStatement: null, nextStatement: null, colour: C,
    tooltip: '0.96 吋 OLED（SSD1306 128×64，Goouuu 擴充板 SDA=GPIO42、SCL=GPIO41）。沒接板子也會在結果預覽顯示',
  }, () => 'await ctx.oled.clear();\n');

  K.define(CAT, 'oled_text', {
    message0: 'OLED 第 %1 行顯示 %2',
    args0: [P('ROW'), { type: 'input_value', name: 'TEXT' }],
    inputsInline: true, previousStatement: null, nextStatement: null, colour: C,
    tooltip: '共 4 行（1～4）。舞台模式可以顯示中文；裝置模式（MicroPython）只能顯示英文、數字',
  }, (b) => `await ctx.oled.text(${K.val(b, 'ROW', '1')}, ${K.val(b, 'TEXT')});\n`, { ROW: { num: 1 }, TEXT: { text: '哈囉 ESP32-S3' } });

  K.define(CAT, 'serial_disconnect', {
    message0: '中斷 ESP32 連線',
    previousStatement: null, nextStatement: null, colour: C,
  }, () => 'ctx.print(await ctx.serial.disconnect());\n');
})();
