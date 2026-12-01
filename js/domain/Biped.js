/**
 * 雙足鴨型機器人（Biped，概念參考 XGO-Duck／Microduck：15 顆伺服馬達）與正面模擬圖
 * 關節（15）：每隻腳 5 個（髖轉向、髖側擺、髖前後、膝、踝）×2，頸 1、頭 3（抬頭、轉頭、歪頭），共 14，
 *             再加 1 個「嘴巴」，合計 15。通道：左腳 1～5、右腳 6～10、頸 11、抬頭 12、轉頭 13、歪頭 14、嘴巴 15。
 * 角度 -90～90，0＝站直。動作表為本專案自編；真正的 XGO-Duck 是用神經網路策略每秒 50 次產生目標角度，
 * 這裡先用固定姿勢與簡單步態，讓學生從「模擬觀察 → 固定姿勢 → 短動作」一步一步學。
 */
(function (global) {
  'use strict';

  const JOINTS = ['左髖轉向', '左髖側擺', '左髖前後', '左膝', '左踝', '右髖轉向', '右髖側擺', '右髖前後', '右膝', '右踝',
    '頸', '抬頭', '轉頭', '歪頭', '嘴巴'];
  const Z = () => new Array(15).fill(0);
  const P = (o) => { const a = Z(); Object.entries(o).forEach(([k, v]) => { a[JOINTS.indexOf(k)] = v; }); return a; };
  const POSES = {
    stand: Z(),
    crouch: P({ 左髖前後: -35, 左膝: 70, 左踝: -35, 右髖前後: -35, 右膝: 70, 右踝: -35, 頸: 10 }),
    nod: P({ 頸: 20, 抬頭: -30 }),
    lookleft: P({ 轉頭: 45 }),
    lookright: P({ 轉頭: -45 }),
    quack: P({ 抬頭: 25, 嘴巴: 40 }),
    safe: P({ 左髖前後: -45, 左膝: 85, 左踝: -40, 右髖前後: -45, 右膝: 85, 右踝: -40, 頸: 20 }),   // 安全姿勢：蹲低、重心降低
  };
  const POSE_NAMES = { stand: '站直', crouch: '蹲下', nod: '點頭', lookleft: '往左看', lookright: '往右看', quack: '張嘴呱呱叫', safe: '安全蹲低' };

  /** 走路：重心左右移（髖側擺）→ 抬起另一隻腳往前（髖前後、膝）→ 放下，左右輪流 */
  function gait(dir) {
    const k = dir === 'back' ? -1 : 1;
    const lean = (side) => P({ 左髖側擺: 10 * side, 右髖側擺: 10 * side, 左踝: 0, 右踝: 0 });
    const stepL = P({ 左髖側擺: -10, 右髖側擺: -10, 左髖前後: -25 * k, 左膝: 40, 左踝: -15 * k, 右髖前後: 10 * k });
    const stepR = P({ 左髖側擺: 10, 右髖側擺: 10, 右髖前後: -25 * k, 右膝: 40, 右踝: -15 * k, 左髖前後: 10 * k });
    if (dir === 'left' || dir === 'right') {
      const t = dir === 'left' ? 1 : -1;
      return [lean(-1), P({ 左髖轉向: 20 * t, 左髖前後: -15, 左膝: 30, 左髖側擺: -10, 右髖側擺: -10 }), lean(1), P({ 右髖轉向: 20 * t, 右髖前後: -15, 右膝: 30, 左髖側擺: 10, 右髖側擺: 10 })];
    }
    return [lean(-1), stepL, lean(1), stepR];
  }

  class Biped {
    constructor() {
      this.angles = Z(); this.from = null; this.to = null; this.t0 = 0; this.dur = 0;
      this.onChange = null;
      this.tick = this.tick.bind(this);
    }
    static pulse(deg) { return Math.round(1500 + Math.max(-90, Math.min(90, deg)) * 1000 / 90); }
    target() { return (this.to || this.angles).slice(); }

    moveTo(pose, ms) {
      this.from = this.angles.slice();
      this.to = pose.slice();
      this.t0 = performance.now(); this.dur = Math.max(20, Number(ms) || 400);
      requestAnimationFrame(this.tick);
      return this.to.map((deg, i) => `#${i + 1}P${Biped.pulse(deg)}`).join('') + 'T' + Math.round(this.dur);
    }

    tick(now) {
      if (!this.to) return;
      const k = Math.min(1, (now - this.t0) / this.dur);
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      this.angles = this.from.map((v, i) => v + (this.to[i] - v) * e);
      if (this.onChange) this.onChange();
      if (k < 1) requestAnimationFrame(this.tick);
      else { this.angles = this.to; this.to = null; if (this.onChange) this.onChange(); }
    }

    /** 正面＋側面兩張小圖（簡化的平面投影） */
    draw(canvas) {
      const dpr = window.devicePixelRatio || 1;
      const W = canvas.clientWidth || 480, H = canvas.clientHeight || 360;
      canvas.width = W * dpr; canvas.height = H * dpr;
      const g = canvas.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.fillStyle = '#fffbea'; g.fillRect(0, 0, W, H);
      const a = (name) => this.angles[JOINTS.indexOf(name)] * Math.PI / 180;
      const s = Math.min(W / 560, H / 400);
      const groundY = H * 0.88;
      g.strokeStyle = '#e5d9a8'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, groundY); g.lineTo(W, groundY); g.stroke();
      const thigh = 62 * s, shin = 62 * s;
      const label = (t, x, y) => { g.fillStyle = '#78716c'; g.font = `${Math.max(11, 13 * s)}px "Noto Sans TC","Microsoft JhengHei",sans-serif`; g.textAlign = 'center'; g.fillText(t, x, y); };

      // ---- 側視（左半邊）：髖前後、膝、踝、頸、抬頭、嘴巴 ----
      const sx = W * 0.27;
      const legSide = (pre, alpha, dx) => {
        const h = a(pre + '髖前後'), kn = a(pre + '膝'), an = a(pre + '踝');
        const kx = Math.sin(-h) * thigh, ky = Math.cos(h) * thigh;
        const fx = kx + Math.sin(-h + kn) * shin, fy = ky + Math.cos(-h + kn) * shin;
        return { kx: kx + dx, ky, fx: fx + dx, fy, an, alpha };
      };
      const L = legSide('左', 0.4, -6 * s), R = legSide('右', 1, 6 * s);
      const hipY = groundY - Math.max(L.fy, R.fy) - 8 * s;
      [L, R].forEach((p) => {
        g.globalAlpha = p.alpha; g.lineCap = 'round';
        g.strokeStyle = '#f59e0b'; g.lineWidth = 11 * s;
        g.beginPath(); g.moveTo(sx, hipY); g.lineTo(sx + p.kx, hipY + p.ky); g.lineTo(sx + p.fx, hipY + p.fy); g.stroke();
        g.fillStyle = '#ea580c';                                             // 腳掌
        g.save(); g.translate(sx + p.fx, hipY + p.fy); g.rotate(p.an);
        g.beginPath(); g.roundRect(-8 * s, -4 * s, 34 * s, 9 * s, 4 * s); g.fill(); g.restore();
        g.globalAlpha = 1;
      });
      // 身體（鴨子）、脖子、頭、嘴
      g.fillStyle = '#fde047';
      g.beginPath(); g.ellipse(sx, hipY - 30 * s, 58 * s, 38 * s, 0, 0, Math.PI * 2); g.fill();
      const nk = a('頸'), hd = a('抬頭');
      const nx = sx + 40 * s + Math.sin(nk) * 50 * s, ny = hipY - 60 * s - Math.cos(nk) * 50 * s;
      g.strokeStyle = '#fde047'; g.lineWidth = 22 * s; g.beginPath(); g.moveTo(sx + 35 * s, hipY - 50 * s); g.lineTo(nx, ny); g.stroke();
      g.fillStyle = '#fde047'; g.beginPath(); g.arc(nx, ny, 24 * s, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#111'; g.beginPath(); g.arc(nx + 8 * s, ny - 6 * s, 3.5 * s, 0, Math.PI * 2); g.fill();
      const mouth = a('嘴巴');
      g.save(); g.translate(nx + 18 * s, ny + 4 * s); g.rotate(-hd);
      g.fillStyle = '#f97316';
      g.beginPath(); g.moveTo(0, -4 * s); g.lineTo(30 * s, -2 * s - mouth * 6 * s); g.lineTo(0, 2 * s); g.fill();
      g.beginPath(); g.moveTo(0, 2 * s); g.lineTo(28 * s, 6 * s + mouth * 6 * s); g.lineTo(0, 6 * s); g.fill();
      g.restore();
      label('側面', sx, groundY + 18 * s);

      // ---- 正面（右半邊）：髖轉向、髖側擺、轉頭、歪頭 ----
      const fxc = W * 0.72;
      const hip2 = groundY - 2 * thigh - 8 * s;
      [['左', -1], ['右', 1]].forEach(([pre, side]) => {
        const roll = a(pre + '髖側擺'), yaw = a(pre + '髖轉向');
        const hx = fxc + side * 22 * s;
        const footX = hx + Math.sin(roll) * (thigh + shin);
        g.strokeStyle = '#f59e0b'; g.lineWidth = 11 * s; g.lineCap = 'round';
        g.beginPath(); g.moveTo(hx, hip2); g.lineTo(footX, groundY - 6 * s); g.stroke();
        g.fillStyle = '#ea580c';
        const fw = 26 * s * Math.max(0.35, Math.abs(Math.cos(yaw)));          // 腳掌轉向時看起來變窄
        g.beginPath(); g.roundRect(footX - fw / 2, groundY - 10 * s, fw, 9 * s, 4 * s); g.fill();
      });
      g.fillStyle = '#fde047'; g.beginPath(); g.ellipse(fxc, hip2 - 26 * s, 48 * s, 38 * s, 0, 0, Math.PI * 2); g.fill();
      const yawH = a('轉頭'), rollH = a('歪頭');
      g.save(); g.translate(fxc, hip2 - 92 * s); g.rotate(rollH);
      g.fillStyle = '#fde047'; g.beginPath(); g.arc(0, 0, 26 * s, 0, Math.PI * 2); g.fill();
      const off = Math.sin(yawH) * 14 * s;
      g.fillStyle = '#111';
      [-9, 9].forEach((ex) => { g.beginPath(); g.arc(ex * s - off, -5 * s, 3.5 * s, 0, Math.PI * 2); g.fill(); });
      g.fillStyle = '#f97316'; g.beginPath(); g.ellipse(-off, 8 * s, 13 * s, 6 * s + a('嘴巴') * 6 * s, 0, 0, Math.PI * 2); g.fill();
      g.restore();
      label('正面', fxc, groundY + 18 * s);
      g.textAlign = 'left'; g.fillStyle = '#57534e'; g.font = `${Math.max(10, 12 * s)}px "Noto Sans TC","Microsoft JhengHei",sans-serif`;
      g.fillText('雙足鴨 15 關節（概念參考 XGO-Duck）', 10, 18);
    }
  }

  Biped.JOINTS = JOINTS;
  Biped.POSES = POSES;
  Biped.POSE_NAMES = POSE_NAMES;
  Biped.gait = gait;
  global.Biped = Biped;
})(window);
