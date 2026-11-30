/**
 * 積木工具箱（BlockKit）—— 定義積木的小幫手
 * 比喻：每個積木都有「外觀」（JSON 定義，長什麼樣子、有幾個洞）
 * 和「翻譯」（generator，把積木翻成 JavaScript）。BlockKit.define 一次把兩件事登記好。
 * 也順便記錄每個積木在工具箱裡的「預設填充值」（shadow），讓拖出來就能用。
 */
(function (global) {
  'use strict';

  const G = javascript.javascriptGenerator;
  const Order = javascript.Order;

  const BlockKit = {
    G, Order,
    /** 各分類的積木清單：{ 分類名: [ {type, inputs} ] } */
    categories: {},

    /**
     * 定義一個積木
     * @param {string} category 工具箱分類
     * @param {string} type 積木代號
     * @param {Object} json Blockly JSON 定義（不含 type）
     * @param {Function} gen 產生程式碼的函式 (block) => code | [code, order]
     * @param {Object} shadows 工具箱預設值，例如 { SQL: { text: 'SELECT 1' } }
     */
    define(category, type, json, gen, shadows = {}) {
      Blockly.common.defineBlocksWithJsonArray([{ type, ...json }]);
      G.forBlock[type] = gen;
      const DEFAULT_VARS = { T: '表', INV: '發票' };
      const varInputs = (json.args0 || [])
        .filter((a) => a.type === 'input_value' && DEFAULT_VARS[a.name])
        .map((a) => [a.name, DEFAULT_VARS[a.name]]);
      (this.categories[category] = this.categories[category] || []).push({ type, shadows, varInputs });
    },

    /** 取得輸入孔的程式碼 */
    val(block, name, fallback = "''", order = Order.NONE) {
      return G.valueToCode(block, name, order) || fallback;
    },

    /** 取得欄位文字並加上引號 */
    str(block, field) {
      return G.quote_(String(block.getFieldValue(field)));
    },

    /** 取得變數名稱 */
    varName(block, field = 'VAR') {
      return G.getVariableName(block.getFieldValue(field));
    },

    /** 把預設值轉成工具箱用的 shadow 積木 */
    shadowFor(spec) {
      if (spec.text !== undefined) return { shadow: { type: 'text', fields: { TEXT: spec.text } } };
      if (spec.num !== undefined) return { shadow: { type: 'math_number', fields: { NUM: spec.num } } };
      if (spec.block) return { block: spec.block };
      return undefined;
    },

    /** 產生某分類的工具箱內容 */
    toolboxContents(category) {
      return (this.categories[category] || []).map(({ type, shadows, varInputs }) => {
        const inputs = {};
        Object.entries(shadows).forEach(([k, v]) => { const s = this.shadowFor(v); if (s) inputs[k] = s; });
        // 「資料表」與「發票」的洞，預先放好常用變數，拖出來就能接
        (varInputs || []).forEach(([name, varName]) => {
          if (!inputs[name]) inputs[name] = { block: { type: 'variables_get', fields: { VAR: { name: varName } } } };
        });
        return { kind: 'block', type, inputs };
      });
    },
  };

  global.BlockKit = BlockKit;
})(window);
