/**
 * 0.96 吋 OLED（SSD1306 128×64）——舞台模式
 * 比喻：電腦是「印刷廠」，把要顯示的字（中文也行）先印成一張 128×64 的黑白小圖，
 * 再整張用 USB 傳給 ESP32（韌體指令 OLED:IMG:…），板子只負責貼到螢幕上。
 * 同一張圖也放到「結果預覽」，沒接板子也能先看效果。
 */
(function (global) {
  'use strict';

  const W = 128, H = 64;

  class OledScreen {
    constructor() {
      this.canvas = document.createElement('canvas');
      this.canvas.width = W; this.canvas.height = H;
      this.g = this.canvas.getContext('2d');
      this.rows = ['', '', '', ''];
      this.sizes = [16, 16, 16, 16];
      this.clearPixels();
    }

    clearPixels() { this.g.fillStyle = '#000'; this.g.fillRect(0, 0, W, H); }

    clear() { this.rows = ['', '', '', '']; this.redraw(); }

    /** 第 row 行（1～4，每行 16 點高）顯示文字 */
    text(row, s) {
      const r = Math.max(1, Math.min(4, Math.round(Number(row) || 1)));
      this.rows[r - 1] = String(s ?? '');
      this.redraw();
    }

    redraw() {
      const g = this.g;
      this.clearPixels();
      g.fillStyle = '#fff';
      g.textBaseline = 'top';
      g.font = '15px "Microsoft JhengHei","Noto Sans TC","PingFang TC",sans-serif';
      this.rows.forEach((t, i) => { if (t) g.fillText(t, 0, i * 16 + 1, W); });
      // 轉成黑白（OLED 只有亮、不亮兩種）
      const img = g.getImageData(0, 0, W, H);
      for (let i = 0; i < img.data.length; i += 4) {
        const on = img.data[i] > 110 ? 255 : 0;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = on; img.data[i + 3] = 255;
      }
      g.putImageData(img, 0, 0);
    }

    /** SSD1306 的格式：8 頁 × 128 欄，每個位元組是直的 8 個點（最低位在上） → 2048 個十六進位字 */
    toHex() {
      const d = this.g.getImageData(0, 0, W, H).data;
      let out = '';
      for (let page = 0; page < 8; page++) {
        for (let x = 0; x < W; x++) {
          let b = 0;
          for (let bit = 0; bit < 8; bit++) if (d[((page * 8 + bit) * W + x) * 4] > 128) b |= 1 << bit;
          out += (b < 16 ? '0' : '') + b.toString(16);
        }
      }
      return out;
    }
  }

  global.OledScreen = OledScreen;
})(window);
