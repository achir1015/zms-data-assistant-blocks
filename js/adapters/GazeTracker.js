/**
 * 注視點來源（眼動鼠 / 眼動儀）
 * 比喻：注視點就像「雷射筆的紅點」，來源可以換：
 *   - 滑鼠來源（預設）：眼動儀、頭控滑鼠、眼動鼠硬體大多會直接移動系統游標，所以直接用游標位置即可。
 *   - 網路攝影機來源（實驗）：載入 WebGazer.js 用鏡頭估計視線，需要使用者同意開啟攝影機並校正。
 */
(function (global) {
  'use strict';

  const WEBGAZER_URL = 'https://webgazer.cs.brown.edu/webgazer.js';

  class GazeTracker {
    constructor(stage) { this.stage = stage; this.webgazer = null; }

    useMouse() {
      if (this.webgazer) { try { this.webgazer.pause(); } catch (e) { /* 忽略 */ } }
      this.stage.gaze.source = 'mouse';
      return '注視點來源：滑鼠 / 眼動鼠硬體';
    }

    /** 動態載入 WebGazer（只有用到才下載，平常不佔流量） */
    async useWebcam() {
      if (!global.webgazer) {
        await new Promise((resolve, reject) => {
          const s = document.createElement('script');
          s.src = WEBGAZER_URL; s.onload = resolve;
          s.onerror = () => reject(new Error('無法載入 WebGazer，請確認網路'));
          document.head.appendChild(s);
        });
      }
      this.webgazer = global.webgazer;
      this.stage.gaze.source = 'webcam';
      await this.webgazer
        .setGazeListener((data) => { if (data) this.stage.setGazeFromClient(data.x, data.y); })
        .begin();
      this.webgazer.showPredictionPoints(false);
      return '注視點來源：網路攝影機（請先看著游標點擊畫面數次以校正）';
    }
  }

  global.GazeTracker = GazeTracker;
})(window);
