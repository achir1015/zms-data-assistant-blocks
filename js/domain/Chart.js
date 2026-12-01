/**
 * 圖表（Chart）領域模型與繪圖
 * 比喻：Chart 是「一張圖的設計稿」（什麼圖、標題、類別、數值），ChartPainter 是「畫家」，
 * 依預覽區大小畫在 Canvas 上（預覽區、全螢幕都會重新畫，所以永遠清楚）。
 *
 * 顏色：類別色依固定順序指定（不循環產生新色），第 9 類以後合併成「其他」；
 * 單一系列的長條圖只用一個顏色，標題已經說明是什麼。
 */
(function (global) {
  'use strict';

  const SERIES = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#6250d6', '#e34948'];
  const INK = '#0b0b0b', INK2 = '#52514e', MUTED = '#8a8984', GRID = '#e7e6e2', SURFACE = '#fcfcfb';
  const TYPES = { bar: '長條圖', line: '折線圖', donut: '環圈圖' };

  class Chart {
    /**
     * @param {'bar'|'line'|'donut'} type
     * @param {string} title
     * @param {string[]} labels 類別（X 軸）
     * @param {{name:string, values:number[]}[]} series 系列（每個系列一組數值）
     */
    constructor(type, title, labels, series) {
      this.type = TYPES[type] ? type : 'bar';
      this.title = String(title || TYPES[this.type]);
      this.labels = labels.map((l) => String(l));
      this.series = series.map((s) => ({ name: String(s.name), values: s.values.map((v) => Number(v) || 0) }));
    }

    /** 由資料表建立：類別欄位＋一或多個數值欄位（用逗號分開，例如「金額,數量」） */
    static fromTable(type, title, table, labelCol, valueCols) {
      const cols = String(valueCols).split(/[,，、]/).map((s) => s.trim()).filter(Boolean);
      if (!table.columns.includes(labelCol)) throw new Error(`資料表沒有「${labelCol}」欄位。現有欄位：${table.columns.join('、')}`);
      cols.forEach((c) => { if (!table.columns.includes(c)) throw new Error(`資料表沒有「${c}」欄位。現有欄位：${table.columns.join('、')}`); });
      const rows = table.rows.slice(0, 200);
      return new Chart(type, title, rows.map((r) => r[labelCol]), cols.map((c) => ({ name: c, values: rows.map((r) => r[c]) })));
    }

    static fromLists(type, title, labels, values) {
      const L = Array.isArray(labels) ? labels : String(labels).split(/[,，、]/);
      const V = Array.isArray(values) ? values : String(values).split(/[,，、]/);
      return new Chart(type, title, L, [{ name: String(title || '數值'), values: V }]);
    }

    get typeName() { return TYPES[this.type]; }

    /** 環圈圖：超過 8 類時，第 8 類起合併成「其他」 */
    donutSlices() {
      const vals = this.series[0] ? this.series[0].values : [];
      let items = this.labels.map((l, i) => ({ label: l, value: Math.max(0, vals[i] || 0) }));
      if (items.length > 8) {
        const sorted = [...items].sort((a, b) => b.value - a.value);
        const keep = sorted.slice(0, 7);
        const rest = sorted.slice(7).reduce((s, x) => s + x.value, 0);
        items = items.filter((x) => keep.includes(x)).concat([{ label: '其他', value: rest }]);
      }
      return items;
    }

    toTable() {
      const rows = this.labels.map((l, i) => {
        const r = { 類別: l };
        this.series.forEach((s) => { r[s.name] = s.values[i]; });
        return r;
      });
      return DataTable.fromObjects(rows, this.title);
    }

    toString() { return `[${this.typeName}：${this.title}]`; }
  }

  const fmt = (v) => {
    const a = Math.abs(v);
    const short = (x, d) => String(Number(x.toFixed(d)));     // 5.0 → 5
    if (a >= 1e8) return short(v / 1e8, a >= 1e9 ? 0 : 1) + '億';
    if (a >= 1e4) return short(v / 1e4, a >= 1e5 ? 0 : 1) + '萬';
    return Number.isInteger(v) ? v.toLocaleString('zh-TW') : v.toFixed(2);
  };
  const niceMax = (m) => {
    if (m <= 0) return 1;
    const p = Math.pow(10, Math.floor(Math.log10(m)));
    for (const k of [1, 2, 2.5, 5, 10]) if (k * p >= m) return k * p;
    return 10 * p;
  };

  /** 把圖表畫在 canvas 上；回傳「熱區」清單給滑鼠提示用 */
  function paint(canvas, chart, opt = {}) {
    const dpr = window.devicePixelRatio || 1;
    const W = canvas.clientWidth || 640, H = canvas.clientHeight || 400;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    const c = canvas.getContext('2d');
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.fillStyle = SURFACE; c.fillRect(0, 0, W, H);
    const big = W > 900;
    const fs = big ? 18 : 13, ft = big ? 26 : 17;
    const font = (s, w = 400) => `${w} ${s}px "Noto Sans TC","Microsoft JhengHei",sans-serif`;
    const hits = [];
    // 標題
    c.fillStyle = INK; c.font = font(ft, 700); c.textAlign = 'left'; c.textBaseline = 'top';
    c.fillText(chart.title, 16, 12);
    let top = 12 + ft + 14;
    // 圖例（2 個系列以上才需要；一個系列由標題說明）
    const multi = chart.series.length > 1;
    if (multi && chart.type !== 'donut') {
      let x = 16;
      c.font = font(fs);
      chart.series.slice(0, 8).forEach((s, i) => {
        c.fillStyle = SERIES[i]; c.beginPath(); c.roundRect(x, top + 2, 14, 14, 3); c.fill();
        c.fillStyle = INK2; c.fillText(s.name, x + 20, top);
        x += 20 + c.measureText(s.name).width + 22;
      });
      top += fs + 14;
    }
    if (chart.type === 'donut') return paintDonut(c, chart, W, H, top, fs, font, hits);

    const left = big ? 86 : 62, right = 20, bottom = big ? 56 : 44;
    const pw = W - left - right, ph = H - top - bottom;
    const all = chart.series.flatMap((s) => s.values);
    const max = niceMax(Math.max(0, ...all));
    const minV = Math.min(0, ...all);
    const min = minV < 0 ? -niceMax(-minV) : 0;
    const y = (v) => top + ph - ((v - min) / (max - min)) * ph;
    // 格線與 Y 軸刻度（淡淡的，不搶資料的風采）
    c.font = font(fs - 1); c.textAlign = 'right'; c.textBaseline = 'middle';
    for (let k = 0; k <= 4; k++) {
      const v = min + (max - min) * k / 4, yy = Math.round(y(v)) + 0.5;
      c.strokeStyle = v === 0 ? MUTED : GRID; c.lineWidth = 1;
      c.beginPath(); c.moveTo(left, yy); c.lineTo(left + pw, yy); c.stroke();
      c.fillStyle = MUTED; c.fillText(fmt(v), left - 8, yy);
    }
    const n = chart.labels.length || 1;
    const band = pw / n;
    // X 軸標籤（太擠時跳著標）
    c.fillStyle = INK2; c.textAlign = 'center'; c.textBaseline = 'top'; c.font = font(fs - 1);
    const step = Math.max(1, Math.ceil((n * (fs * 4)) / pw));
    chart.labels.forEach((l, i) => {
      if (i % step) return;
      let t = l; while (c.measureText(t).width > band * step - 4 && t.length > 1) t = t.slice(0, -1);
      c.fillText(t === l ? l : t + '…', left + band * (i + 0.5), top + ph + 8);
    });
    if (chart.type === 'bar') {
      const ns = Math.min(8, chart.series.length);
      const groupW = Math.min(band * 0.72, 46 * ns + 2 * (ns - 1));
      const bw = (groupW - 2 * (ns - 1)) / ns;
      chart.series.slice(0, 8).forEach((s, si) => {
        c.fillStyle = SERIES[si];
        s.values.forEach((v, i) => {
          const x = left + band * i + (band - groupW) / 2 + si * (bw + 2);
          const y0 = y(0), y1 = y(v);
          const hgt = Math.abs(y1 - y0);
          const r = Math.min(4, bw / 2, hgt);
          c.beginPath();
          if (v >= 0) c.roundRect(x, y1, bw, hgt, [r, r, 0, 0]); else c.roundRect(x, y0, bw, hgt, [0, 0, r, r]);
          c.fill();
          hits.push({ x, y: Math.min(y0, y1) - 6, w: bw, h: hgt + 12, label: chart.labels[i], series: s.name, value: v });
        });
      });
      // 單一系列且長條不多：在長條上方直接標數值
      if (!multi && n <= 12) {
        c.fillStyle = INK2; c.font = font(fs - 1, 600); c.textAlign = 'center'; c.textBaseline = 'bottom';
        chart.series[0].values.forEach((v, i) => c.fillText(fmt(v), left + band * (i + 0.5), y(Math.max(0, v)) - 4));
      }
    } else {
      chart.series.slice(0, 8).forEach((s, si) => {
        c.strokeStyle = SERIES[si]; c.lineWidth = 2; c.lineJoin = 'round';
        c.beginPath();
        s.values.forEach((v, i) => { const xx = left + band * (i + 0.5); if (i) c.lineTo(xx, y(v)); else c.moveTo(xx, y(v)); });
        c.stroke();
        s.values.forEach((v, i) => {
          const xx = left + band * (i + 0.5), yy = y(v);
          c.fillStyle = SURFACE; c.beginPath(); c.arc(xx, yy, 6, 0, Math.PI * 2); c.fill();
          c.fillStyle = SERIES[si]; c.beginPath(); c.arc(xx, yy, 4, 0, Math.PI * 2); c.fill();
          hits.push({ x: xx - 12, y: yy - 12, w: 24, h: 24, label: chart.labels[i], series: s.name, value: v });
        });
        // 線尾直接標系列名稱（不只靠顏色辨識）
        if (multi && s.values.length) {
          const last = s.values.length - 1;
          c.fillStyle = INK2; c.font = font(fs - 1); c.textAlign = 'right'; c.textBaseline = 'bottom';
          c.fillText(s.name, left + band * (last + 0.5), y(s.values[last]) - 8);
        }
      });
    }
    return hits;
  }

  function paintDonut(c, chart, W, H, top, fs, font, hits) {
    const items = chart.donutSlices();
    const total = items.reduce((s, x) => s + x.value, 0) || 1;
    const legendW = Math.min(W * 0.42, 320);
    const R = Math.max(40, Math.min((W - legendW - 40) / 2, (H - top - 20) / 2));
    const cx = 20 + R, cy = top + (H - top) / 2 - 4;
    let a = -Math.PI / 2;
    items.forEach((it, i) => {
      const da = (it.value / total) * Math.PI * 2;
      c.fillStyle = SERIES[i % 8];
      c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, R, a, a + da); c.closePath(); c.fill();
      // 區塊之間留 2px 的底色縫
      c.strokeStyle = SURFACE; c.lineWidth = 2; c.stroke();
      hits.push({ arc: [cx, cy, R * 0.58, R, a, a + da], label: it.label, series: chart.title, value: it.value, pct: it.value / total });
      a += da;
    });
    c.fillStyle = SURFACE; c.beginPath(); c.arc(cx, cy, R * 0.58, 0, Math.PI * 2); c.fill();
    c.fillStyle = INK; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = font(fs + 6, 700);
    c.fillText(fmt(total), cx, cy - fs * 0.45);
    c.fillStyle = MUTED; c.font = font(fs - 1); c.fillText('合計', cx, cy + fs * 0.8);
    // 圖例：名稱＋數值＋百分比（顏色以外也有文字）
    let ly = Math.max(top, cy - (items.length * (fs + 12)) / 2);
    const lx = cx + R + 30;
    c.textAlign = 'left'; c.textBaseline = 'top';
    items.forEach((it, i) => {
      c.fillStyle = SERIES[i % 8]; c.beginPath(); c.roundRect(lx, ly + 2, 14, 14, 3); c.fill();
      c.fillStyle = INK2; c.font = font(fs);
      c.fillText(`${it.label}　${fmt(it.value)}（${Math.round((it.value / total) * 1000) / 10}%）`, lx + 22, ly);
      ly += fs + 12;
    });
    return hits;
  }

  function hitTest(hits, x, y) {
    for (const h of hits) {
      if (h.arc) {
        const [cx, cy, r0, r1, a0, a1] = h.arc;
        const d = Math.hypot(x - cx, y - cy);
        let a = Math.atan2(y - cy, x - cx);
        if (a < -Math.PI / 2) a += Math.PI * 2;
        if (d >= r0 && d <= r1 && a >= a0 && a <= a1) return h;
      } else if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) return h;
    }
    return null;
  }

  Chart.TYPES = TYPES;
  Chart.SERIES = SERIES;
  global.Chart = Chart;
  global.ChartPainter = { paint, hitTest, fmt };
})(window);
