/**
 * 資料助秘積木工具 —— ESP32-S3 序列埠韌體範例（Arduino IDE）
 *
 * 比喻：這是 ESP32-S3 這一端的「對講機守則」，
 * 每收到一行文字指令就照做，並回一行答覆。
 *
 * 指令表：
 *   PING           → PONG
 *   LED:1 / LED:0  → OK      （開／關板載 LED；S3 DevKitC 為 RGB LED）
 *   PIN:腳位:1/0   → OK      （數位輸出高／低電位）
 *   ADC:腳位       → 數值    （類比讀取 0~4095）
 *   其他           → ERR:未知指令
 *
 * Arduino IDE 設定：開發板選「ESP32S3 Dev Module」，
 * 若用板子上的 USB 孔（非 UART 孔），請把「USB CDC On Boot」設為 Enabled。
 */

void setLed(bool on) {
#ifdef RGB_BUILTIN
  // ESP32-S3 DevKitC 的板載 LED 是 RGB（WS2812）
  neopixelWrite(RGB_BUILTIN, 0, on ? 40 : 0, 0); // 綠色
#elif defined(LED_BUILTIN)
  pinMode(LED_BUILTIN, OUTPUT);
  digitalWrite(LED_BUILTIN, on ? HIGH : LOW);
#endif
}

void handleCommand(String cmd) {
  cmd.trim();
  if (cmd.length() == 0) return;

  if (cmd == "PING") {
    Serial.println("PONG");
  } else if (cmd.startsWith("LED:")) {
    setLed(cmd.substring(4).toInt() == 1);
    Serial.println("OK");
  } else if (cmd.startsWith("PIN:")) {
    int sep = cmd.indexOf(':', 4);
    int pin = cmd.substring(4, sep).toInt();
    int val = cmd.substring(sep + 1).toInt();
    pinMode(pin, OUTPUT);
    digitalWrite(pin, val ? HIGH : LOW);
    Serial.println("OK");
  } else if (cmd.startsWith("ADC:")) {
    int pin = cmd.substring(4).toInt();
    Serial.println(analogRead(pin));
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
