/**
 * 舞台（Stage）與角色（Sprite）領域模型 —— 給遊戲與眼動鼠應用
 * 比喻：Stage 是「舞台」，Sprite 是「演員」。座標和 Scratch 一樣：
 * 舞台正中央是 (0, 0)，往右 x 變大、往上 y 變大，範圍 x: -240~240、y: -180~180。
 */
(function (global) {
  'use strict';

  const W = 480, H = 360;

  class Sprite {
    constructor(name, costume = '🐱', x = 0, y = 0, size = 48) {
      this.name = name;
      this.costume = costume; // 造型：用 emoji 當角色圖案，免去圖檔
      this.x = x; this.y = y;
      this.size = size;
      this.sayText = '';
      this.visible = true;
      this.gazeSince = 0; // 注視開始時間（毫秒），0 表示目前沒被注視
    }

    /** 兩個角色是否碰到（以圓形距離判斷） */
    touches(other) {
      if (!other || !this.visible || !other.visible) return false;
      const d = Math.hypot(this.x - other.x, this.y - other.y);
      return d < (this.size + other.size) / 2 * 0.8;
    }

    /** 某個點是否在角色上 */
    contains(px, py) {
      return Math.hypot(this.x - px, this.y - py) < this.size / 2;
    }
  }

  class Stage {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.sprites = new Map();
      this.background = '#ffffff';
      this.pointer = { x: 0, y: 0, down: false }; // 滑鼠位置（舞台座標）
      this.gaze = { x: 0, y: 0, source: 'mouse' }; // 注視點（眼動鼠/眼動儀）
      this.keys = new Set();
      this.score = null;
      this.selected = '';          // 角色區選取的角色
      this.running = false;        // 執行中不能用滑鼠拖曳角色（和 Scratch 的編輯模式一樣）
      this.onChange = null;        // 角色有變化時通知角色區更新
      this.video = null;           // 視訊（鏡頭畫面當舞台背景）
      this.videoMode = 'off';      // on 開啟（鏡像）、flip 翻轉（不鏡像）、off 關閉
      this.videoAlpha = 0.5;       // 1＝不透明
      this.bindInput();
      this.loop = this.loop.bind(this);
      requestAnimationFrame(this.loop);
    }

    /** 畫面座標 → 舞台座標 */
    toStage(clientX, clientY) {
      const r = this.canvas.getBoundingClientRect();
      const x = ((clientX - r.left) / r.width) * W - W / 2;
      const y = H / 2 - ((clientY - r.top) / r.height) * H;
      return { x: Math.round(x), y: Math.round(y) };
    }

    bindInput() {
      const onMove = (e) => {
        const p = this.toStage(e.clientX, e.clientY);
        this.pointer.x = p.x; this.pointer.y = p.y;
        // 眼動鼠硬體（如 Tobii、頭控滑鼠）通常就是移動系統游標，所以預設注視點 = 滑鼠
        if (this.gaze.source === 'mouse') { this.gaze.x = p.x; this.gaze.y = p.y; }
      };
      let drag = null;
      this.canvas.addEventListener('pointermove', (e) => {
        onMove(e);
        if (drag) {
          const s = this.get(drag.name);
          if (s) { s.x = Math.round(this.pointer.x - drag.dx); s.y = Math.round(this.pointer.y - drag.dy); this.changed(); }
        }
      });
      this.canvas.addEventListener('pointerdown', (e) => {
        onMove(e); this.pointer.down = true;
        // 沒在執行時：按住角色可以拖曳搬家（像 Scratch），也會在角色區選取它
        const hit = [...this.sprites.values()].reverse().find((s) => s.visible && s.contains(this.pointer.x, this.pointer.y));
        if (hit) {
          this.selected = hit.name; this.changed();
          if (!this.running) { drag = { name: hit.name, dx: this.pointer.x - hit.x, dy: this.pointer.y - hit.y }; this.canvas.setPointerCapture(e.pointerId); }
        }
      });
      window.addEventListener('pointerup', () => { this.pointer.down = false; drag = null; });
      window.addEventListener('keydown', (e) => {
        if (document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
        this.keys.add(Stage.normalizeKey(e.key));
      });
      window.addEventListener('keyup', (e) => this.keys.delete(Stage.normalizeKey(e.key)));
      window.addEventListener('blur', () => this.keys.clear());
    }

    static normalizeKey(k) {
      const map = { ArrowUp: '上', ArrowDown: '下', ArrowLeft: '左', ArrowRight: '右', ' ': '空白鍵' };
      return map[k] || String(k).toLowerCase();
    }

    /** 由外部（例如 WebGazer）更新注視點，傳入畫面座標 */
    setGazeFromClient(clientX, clientY) {
      const p = this.toStage(clientX, clientY);
      this.gaze.x = p.x; this.gaze.y = p.y;
    }

    reset() {
      this.sprites.clear();
      this.background = '#ffffff';
      this.score = null;
      this.selected = '';
      this.changed();
    }

    addSprite(name, costume, x, y, size) {
      const s = new Sprite(String(name), costume, Number(x) || 0, Number(y) || 0, Number(size) || 48);
      this.sprites.set(s.name, s);
      if (!this.selected) this.selected = s.name;
      this.changed();
      return s;
    }

    /** 通知角色區：角色有新增、移動、改變（最多每 0.15 秒更新一次，不拖慢遊戲） */
    changed() {
      if (!this.onChange || this._chg) return;
      this._chg = setTimeout(() => { this._chg = 0; this.onChange(); }, 150);
    }

    // ------------------------------------------------------------ 視訊（鏡頭畫面當舞台背景，和 Scratch 的「視訊偵測」一樣）
    /** @param {'on'|'flip'|'off'} mode 開啟（鏡像，像照鏡子）、翻轉（不鏡像）、關閉 */
    async setVideo(mode) {
      this.videoMode = mode;
      if (mode === 'off') { this.stopVideo(); return '視訊已關閉'; }
      if (this.video) return mode === 'on' ? '視訊已開啟（鏡像）' : '視訊已翻轉（不鏡像）';
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw new Error('這個瀏覽器不能使用鏡頭');
      let stream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480, facingMode: 'user' }, audio: false });
      } catch (e) {
        this.videoMode = 'off';
        throw new Error('無法開啟鏡頭：請確認有接上攝影機，並允許使用相機（' + (e.name === 'NotAllowedError' ? '被拒絕' : e.message) + '）');
      }
      const v = document.createElement('video');
      v.muted = true; v.playsInline = true; v.srcObject = stream;
      await v.play().catch(() => 0);
      this.video = v;
      return mode === 'on' ? '視訊已開啟（鏡像）' : '視訊已開啟（不鏡像）';
    }

    setVideoTransparency(pct) {
      this.videoAlpha = 1 - Math.max(0, Math.min(100, Number(pct) || 0)) / 100;
    }

    stopVideo() {
      if (this.video && this.video.srcObject) this.video.srcObject.getTracks().forEach((t) => t.stop());
      this.video = null;
      this.videoMode = 'off';
    }

    get(name) { return this.sprites.get(String(name)); }

    isKeyDown(key) { return this.keys.has(String(key).toLowerCase()) || this.keys.has(String(key)); }

    /** 注視點停留在角色上超過幾秒（眼動鼠的「停留點擊」） */
    gazeDwell(name, seconds) {
      const s = this.get(name);
      if (!s || !s.gazeSince) return false;
      return (performance.now() - s.gazeSince) / 1000 >= Number(seconds);
    }

    /** 每一格畫面：更新注視狀態並重畫 */
    loop(now) {
      this.sprites.forEach((s) => {
        const over = s.visible && s.contains(this.gaze.x, this.gaze.y);
        if (over && !s.gazeSince) s.gazeSince = now;
        if (!over) s.gazeSince = 0;
      });
      this.draw(now);
      requestAnimationFrame(this.loop);
    }

    draw(now) {
      const c = this.ctx;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.fillStyle = this.background;
      c.fillRect(0, 0, W, H);
      // 視訊畫面（在角色下面）
      if (this.video && this.video.readyState >= 2 && this.videoAlpha > 0) {
        c.save();
        c.globalAlpha = this.videoAlpha;
        if (this.videoMode === 'on') { c.translate(W, 0); c.scale(-1, 1); }
        c.drawImage(this.video, 0, 0, W, H);
        c.restore();
      }
      c.translate(W / 2, H / 2);
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      this.sprites.forEach((s) => {
        if (!s.visible) return;
        const sx = s.x, sy = -s.y;
        // 被注視時畫出進度圈，讓使用者知道「再看久一點就會觸發」
        if (s.gazeSince) {
          const t = Math.min(1, (now - s.gazeSince) / 1500);
          c.strokeStyle = 'rgba(37,99,235,.8)'; c.lineWidth = 4;
          c.beginPath(); c.arc(sx, sy, s.size / 2 + 6, -Math.PI / 2, -Math.PI / 2 + t * Math.PI * 2); c.stroke();
        }
        c.font = `${s.size}px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif`;
        c.fillText(s.costume, sx, sy);
        if (s.sayText) this.drawBubble(sx, sy - s.size / 2 - 8, s.sayText);
      });
      if (this.score !== null) {
        c.font = 'bold 18px sans-serif'; c.fillStyle = '#111'; c.textAlign = 'left';
        c.fillText('分數：' + this.score, -W / 2 + 10, -H / 2 + 18);
      }
      // 注視點準星
      c.strokeStyle = 'rgba(220,38,38,.6)'; c.lineWidth = 2;
      c.beginPath(); c.arc(this.gaze.x, -this.gaze.y, 8, 0, Math.PI * 2); c.stroke();
    }

    drawBubble(x, y, text) {
      const c = this.ctx;
      c.font = '15px sans-serif';
      const w = c.measureText(text).width + 16;
      c.fillStyle = '#fff'; c.strokeStyle = '#555'; c.lineWidth = 1.5;
      c.beginPath(); c.roundRect(x - w / 2, y - 26, w, 24, 8); c.fill(); c.stroke();
      c.fillStyle = '#111'; c.textAlign = 'center';
      c.fillText(text, x, y - 14);
    }
  }

  Stage.WIDTH = W; Stage.HEIGHT = H;
  global.Stage = Stage;
  global.Sprite = Sprite;
})(window);
