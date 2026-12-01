/**
 * 樹莓派（Raspberry Pi）連接層——舞台模式
 * 比喻：樹莓派上跑著「接線生」（firmware/raspberrypi/dab_pi_server.py），
 * 積木用區域網路送一行指令給它（GET http://IP:8765/cmd?c=指令），它動 GPIO 或樂高馬達後回一行答覆。
 * 指令格式和 ESP32 一樣（PIN、DREAD、PWM、SERVO、SONAR…），另外多了 BrickPi 的 MOTOR、STYPE、SENSOR。
 *
 * 注意：線上版是 https 網頁，瀏覽器不准它連 http 的樹莓派（混合內容）→ 請用電腦版，或把網頁存到電腦用 http 開。
 */
(function (global) {
  'use strict';

  class PiDevice {
    constructor() { this.base = ''; }
    get connected() { return !!this.base; }

    async connect(ip, port = 8765) {
      let host = String(ip || '').trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
      if (!host) throw new Error('請輸入樹莓派的 IP，例如 192.168.1.50（在樹莓派執行 hostname -I 可以查到）');
      if (!/:\d+$/.test(host)) host += ':' + (Number(port) || 8765);
      if (location.protocol === 'https:') {
        throw new Error('線上版（https）不能連到家裡網路的樹莓派（瀏覽器安全限制）。請改用電腦版。');
      }
      this.base = 'http://' + host;
      let r;
      try { r = await this.ask('PING', 4); } catch (e) { this.base = ''; throw e; }
      if (r !== 'PONG') { this.base = ''; throw new Error('樹莓派沒有正確回應：' + r); }
      return '已連線樹莓派 ' + host;
    }

    async ask(cmd, timeoutSec = 4) {
      if (!this.base) throw new Error('尚未連線樹莓派，請先用「連線樹莓派 IP」積木');
      const ac = new AbortController();
      const t = setTimeout(() => ac.abort(), (Number(timeoutSec) || 4) * 1000);
      let text;
      try {
        const r = await fetch(this.base + '/cmd?c=' + encodeURIComponent(String(cmd)), { signal: ac.signal, cache: 'no-store' });
        text = (await r.text()).trim();
      } catch (e) {
        throw new Error(`連不到樹莓派 ${this.base}：請確認樹莓派已執行 dab_pi_server.py，而且和這台電腦在同一個網路`);
      } finally { clearTimeout(t); }
      if (text.startsWith('ERR:')) throw new Error('樹莓派：' + text.slice(4));
      return text;
    }

    disconnect() { this.base = ''; return '已中斷樹莓派連線'; }
  }

  global.PiDevice = PiDevice;
})(window);
