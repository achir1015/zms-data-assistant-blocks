/**
 * 四足機器人（Quadruped，蜘蛛型四足仿生獸）領域模型與俯視模擬圖
 * 比喻：機器人有 4 隻腳從身體四個角往外伸，每隻腳 3 個關節：
 *   髖（水平前後擺）、大腿（上下抬）、小腿（彎曲），共 12 顆伺服馬達。
 * 這個物件記住每顆馬達現在的角度，會「慢慢轉到」目標角度（動畫），
 * 同時把指令翻成 32 路舵機控制板的格式：#通道P脈寬T毫秒（12 顆接在同一行一起動）。
 *
 * 通道（控制板上的編號）：右前 1～3、右後 4～6、左前 7～9、左後 10～12（各為 髖、大腿、小腿）
 * 角度：-90～90 度，0 度＝馬達中間（脈寬 1500µs）。
 *   髖：正數＝往頭的方向擺；大腿：正數＝抬高；小腿：正數＝往下彎（撐地）。
 * 概念參考 JeffBla/Quadruped-Robot（pic18f＋32 路舵機控制板），動作表與步態為本專案自編。
 */
(function (global) {
  'use strict';

  const LEGS = ['右前', '右後', '左前', '左後'];
  const JOINTS = ['髖', '大腿', '小腿'];

  // 姿勢：每隻腳 [髖, 大腿, 小腿]（順序：右前、右後、左前、左後）
  const POSES = {
    init: [[0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0]],
    stand: [[0, -20, 70], [0, -20, 70], [0, -20, 70], [0, -20, 70]],
    sit: [[0, -35, 80], [0, 10, 40], [0, -35, 80], [0, 10, 40]],
    lie: [[0, 25, 10], [0, 25, 10], [0, 25, 10], [0, 25, 10]],
    hello: [[30, 60, 10], [0, -20, 70], [0, -25, 75], [0, -25, 75]],
  };
  const POSE_NAMES = { init: '初始（全部 0 度）', stand: '站立', sit: '坐下', lie: '趴下', hello: '打招呼（舉右前腳）' };

  /** 走路（對角步態）：右前＋左後一組、左前＋右後一組，輪流「抬腳往前擺 → 放下往後推」 */
  function gait(dir) {
    const S = POSES.stand;
    const lift = (leg, k) => [S[leg][0] + 25 * k, S[leg][1] + 30, S[leg][2] - 20];   // 抬起、往前擺
    const push = (leg, k) => [S[leg][0] - 25 * k, S[leg][1], S[leg][2]];             // 放下、往後推
    const kOf = (leg) => {
      const right = leg < 2;
      if (dir === 'back') return -1;
      if (dir === 'left') return right ? 1 : -1;      // 左轉：右邊往前、左邊往後
      if (dir === 'right') return right ? -1 : 1;
      return 1;
    };
    const A = [0, 3];                                   // 右前、左後
    const frame = (aLift) => [0, 1, 2, 3].map((leg) => {
      const up = A.includes(leg) === aLift;
      return up ? lift(leg, kOf(leg)) : push(leg, kOf(leg));
    });
    const down = (f) => f.map((l, leg) => [l[0], S[leg][1], S[leg][2]]);  // 腳放回地面（保持擺好的髖角度）
    const f1 = frame(true), f2 = frame(false);
    return [f1, down(f1), f2, down(f2)];
  }

  class Quadruped {
    constructor() {
      this.angles = POSES.init.map((l) => l.slice());     // 現在角度（畫面用）
      this.from = null; this.to = null; this.t0 = 0; this.dur = 0;
      this.onChange = null;
      this.tick = this.tick.bind(this);
    }

    static channel(leg, joint) { return leg * 3 + joint + 1; }
    static pulse(deg) { return Math.round(1500 + Math.max(-90, Math.min(90, Number(deg) || 0)) * 1000 / 90); }

    target() { return this.to ? this.to.map((l) => l.slice()) : this.angles.map((l) => l.slice()); }

    /** 設定 12 個目標角度並開始動畫；回傳控制板指令（例如 #1P1500#2P1278…T500） */
    moveTo(pose, ms) {
      this.from = this.angles.map((l) => l.slice());
      this.to = pose.map((l) => l.map((v) => Math.max(-90, Math.min(90, Number(v) || 0))));
      this.t0 = performance.now(); this.dur = Math.max(50, Number(ms) || 500);
      requestAnimationFrame(this.tick);
      let cmd = '';
      this.to.forEach((l, leg) => l.forEach((deg, j) => { cmd += `#${Quadruped.channel(leg, j)}P${Quadruped.pulse(deg)}`; }));
      return cmd + 'T' + Math.round(this.dur);
    }

    joint(legName, jointName, deg, ms) {
      const leg = LEGS.indexOf(legName), j = JOINTS.indexOf(jointName);
      if (leg < 0 || j < 0) throw new Error(`沒有這個關節：${legName}${jointName}`);
      const p = this.target();
      p[leg][j] = Number(deg) || 0;
      return this.moveTo(p, ms);
    }

    tick(now) {
      if (!this.to) return;
      const k = Math.min(1, (now - this.t0) / this.dur);
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;   // 先加速再減速，像真的馬達
      this.angles = this.from.map((l, i) => l.map((v, j) => v + (this.to[i][j] - v) * e));
      if (this.onChange) this.onChange();
      if (k < 1) requestAnimationFrame(this.tick);
      else { this.angles = this.to; this.to = null; if (this.onChange) this.onChange(); }
    }

    /** 一隻腳在「腿的平面」上的位置：膝蓋與腳尖離髖多遠（水平）、多高 */
    static legShape(a, s) {
      const L1 = 60 * s, L2 = 75 * s;
      const t = a[1] * Math.PI / 180;                     // 大腿：0＝水平、正數往上
      const u = t - (90 - a[2]) * Math.PI / 180;          // 小腿方向：小腿 90 度＝跟大腿同方向
      return { knee: L1 * Math.cos(t), kneeZ: L1 * Math.sin(t), foot: L1 * Math.cos(t) + L2 * Math.cos(u), footZ: L1 * Math.sin(t) + L2 * Math.sin(u) };
    }

    /** 俯視圖（和影片一樣從上往下看）：頭朝上；腳尖離地時畫成空心圈並標「抬起」 */
    draw(canvas) {
      const dpr = window.devicePixelRatio || 1;
      const W = canvas.clientWidth || 480, H = canvas.clientHeight || 360;
      canvas.width = W * dpr; canvas.height = H * dpr;
      const g = canvas.getContext('2d');
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.fillStyle = '#0f7c86'; g.fillRect(0, 0, W, H);                       // 像影片裡的墊子
      g.strokeStyle = 'rgba(255,255,255,.08)'; g.lineWidth = 1;
      for (let x = 0; x < W; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
      const s = Math.min(W / 520, H / 420);
      const cx = W / 2, cy = H / 2 + 10 * s, half = 45 * s;
      const shapes = this.angles.map((a) => Quadruped.legShape(a, s));
      const ground = Math.min(...shapes.map((p) => p.footZ));
      // 四個角：右前、右後、左前、左後（螢幕座標，頭朝上）
      const corners = [[1, -1], [1, 1], [-1, -1], [-1, 1]];
      const base = [-45, 45, -135, 135];
      this.angles.forEach((a, leg) => {
        const right = leg < 2;
        const yaw = (base[leg] + a[0] * (right ? -1 : 1)) * Math.PI / 180;    // 髖正數＝往頭擺
        const hx = cx + corners[leg][0] * half, hy = cy + corners[leg][1] * half;
        const p = shapes[leg];
        const kx = hx + Math.cos(yaw) * p.knee, ky = hy + Math.sin(yaw) * p.knee;
        const fx = hx + Math.cos(yaw) * p.foot, fy = hy + Math.sin(yaw) * p.foot;
        const lifted = p.footZ - ground > 8 * s;
        g.lineCap = 'round';
        g.strokeStyle = '#e2e8f0'; g.lineWidth = 13 * s;
        g.beginPath(); g.moveTo(hx, hy); g.lineTo(kx, ky); g.stroke();
        g.strokeStyle = '#f8fafc'; g.lineWidth = 9 * s;
        g.beginPath(); g.moveTo(kx, ky); g.lineTo(fx, fy); g.stroke();
        g.fillStyle = '#eb6834';                                               // 伺服馬達（橘色）
        [[hx, hy], [kx, ky]].forEach(([x, y]) => { g.beginPath(); g.roundRect(x - 8 * s, y - 8 * s, 16 * s, 16 * s, 3 * s); g.fill(); });
        if (lifted) {
          g.strokeStyle = '#facc15'; g.lineWidth = 3 * s;
          g.beginPath(); g.arc(fx, fy, 9 * s, 0, Math.PI * 2); g.stroke();
          g.fillStyle = '#fef08a'; g.font = `${Math.max(11, 13 * s)}px "Noto Sans TC","Microsoft JhengHei",sans-serif`;
          g.textAlign = 'center'; g.fillText('抬起', fx, fy - 14 * s);
        } else {
          g.fillStyle = '#0f172a'; g.beginPath(); g.arc(fx, fy, 8 * s, 0, Math.PI * 2); g.fill();
        }
      });
      // 身體（控制板）
      g.fillStyle = '#f8fafc';
      g.beginPath(); g.roundRect(cx - half - 10 * s, cy - half - 10 * s, (half + 10 * s) * 2, (half + 10 * s) * 2, 10 * s); g.fill();
      g.fillStyle = '#1e3a5f'; g.beginPath(); g.roundRect(cx - 28 * s, cy - 20 * s, 56 * s, 40 * s, 4 * s); g.fill();
      g.fillStyle = '#93c5fd'; g.font = `bold ${Math.max(10, 12 * s)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText('ESP32', cx, cy);
      g.fillStyle = '#facc15'; g.beginPath(); g.moveTo(cx, cy - half - 26 * s); g.lineTo(cx - 10 * s, cy - half - 12 * s); g.lineTo(cx + 10 * s, cy - half - 12 * s); g.fill();
      // 角度表
      g.textBaseline = 'top'; g.textAlign = 'left'; g.fillStyle = '#ecfeff';
      g.font = `${Math.max(11, 13 * s)}px "Noto Sans TC","Microsoft JhengHei",sans-serif`;
      LEGS.forEach((name, i) => {
        const a = this.angles[i].map((v) => Math.round(v));
        g.fillText(`${name}  髖 ${a[0]}°  大腿 ${a[1]}°  小腿 ${a[2]}°`, 10, 8 + i * 19 * Math.max(1, s));
      });
      g.textAlign = 'right'; g.fillStyle = 'rgba(236,254,255,.7)';
      g.fillText('俯視圖（▲ 是頭）', W - 10, 8);
    }
  }

  Quadruped.LEGS = LEGS;
  Quadruped.JOINTS = JOINTS;
  Quadruped.POSES = POSES;
  Quadruped.POSE_NAMES = POSE_NAMES;
  Quadruped.gait = gait;
  global.Quadruped = Quadruped;
})(window);
