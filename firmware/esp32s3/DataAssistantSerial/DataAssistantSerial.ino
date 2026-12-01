/**
 * 資料助秘積木工具 —— ESP32-S3 序列埠韌體（Arduino IDE，ESP32 核心 3.x）
 *
 * 比喻：這是 ESP32-S3 這一端的「對講機守則」，
 * 每收到一行文字指令就照做，並回一行答覆。積木「舞台模式」的 ESP32 積木就是送這些指令。
 * （想讓板子自己跑程式、不接電腦，請用「裝置模式」＋ MicroPython 韌體）
 *
 * 指令表：
 *   PING                     → PONG
 *   LED:1 / LED:0            → OK      開／關板載 LED（S3 DevKitC 為 RGB LED）
 *   PIN:腳位:1/0             → OK      數位輸出高／低電位
 *   DREAD:腳位               → 0/1     讀數位腳位（內建上拉電阻，按鈕接 GND 按下＝0）
 *   ADC:腳位                 → 數值    類比讀取 0~4095
 *   PWM:腳位:百分比          → OK      類比（PWM）輸出 0~100%，例如調 LED 亮度
 *   TONE:腳位:頻率:毫秒      → OK      蜂鳴器播放音調（頻率 0＝停止）
 *   SERVO:腳位:角度          → OK      伺服馬達轉到 0~180 度
 *   SONAR:Trig腳位:Echo腳位  → 公分    HC-SR04 超音波測距（量不到回 -1）
 *   RGB:紅:綠:藍             → OK      板載 WS2812 彩色燈（0~255；Goouuu／DevKitC 在 GPIO48）
 *   DHT:腳位:11或22          → 溫度,濕度  DHT11／DHT22 溫濕度感測器（讀不到回 ERR）
 *   QINIT:TX腳位:鮑率        → OK      機器人：設定 32 路舵機控制板的 UART（預設 TX=GPIO17、9600）
 *   QSSC:#1P1500#2P1500T500  → OK      機器人：把舵機指令轉送給控制板（四足 12 顆、雙足鴨 15 顆）
 *   OLED:CLR                 → OK      清除 0.96 吋 OLED（SSD1306 128×64，I2C SDA=42、SCL=41）
 *   OLED:IMG:2048個十六進位字 → OK     整張 128×64 點陣圖（電腦把中文字畫好再傳過來，所以中文也能顯示）
 *   其他                     → ERR:未知指令
 *
 * 適用：Goouuu ESP32-S3 N16R8（雙 Type-C、WS2812 在 GPIO48、BOOT 鍵 GPIO0）與 Goouuu 擴充板
 *       （DHT11 在 GPIO2、OLED SDA GPIO42／SCL GPIO41），ESP32-S3-DevKitC-1 等。不需要安裝任何額外函式庫。
 *
 * Arduino IDE 設定：開發板選「ESP32S3 Dev Module」，
 * 若用板子上的 USB 孔（非 UART 孔），請把「USB CDC On Boot」設為 Enabled。
 * 積木清單參考 Scratch 3 OneGPIO 擴充的概念，程式為本專案自行撰寫。
 */

#ifndef RGB_BUILTIN
#define RGB_PIN 48            // Goouuu ESP32-S3、DevKitC-1 的 WS2812 都在 GPIO48
#else
#define RGB_PIN RGB_BUILTIN
#endif

void setRgb(int r, int g, int b) {
  rgbLedWrite(RGB_PIN, constrain(r, 0, 255), constrain(g, 0, 255), constrain(b, 0, 255));
}

void setLed(bool on) {
  setRgb(0, on ? 40 : 0, 0);  // 綠色
}

// ===== 0.96 吋 OLED（SSD1306，I2C 位址 0x3C）：只負責把整張點陣圖送上去，字由電腦畫 =====
#include <Wire.h>
#define OLED_SDA 42
#define OLED_SCL 41
bool oledReady = false;

void oledCmd(uint8_t c) {
  Wire.beginTransmission(0x3C); Wire.write(0x00); Wire.write(c); Wire.endTransmission();
}

