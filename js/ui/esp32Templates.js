/**
 * ESP32-S3 範本專案（Goouuu ESP32-S3 N16R8 與網路上常用的模組接法）
 * 每個範本都能在「舞台模式」用 USB 即時控制（板子燒錄 firmware/esp32s3 的 Arduino 韌體），
 * 也能切到「裝置模式」翻成 MicroPython 上傳到板子自己跑（板子燒錄 MicroPython 韌體）。
 *
 * 預設接腳（可以直接改積木上的數字）：
 *   板載彩色燈 GPIO48（WS2812）、BOOT 鍵 GPIO0、LED GPIO10、蜂鳴器 GPIO4、伺服馬達 GPIO5、
 *   超音波 Trig GPIO6／Echo GPIO7、DHT11 GPIO2、OLED SDA42／SCL41、光敏電阻 GPIO1（類比）、人體感應 PIR GPIO16、繼電器 GPIO17
 */
(function (global) {
  'use strict';

  const txt = (v) => `<shadow type="text"><field name="TEXT">${v}</field></shadow>`;
  const num = (v) => `<shadow type="math_number"><field name="NUM">${v}</field></shadow>`;
  const val = (name, inner) => `<value name="${name}">${inner}</value>`;
  const chain = (...blocks) => blocks.filter(Boolean).reduceRight((next, b) => (next ? b.replace(/<\/block>$/, `<next>${next}</next></block>`) : b), '');
  const varGet = (name) => `<block type="variables_get"><field name="VAR">${name}</field></block>`;
  const setVar = (name, inner) => `<block type="variables_set"><field name="VAR">${name}</field>${val('VALUE', inner)}</block>`;
  const print = (inner) => `<block type="ctrl_print">${val('V', inner)}</block>`;
  const wait = (s) => `<block type="ctrl_wait">${val('SEC', num(s))}</block>`;
  const forever = (body) => `<block type="ctrl_forever"><statement name="DO">${body}</statement></block>`;
  const rgb = (r, g, b) => `<block type="serial_rgb">${val('R', num(r))}${val('G', num(g))}${val('B', num(b))}</block>`;
  const tone = (p, f, ms) => `<block type="serial_tone">${val('PIN', num(p))}${val('FREQ', num(f))}${val('MS', num(ms))}</block>`;
  const servo = (p, a) => `<block type="serial_servo">${val('PIN', num(p))}${val('ANGLE', num(a))}</block>`;
  const pwm = (p, inner) => `<block type="serial_pwm">${val('PIN', num(p))}${val('PCT', inner)}</block>`;
  const dread = (p) => `<block type="serial_dread">${val('PIN', num(p))}</block>`;
  const adc = (p) => `<block type="serial_adc">${val('PIN', num(p))}</block>`;
  const cmp = (op, a, b) => `<block type="logic_compare"><field name="OP">${op}</field>${val('A', a)}${val('B', b)}</block>`;
  const and = (a, b) => `<block type="logic_operation"><field name="OP">AND</field>${val('A', a)}${val('B', b)}</block>`;
  const ifElse = (cond, yes, no) => `<block type="controls_if"><mutation else="${no ? 1 : 0}"></mutation>${val('IF0', cond)}<statement name="DO0">${yes}</statement>${no ? `<statement name="ELSE">${no}</statement>` : ''}</block>`;
  const join = (...parts) => `<block type="text_join"><mutation items="${parts.length}"></mutation>${parts.map((p, i) => val('ADD' + i, p)).join('')}</block>`;
  const nb = (n) => `<block type="math_number"><field name="NUM">${n}</field></block>`;
  const forLoop = (v, a, b, step, body) => `<block type="controls_for"><field name="VAR">${v}</field>${val('FROM', num(a))}${val('TO', num(b))}${val('BY', num(step))}<statement name="DO">${body}</statement></block>`;
  const start = (body) => `<xml xmlns="https://developers.google.com/blockly/xml"><block type="serial_connect" x="30" y="30"><field name="BAUD">115200</field><next>${body}</next></block></xml>`;

  const oled = (row, inner) => `<block type="oled_text">${val('ROW', num(row))}${val('TEXT', inner)}</block>`;
  const dht = (what) => `<block type="serial_dht"><field name="TYPE">11</field><field name="WHAT">${what}</field>${val('PIN', num(2))}</block>`;

  const T = {
    '📟 ESP32 範本：Goouuu 擴充板 溫濕度 OLED＋彩色燈': start(chain(
      print(txt('Goouuu ESP32-S3 N16R8＋擴充板：DHT11（GPIO2）、OLED（SDA42／SCL41）、WS2812（GPIO48）')),
      '<block type="oled_clear"></block>',
      oled(1, txt('資料助秘 溫濕度')),
      forever(chain(
        setVar('溫度', dht(0)),
        setVar('濕度', dht(1)),
        oled(2, join(txt('溫度 '), varGet('溫度'), txt(' °C'))),
        oled(3, join(txt('濕度 '), varGet('濕度'), txt(' %'))),
        // 溫度越高越紅、越低越藍（25 度左右是綠色）
        ifElse(cmp('GT', varGet('溫度'), nb(28)), rgb(100, 0, 0),
          ifElse(cmp('LT', varGet('溫度'), nb(22)), rgb(0, 0, 100), rgb(0, 80, 0))),
        oled(4, `<block type="ctrl_now"><field name="P">time</field></block>`),
        wait(2),
      )),
    )),

    '🌈 ESP32 範本：板載彩色燈彩虹（Goouuu）': start(chain(
      print(txt('Goouuu ESP32-S3 板載 WS2812 彩色燈（GPIO48）開始變色')),
      forever(chain(rgb(80, 0, 0), wait(0.3), rgb(80, 40, 0), wait(0.3), rgb(60, 60, 0), wait(0.3),
        rgb(0, 80, 0), wait(0.3), rgb(0, 0, 80), wait(0.3), rgb(40, 0, 80), wait(0.3))),
    )),

    '🔆 ESP32 範本：LED 呼吸燈（PWM，GPIO10）': start(chain(
      print(txt('LED 長腳接 GPIO10（串 220Ω 電阻），短腳接 GND')),
      forever(chain(
        forLoop('亮度', 0, 100, 5, chain(pwm(10, varGet('亮度')), wait(0.03))),
        forLoop('亮度', 100, 0, 5, chain(pwm(10, varGet('亮度')), wait(0.03))),
      )),
    )),

    '🔘 ESP32 範本：按 BOOT 鍵開燈（按鈕）': start(chain(
      print(txt('按住板子上的 BOOT 鍵（GPIO0），彩色燈就會亮；外接按鈕：一腳接腳位、一腳接 GND')),
      forever(chain(
        ifElse(cmp('EQ', dread(0), nb(0)), rgb(0, 80, 0), rgb(0, 0, 0)),
        wait(0.05),
      )),
    )),

    '🚗 ESP32 範本：倒車雷達（超音波＋蜂鳴器）': start(chain(
      print(txt('HC-SR04：Trig→GPIO6、Echo→GPIO7；無源蜂鳴器→GPIO4。越近叫得越快')),
      forever(chain(
        setVar('距離', `<block type="serial_sonar">${val('TRIG', num(6))}${val('ECHO', num(7))}</block>`),
        print(join(txt('距離（公分）：'), varGet('距離'))),
        ifElse(and(cmp('GT', varGet('距離'), nb(0)), cmp('LT', varGet('距離'), nb(30))),
          chain(tone(4, 1000, 80), `<block type="ctrl_wait">${val('SEC', `<block type="math_arithmetic"><field name="OP">DIVIDE</field>${val('A', varGet('距離'))}${val('B', num(100))}</block>`)}</block>`),
          wait(0.3)),
      )),
    )),

    '🦾 ESP32 範本：伺服馬達掃描（SG90）': start(chain(
      print(txt('SG90：橘線→GPIO5、紅線→5V、咖啡線→GND')),
      forever(chain(servo(5, 0), wait(1), servo(5, 90), wait(1), servo(5, 180), wait(1), servo(5, 90), wait(1))),
    )),

    '🌡️ ESP32 範本：溫濕度監測（DHT11＋圖表）': start(chain(
      print(txt('DHT11：DATA→GPIO2（Goouuu 擴充板已接好）、VCC→3.3V、GND→GND。每 2 秒量一次，量 10 次後畫成折線圖')),
      setVar('表', `<block type="table_empty">${val('COLS', txt('次數,溫度,濕度'))}</block>`),
      forLoop('次數', 1, 10, 1, chain(
        setVar('溫度', `<block type="serial_dht"><field name="TYPE">11</field><field name="WHAT">0</field>${val('PIN', num(2))}</block>`),
        setVar('濕度', `<block type="serial_dht"><field name="TYPE">11</field><field name="WHAT">1</field>${val('PIN', num(2))}</block>`),
        print(join(txt('第'), varGet('次數'), txt(' 次：溫度 '), varGet('溫度'), txt('°C，濕度 '), varGet('濕度'), txt('%'))),
        `<block type="table_add_row"><field name="VAR">表</field>${val('ROW', join(txt('次數='), varGet('次數'), txt(', 溫度='), varGet('溫度'), txt(', 濕度='), varGet('濕度')))}</block>`,
        wait(2),
      )),
      `<block type="table_show">${val('T', varGet('表'))}</block>`,
      `<block type="chart_table"><field name="TYPE">line</field>${val('TITLE', txt('溫濕度變化'))}${val('T', varGet('表'))}${val('X', txt('次數'))}${val('Y', txt('溫度,濕度'))}</block>`,
    )),

    '🌙 ESP32 範本：光控夜燈（光敏電阻）': start(chain(
      print(txt('光敏電阻模組 AO→GPIO1。暗的時候彩色燈自動亮（門檻 2000 可以自己調）')),
      forever(chain(
        setVar('亮度值', adc(1)),
        print(join(txt('光線數值：'), varGet('亮度值'))),
        ifElse(cmp('GT', varGet('亮度值'), nb(2000)), rgb(80, 60, 20), rgb(0, 0, 0)),
        wait(0.5),
      )),
    )),

    '🚨 ESP32 範本：人體感應警報（PIR＋蜂鳴器）': start(chain(
      print(txt('HC-SR501 人體感應：OUT→GPIO16；蜂鳴器→GPIO4；繼電器可接 GPIO17 控制電燈')),
      forever(chain(
        ifElse(cmp('EQ', dread(16), nb(1)),
          chain(rgb(120, 0, 0), print(txt('偵測到有人！')), tone(4, 1200, 200),
            `<block type="serial_pin">${val('PIN', num(17))}<field name="V">1</field></block>`),
          chain(rgb(0, 0, 0), `<block type="serial_pin">${val('PIN', num(17))}<field name="V">0</field></block>`)),
        wait(0.2),
      )),
    )),
  };

  // ===== 樹莓派範本（舞台模式：樹莓派先執行 firmware/raspberrypi/dab_pi_server.py；裝置模式：開發板選 Raspberry Pi）=====
  const piStart = (body) => `<xml xmlns="https://developers.google.com/blockly/xml"><block type="pi_connect" x="30" y="30">${val('IP', txt('192.168.1.50'))}<next>${body}</next></block></xml>`;
  const piPin = (p, v) => `<block type="pi_pin"><field name="V">${v}</field>${val('PIN', num(p))}</block>`;
  T['🍓 樹莓派範本：LED 閃爍＋按鈕＋CPU 溫度'] = piStart(chain(
    print(txt('LED 接 GPIO17（串 220Ω 電阻）、按鈕接 GPIO27 與 GND；先把 IP 改成你的樹莓派')),
    print(join(txt('樹莓派 CPU 溫度：'), '<block type="pi_temp"></block>', txt(' °C'))),
    forever(chain(
      ifElse(cmp('EQ', `<block type="pi_dread">${val('PIN', num(27))}</block>`, nb(0)),
        chain(piPin(17, 1), wait(0.1)),
        chain(piPin(17, 1), wait(0.5), piPin(17, 0), wait(0.5))),
    )),
  ));
  T['🧱 樹莓派範本：BrickPi 樂高小車（碰到就後退）'] = piStart(chain(
    print(txt('BrickPi：左右馬達接 B、C 埠，觸碰感測器接 1 號埠')),
    '<block type="brickpi_stype"><field name="PORT">1</field><field name="T">TOUCH</field></block>',
    forever(chain(
      ifElse(cmp('EQ', '<block type="brickpi_sensor"><field name="PORT">1</field></block>', nb(1)),
        chain(
          `<block type="brickpi_motor"><field name="PORT">B</field>${val('P', num(-50))}</block>`,
          `<block type="brickpi_motor"><field name="PORT">C</field>${val('P', num(-20))}</block>`,
          print(txt('碰到東西了，後退轉彎！')), wait(1)),
        chain(
          `<block type="brickpi_motor"><field name="PORT">B</field>${val('P', num(50))}</block>`,
          `<block type="brickpi_motor"><field name="PORT">C</field>${val('P', num(50))}</block>`)),
      wait(0.1),
    )),
  ));

  // ===== 機器人範本（沒接硬體也能在結果預覽看模擬；接 ESP32＋32 路舵機控制板就真的動）=====
  const robotStart = (body) => `<xml xmlns="https://developers.google.com/blockly/xml"><block type="quad_setup" x="30" y="30"><field name="BAUD">9600</field>${val('TX', num(17))}<next>${body}</next></block></xml>`;
  const safety = (lim, ms) => `<block type="robot_safety">${val('LIM', num(lim))}${val('MS', num(ms))}</block>`;
  T['🐕 機器人範本：四足仿生獸 站立、打招呼、走路'] = robotStart(chain(
    print(txt('四足仿生獸：12 顆伺服馬達接 32 路舵機控制板 1～12 號（右前、右後、左前、左後，各為 髖、大腿、小腿）')),
    safety(70, 0),
    `<block type="quad_pose"><field name="POSE">stand</field>${val('MS', num(1000))}</block>`,
    `<block type="quad_pose"><field name="POSE">hello</field>${val('MS', num(600))}</block>`,
    `<block type="controls_repeat_ext">${val('TIMES', num(3))}<statement name="DO">${chain(
      `<block type="quad_joint"><field name="LEG">右前</field><field name="JOINT">髖</field>${val('DEG', num(45))}${val('MS', num(250))}</block>`,
      `<block type="quad_joint"><field name="LEG">右前</field><field name="JOINT">髖</field>${val('DEG', num(10))}${val('MS', num(250))}</block>`,
    )}</statement></block>`,
    `<block type="quad_pose"><field name="POSE">stand</field>${val('MS', num(600))}</block>`,
    `<block type="quad_walk"><field name="DIR">forward</field>${val('STEPS', num(4))}${val('MS', num(800))}</block>`,
    `<block type="quad_walk"><field name="DIR">left</field>${val('STEPS', num(2))}${val('MS', num(800))}</block>`,
    `<block type="quad_pose"><field name="POSE">lie</field>${val('MS', num(1000))}</block>`,
  ));
  T['🦆 機器人範本：雙足鴨（XGO-Duck 概念）控制迴圈＋看門狗'] = robotStart(chain(
    print(txt('雙足鴨 15 關節。第一步：先看模擬；第二步：固定姿勢測試；第三步：在有支撐的地方短動作（按停止或 Esc 會立刻蹲低）')),
    safety(60, 150),
    `<block type="biped_pose"><field name="POSE">stand</field>${val('MS', num(800))}</block>`,
    `<block type="biped_pose"><field name="POSE">quack</field>${val('MS', num(400))}</block>`,
    `<block type="biped_pose"><field name="POSE">lookleft</field>${val('MS', num(500))}</block>`,
    `<block type="biped_pose"><field name="POSE">lookright</field>${val('MS', num(500))}</block>`,
    `<block type="biped_walk"><field name="DIR">forward</field>${val('STEPS', num(2))}${val('MS', num(1200))}</block>`,
    setVar('次數', nb(0)),
    `<block type="robot_rate_loop">${val('HZ', num(20))}<statement name="DO">${chain(
      `<block type="math_change"><field name="VAR">次數</field>${val('DELTA', num(1))}</block>`,
      `<block type="biped_joint"><field name="J">轉頭</field>${val('DEG', `<block type="math_arithmetic"><field name="OP">MULTIPLY</field>${val('A', num(40))}${val('B', `<block type="math_trig"><field name="OP">SIN</field>${val('NUM', `<block type="math_arithmetic"><field name="OP">MULTIPLY</field>${val('A', varGet('次數'))}${val('B', num(9))}</block>`)}</block>`)}</block>`)}${val('MS', num(40))}</block>`,
      ifElse(cmp('GT', varGet('次數'), nb(100)), '<block type="robot_estop"></block>', null),
    )}</statement></block>`,
  ));

  Object.assign(global.Examples, T);
})(window);
