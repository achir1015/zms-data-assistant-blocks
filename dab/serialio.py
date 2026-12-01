"""電腦版的 ESP32 序列埠（pyserial）。

桌面版的畫面是 WebView2，不支援瀏覽器的 Web Serial（沒有選裝置視窗），所以改由程式核心開 COM 埠，
畫面透過 API 送一行、讀一行。協定和線上版一樣：一行一個指令（PING → PONG、LED:1 → OK…）。
"""
import threading
import time

_lock = threading.Lock()
_port = None
_lines = []
_reader = None
_buf = b""


def ports():
    from serial.tools import list_ports
    out = []
    for p in list_ports.comports():
        desc = p.description or ""
        hint = ""
        if p.vid == 0x303A:
            hint = "ESP32-S3（原生 USB）"
        elif p.vid in (0x10C4, 0x1A86, 0x0403):
            hint = "USB 轉序列晶片（常見於 ESP32 開發板）"
        out.append(dict(device=p.device, desc=desc, hint=hint, vid=p.vid or 0, pid=p.pid or 0))
    out.sort(key=lambda x: (not x["hint"], x["device"]))
    return out


_paused = threading.Event()        # 上傳 MicroPython 時暫停背景讀取（上傳程序要自己讀回應）


def _read_loop(ser):
    global _buf
    while True:
        with _lock:
            if _port is not ser:
                return
        if _paused.is_set():
            time.sleep(0.02)
            continue
        try:
            data = ser.read(ser.in_waiting or 1)
        except Exception:
            return
        if not data:
            continue
        with _lock:
            _buf += data
            while b"\n" in _buf:
                line, _buf = _buf.split(b"\n", 1)
                # MicroPython raw REPL 的控制字元（OK、\x04、>）去掉，只留程式印出的文字
                text = line.rstrip(b"\r").replace(b"\x04", b"").decode("utf-8", "replace")
                if text.startswith("OK") and not _lines:
                    text = text[2:]
                if text.strip() in (">", ""):
                    continue
                _lines.append(text)
                del _lines[:-500]


def open_port(device, baud=115200):
    global _port, _reader, _buf
    import serial
    close_port()
    if not device:
        cand = ports()
        if not cand:
            raise RuntimeError("找不到任何 USB 序列埠。請確認 ESP32 已用「可以傳資料」的 USB 線接上電腦。")
        device = cand[0]["device"]
    try:
        ser = serial.Serial(device, int(baud or 115200), timeout=0.2, write_timeout=2)
    except Exception as e:
        raise RuntimeError("無法開啟 %s：%s（可能被 Arduino IDE 的序列埠監控視窗占用）" % (device, e))
    with _lock:
        _port, _buf = ser, b""
        _lines.clear()
    _reader = threading.Thread(target=_read_loop, args=(ser,), daemon=True)
    _reader.start()
    return device


def close_port():
    global _port
    with _lock:
        ser, _port = _port, None
    if ser:
        try:
            ser.close()
        except Exception:
            pass


def connected():
    return _port is not None


def write_line(text, clear=False):
    ser = _port
    if not ser:
        raise RuntimeError("尚未連接 ESP32")
    if clear:
        with _lock:
            _lines.clear()
    ser.write((str(text) + "\n").encode("utf-8"))
    ser.flush()


def read_line(timeout=2.0):
    end = time.time() + max(0.0, float(timeout))
    while True:
        with _lock:
            if _lines:
                return _lines.pop(0)
        if time.time() >= end or _port is None:
            return ""
        time.sleep(0.02)



# ------------------------------------------------------------------ MicroPython 上傳（和 Thonny、ampy 一樣用 raw REPL）
def _read_until(ser, marker, timeout):
    data = b""
    end = time.time() + timeout
    while time.time() < end:
        n = ser.in_waiting
        data += ser.read(n or 1)
        if data.endswith(marker) or marker in data:
            return data
    raise RuntimeError("開發板沒有回應。請確認板子已燒錄 MicroPython 韌體（不是 Arduino 程式），並按一下 RST 鍵後再試。")


def run_micropython(code, save_main=False):
    """把積木翻好的 MicroPython 程式送進開發板。
    save_main=False：直接執行（關掉電源就消失）；True：存成 main.py，開機自動執行。"""
    ser = _port
    if not ser:
        raise RuntimeError("尚未連接開發板")
    _paused.set()
    try:
        time.sleep(0.05)
        ser.write(b"\r\x03\x03")                  # Ctrl-C 兩次：中斷正在跑的程式
        time.sleep(0.2)
        ser.reset_input_buffer()
        ser.write(b"\r\x01")                       # Ctrl-A：進入 raw REPL
        _read_until(ser, b"raw REPL; CTRL-B to exit\r\n>", 4)
        if save_main:
            code = ("f=open('main.py','w')\nf.write(%r)\nf.close()\nprint('已存成 main.py，按 RST 或重新插電就會自動執行')\n"
                    % code)
        data = code.encode("utf-8")
        for i in range(0, len(data), 256):
            ser.write(data[i:i + 256])
            time.sleep(0.01)
        ser.write(b"\x04")                         # Ctrl-D：開始執行
        _read_until(ser, b"OK", 4)
        with _lock:
            _lines.clear()
    finally:
        _paused.clear()
    if save_main:
        time.sleep(0.6)
        with _lock:
            _paused.set()
        try:
            ser.write(b"\r\x02")                   # Ctrl-B 離開 raw REPL
            time.sleep(0.1)
            ser.write(b"\x04")                     # 軟體重新開機 → 執行 main.py
        finally:
            _paused.clear()
    return True


def stop_micropython():
    ser = _port
    if ser:
        ser.write(b"\r\x03\x03")
