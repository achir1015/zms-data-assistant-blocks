/**
 * 「遊戲舞台」與「眼動鼠」分類積木
 */
(function () {
  'use strict';
  const K = BlockKit, O = K.Order;
  const GAME = '遊戲舞台', CG = '#10b981';
  const GAZE = '眼動鼠', CZ = '#ec4899';
  const NAME = (d = '貓咪') => ({ NAME: { text: d } });
  const sp = (b) => `ctx.sprite(${K.val(b, 'NAME')})`;
  const nameArg = { type: 'input_value', name: 'NAME', check: 'String' };

  // ===== 遊戲舞台 =====
  K.define(GAME, 'stage_reset', {
    message0: '清空舞台',
    previousStatement: null, nextStatement: null, colour: CG,
  }, () => 'ctx.stage.reset();\n');

  K.define(GAME, 'stage_background', {
    message0: '舞台背景顏色 %1',
    args0: [{ type: 'field_dropdown', name: 'C', options: [['白色', '#ffffff'], ['天空藍', '#bae6fd'], ['草地綠', '#bbf7d0'], ['夜空黑', '#0f172a'], ['夕陽橘', '#fed7aa']] }],
    previousStatement: null, nextStatement: null, colour: CG,
  }, (b) => `ctx.stage.background = ${K.str(b, 'C')};\n`);

  K.define(GAME, 'sprite_add', {
    message0: '新增角色 %1 造型 %2 x %3 y %4 大小 %5',
    args0: [nameArg, { type: 'input_value', name: 'COSTUME', check: 'String' },
      { type: 'input_value', name: 'X', check: 'Number' }, { type: 'input_value', name: 'Y', check: 'Number' },
      { type: 'input_value', name: 'SIZE', check: 'Number' }],
    inputsInline: true, previousStatement: null, nextStatement: null, colour: CG, tooltip: '造型可以放任何 emoji，例如 🐱 🚀 🍎',
  }, (b) => `ctx.stage.addSprite(${K.val(b, 'NAME')}, ${K.val(b, 'COSTUME')}, ${K.val(b, 'X', '0')}, ${K.val(b, 'Y', '0')}, ${K.val(b, 'SIZE', '48')});\n`,
  { ...NAME(), COSTUME: { text: '🐱' }, X: { num: 0 }, Y: { num: 0 }, SIZE: { num: 48 } });

  K.define(GAME, 'sprite_goto', {
    message0: '角色 %1 移到 x %2 y %3',
    args0: [nameArg, { type: 'input_value', name: 'X', check: 'Number' }, { type: 'input_value', name: 'Y', check: 'Number' }],
    inputsInline: true, previousStatement: null, nextStatement: null, colour: CG,
  }, (b) => `{ const s = ${sp(b)}; s.x = Number(${K.val(b, 'X', '0')}); s.y = Number(${K.val(b, 'Y', '0')}); }\n`,
  { ...NAME(), X: { num: 0 }, Y: { num: 0 } });

  K.define(GAME, 'sprite_move', {
    message0: '角色 %1 移動 x %2 y %3',
    args0: [nameArg, { type: 'input_value', name: 'DX', check: 'Number' }, { type: 'input_value', name: 'DY', check: 'Number' }],
    inputsInline: true, previousStatement: null, nextStatement: null, colour: CG,
  }, (b) => `{ const s = ${sp(b)}; s.x += Number(${K.val(b, 'DX', '0')}); s.y += Number(${K.val(b, 'DY', '0')}); }\n`,
  { ...NAME(), DX: { num: 10 }, DY: { num: 0 } });

  K.define(GAME, 'sprite_say', {
    message0: '角色 %1 說 %2',
    args0: [nameArg, { type: 'input_value', name: 'TEXT' }],
    inputsInline: true, previousStatement: null, nextStatement: null, colour: CG,
  }, (b) => `${sp(b)}.sayText = String(${K.val(b, 'TEXT')});\n`, { ...NAME(), TEXT: { text: '你好！' } });

  K.define(GAME, 'sprite_costume', {
    message0: '角色 %1 換造型 %2',
    args0: [nameArg, { type: 'input_value', name: 'COSTUME', check: 'String' }],
    inputsInline: true, previousStatement: null, nextStatement: null, colour: CG,
  }, (b) => `${sp(b)}.costume = String(${K.val(b, 'COSTUME')});\n`, { ...NAME(), COSTUME: { text: '😺' } });

  K.define(GAME, 'sprite_visible', {
    message0: '角色 %1 %2',
    args0: [nameArg, { type: 'field_dropdown', name: 'V', options: [['顯示', 'true'], ['隱藏', 'false']] }],
    inputsInline: true, previousStatement: null, nextStatement: null, colour: CG,
  }, (b) => `${sp(b)}.visible = ${b.getFieldValue('V')};\n`, NAME());

  K.define(GAME, 'sprite_prop', {
    message0: '角色 %1 的 %2',
    args0: [nameArg, { type: 'field_dropdown', name: 'P', options: [['x 座標', 'x'], ['y 座標', 'y'], ['大小', 'size']] }],
    inputsInline: true, output: 'Number', colour: CG,
  }, (b) => [`${sp(b)}.${b.getFieldValue('P')}`, O.MEMBER], NAME());

  K.define(GAME, 'sprite_touch', {
    message0: '角色 %1 碰到 角色 %2 ？',
    args0: [nameArg, { type: 'input_value', name: 'OTHER', check: 'String' }],
    inputsInline: true, output: 'Boolean', colour: CG,
  }, (b) => [`${sp(b)}.touches(ctx.stage.get(${K.val(b, 'OTHER')}))`, O.FUNCTION_CALL], { ...NAME(), OTHER: { text: '蘋果' } });

  K.define(GAME, 'key_pressed', {
    message0: '按鍵 %1 被按下？',
    args0: [{ type: 'field_dropdown', name: 'KEY', options: [['← 左', '左'], ['→ 右', '右'], ['↑ 上', '上'], ['↓ 下', '下'], ['空白鍵', '空白鍵'], ['a', 'a'], ['d', 'd'], ['w', 'w'], ['s', 's']] }],
    output: 'Boolean', colour: CG,
  }, (b) => [`ctx.stage.isKeyDown(${K.str(b, 'KEY')})`, O.FUNCTION_CALL]);

  K.define(GAME, 'pointer_xy', {
    message0: '滑鼠 %1',
    args0: [{ type: 'field_dropdown', name: 'P', options: [['x 座標', 'x'], ['y 座標', 'y']] }],
    output: 'Number', colour: CG,
  }, (b) => [`ctx.stage.pointer.${b.getFieldValue('P')}`, O.MEMBER]);

  K.define(GAME, 'pointer_down', {
    message0: '滑鼠被按下？',
    output: 'Boolean', colour: CG,
  }, () => ['ctx.stage.pointer.down', O.MEMBER]);

  K.define(GAME, 'score_set', {
    message0: '分數 %1 %2',
    args0: [{ type: 'field_dropdown', name: 'M', options: [['設為', 'set'], ['增加', 'add']] }, { type: 'input_value', name: 'N', check: 'Number' }],
    inputsInline: true, previousStatement: null, nextStatement: null, colour: CG,
  }, (b) => b.getFieldValue('M') === 'set'
    ? `ctx.stage.score = Number(${K.val(b, 'N', '0')});\n`
    : `ctx.stage.score = (ctx.stage.score || 0) + Number(${K.val(b, 'N', '0')});\n`, { N: { num: 0 } });

  K.define(GAME, 'score_get', {
    message0: '分數',
    output: 'Number', colour: CG,
  }, () => ['(ctx.stage.score || 0)', O.ATOMIC]);

  // ===== 眼動鼠 =====
  K.define(GAZE, 'gaze_source', {
    message0: '注視點來源 %1',
    args0: [{ type: 'field_dropdown', name: 'S', options: [['滑鼠 / 眼動鼠硬體', 'mouse'], ['網路攝影機（實驗）', 'webcam']] }],
    previousStatement: null, nextStatement: null, colour: CZ,
  }, (b) => b.getFieldValue('S') === 'webcam' ? 'ctx.print(await ctx.gaze.useWebcam());\n' : 'ctx.print(ctx.gaze.useMouse());\n');

  K.define(GAZE, 'gaze_xy', {
    message0: '注視點 %1',
    args0: [{ type: 'field_dropdown', name: 'P', options: [['x 座標', 'x'], ['y 座標', 'y']] }],
    output: 'Number', colour: CZ,
  }, (b) => [`ctx.stage.gaze.${b.getFieldValue('P')}`, O.MEMBER]);

  K.define(GAZE, 'gaze_on', {
    message0: '注視點在角色 %1 上？',
    args0: [nameArg],
    output: 'Boolean', colour: CZ,
  }, (b) => [`${sp(b)}.contains(ctx.stage.gaze.x, ctx.stage.gaze.y)`, O.FUNCTION_CALL], NAME('按鈕'));

  K.define(GAZE, 'gaze_dwell', {
    message0: '注視角色 %1 超過 %2 秒？',
    args0: [nameArg, { type: 'input_value', name: 'SEC', check: 'Number' }],
    inputsInline: true, output: 'Boolean', colour: CZ, tooltip: '眼動鼠常用的「停留點擊」：看著同一個目標夠久就算點擊',
  }, (b) => [`ctx.stage.gazeDwell(${K.val(b, 'NAME')}, ${K.val(b, 'SEC', '1.5')})`, O.FUNCTION_CALL], { ...NAME('按鈕'), SEC: { num: 1.5 } });

  K.define(GAZE, 'gaze_reset', {
    message0: '重新計算角色 %1 的注視時間',
    args0: [nameArg],
    previousStatement: null, nextStatement: null, colour: CZ, tooltip: '觸發停留點擊後使用，避免連續觸發',
  }, (b) => `${sp(b)}.gazeSince = performance.now();\n`, NAME('按鈕'));
})();