void oledInit() {
  if (oledReady) return;
  Wire.begin(OLED_SDA, OLED_SCL, 400000);
  const uint8_t init[] = {0xAE, 0xD5, 0x80, 0xA8, 0x3F, 0xD3, 0x00, 0x40, 0x8D, 0x14, 0x20, 0x00, 0xA1, 0xC8,
                          0xDA, 0x12, 0x81, 0xCF, 0xD9, 0xF1, 0xDB, 0x40, 0xA4, 0xA6, 0xAF};
  for (uint8_t c : init) oledCmd(c);
  oledReady = true;
}

/** 送出 1024 位元組（8 頁 × 128 欄，每個位元組是直的 8 個點） */
void oledImage(const uint8_t *buf) {
  oledInit();
  oledCmd(0x21); oledCmd(0); oledCmd(127);
  oledCmd(0x22); oledCmd(0); oledCmd(7);
  for (int i = 0; i < 1024; i += 16) {
    Wire.beginTransmission(0x3C); Wire.write(0x40);
    for (int k = 0; k < 16; k++) Wire.write(buf ? buf[i + k] : 0);
    Wire.endTransmission();
  }
}

uint8_t hexVal(char c) { return c <= '9' ? c - '0' : (c | 0x20) - 'a' + 10; }

/** DHT11／DHT22：自己讀 40 個位元（不用額外函式庫）。成功回 true。 */
bool readDht(int pin, int type, float &t, float &h) {
  uint8_t d[5] = {0, 0, 0, 0, 0};
  pinMode(pin, OUTPUT);
  digitalWrite(pin, LOW);
  delay(type == 11 ? 20 : 2);
  pinMode(pin, INPUT_PULLUP);
  delayMicroseconds(40);
  if (pulseIn(pin, LOW, 200) == 0) return false;       // 感測器回應：先低 80µs
  if (pulseIn(pin, HIGH, 200) == 0) return false;      // 再高 80µs（之後才是資料）
  for (int i = 0; i < 40; i++) {
    unsigned long hi = pulseIn(pin, HIGH, 200);
    if (hi == 0) return false;
    d[i / 8] <<= 1;
    if (hi > 40) d[i / 8] |= 1;                        // 高電位超過 40µs＝1
  }
  if (((d[0] + d[1] + d[2] + d[3]) & 0xFF) != d[4]) return false;
  if (type == 11) { h = d[0]; t = d[2] + d[3] * 0.1; }
  else {
    h = ((d[0] << 8) | d[1]) * 0.1;
    t = (((d[2] & 0x7F) << 8) | d[3]) * 0.1;
    if (d[2] & 0x80) t = -t;
  }
  return true;
}

/** 取出「指令:a:b:c」的第 n 個參數（n 從 1 開始） */
long arg(const String &cmd, int n) {
  int start = 0;
  for (int i = 0; i < n; i++) {
    start = cmd.indexOf(':', start) + 1;
    if (start == 0) return 0;
  }
  int end = cmd.indexOf(':', start);
  return (end < 0 ? cmd.substring(start) : cmd.substring(start, end)).toInt();
}

bool servoBusReady = false;   // 機器人用的 32 路舵機控制板（Serial1）是否已設定

// 伺服馬達：每支腳位第一次用時接上 50Hz、14 位元的 PWM
bool servoReady[49];

void servoWrite(int pin, int angle) {
  angle = constrain(angle, 0, 180);
  if (pin < 0 || pin > 48) return;
  if (!servoReady[pin]) { ledcAttach(pin, 50, 14); servoReady[pin] = true; }
  long us = 500 + (long)angle * 2000 / 180;            // 0.5ms～2.5ms
  ledcWrite(pin, us * 16383 / 20000);                  // 一個週期 20ms
}

long sonarCm(int trig, int echo) {
  pinMode(trig, OUTPUT);
  pinMode(echo, INPUT);
  digitalWrite(trig, LOW); delayMicroseconds(2);
  digitalWrite(trig, HIGH); delayMicroseconds(10);
  digitalWrite(trig, LOW);
  long t = pulseIn(echo, HIGH, 30000);                // 最多等 30ms（約 5 公尺）
  return t == 0 ? -1 : t / 58;
}

