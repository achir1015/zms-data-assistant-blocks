/**
 * 資料表（DataTable）領域模型
 * 比喻：就像一張 Google 試算表的工作表 —— 有「欄位標題列」(columns) 與很多「資料列」(rows)。
 * 每一列是一個物件，例如 { 品名: '咖啡', 金額: 120 }。
 * 所有操作都「回傳新的資料表」，不改動原本的表（像複製一份工作表再加工），方便積木串接。
 */
(function (global) {
  'use strict';

  class DataTable {
    /**
     * @param {string[]} columns 欄位名稱
     * @param {Object[]} rows 資料列
     * @param {string} name 資料表名稱（顯示用）
     */
    constructor(columns = [], rows = [], name = '資料表') {
      this.columns = [...columns];
      this.rows = rows.map((r) => ({ ...r }));
      this.name = name;
    }

    /** 由物件陣列建立（欄位自動取所有鍵的聯集） */
    static fromObjects(objects, name) {
      const list = Array.isArray(objects) ? objects : [];
      const cols = [];
      list.forEach((o) => Object.keys(o || {}).forEach((k) => { if (!cols.includes(k)) cols.push(k); }));
      return new DataTable(cols, list, name);
    }

    /** 由 CSV 文字建立（第一行為標題；支援雙引號包住的逗號） */
    static fromCSV(text, name) {
      const lines = DataTable.parseCSV(String(text || '').trim());
      if (lines.length === 0) return new DataTable([], [], name);
      const [header, ...body] = lines;
      const rows = body
        .filter((cells) => cells.some((c) => c !== ''))
        .map((cells) => {
          const row = {};
          header.forEach((h, i) => { row[h] = DataTable.autoValue(cells[i]); });
          return row;
        });
      return new DataTable(header, rows, name);
    }

    /** 簡易 CSV 解析器 */
    static parseCSV(text) {
      const out = [];
      let row = [], cell = '', inQuote = false;
      for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (inQuote) {
          if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
          else if (ch === '"') inQuote = false;
          else cell += ch;
        } else if (ch === '"') inQuote = true;
        else if (ch === ',') { row.push(cell.trim()); cell = ''; }
        else if (ch === '\n' || ch === '\r') {
          if (ch === '\r' && text[i + 1] === '\n') i++;
          row.push(cell.trim()); out.push(row); row = []; cell = '';
        } else cell += ch;
      }
      if (cell !== '' || row.length) { row.push(cell.trim()); out.push(row); }
      return out;
    }

    /** 文字若看起來像數字就轉成數字（像試算表自動判斷格式） */
    static autoValue(v) {
      if (v === undefined || v === null) return '';
      const s = String(v).trim();
      if (s !== '' && /^-?\d+(\.\d+)?$/.test(s)) return Number(s);
      return s;
    }

    /** 取得列數 */
    get count() { return this.rows.length; }

    /** 新增一列（回傳新表） */
    addRow(rowObj) {
      const t = this.clone();
      const row = { ...(rowObj || {}) };
      Object.keys(row).forEach((k) => { if (!t.columns.includes(k)) t.columns.push(k); });
      t.rows.push(row);
      return t;
    }

    /** 依條件篩選 */
    filter(column, op, value) {
      const cmp = DataTable.comparators[op] || DataTable.comparators['='];
      const t = this.clone();
      t.rows = t.rows.filter((r) => cmp(r[column], value));
      return t;
    }

    /** 依欄位排序 */
    sort(column, direction = 'ASC') {
      const t = this.clone();
      const dir = direction === 'DESC' ? -1 : 1;
      t.rows.sort((a, b) => {
        const x = a[column], y = b[column];
        if (typeof x === 'number' && typeof y === 'number') return (x - y) * dir;
        return String(x).localeCompare(String(y), 'zh-Hant') * dir;
      });
      return t;
    }

    /** 只保留指定欄位（以逗號分隔） */
    pick(columnsText) {
      const cols = String(columnsText).split(/[,，]/).map((s) => s.trim()).filter(Boolean);
      return new DataTable(cols, this.rows.map((r) => {
        const o = {}; cols.forEach((c) => { o[c] = r[c]; }); return o;
      }), this.name);
    }

    /** 取前 N 列 */
    head(n) {
      const t = this.clone();
      t.rows = t.rows.slice(0, Math.max(0, Number(n) || 0));
      return t;
    }

    /** 欄位統計：總和、平均、最大、最小、筆數 */
    aggregate(column, fn) {
      const nums = this.rows.map((r) => Number(r[column])).filter((n) => !Number.isNaN(n));
      switch (fn) {
        case 'SUM': return nums.reduce((a, b) => a + b, 0);
        case 'AVG': return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : 0;
        case 'MAX': return nums.length ? Math.max(...nums) : 0;
        case 'MIN': return nums.length ? Math.min(...nums) : 0;
        case 'COUNT': default: return this.rows.length;
      }
    }

    /** 分組加總（像樞紐分析表） */
    groupSum(groupColumn, sumColumn) {
      const map = new Map();
      this.rows.forEach((r) => {
        const key = r[groupColumn];
        map.set(key, (map.get(key) || 0) + (Number(r[sumColumn]) || 0));
      });
      const rows = [...map.entries()].map(([k, v]) => ({ [groupColumn]: k, [sumColumn + '合計']: v }));
      return new DataTable([groupColumn, sumColumn + '合計'], rows, this.name + '（分組）');
    }

    /** 取得某列某欄的值（列號從 1 開始，貼近一般人的習慣） */
    cell(rowNumber, column) {
      const r = this.rows[(Number(rowNumber) || 1) - 1];
      return r ? r[column] : '';
    }

    /** 取得整欄成清單 */
    columnValues(column) {
      return this.rows.map((r) => r[column]);
    }

    /** 轉成 CSV 文字 */
    toCSV() {
      const esc = (v) => {
        const s = v === undefined || v === null ? '' : String(v);
        return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
      };
      return [this.columns.map(esc).join(','), ...this.rows.map((r) => this.columns.map((c) => esc(r[c])).join(','))].join('\n');
    }

    clone() { return new DataTable(this.columns, this.rows, this.name); }

    toString() { return `[資料表 ${this.name}：${this.count} 列 × ${this.columns.length} 欄]`; }
  }

  /** 比較運算子對照表 */
  DataTable.comparators = {
    '=': (a, b) => String(a) === String(b),
    '!=': (a, b) => String(a) !== String(b),
    '>': (a, b) => Number(a) > Number(b),
    '>=': (a, b) => Number(a) >= Number(b),
    '<': (a, b) => Number(a) < Number(b),
    '<=': (a, b) => Number(a) <= Number(b),
    CONTAINS: (a, b) => String(a).includes(String(b)),
  };

  global.DataTable = DataTable;
})(window);
