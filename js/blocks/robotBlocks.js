/**
 * 「機器人」分類積木：四足仿生獸（12 顆伺服馬達）、雙足鴨（15 顆，概念參考 XGO-Duck）、
 * 以及機器人共用的安全保護與固定頻率控制迴圈。
 *
 * 硬體：ESP32-S3 的 UART（TX 腳位）接 32 路舵機控制板（指令 #通道P脈寬T毫秒）。
 * 舞台模式：結果預覽會出現機器人模擬圖跟著動；有接 ESP32 就同步送到控制板。
 * 裝置模式：翻成 MicroPython（UART），板子自己跑。
 *
 * 安全（參考 XGO-Duck 的做法）：角度不是正常數字就拒絕、角度超過上限就夾住、
 * 控制迴圈一圈超過時間限制（看門狗）或按停止、緊急停止 → 機器人改成安全姿勢（趴下／蹲低）。
 */
(function () {
  'use strict';
  const K = BlockKit, G = K.G, CAT = '機器人', C = '#7c3aed', CS = '#dc2626', CD = '#ca8a04';
  const N = (name) => ({ type: 'input_value', name, check: 'Number' });

  // ---------------- 共用：控制板、安全、控制迴圈 ----------------
  K.define(CAT, 'quad_setup', {
    message0: '機器人 舵機控制板接 TX 腳位 %1 鮑率 %2',
    args0: [N('TX'), { type: 'field_dropdown', name: 'BAUD', options: [['9600', '9600'], ['115200', '115200'], ['19200', '19200'], ['38400', '38400'], ['57600', '57600']] }],
    inputsInline: true, previousStatement: null, nextStatement: null, colour: C,
    tooltip: 'ESP32-S3 的 TX 接 32 路舵機控制板的 RXD、GND 接 GND。四足：右前 1～3、右後 4～6、左前 7～9、左後 10～12；雙足鴨：1～15',
  }, (b) => `ctx.print(await ctx.quad.setup(${K.val(b, 'TX', '17')}, ${b.getFieldValue('BAUD')}));\n`, { TX: { num: 17 } });

  K.define(CAT, 'robot_safety', {
    message0: '安全保護：關節角度限制 ±%1 度，控制迴圈一圈超過 %2 毫秒就解除動作',
    args0: [N('LIM'), N('MS')],
    inputsInline: true, previousStatement: null, nextStatement: null, colour: CS,
    tooltip: '像 XGO-Duck 一樣：太大的角度會被限制住；控制迴圈卡住（例如連線變慢）超過時間，機器人改成安全姿勢並停止程式。0 毫秒＝不檢查',
  }, (b) => `ctx.robot.safety(${K.val(b, 'LIM', '60')}, ${K.val(b, 'MS', '150')});\n`, { LIM: { num: 60 }, MS: { num: 150 } });

  K.define(CAT, 'robot_estop', {
    message0: '🛑 緊急停止（機器人改成安全姿勢）',
    previousStatement: null, colour: CS,
    tooltip: '四足趴下、雙足鴨蹲低，然後停止程式。按上方「停止」也會做一樣的事',
  }, () => 'await ctx.robot.estop();\n');

  K.define(CAT, 'robot_rate_loop', {
    message0: '控制迴圈：每秒 %1 次重複執行 %2 %3',
    args0: [N('HZ'), { type: 'input_dummy' }, { type: 'input_statement', name: 'DO' }],
    previousStatement: null, colour: CS,
    tooltip: '固定頻率重複執行（XGO-Duck 的神經網路策略是每秒 50 次）。輸出紀錄每 3 秒顯示實際頻率；配合「安全保護」可以當看門狗',
  }, (b) => `await ctx.rateLoop(${K.val(b, 'HZ', '50')}, async () => {\n${G.statementToCode(b, 'DO')}});\n`, { HZ: { num: 20 } });

  // ---------------- 四足仿生獸 ----------------
  const LEG = { type: 'field_dropdown', name: 'LEG', options: Quadruped.LEGS.map((x) => [x, x]) };
  const JOINT = { type: 'field_dropdown', name: 'JOINT', options: [['髖（前後擺）', '髖'], ['大腿（抬腳）', '大腿'], ['小腿', '小腿']] };

  K.define(CAT, 'quad_pose', {
    message0: '🐕 四足 擺出 %1 花 %2 毫秒',
    args0: [{ type: 'field_dropdown', name: 'POSE', options: Object.entries(Quadruped.POSE_NAMES).map(([k, v]) => [v, k]) }, N('MS')],
    inputsInline: true, previousStatement: null, nextStatement: null, colour: C,
  }, (b) => `await ctx.quad.pose('${b.getFieldValue('POSE')}', ${K.val(b, 'MS', '800')});\n`, { MS: { num: 800 } });

  K.define(CAT, 'quad_walk', {
    message0: '🐕 四足 %1 %2 步（每步 %3 毫秒）',
    args0: [{ type: 'field_dropdown', name: 'DIR', options: [['前進', 'forward'], ['後退', 'back'], ['左轉', 'left'], ['右轉', 'right']] }, N('STEPS'), N('MS')],
    inputsInline: true, previousStatement: null, nextStatement: null, colour: C,
    tooltip: '對角兩隻腳一組輪流「抬腳往前擺 → 放下往後推」；每步毫秒越小走越快（太快馬達會跟不上）',
  }, (b) => `await ctx.quad.walk('${b.getFieldValue('DIR')}', ${K.val(b, 'STEPS', '3')}, ${K.val(b, 'MS', '800')});\n`, { STEPS: { num: 3 }, MS: { num: 800 } });

  K.define(CAT, 'quad_joint', {
    message0: '🐕 四足 %1 腳的 %2 轉到 %3 度 花 %4 毫秒',
    args0: [LEG, JOINT, N('DEG'), N('MS')],
    inputsInline: true, previousStatement: null, nextStatement: null, colour: C,
    tooltip: '-90～90 度。髖：正數往頭的方向擺；大腿：正數抬高；小腿：正數往下彎',
  }, (b) => `await ctx.quad.joint('${b.getFieldValue('LEG')}', '${b.getFieldValue('JOINT')}', ${K.val(b, 'DEG', '0')}, ${K.val(b, 'MS', '300')});\n`,
  { DEG: { num: 30 }, MS: { num: 300 } });

  // ---------------- 雙足鴨（XGO-Duck 概念）----------------
  K.define(CAT, 'biped_pose', {
    message0: '🦆 雙足鴨 %1 花 %2 毫秒',
    args0: [{ type: 'field_dropdown', name: 'POSE', options: Object.entries(Biped.POSE_NAMES).map(([k, v]) => [v, k]) }, N('MS')],
    inputsInline: true, previousStatement: null, nextStatement: null, colour: CD,
  }, (b) => `await ctx.biped.pose('${b.getFieldValue('POSE')}', ${K.val(b, 'MS', '600')});\n`, { MS: { num: 600 } });

  K.define(CAT, 'biped_walk', {
    message0: '🦆 雙足鴨 %1 %2 步（每步 %3 毫秒）',
    args0: [{ type: 'field_dropdown', name: 'DIR', options: [['前進', 'forward'], ['後退', 'back'], ['左轉', 'left'], ['右轉', 'right']] }, N('STEPS'), N('MS')],
    inputsInline: true, previousStatement: null, nextStatement: null, colour: CD,
    tooltip: '重心先移到一隻腳，再抬另一隻腳往前、放下，左右輪流。真的 XGO-Duck 是用神經網路即時修正平衡，這裡是固定步態，請在有支撐的地方測試',
  }, (b) => `await ctx.biped.walk('${b.getFieldValue('DIR')}', ${K.val(b, 'STEPS', '2')}, ${K.val(b, 'MS', '1200')});\n`, { STEPS: { num: 2 }, MS: { num: 1200 } });

  K.define(CAT, 'biped_joint', {
    message0: '🦆 雙足鴨 %1 轉到 %2 度 花 %3 毫秒',
    args0: [{ type: 'field_dropdown', name: 'J', options: Biped.JOINTS.map((x) => [x, x]) }, N('DEG'), N('MS')],
    inputsInline: true, previousStatement: null, nextStatement: null, colour: CD,
  }, (b) => `await ctx.biped.joint('${b.getFieldValue('J')}', ${K.val(b, 'DEG', '0')}, ${K.val(b, 'MS', '300')});\n`, { DEG: { num: 30 }, MS: { num: 300 } });

  // ================= 裝置模式：MicroPython（UART 送給舵機控制板）=================
  const PY = python.pythonGenerator, O = python.Order;
  const val = (b, n, d) => PY.valueToCode(b, n, O.NONE) || d;
  const J = (x) => JSON.stringify(x).replace(/"/g, "'");
  let cfg = { tx: '17', baud: '9600' };
  const core = () => [
    'from machine import UART',
    `_quart = UART(1, baudrate=${cfg.baud}, tx=Pin(${cfg.tx}))`,
    'ROBOT_LIMIT = 90',
    'def robot_send(angles, ms):',
    '    cmd = ""',
    '    for i, deg in enumerate(angles):',
    '        deg = float(deg)',
    '        if deg != deg or deg in (float("inf"), float("-inf")):',
    '            raise ValueError("安全保護：角度不是正常數字")',
    '        deg = max(-ROBOT_LIMIT, min(ROBOT_LIMIT, deg))',
    '        cmd += "#%dP%d" % (i + 1, int(1500 + deg * 1000 / 90))',
    '    _quart.write(cmd + "T%d\\r\\n" % int(ms))',
  ].join('\n');
  const quadLib = () => [
    `QUAD_POSES = ${J(Quadruped.POSES)}`,
    `QUAD_GAIT = {${['forward', 'back', 'left', 'right'].map((d) => `'${d}': ${JSON.stringify(Quadruped.gait(d))}`).join(', ')}}`,
    `QUAD_LEGS = ${J(Quadruped.LEGS)}`,
    `QUAD_JOINTS = ${J(Quadruped.JOINTS)}`,
    '_qnow = [l[:] for l in QUAD_POSES["init"]]',
    'def quad_move(pose, ms):',
    '    global _qnow',
    '    robot_send([d for leg in pose for d in leg], ms)',
    '    _qnow = [l[:] for l in pose]',
    '    time.sleep_ms(int(ms))',
    'def quad_joint(leg, joint, deg, ms):',
    '    p = [l[:] for l in _qnow]',
    '    p[QUAD_LEGS.index(leg)][QUAD_JOINTS.index(joint)] = deg',
    '    quad_move(p, ms)',
    'def quad_walk(d, steps, ms):',
    '    for _ in range(int(steps)):',
    '        for f in QUAD_GAIT[d]:',
    '            quad_move(f, ms / len(QUAD_GAIT[d]))',
    '    quad_move(QUAD_POSES["stand"], 300)',
  ].join('\n');
  const bipedLib = () => [
    `DUCK_POSES = ${J(Biped.POSES)}`,
    `DUCK_GAIT = {${['forward', 'back', 'left', 'right'].map((d) => `'${d}': ${JSON.stringify(Biped.gait(d))}`).join(', ')}}`,
    `DUCK_JOINTS = ${J(Biped.JOINTS)}`,
    '_dnow = DUCK_POSES["stand"][:]',
    'def duck_move(pose, ms):',
    '    global _dnow',
    '    robot_send(pose, ms)',
    '    _dnow = pose[:]',
    '    time.sleep_ms(int(ms))',
    'def duck_joint(name, deg, ms):',
    '    p = _dnow[:]',
    '    p[DUCK_JOINTS.index(name)] = deg',
    '    duck_move(p, ms)',
    'def duck_walk(d, steps, ms):',
    '    for _ in range(int(steps)):',
    '        for f in DUCK_GAIT[d]:',
    '            duck_move(f, ms / len(DUCK_GAIT[d]))',
    '    duck_move(DUCK_POSES["stand"], 300)',
  ].join('\n');
  const need = (what) => {
    PY.definitions_['dab_robot'] = core();
    if (what === 'quad') PY.definitions_['dab_robot_quad'] = quadLib();
    if (what === 'duck') PY.definitions_['dab_robot_duck'] = bipedLib();
  };
  PY.forBlock['quad_setup'] = (b) => { cfg = { tx: val(b, 'TX', '17'), baud: b.getFieldValue('BAUD') }; need(); return '# 機器人：舵機控制板已在程式最前面設定\n'; };
  PY.forBlock['robot_safety'] = (b) => { need(); return `ROBOT_LIMIT = max(5, min(90, ${val(b, 'LIM', '60')}))\n# （看門狗逾時在板子上由 time.ticks_ms 判斷，見控制迴圈）\n_ROBOT_TIMEOUT = ${val(b, 'MS', '150')}\n`; };
  PY.forBlock['robot_estop'] = () => {
    need();
    const lines = [];
    if (PY.definitions_['dab_robot_quad']) lines.push('quad_move(QUAD_POSES["lie"], 400)');
    if (PY.definitions_['dab_robot_duck']) lines.push('duck_move(DUCK_POSES["safe"], 400)');
    return lines.join('\n') + (lines.length ? '\n' : '') + 'raise SystemExit  # 緊急停止\n';
  };
  PY.forBlock['robot_rate_loop'] = (b) => {
    const body = PY.statementToCode(b, 'DO') || PY.INDENT + 'pass\n';
    const hz = val(b, 'HZ', '20');
    return `_period = int(1000 / (${hz}))\nwhile True:\n${PY.INDENT}_t0 = time.ticks_ms()\n${body}${PY.INDENT}_used = time.ticks_diff(time.ticks_ms(), _t0)\n` +
      `${PY.INDENT}if globals().get('_ROBOT_TIMEOUT') and _used > _ROBOT_TIMEOUT:\n${PY.INDENT}${PY.INDENT}print('看門狗：一圈花了', _used, '毫秒，解除動作')\n${PY.INDENT}${PY.INDENT}break\n` +
      `${PY.INDENT}time.sleep_ms(max(0, _period - _used))\n`;
  };
  PY.forBlock['quad_pose'] = (b) => { need('quad'); return `quad_move(QUAD_POSES['${b.getFieldValue('POSE')}'], ${val(b, 'MS', '800')})\n`; };
  PY.forBlock['quad_walk'] = (b) => { need('quad'); return `quad_walk('${b.getFieldValue('DIR')}', ${val(b, 'STEPS', '3')}, ${val(b, 'MS', '800')})\n`; };
  PY.forBlock['quad_joint'] = (b) => { need('quad'); return `quad_joint('${b.getFieldValue('LEG')}', '${b.getFieldValue('JOINT')}', ${val(b, 'DEG', '0')}, ${val(b, 'MS', '300')})\n`; };
  PY.forBlock['biped_pose'] = (b) => { need('duck'); return `duck_move(DUCK_POSES['${b.getFieldValue('POSE')}'], ${val(b, 'MS', '600')})\n`; };
  PY.forBlock['biped_walk'] = (b) => { need('duck'); return `duck_walk('${b.getFieldValue('DIR')}', ${val(b, 'STEPS', '2')}, ${val(b, 'MS', '1200')})\n`; };
  PY.forBlock['biped_joint'] = (b) => { need('duck'); return `duck_joint('${b.getFieldValue('J')}', ${val(b, 'DEG', '0')}, ${val(b, 'MS', '300')})\n`; };
})();
