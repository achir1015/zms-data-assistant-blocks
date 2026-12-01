#!/usr/bin/env python3
"""資料助秘積木工具 —— 樹莓派小伺服程式（舞台模式用）

比喻：樹莓派上的「接線生」。電腦上的積木用網址送一行指令過來（和 ESP32 同一套格式），
這支程式照著動 GPIO、樂高馬達，再回一行答覆。

使用方式（在樹莓派上）：
    sudo apt install python3-gpiozero        # Raspberry Pi OS 通常已經內建
    python3 dab_pi_server.py                 # 預設埠 8765
然後在積木「樹莓派」分類用「連線樹莓派 IP」（例如 192.168.1.50）。
要開機自動執行：crontab -e 加一行  @reboot python3 /home/pi/dab_pi_server.py

指令（GET http://樹莓派IP:8765/cmd?c=指令）：
    PING                     → PONG
    PIN:腳位:1/0             → OK      數位輸出（BCM 編號，例如 LED 接 GPIO17）
    DREAD:腳位               → 0/1     數位讀取（內建上拉，按鈕按下＝0）
    PWM:腳位:百分比          → OK      PWM 輸出 0~100%
    SERVO:腳位:角度          → OK      伺服馬達 0~180 度
    SONAR:Trig:Echo          → 公分    HC-SR04 超音波（Echo 要分壓成 3.3V）
    TEMP                     → 溫度    樹莓派 CPU 溫度
    MOTOR:A~D:動力           → OK      BrickPi3 樂高馬達 -100~100（0＝停）
    STYPE:1~4:種類           → OK      BrickPi3 感測器種類：TOUCH、ULTRASONIC、COLOR、LIGHT、NONE
    SENSOR:1~4               → 數值    讀 BrickPi3 感測器
BrickPi 部分需要安裝 Dexter Industries 的 brickpi3 套件；沒有 BrickPi 也能用 GPIO 指令。
積木清單參考 BrickPi Scratch 的概念，程式為本專案自行撰寫（MIT）。
"""
import json
import socket
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlsplit

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
_lock = threading.Lock()
_dev = {}          # (種類, 腳位) → gpiozero 物件（同一支腳位重複使用）
_bp = None


def gz():
    try:
        import gpiozero
        return gpiozero
    except ImportError:
        raise RuntimeError("沒有 gpiozero：請執行 sudo apt install python3-gpiozero")


def dev(kind, pin, factory):
    key = (kind, pin)
    for k in [k for k in _dev if k[1] == pin and k[0] != kind]:     # 同一支腳位換用途 → 先關掉舊的
        _dev.pop(k).close()
    if key not in _dev:
        _dev[key] = factory()
    return _dev[key]


def bp():
    global _bp
    if _bp is None:
        try:
            import brickpi3
        except ImportError:
            raise RuntimeError("沒有安裝 brickpi3（BrickPi 樂高擴充板的套件）")
        _bp = brickpi3.BrickPi3()
    return _bp


def port_motor(letter):
    b = bp()
    return {"A": b.PORT_A, "B": b.PORT_B, "C": b.PORT_C, "D": b.PORT_D}[letter.upper()]


def port_sensor(n):
    b = bp()
    return {1: b.PORT_1, 2: b.PORT_2, 3: b.PORT_3, 4: b.PORT_4}[int(n)]


def handle(cmd):
    p = cmd.strip().split(":")
    op = p[0].upper()
    if op == "PING":
        return "PONG"
    if op == "PIN":
        pin = int(p[1])
        dev("out", pin, lambda: gz().DigitalOutputDevice(pin)).value = 1 if int(p[2]) else 0
        return "OK"
    if op == "DREAD":
        pin = int(p[1])
        return str(int(dev("in", pin, lambda: gz().DigitalInputDevice(pin, pull_up=True)).value))
    if op == "PWM":
        pin = int(p[1])
        dev("pwm", pin, lambda: gz().PWMOutputDevice(pin)).value = max(0, min(100, float(p[2]))) / 100
        return "OK"
    if op == "SERVO":
        pin = int(p[1])
        s = dev("servo", pin, lambda: gz().AngularServo(pin, min_angle=0, max_angle=180,
                                                          min_pulse_width=0.0005, max_pulse_width=0.0025))
        s.angle = max(0, min(180, float(p[2])))
        return "OK"
    if op == "SONAR":
        trig, echo = int(p[1]), int(p[2])
        s = dev("sonar", echo, lambda: gz().DistanceSensor(echo=echo, trigger=trig, max_distance=4))
        return str(round(s.distance * 100))
    if op == "TEMP":
        with open("/sys/class/thermal/thermal_zone0/temp") as f:
            return "%.1f" % (int(f.read()) / 1000)
    if op == "MOTOR":
        bp().set_motor_power(port_motor(p[1]), max(-100, min(100, int(float(p[2])))))
        return "OK"
    if op == "STYPE":
        b = bp()
        t = {"TOUCH": b.SENSOR_TYPE.TOUCH, "ULTRASONIC": b.SENSOR_TYPE.NXT_ULTRASONIC,
             "COLOR": b.SENSOR_TYPE.NXT_COLOR_FULL, "LIGHT": b.SENSOR_TYPE.NXT_LIGHT_ON,
             "NONE": b.SENSOR_TYPE.NONE}[p[2].upper()]
        b.set_sensor_type(port_sensor(p[1]), t)
        return "OK"
    if op == "SENSOR":
        v = bp().get_sensor(port_sensor(p[1]))
        return json.dumps(v) if isinstance(v, (list, tuple)) else str(v)
    return "ERR:未知指令 " + cmd


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors()
        self.end_headers()

    def _cors(self):
        self.send_header("Access-Control-Allow-Origin", "*")       # 電腦上的積木工具（不同網址）也能呼叫
        self.send_header("Access-Control-Allow-Private-Network", "true")

    def do_GET(self):
        u = urlsplit(self.path)
        if u.path != "/cmd":
            out = "資料助秘積木工具 樹莓派小伺服程式運作中。用 /cmd?c=PING 測試。"
        else:
            cmd = parse_qs(u.query).get("c", [""])[0]
            try:
                with _lock:
                    out = handle(cmd)
            except Exception as e:                   # 給積木看得懂的錯誤
                out = "ERR:%s" % e
        data = out.encode("utf-8")
        self.send_response(200)
        self._cors()
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)


def main():
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("8.8.8.8", 80))
        ip = s.getsockname()[0]
        s.close()
    except OSError:
        ip = "（查不到，請用 hostname -I）"
    print("資料助秘積木工具 樹莓派小伺服程式：在積木填 IP %s（埠 %d）" % (ip, PORT))
    srv = ThreadingHTTPServer(("0.0.0.0", PORT), Handler)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        if _bp is not None:
            _bp.reset_all()                           # 結束時把樂高馬達停下來
        for d in _dev.values():
            d.close()


if __name__ == "__main__":
    main()
