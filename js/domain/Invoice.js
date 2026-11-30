/**
 * 發票（Invoice）與發票簿（InvoiceBook）領域模型
 * 比喻：Invoice 是「一張發票」，InvoiceBook 是「放發票的資料夾」。
 * 發票自己知道怎麼算未稅、稅額、總計，也知道自己的號碼與統編是否合法 ——
 * 規則放在領域物件裡，積木只負責「叫它做事」。
 */
(function (global) {
  'use strict';

  /** 台灣統一編號檢查（財政部 2023 新規：加權和可被 5 整除） */
  function isValidUBN(ubn) {
    const s = String(ubn || '').trim();
    if (!/^\d{8}$/.test(s)) return false;
    const weights = [1, 2, 1, 2, 1, 2, 4, 1];
    const digitSum = (n) => Math.floor(n / 10) + (n % 10);
    let sum = 0;
    for (let i = 0; i < 8; i++) sum += digitSum(Number(s[i]) * weights[i]);
    if (sum % 5 === 0) return true;
    // 第 7 碼為 7 時的特殊規則（7×4=28 → 2+8=10，可視為 1 或 0）
    return s[6] === '7' && (sum + 1) % 5 === 0;
  }

  /** 發票號碼：兩個大寫英文字 + 8 碼數字，例如 AB12345678 */
  function isValidInvoiceNumber(no) {
    return /^[A-Z]{2}\d{8}$/.test(String(no || '').trim().toUpperCase());
  }

  class Invoice {
    /**
     * @param {Object} p
     * @param {string} p.number 發票號碼
     * @param {string} p.date 日期 yyyy-mm-dd
     * @param {string} p.buyerUBN 買方統編（可空白，表示一般消費者）
     * @param {number} p.taxRate 稅率（預設 0.05）
     * @param {boolean} p.taxIncluded 金額是否為含稅價
     */
    constructor({ number = '', date = '', buyerUBN = '', taxRate = 0.05, taxIncluded = true, items = [] } = {}) {
      this.number = String(number).toUpperCase();
      this.date = date || new Date().toISOString().slice(0, 10);
      this.buyerUBN = String(buyerUBN || '');
      this.taxRate = Number(taxRate);
      this.taxIncluded = Boolean(taxIncluded);
      this.items = items.map((it) => ({ ...it }));
    }

    /** 加入品項 */
    addItem(name, qty, unitPrice) {
      this.items.push({ 品名: String(name), 數量: Number(qty) || 0, 單價: Number(unitPrice) || 0 });
      return this;
    }

    /** 品項金額合計（依輸入價格） */
    get subtotalRaw() {
      return this.items.reduce((s, it) => s + it.數量 * it.單價, 0);
    }

    /** 總計（含稅） */
    get total() {
      return this.taxIncluded ? Math.round(this.subtotalRaw) : Math.round(this.subtotalRaw * (1 + this.taxRate));
    }

    /** 未稅金額 */
    get untaxed() {
      return this.taxIncluded ? Math.round(this.subtotalRaw / (1 + this.taxRate)) : Math.round(this.subtotalRaw);
    }

    /** 稅額 */
    get tax() { return this.total - this.untaxed; }

    /** 驗證結果：回傳問題清單（空陣列表示沒問題） */
    validate() {
      const problems = [];
      if (!isValidInvoiceNumber(this.number)) problems.push(`發票號碼「${this.number}」格式錯誤（應為 2 英文 + 8 數字）`);
      if (this.buyerUBN && !isValidUBN(this.buyerUBN)) problems.push(`買方統編「${this.buyerUBN}」檢查碼錯誤`);
      if (this.items.length === 0) problems.push('發票沒有任何品項');
      return problems;
    }

    /** 轉成資料表的一列 */
    toRow() {
      return {
        發票號碼: this.number, 日期: this.date, 買方統編: this.buyerUBN,
        品項數: this.items.length, 未稅: this.untaxed, 稅額: this.tax, 總計: this.total,
      };
    }

    toString() { return `[發票 ${this.number} 總計 ${this.total} 元]`; }
  }

  /** 發票簿：存在瀏覽器 localStorage（像抽屜），重新整理也不會消失 */
  class InvoiceBook {
    constructor(storageKey = 'dab.invoices') {
      this.storageKey = storageKey;
    }

    load() {
      try {
        const raw = JSON.parse(localStorage.getItem(this.storageKey) || '[]');
        return raw.map((o) => new Invoice(o));
      } catch (e) { return []; }
    }

    save(invoice) {
      const list = this.load().filter((i) => i.number !== invoice.number);
      list.push(invoice);
      localStorage.setItem(this.storageKey, JSON.stringify(list));
      return list.length;
    }

    clear() { localStorage.removeItem(this.storageKey); }

    /** 整本發票簿轉成資料表 */
    toTable() {
      return DataTable.fromObjects(this.load().map((i) => i.toRow()), '發票簿');
    }
  }

  global.Invoice = Invoice;
  global.InvoiceBook = InvoiceBook;
  global.TaxRules = { isValidUBN, isValidInvoiceNumber };
})(window);
