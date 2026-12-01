/**
 * 「視訊」分類積木：鏡頭畫面當舞台背景（和 Scratch 的「視訊偵測」擴展一樣），適合做變裝秀、體感遊戲原型
 */
(function () {
  'use strict';
  const K = BlockKit, CAT = '視訊', C = '#0fb5c4';

  K.define(CAT, 'video_mode', {
    message0: '視訊 %1',
    args0: [{ type: 'field_dropdown', name: 'M', options: [['開啟（像照鏡子）', 'on'], ['翻轉（不鏡像）', 'flip'], ['關閉', 'off']] }],
    previousStatement: null, nextStatement: null, colour: C,
    tooltip: '第一次開啟會詢問是否允許使用相機',
  }, (b) => `ctx.print(await ctx.stage.setVideo('${b.getFieldValue('M')}'));\n`);

  K.define(CAT, 'video_transparency', {
    message0: '視訊透明度設為 %1 %%',
    args0: [{ type: 'input_value', name: 'P', check: 'Number' }],
    previousStatement: null, nextStatement: null, colour: C,
    tooltip: '0＝完全看得到鏡頭畫面，100＝完全透明（看不到）',
  }, (b) => `ctx.stage.setVideoTransparency(${K.val(b, 'P', '50')});\n`, { P: { num: 50 } });
})();
