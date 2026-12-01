/**
 * 「樹莓派」分類積木：GPIO（LED、按鈕、PWM、伺服馬達、超音波、CPU 溫度）與 BrickPi 樂高馬達／感測器
 * 舞台模式：透過區網送指令給樹莓派上的 dab_pi_server.py；
 * 裝置模式（開發板選 Raspberry Pi）：翻成在樹莓派直接執行的 Python（gpiozero／brickpi3）。
 * 積木清單參考 BrickPi Scratch 的概念（樂高馬達 A～D、感測器 1～4），程式為本專案自行撰寫。
 */
(function () {
  'use strict';
  const K = BlockKit, O = K.Order, CAT = '樹莓派', C = '#c51a4a';     // 樹莓派紅
  const N = (name) => ({ type: 'input_value', name, check: 'Number' });
  const ask = (expr) => `await ctx.pi.ask(${expr}, 4)`;

  K.define(CAT, 'pi_connect', {
    message0: '連線樹莓派 IP %1',
    args0: [{ type: 'input_value', name: 'IP', check: 'String' }],
    previousStatement: null, nextStatement: null, colour: C,
    tooltip: '先在樹莓派執行 firmware/raspberrypi/dab_pi_server.py；IP 用 hostname -I 查（電腦版才能連）',
  }, (b) => `ctx.print(await ctx.pi.connect(${K.val(b, 'IP')}));\n`, { IP: { text: '192.168.1.50' } });

  K.define(CAT, 'pi_pin', {
    message0: '樹莓派 GPIO %1 設為 %2',
    args0: [N('PIN'), { type: 'field_dropdown', name: 'V', options: [['開（高電位）', '1'], ['關（低電位）', '0']] }],
    inputsInline: true, previousStatement: null, nextStatement: null, colour: C,
    tooltip: '用 BCM 編號，例如 LED 接 GPIO17（實體第 11 腳）',
  }, (b) => `${ask(`'PIN:' + ${K.val(b, 'PIN', '17')} + ':${b.getFieldValue('V')}'`)};\n`, { PIN: { num: 17 } });

  K.define(CAT, 'pi_dread', {
    message0: '樹莓派 GPIO %1 的值（按鈕按下＝0）',
    args0: [N('PIN')], output: 'Number', colour: C,
    tooltip: '內建上拉電阻：按鈕一腳接 GPIO、一腳接 GND',
  }, (b) => [`Number(${ask(`'DREAD:' + ${K.val(b, 'PIN', '27')}`)})`, O.FUNCTION_CALL], { PIN: { num: 27 } });

  K.define(CAT, 'pi_pwm', {
    message0: '樹莓派 GPIO %1 PWM 輸出 %2 %%',
    args0: [N('PIN'), N('PCT')], inputsInline: true, previousStatement: null, nextStatement: null, colour: C,
  }, (b) => `${ask(`'PWM:' + ${K.val(b, 'PIN', '18')} + ':' + ${K.val(b, 'PCT', '50')}`)};\n`, { PIN: { num: 18 }, PCT: { num: 50 } });

  K.define(CAT, 'pi_servo', {
    message0: '樹莓派 伺服馬達 GPIO %1 轉到 %2 度',
    args0: [N('PIN'), N('ANGLE')], inputsInline: true, previousStatement: null, nextStatement: null, colour: C,
  }, (b) => `${ask(`'SERVO:' + ${K.val(b, 'PIN', '12')} + ':' + ${K.val(b, 'ANGLE', '90')}`)};\n`, { PIN: { num: 12 }, ANGLE: { num: 90 } });

  K.define(CAT, 'pi_sonar', {
    message0: '樹莓派 超音波距離（公分） Trig %1 Echo %2',
    args0: [N('TRIG'), N('ECHO')], inputsInline: true, output: 'Number', colour: C,
    tooltip: 'HC-SR04 的 Echo 是 5V，一定要用電阻分壓成 3.3V 再接樹莓派',
  }, (b) => [`Number(${ask(`'SONAR:' + ${K.val(b, 'TRIG', '23')} + ':' + ${K.val(b, 'ECHO', '24')}`)})`, O.FUNCTION_CALL], { TRIG: { num: 23 }, ECHO: { num: 24 } });

  K.define(CAT, 'pi_temp', {
    message0: '樹莓派 CPU 溫度（°C）',
    output: 'Number', colour: C,
  }, () => [`Number(${ask("'TEMP'")})`, O.FUNCTION_CALL]);

  // ----- BrickPi（樂高 Mindstorms 馬達與感測器）-----
  const PORT_M = { type: 'field_dropdown', name: 'PORT', options: [['A', 'A'], ['B', 'B'], ['C', 'C'], ['D', 'D']] };
  const PORT_S = { type: 'field_dropdown', name: 'PORT', options: [['1', '1'], ['2', '2'], ['3', '3'], ['4', '4']] };

  K.define(CAT, 'brickpi_motor', {
    message0: 'BrickPi 樂高馬達 %1 動力 %2',
    args0: [PORT_M, N('P')], inputsInline: true, previousStatement: null, nextStatement: null, colour: '#e6a100',
    tooltip: '-100～100：正數往前轉、負數往後轉、0 停止',
  }, (b) => `${ask(`'MOTOR:${b.getFieldValue('PORT')}:' + Math.round(${K.val(b, 'P', '50')})`)};\n`, { P: { num: 50 } });

  K.define(CAT, 'brickpi_stop', {
    message0: 'BrickPi 全部馬達停止',
    previousStatement: null, nextStatement: null, colour: '#e6a100',
  }, () => ['A', 'B', 'C', 'D'].map((p) => `${ask(`'MOTOR:${p}:0'`)};\n`).join(''));

  K.define(CAT, 'brickpi_stype', {
    message0: 'BrickPi 感測器埠 %1 設為 %2',
    args0: [PORT_S, { type: 'field_dropdown', name: 'T', options: [['觸碰', 'TOUCH'], ['超音波', 'ULTRASONIC'], ['顏色', 'COLOR'], ['光線', 'LIGHT'], ['不使用', 'NONE']] }],
    inputsInline: true, previousStatement: null, nextStatement: null, colour: '#e6a100',
  }, (b) => `${ask(`'STYPE:${b.getFieldValue('PORT')}:${b.getFieldValue('T')}'`)};\n`);

  K.define(CAT, 'brickpi_sensor', {
    message0: 'BrickPi 感測器埠 %1 的數值',
    args0: [PORT_S], output: null, colour: '#e6a100',
    tooltip: '觸碰：按下＝1；超音波：公分；顏色：1 黑 2 藍 3 綠 4 黃 5 紅 6 白；光線：0～4095',
  }, (b) => [`(v => isNaN(Number(v)) ? v : Number(v))(${ask(`'SENSOR:${b.getFieldValue('PORT')}'`)})`, O.FUNCTION_CALL]);
})();