void handleCommand(String cmd) {
  cmd.trim();
  if (cmd.length() == 0) return;

  if (cmd == "PING") {
    Serial.println("PONG");
  } else if (cmd.startsWith("LED:")) {
    setLed(arg(cmd, 1) == 1);
    Serial.println("OK");
  } else if (cmd.startsWith("PIN:")) {
    int pin = arg(cmd, 1);
    pinMode(pin, OUTPUT);
    digitalWrite(pin, arg(cmd, 2) ? HIGH : LOW);
    Serial.println("OK");
  } else if (cmd.startsWith("DREAD:")) {
    int pin = arg(cmd, 1);
    pinMode(pin, INPUT_PULLUP);
    Serial.println(digitalRead(pin));
  } else if (cmd.startsWith("ADC:")) {
    Serial.println(analogRead(arg(cmd, 1)));
  } else if (cmd.startsWith("PWM:")) {
    int pct = constrain(arg(cmd, 2), 0, 100);
    analogWrite(arg(cmd, 1), pct * 255 / 100);
    Serial.println("OK");
  } else if (cmd.startsWith("TONE:")) {
    int pin = arg(cmd, 1), freq = arg(cmd, 2), ms = arg(cmd, 3);
    if (freq <= 0) noTone(pin); else tone(pin, freq, ms);
    Serial.println("OK");
  } else if (cmd.startsWith("SERVO:")) {
    servoWrite(arg(cmd, 1), arg(cmd, 2));
    Serial.println("OK");
  } else if (cmd.startsWith("SONAR:")) {
    Serial.println(sonarCm(arg(cmd, 1), arg(cmd, 2)));
  } else if (cmd.startsWith("QINIT:")) {
    // 機器人：設定 32 路舵機控制板的 UART（TX 腳位、鮑率）
    Serial1.end();
    Serial1.begin(arg(cmd, 2), SERIAL_8N1, -1, arg(cmd, 1));
    servoBusReady = true;
    Serial.println("OK");
  } else if (cmd.startsWith("QSSC:")) {
    // 機器人：把「#1P1500#2P1500…T500」原封不動轉送給舵機控制板
    if (!servoBusReady) { Serial1.begin(9600, SERIAL_8N1, -1, 17); servoBusReady = true; }
    Serial1.print(cmd.substring(5));
    Serial1.print("\r\n");
    Serial.println("OK");
  } else if (cmd == "OLED:CLR") {
    oledImage(nullptr);
    Serial.println("OK");
  } else if (cmd.startsWith("OLED:IMG:")) {
    static uint8_t buf[1024];
    if (cmd.length() < 9 + 2048) { Serial.println("ERR:點陣圖長度不對"); return; }
    for (int i = 0; i < 1024; i++) buf[i] = (hexVal(cmd[9 + i * 2]) << 4) | hexVal(cmd[10 + i * 2]);
    oledImage(buf);
    Serial.println("OK");
  } else if (cmd.startsWith("RGB:")) {
    setRgb(arg(cmd, 1), arg(cmd, 2), arg(cmd, 3));
    Serial.println("OK");
  } else if (cmd.startsWith("DHT:")) {
    float t, h;
    bool ok = readDht(arg(cmd, 1), arg(cmd, 2) == 22 ? 22 : 11, t, h);
    if (!ok) { delay(50); ok = readDht(arg(cmd, 1), arg(cmd, 2) == 22 ? 22 : 11, t, h); }
    if (ok) { Serial.print(t, 1); Serial.print(","); Serial.println(h, 1); }
    else Serial.println("ERR:讀不到溫濕度");
  } else {
    Serial.println("ERR:未知指令 " + cmd);
  }
}

void setup() {
  Serial.begin(115200);
  setLed(false);
}

void loop() {
  static String line;
  while (Serial.available()) {
    char c = Serial.read();
    if (c == '\n') { handleCommand(line); line = ""; }
    else if (c != '\r') line += c;
  }
}
