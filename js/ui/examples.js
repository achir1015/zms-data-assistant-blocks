/**
 * 範例專案（以 Blockly XML 撰寫）
 * 比喻：像食譜書，打開就能照著做，再慢慢改成自己的口味。
 */
(function (global) {
  'use strict';

  const txt = (v) => `<shadow type="text"><field name="TEXT">${v}</field></shadow>`;
  const num = (v) => `<shadow type="math_number"><field name="NUM">${v}</field></shadow>`;
  const val = (name, inner) => `<value name="${name}">${inner}</value>`;
  const varGet = (name) => `<block type="variables_get"><field name="VAR">${name}</field></block>`;
  const rnd = (a, b) => `<block type="math_random_int">${val('FROM', num(a))}${val('TO', num(b))}</block>`;
  const chain = (...blocks) => blocks.reduceRight((next, b) => (next ? b.replace(/<\/block>$/, `<next>${next}</next></block>`) : b), '');
  const wrap = (body) => `<xml xmlns="https://developers.google.com/blockly/xml"><block type="ctrl_print" x="30" y="30">${val('V', txt('開始'))}${body ? `<next>${body}</next>` : ''}</block></xml>`;
  const print = (inner) => `<block type="ctrl_print">${val('V', inner)}</block>`;
  const setVar = (name, inner) => `<block type="variables_set"><field name="VAR">${name}</field>${val('VALUE', inner)}</block>`;

  const examples = {
    '🧾 發票開立與統計': wrap(chain(
      setVar('發票', `<block type="invoice_create"><field name="TAX">true</field>${val('NO', txt('AB12345678'))}${val('DATE', txt('2026-11-30'))}${val('UBN', txt('04595257'))}</block>`),
      `<block type="invoice_add_item"><field name="VAR">發票</field>${val('NAME', txt('咖啡豆'))}${val('QTY', num(2))}${val('PRICE', num(450))}</block>`,
      `<block type="invoice_add_item"><field name="VAR">發票</field>${val('NAME', txt('濾紙'))}${val('QTY', num(3))}${val('PRICE', num(80))}</block>`,
      print(`<block type="text_join"><mutation items="2"></mutation>${val('ADD0', txt('總計：'))}${val('ADD1', `<block type="invoice_prop"><field name="P">total</field>${val('INV', varGet('發票'))}</block>`)}</block>`),
      print(`<block type="text_join"><mutation items="2"></mutation>${val('ADD0', txt('稅額：'))}${val('ADD1', `<block type="invoice_prop"><field name="P">tax</field>${val('INV', varGet('發票'))}</block>`)}</block>`),
      print(`<block type="text_join"><mutation items="2"></mutation>${val('ADD0', txt('檢查結果：'))}${val('ADD1', `<block type="invoice_validate">${val('INV', varGet('發票'))}</block>`)}</block>`),
      `<block type="invoice_show">${val('INV', varGet('發票'))}</block>`,
      `<block type="invoice_save">${val('INV', varGet('發票'))}</block>`,
      `<block type="table_show">${val('T', '<block type="invoice_book_table"></block>')}</block>`,
    )),

    '📊 銷售資料分析（CSV）': wrap(chain(
      setVar('表', '<block type="table_from_csv"><field name="CSV">品名,類別,金額&#10;咖啡,飲料,120&#10;蛋糕,點心,90&#10;紅茶,飲料,60&#10;餅乾,點心,45&#10;拿鐵,飲料,140</field></block>'),
      `<block type="table_add_row"><field name="VAR">表</field>${val('ROW', txt('品名=奶茶, 類別=飲料, 金額=70'))}</block>`,
      print(`<block type="text_join"><mutation items="2"></mutation>${val('ADD0', txt('全部金額總和：'))}${val('ADD1', `<block type="table_aggregate"><field name="FN">SUM</field>${val('T', varGet('表'))}${val('COL', txt('金額'))}</block>`)}</block>`),
      `<block type="table_show">${val('T', `<block type="table_group_sum">${val('T', varGet('表'))}${val('G', txt('類別'))}${val('S', txt('金額'))}</block>`)}</block>`,
      `<block type="table_show">${val('T', `<block type="table_sort"><field name="DIR">DESC</field>${val('T', `<block type="table_filter"><field name="OP">=</field>${val('T', varGet('表'))}${val('COL', txt('類別'))}${val('V', txt('飲料'))}</block>`)}${val('COL', txt('金額'))}</block>`)}</block>`,
    )),

    '📈 銷售圖表（長條圖、環圈圖）': wrap(chain(
      setVar('表', '<block type="table_from_csv"><field name="CSV">月份,類別,金額,數量&#10;9月,飲料,32000,410&#10;9月,點心,18000,260&#10;10月,飲料,41000,520&#10;10月,點心,21000,300&#10;11月,飲料,46500,590&#10;11月,點心,26800,350</field></block>'),
      `<block type="chart_table"><field name="TYPE">bar</field>${val('TITLE', txt('各類別營業額'))}${val('T', `<block type="table_group_sum">${val('T', varGet('表'))}${val('G', txt('類別'))}${val('S', txt('金額'))}</block>`)}${val('X', txt('類別'))}${val('Y', txt('金額合計'))}</block>`,
      `<block type="chart_table"><field name="TYPE">line</field>${val('TITLE', txt('每月營業額'))}${val('T', `<block type="table_group_sum">${val('T', varGet('表'))}${val('G', txt('月份'))}${val('S', txt('金額'))}</block>`)}${val('X', txt('月份'))}${val('Y', txt('金額合計'))}</block>`,
      `<block type="chart_lists"><field name="TYPE">donut</field>${val('TITLE', txt('來客年齡'))}${val('L', txt('學生,上班族,銀髮族,其他'))}${val('V', txt('35,42,15,8'))}</block>`,
      `<block type="preview_title">${val('V', `<block type="text_join"><mutation items="3"></mutation>${val('ADD0', txt('三個月營業額 '))}${val('ADD1', `<block type="table_aggregate"><field name="FN">SUM</field>${val('T', varGet('表'))}${val('COL', txt('金額'))}</block>`)}${val('ADD2', txt(' 元'))}</block>`)}</block>`,
    )),

    '🗄️ 資料庫 SQL 查詢': wrap(chain(
      '<block type="db_use_local"></block>',
      `<block type="table_show">${val('T', `<block type="db_query">${val('SQL', txt('SELECT c.name, SUM(s.qty * s.price) AS amount FROM sales AS s JOIN customers AS c ON s.customer_id = c.id GROUP BY c.name ORDER BY amount DESC'))}${val('P', '<block type="lists_create_with"><mutation items="0"></mutation></block>')}</block>`)}</block>`,
      `<block type="table_show">${val('T', `<block type="db_query">${val('SQL', txt('SELECT * FROM sales WHERE price &gt; ?'))}${val('P', `<block type="lists_create_with"><mutation items="1"></mutation>${val('ADD0', num(50))}</block>`)}</block>`)}</block>`,
    )),

    '🍎 接蘋果遊戲（方向鍵）': `<xml xmlns="https://developers.google.com/blockly/xml"><block type="stage_reset" x="30" y="30"><next>${chain(
      '<block type="stage_background"><field name="C">#bae6fd</field></block>',
      `<block type="sprite_add">${val('NAME', txt('貓咪'))}${val('COSTUME', txt('🐱'))}${val('X', num(0))}${val('Y', num(-140))}${val('SIZE', num(56))}</block>`,
      `<block type="sprite_add">${val('NAME', txt('蘋果'))}${val('COSTUME', txt('🍎'))}${val('X', num(0))}${val('Y', num(170))}${val('SIZE', num(40))}</block>`,
      `<block type="score_set"><field name="M">set</field>${val('N', num(0))}</block>`,
      `<block type="ctrl_forever"><statement name="DO">${chain(
        `<block type="controls_if"><value name="IF0"><block type="key_pressed"><field name="KEY">左</field></block></value><statement name="DO0"><block type="sprite_move">${val('NAME', txt('貓咪'))}${val('DX', num(-8))}${val('DY', num(0))}</block></statement></block>`,
        `<block type="controls_if"><value name="IF0"><block type="key_pressed"><field name="KEY">右</field></block></value><statement name="DO0"><block type="sprite_move">${val('NAME', txt('貓咪'))}${val('DX', num(8))}${val('DY', num(0))}</block></statement></block>`,
        `<block type="sprite_move">${val('NAME', txt('蘋果'))}${val('DX', num(0))}${val('DY', num(-4))}</block>`,
        `<block type="controls_if"><value name="IF0"><block type="sprite_touch">${val('NAME', txt('貓咪'))}${val('OTHER', txt('蘋果'))}</block></value><statement name="DO0">${chain(
          `<block type="score_set"><field name="M">add</field>${val('N', num(1))}</block>`,
          `<block type="sprite_goto">${val('NAME', txt('蘋果'))}${val('X', rnd(-220, 220))}${val('Y', num(170))}</block>`,
        )}</statement></block>`,
        `<block type="controls_if"><value name="IF0"><block type="logic_compare"><field name="OP">LT</field><value name="A"><block type="sprite_prop"><field name="P">y</field>${val('NAME', txt('蘋果'))}</block></value>${val('B', num(-180))}</block></value><statement name="DO0"><block type="sprite_goto">${val('NAME', txt('蘋果'))}${val('X', rnd(-220, 220))}${val('Y', num(170))}</block></statement></block>`,
      )}</statement></block>`,
    )}</next></block></xml>`,

    '👁️ 眼動鼠停留點擊': `<xml xmlns="https://developers.google.com/blockly/xml"><block type="stage_reset" x="30" y="30"><next>${chain(
      '<block type="gaze_source"><field name="S">mouse</field></block>',
      `<block type="sprite_add">${val('NAME', txt('按鈕'))}${val('COSTUME', txt('🔴'))}${val('X', num(-120))}${val('Y', num(0))}${val('SIZE', num(90))}</block>`,
      `<block type="sprite_add">${val('NAME', txt('燈泡'))}${val('COSTUME', txt('⚫'))}${val('X', num(120))}${val('Y', num(0))}${val('SIZE', num(90))}</block>`,
      `<block type="sprite_say">${val('NAME', txt('按鈕'))}${val('TEXT', txt('盯著我 1.5 秒'))}</block>`,
      `<block type="ctrl_forever"><statement name="DO"><block type="controls_if"><value name="IF0"><block type="gaze_dwell">${val('NAME', txt('按鈕'))}${val('SEC', num(1.5))}</block></value><statement name="DO0">${chain(
        `<block type="sprite_costume">${val('NAME', txt('燈泡'))}${val('COSTUME', txt('💡'))}</block>`,
        `<block type="sprite_say">${val('NAME', txt('燈泡'))}${val('TEXT', txt('亮了！'))}</block>`,
        `<block type="gaze_reset">${val('NAME', txt('按鈕'))}</block>`,
        `<block type="ctrl_wait">${val('SEC', num(1))}</block>`,
        `<block type="sprite_costume">${val('NAME', txt('燈泡'))}${val('COSTUME', txt('⚫'))}</block>`,
        `<block type="sprite_say">${val('NAME', txt('燈泡'))}${val('TEXT', txt(''))}</block>`,
      )}</statement></block></statement></block>`,
    )}</next></block></xml>`,

    '📷 視訊變裝秀（鏡頭）': `<xml xmlns="https://developers.google.com/blockly/xml"><block type="stage_reset" x="30" y="30"><next>${chain(
      '<block type="video_mode"><field name="M">on</field></block>',
      `<block type="video_transparency">${val('P', num(20))}</block>`,
      `<block type="sprite_add">${val('NAME', txt('帽子'))}${val('COSTUME', txt('🎩'))}${val('X', num(0))}${val('Y', num(110))}${val('SIZE', num(90))}</block>`,
      `<block type="sprite_add">${val('NAME', txt('眼鏡'))}${val('COSTUME', txt('🕶️'))}${val('X', num(0))}${val('Y', num(30))}${val('SIZE', num(70))}</block>`,
      `<block type="sprite_say">${val('NAME', txt('帽子'))}${val('TEXT', txt('把臉對準帽子下面！'))}</block>`,
      print(txt('提示：沒在執行時，可以直接用滑鼠在舞台上拖曳帽子和眼鏡，對準自己的臉')),
    )}</next></block></xml>`,

    '🔌 ESP32-S3 LED 閃爍': wrap(chain(
      '<block type="serial_connect"><field name="BAUD">115200</field></block>',
      print(`<block type="serial_ask">${val('TEXT', txt('PING'))}${val('SEC', num(2))}</block>`),
      `<block type="controls_repeat_ext">${val('TIMES', num(5))}<statement name="DO">${chain(
        '<block type="serial_led"><field name="V">1</field></block>',
        `<block type="ctrl_wait">${val('SEC', num(0.5))}</block>`,
        '<block type="serial_led"><field name="V">0</field></block>',
        `<block type="ctrl_wait">${val('SEC', num(0.5))}</block>`,
      )}</statement></block>`,
      print(`<block type="text_join"><mutation items="2"></mutation>${val('ADD0', txt('類比腳位 1：'))}${val('ADD1', `<block type="serial_adc">${val('PIN', num(1))}</block>`)}</block>`),
    )),
  };

  global.Examples = examples;
})(window);
