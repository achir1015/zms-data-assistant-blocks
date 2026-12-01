/**
 * 裝置模式：把積木翻成 MicroPython 文字程式（像 CodeSkool／Thonny 的做法）
 * 比喻：舞台模式是「在電腦上演戲」；裝置模式是「把劇本寄給開發板，讓板子自己演」。
 * 翻好的程式可以：上傳執行、存成 main.py（開機自動執行）、複製到 Thonny。
 *
 * 只有和硬體相關的積木（ESP32-S3、控制、邏輯、數學、文字、清單、變數、函式）能在板子上跑；
 * 舞台、資料表、資料庫、發票等積木只能在電腦上執行，翻譯時會留下註解提醒。
 */
(function (global) {
  'use strict';
  const PY = python.pythonGenerator;
  const O = python.Order;
  const val = (b, name, d) => PY.valueToCode(b, name, O.NONE) || d;

  /** 開發板設定：板載 LED 的接法 */
  const BOARDS = {
    goouuu: { name: 'Goouuu ESP32-S3 N16R8（WS2812 彩色燈 GPIO48、BOOT 鍵 GPIO0）', neo: 48 },
    esp32s3rgb: { name: 'ESP32-S3-DevKitC-1（WS2812 彩色燈 GPIO48）', neo: 48 },
    esp32s3: { name: 'ESP32-S3 其他板子（LED 接 GPIO2）', led: 2 },
    esp32: { name: 'ESP32（LED 接 GPIO2）', led: 2 },
    pico: { name: 'Raspberry Pi Pico／Pico W（板載 LED）', led: '"LED"' },
    rpi: { name: 'Raspberry Pi 樹莓派（Python＋gpiozero／BrickPi）', rpi: true },
  };

  const MP = { BOARDS, board: localStorage.getItem('dab.board') || 'goouuu' };
  if (!BOARDS[MP.board]) MP.board = 'goouuu';

  /** 加一段共用的小函式到程式最前面（同一個名稱只加一次） */
  const def = (name, code) => { PY.definitions_['dab_' + name] = code; };

  // ------------------------------------------------------------ ESP32-S3 分類
  PY.forBlock['serial_connect'] = () => '# （裝置模式：程式就在板子上跑，不需要「連接」積木）\n';
  PY.forBlock['serial_disconnect'] = () => '';
  PY.forBlock['serial_send'] = (b) => `print(${val(b, 'TEXT', "''")})\n`;
  // 板子自己跑的時候沒有電腦在另一頭回話：「讀一行」「問 ESP32」只印出問題、回傳空字串（不會卡住等待）
  PY.forBlock['serial_read'] = () => ["''", O.ATOMIC];
  PY.forBlock['serial_ask'] = (b) => [`(print(${val(b, 'TEXT', "''")}) or '')`, O.LOGICAL_OR];
  PY.forBlock['serial_led'] = (b) => {
    PY.definitions_['dab_led'] = MP.ledCode();
    return `led_set(${b.getFieldValue('V') === '1' ? 'True' : 'False'})\n`;
  };
  PY.forBlock['serial_pin'] = (b) => `Pin(int(${val(b, 'PIN', '2')}), Pin.OUT).value(${b.getFieldValue('V')})\n`;
  PY.forBlock['serial_adc'] = (b) => [`(ADC(Pin(int(${val(b, 'PIN', '1')}))).read_u16() >> 4)`, O.BITWISE_SHIFT];

  // 常用模組
  PY.forBlock['serial_rgb'] = (b) => {
    const bd = BOARDS[MP.board] || BOARDS.goouuu;
    def('rgb', `import neopixel\n_rgb = neopixel.NeoPixel(Pin(${bd.neo || 48}), 1)\ndef rgb_set(r, g, b):\n    _rgb[0] = (int(r) & 255, int(g) & 255, int(b) & 255)\n    _rgb.write()`);
    return `rgb_set(${val(b, 'R', '0')}, ${val(b, 'G', '0')}, ${val(b, 'B', '0')})\n`;
  };
  PY.forBlock['serial_dread'] = (b) => [`Pin(int(${val(b, 'PIN', '0')}), Pin.IN, Pin.PULL_UP).value()`, O.FUNCTION_CALL];
  PY.forBlock['serial_pwm'] = (b) => {
    def('pwm', 'from machine import PWM\n_pwms = {}\ndef pwm_set(pin, pct):\n    p = _pwms.get(pin) or PWM(Pin(pin), freq=1000)\n    _pwms[pin] = p\n    p.duty_u16(int(max(0, min(100, pct)) * 65535 / 100))');
    return `pwm_set(int(${val(b, 'PIN', '2')}), ${val(b, 'PCT', '50')})\n`;
  };
  PY.forBlock['serial_tone'] = (b) => {
    def('tone', 'from machine import PWM\ndef tone(pin, freq, ms):\n    if freq <= 0:\n        time.sleep_ms(int(ms))\n        return\n    p = PWM(Pin(pin), freq=int(freq), duty_u16=32768)\n    time.sleep_ms(int(ms))\n    p.deinit()');
    return `tone(int(${val(b, 'PIN', '4')}), ${val(b, 'FREQ', '440')}, ${val(b, 'MS', '300')})\n`;
  };
  PY.forBlock['serial_servo'] = (b) => {
    def('servo', 'from machine import PWM\n_servos = {}\ndef servo(pin, angle):\n    p = _servos.get(pin) or PWM(Pin(pin), freq=50)\n    _servos[pin] = p\n    us = 500 + max(0, min(180, angle)) * 2000 / 180\n    p.duty_ns(int(us * 1000))');
    return `servo(int(${val(b, 'PIN', '5')}), ${val(b, 'ANGLE', '90')})\n`;
  };
  PY.forBlock['serial_sonar'] = (b) => {
    def('sonar', 'from machine import time_pulse_us\ndef sonar_cm(trig, echo):\n    t = Pin(trig, Pin.OUT)\n    e = Pin(echo, Pin.IN)\n    t.value(0)\n    time.sleep_us(2)\n    t.value(1)\n    time.sleep_us(10)\n    t.value(0)\n    d = time_pulse_us(e, 1, 30000)\n    return -1 if d < 0 else d // 58');
    return [`sonar_cm(int(${val(b, 'TRIG', '6')}), int(${val(b, 'ECHO', '7')}))`, O.FUNCTION_CALL];
  };
  PY.forBlock['serial_dht'] = (b) => {
    // DHT11 兩次量測要間隔 1 秒以上：1.5 秒內再讀（例如先讀溫度再讀濕度）就用上一次的結果
    def('dht', 'import dht\n_dhts = {}\ndef dht_read(pin, kind):\n    s, t, v = _dhts.get(pin) or ((dht.DHT22(Pin(pin)) if kind == 22 else dht.DHT11(Pin(pin))), 0, None)\n    if v is None or time.ticks_diff(time.ticks_ms(), t) > 1500:\n        s.measure()\n        v = (s.temperature(), s.humidity())\n        t = time.ticks_ms()\n    _dhts[pin] = (s, t, v)\n    return v');
    return [`dht_read(int(${val(b, 'PIN', '2')}), ${b.getFieldValue('TYPE')})[${b.getFieldValue('WHAT')}]`, O.MEMBER];
  };
  // OLED：用 MicroPython 內建的 framebuf 自己寫最小的 SSD1306 驅動（不用另外安裝 ssd1306.py）；只能顯示英數字
  const OLED_DRV = [
    'import framebuf',
    'from machine import I2C',
    '_i2c = I2C(0, scl=Pin(41), sda=Pin(42), freq=400000)',
    '_obuf = bytearray(1024)',
    '_ofb = framebuf.FrameBuffer(_obuf, 128, 64, framebuf.MONO_VLSB)',
    'for _c in (0xAE, 0xD5, 0x80, 0xA8, 0x3F, 0xD3, 0x00, 0x40, 0x8D, 0x14, 0x20, 0x00, 0xA1, 0xC8, 0xDA, 0x12, 0x81, 0xCF, 0xD9, 0xF1, 0xDB, 0x40, 0xA4, 0xA6, 0xAF):',
    '    _i2c.writeto(0x3C, bytes((0x00, _c)))',
    'def oled_show():',
    '    for _c in (0x21, 0, 127, 0x22, 0, 7):',
    '        _i2c.writeto(0x3C, bytes((0x00, _c)))',
    '    _i2c.writeto(0x3C, b"\\x40" + _obuf)',
    'def oled_clear():',
    '    _ofb.fill(0)',
    '    oled_show()',
    'def oled_text(row, s):',
    '    y = (max(1, min(4, int(row))) - 1) * 16',
    '    _ofb.fill_rect(0, y, 128, 16, 0)',
    '    _ofb.text(str(s), 0, y + 4, 1)',
    '    oled_show()',
  ].join('\n');
  PY.forBlock['oled_clear'] = () => { def('oled', OLED_DRV); return 'oled_clear()\n'; };
  PY.forBlock['oled_text'] = (b) => { def('oled', OLED_DRV); return `oled_text(${val(b, 'ROW', '1')}, ${val(b, 'TEXT', "''")})\n`; };

  // ------------------------------------------------------------ 控制分類
  PY.forBlock['ctrl_wait'] = (b) => `time.sleep(${val(b, 'SEC', '1')})\n`;
  PY.forBlock['ctrl_forever'] = (b) => `while True:\n${PY.statementToCode(b, 'DO') || PY.INDENT + 'pass\n'}`;
  PY.forBlock['ctrl_print'] = (b) => `print(${val(b, 'V', "''")})\n`;
  PY.forBlock['ctrl_stop'] = () => 'raise SystemExit\n';
  PY.forBlock['ctrl_now'] = (b) => {
    const p = b.getFieldValue('P');
    if (p === 'ms') return ['time.ticks_ms()', O.FUNCTION_CALL];
    if (p === 'date') return ["'%d-%02d-%02d' % time.localtime()[:3]", O.MULTIPLICATIVE];
    return ["'%02d:%02d:%02d' % time.localtime()[3:6]", O.MULTIPLICATIVE];
  };
  PY.forBlock['text_print'] = (b) => `print(${val(b, 'TEXT', "''")})\n`;

  /** 板載 LED 的程式（依開發板不同） */
  MP.ledCode = function () {
    const bd = BOARDS[MP.board] || BOARDS.goouuu;
    if (bd.neo) {
      return `import neopixel\n_np = neopixel.NeoPixel(Pin(${bd.neo}), 1)\ndef led_set(on):\n    _np[0] = (0, 40, 0) if on else (0, 0, 0)\n    _np.write()`;
    }
    return `_led = Pin(${bd.led}, Pin.OUT)\ndef led_set(on):\n    _led.value(1 if on else 0)`;
  };

  // ------------------------------------------------------------ 樹莓派分類（開發板選 Raspberry Pi 時翻成 gpiozero／brickpi3）
  const PI_LIB = [
    'import gpiozero',
    '_pi = {}',
    'def _pidev(kind, pin, make):',
    '    for k in [k for k in _pi if k[1] == pin and k[0] != kind]:',
    '        _pi.pop(k).close()',
    '    if (kind, pin) not in _pi:',
    '        _pi[(kind, pin)] = make()',
    '    return _pi[(kind, pin)]',
    'def pi_pin(pin, v):',
    '    _pidev("out", pin, lambda: gpiozero.DigitalOutputDevice(pin)).value = v',
    'def pi_dread(pin):',
    '    return int(_pidev("in", pin, lambda: gpiozero.DigitalInputDevice(pin, pull_up=True)).value)',
    'def pi_pwm(pin, pct):',
    '    _pidev("pwm", pin, lambda: gpiozero.PWMOutputDevice(pin)).value = max(0, min(100, pct)) / 100',
    'def pi_servo(pin, angle):',
    '    _pidev("servo", pin, lambda: gpiozero.AngularServo(pin, min_angle=0, max_angle=180, min_pulse_width=0.0005, max_pulse_width=0.0025)).angle = max(0, min(180, angle))',
    'def pi_sonar(trig, echo):',
    '    return round(_pidev("sonar", echo, lambda: gpiozero.DistanceSensor(echo=echo, trigger=trig, max_distance=4)).distance * 100)',
    'def pi_temp():',
    '    with open("/sys/class/thermal/thermal_zone0/temp") as f:',
    '        return int(f.read()) / 1000',
  ].join('\n');
  const BP_LIB = [
    'import brickpi3',
    '_bp = brickpi3.BrickPi3()',
    '_BP_M = {"A": _bp.PORT_A, "B": _bp.PORT_B, "C": _bp.PORT_C, "D": _bp.PORT_D}',
    '_BP_S = {1: _bp.PORT_1, 2: _bp.PORT_2, 3: _bp.PORT_3, 4: _bp.PORT_4}',
    '_BP_T = {"TOUCH": _bp.SENSOR_TYPE.TOUCH, "ULTRASONIC": _bp.SENSOR_TYPE.NXT_ULTRASONIC, "COLOR": _bp.SENSOR_TYPE.NXT_COLOR_FULL, "LIGHT": _bp.SENSOR_TYPE.NXT_LIGHT_ON, "NONE": _bp.SENSOR_TYPE.NONE}',
    'import atexit',
    'atexit.register(_bp.reset_all)   # 程式結束時把馬達停下來',
    'def bp_sensor(port):',
    '    try:',
    '        return _bp.get_sensor(_BP_S[port])',
    '    except brickpi3.SensorError:',
    '        return 0',
  ].join('\n');
  const piOnly = (b, code, isValue) => {
    if (!MP.isPi()) return isValue ? ['None', O.ATOMIC] : '# 「樹莓派」積木：請把上方開發板改選 Raspberry Pi\n';
    return code;
  };
  const pi = (fn) => function (b) { if (MP.isPi()) def('pi', PI_LIB); return fn(b); };
  const bpk = (fn) => function (b) { if (MP.isPi()) def('bp', BP_LIB); return fn(b); };
  PY.forBlock['pi_connect'] = () => '# （在樹莓派上直接執行，不需要「連線樹莓派」積木）\n';
  PY.forBlock['pi_pin'] = pi((b) => piOnly(b, `pi_pin(int(${val(b, 'PIN', '17')}), ${b.getFieldValue('V')})\n`));
  PY.forBlock['pi_dread'] = pi((b) => piOnly(b, [`pi_dread(int(${val(b, 'PIN', '27')}))`, O.FUNCTION_CALL], true));
  PY.forBlock['pi_pwm'] = pi((b) => piOnly(b, `pi_pwm(int(${val(b, 'PIN', '18')}), ${val(b, 'PCT', '50')})\n`));
  PY.forBlock['pi_servo'] = pi((b) => piOnly(b, `pi_servo(int(${val(b, 'PIN', '12')}), ${val(b, 'ANGLE', '90')})\n`));
  PY.forBlock['pi_sonar'] = pi((b) => piOnly(b, [`pi_sonar(int(${val(b, 'TRIG', '23')}), int(${val(b, 'ECHO', '24')}))`, O.FUNCTION_CALL], true));
  PY.forBlock['pi_temp'] = pi((b) => piOnly(b, ['pi_temp()', O.FUNCTION_CALL], true));
  PY.forBlock['brickpi_motor'] = bpk((b) => piOnly(b, `_bp.set_motor_power(_BP_M["${b.getFieldValue('PORT')}"], int(max(-100, min(100, ${val(b, 'P', '50')}))))\n`));
  PY.forBlock['brickpi_stop'] = bpk((b) => piOnly(b, '_bp.reset_all()\n'));
  PY.forBlock['brickpi_stype'] = bpk((b) => piOnly(b, `_bp.set_sensor_type(_BP_S[${b.getFieldValue('PORT')}], _BP_T["${b.getFieldValue('T')}"])\n`));
  PY.forBlock['brickpi_sensor'] = bpk((b) => piOnly(b, [`bp_sensor(${b.getFieldValue('PORT')})`, O.FUNCTION_CALL], true));

  /** 沒有 MicroPython 翻譯的積木（舞台、資料表、資料庫…）：留下註解 */
  MP.fillFallbacks = function () {
    Object.values(BlockKit.categories).flat().forEach(({ type }) => {
      if (PY.forBlock[type]) return;
      const def = Blockly.Blocks[type];
      PY.forBlock[type] = function (b) {
        const label = (b.toString() || type).replace(/\s+/g, ' ').slice(0, 40);
        if (b.outputConnection) return ['None', O.ATOMIC];
        return `# 「${label}」只能在電腦的舞台模式執行，板子上略過\n`;
      };
      return def;
    });
  };

  /** 整個工作區 → MicroPython 文字 */
  MP.generate = function (workspace) {
    PY.init(workspace);
    let body = '';
    workspace.getTopBlocks(true).forEach((top) => {
      body += PY.blockToCode(top) || '';
    });
    body = PY.finish(body).replace(/^\s+|\s+$/g, '');
    const bd = BOARDS[MP.board] || BOARDS.goouuu;
    const head = (bd.rpi ? [
      '#!/usr/bin/env python3',
      '# 資料助秘積木工具 自動產生的 Python 程式（樹莓派）',
      '# 執行方式：把檔案存成 main.py 複製到樹莓派，執行 python3 main.py',
      'import time',
      '',
    ] : [
      `# 資料助秘積木工具 自動產生的 MicroPython 程式`,
      `# 開發板：${bd.name}`,
      'from machine import Pin, ADC',
      'import time',
      '',
    ]).join('\n');
    return head + '\n' + (body || '# （工作區還沒有積木）') + '\n';
  };
  MP.isPi = () => !!(BOARDS[MP.board] || {}).rpi;

  MP.setBoard = (k) => { if (BOARDS[k]) { MP.board = k; localStorage.setItem('dab.board', k); } };

  global.MicroPy = MP;
})(window);
