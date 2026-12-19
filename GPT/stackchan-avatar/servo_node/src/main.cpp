// サーボ端末ファーム: M5StickC / ATOM Lite + 8Servos HAT
//
// PCのスタックちゃんサーバへ WebSocket(/ws/servo-node) で接続し、
// JSON の命令で 8 チャンネルのサーボをなめらかに動かす。
//
//   サーバ -> 端末: {"type":"move","moves":[{"ch":1,"us":1500,"ms":300}]}
//                  {"type":"power","on":true} / {"type":"stop"} / {"type":"ping"}
//   端末 -> サーバ: {"type":"hello"|"status","id":...,"board":...,"hat":...}
//
// 安全のため、サーバから操作中に 3 秒間通信が途絶えるとサーボの電源を切る
// (v1.1 のHATのみ。旧版はHATのスイッチでしか電源を切れない)。
// 本体ボタン: 押すたびに「全チャンネル中央(1500us)で電源ON」と「電源OFF」を切り替える。

#include <Arduino.h>
#include <ArduinoJson.h>
#include <M5Unified.h>
#include <WebSocketsClient.h>
#include <WiFi.h>
#include <esp_mac.h>

#include "node_config.h"
#include "node_ota.h"

#ifndef SERVO_NODE_VERSION
#define SERVO_NODE_VERSION "dev"
#endif

namespace
{
#if defined(SERVO_NODE_BOARD_STICKC)
constexpr int kHatSda = 0;
constexpr int kHatScl = 26;
constexpr const char *kBoardName = "m5stick-c";
constexpr const char *kIdPrefix = "stickc";
constexpr bool kHasDisplay = true;
constexpr int kLedPin = -1;
#elif defined(SERVO_NODE_BOARD_ATOM)
// Atom Mate(AtomHat) 経由: HAT の G0 -> G19, G26 -> G22
constexpr int kHatSda = 19;
constexpr int kHatScl = 22;
constexpr const char *kBoardName = "m5stack-atom";
constexpr const char *kIdPrefix = "atom";
constexpr bool kHasDisplay = false;
constexpr int kLedPin = 27;
#else
#error "Define SERVO_NODE_BOARD_STICKC or SERVO_NODE_BOARD_ATOM"
#endif

constexpr uint32_t kI2cFreq = 100000;
constexpr uint8_t kAddrV11 = 0x36;
constexpr uint8_t kAddrV10 = 0x38;
constexpr uint8_t kRegPulseBase = 0x10; // 2バイト/チャンネル, 上位バイトが先
constexpr uint8_t kRegPower = 0x30;     // v1.1のみ: 0=OFF, 1=ON
constexpr int kChannels = 8;
constexpr int kPulseMin = 500;
constexpr int kPulseMax = 2500;
constexpr int kPulseCenter = 1500;
constexpr uint32_t kUpdateIntervalMs = 20;
constexpr uint32_t kFailsafeMs = 3000;
constexpr uint32_t kStatusIntervalMs = 5000;
constexpr uint32_t kHatProbeIntervalMs = 2000;

enum class Hat
{
  None,
  V10,
  V11,
};

struct Channel
{
  bool known = false; // 実際の位置が分かっているか(電源投入直後は不明)
  float from = kPulseCenter;
  float to = kPulseCenter;
  float current = kPulseCenter;
  uint32_t start_ms = 0;
  uint32_t duration_ms = 0;
  bool moving = false;
  int written = -1;
};

WebSocketsClient ws;
Channel channels[kChannels];
Hat hat = Hat::None;
bool powered = false;
bool ws_started = false;
bool ws_connected = false;
bool remote_active = false; // サーバの命令で動かしている(=途絶時に止める)
uint32_t last_server_ms = 0;
uint32_t last_update_ms = 0;
uint32_t last_status_ms = 0;
uint32_t last_probe_ms = 0;
uint32_t last_draw_ms = 0;
char node_id[32] = {};
String last_screen;
bool diagnostics = kHasDisplay;
String lastPulse = "PWM: waiting";
uint32_t pulseCount = 0;

// AXP192 が見るのは共通の BAT 端子。HAT 単体の残量や電流とは限らない。
struct PowerSample
{
  bool ok = false;
  float batV, inMA, outMA, usbV, usbMA;
  bool usb, charging, present;
} sample, reference;

void samplePower()
{
  if (!kHasDisplay) return;
  static uint32_t last = 0;
  const uint32_t now = millis();
  if (now - last < 500) return;
  last = now;
  uint8_t state[2], usb[4], bat[6];
  auto &axp = M5.Power.Axp192;
  sample.ok = M5.Power.getType() == m5::Power_Class::pmic_axp192
           && axp.readRegister(0x00, state, sizeof(state))
           && axp.readRegister(0x5a, usb, sizeof(usb))
           && axp.readRegister(0x78, bat, sizeof(bat));
  if (!sample.ok)
  {
    Serial.println("BAT,ERROR,AXP192");
    return;
  }
  // AXP192 の電圧・VBUS 電流は12ビット、充放電電流は13ビット。
  auto adc12 = [](const uint8_t *p) { return (p[0] << 4) | (p[1] & 15); };
  auto adc13 = [](const uint8_t *p) { return (p[0] << 5) | (p[1] & 31); };
  sample.usb = state[0] & 0x20;
  sample.charging = state[1] & 0x40;
  sample.present = state[1] & 0x20;
  sample.batV = adc12(bat) * 0.0011f;
  sample.inMA = adc13(bat + 2) * 0.5f;
  sample.outMA = adc13(bat + 4) * 0.5f;
  sample.usbV = adc12(usb) * 0.0017f;
  sample.usbMA = adc12(usb + 2) * 0.375f;
  Serial.printf("BAT,%lu,%.3f,%.1f,%.1f,%.3f,%.1f,%d,%d,%d\n",
                (unsigned long)now, sample.batV, sample.inMA, sample.outMA,
                sample.usbV, sample.usbMA, sample.usb, sample.charging, sample.present);
}

uint8_t hatAddress()
{
  return hat == Hat::V11 ? kAddrV11 : kAddrV10;
}

const char *hatName()
{
  switch (hat)
  {
  case Hat::V11:
    return "8servos-v1.1";
  case Hat::V10:
    return "8servos-v1.0";
  default:
    return "";
  }
}

void probeHat()
{
  Hat found = Hat::None;
  if (M5.Ex_I2C.scanID(kAddrV11, kI2cFreq))
  {
    found = Hat::V11;
  }
  else if (M5.Ex_I2C.scanID(kAddrV10, kI2cFreq))
  {
    found = Hat::V10;
  }
  if (found != hat)
  {
    hat = found;
    powered = false;
    for (auto &ch : channels)
    {
      ch = Channel{};
    }
    Serial.printf("HAT: %s\n", found == Hat::None ? "not found" : hatName());
  }
}

bool writePulse(int index, int us)
{
  if (hat == Hat::None)
  {
    return false;
  }
  const uint8_t data[2] = {static_cast<uint8_t>(us >> 8), static_cast<uint8_t>(us & 0xFF)};
  const bool ok = M5.Ex_I2C.writeRegister(hatAddress(), kRegPulseBase + index * 2, data, 2, kI2cFreq);
  if (kHasDisplay)
  {
    char line[32];
    snprintf(line, sizeof(line), "CH%d %dus %s #%03u", index + 1, us, ok ? "ACK" : "ERR",
             unsigned(++pulseCount % 1000));
    lastPulse = line;
    Serial.println(line);
  }
  return ok;
}

void setPower(bool on)
{
  if (hat == Hat::V11)
  {
    const uint8_t value = on ? 1 : 0;
    M5.Ex_I2C.writeRegister(kAddrV11, kRegPower, &value, 1, kI2cFreq);
  }
  if (!on)
  {
    // 脱力すると位置が変わり得るので、次の命令はその位置へ直接動かす。
    for (auto &ch : channels)
    {
      ch.moving = false;
      ch.known = false;
      ch.written = -1;
    }
  }
  powered = on;
}

void stopAll()
{
  for (auto &ch : channels)
  {
    if (ch.moving)
    {
      ch.moving = false;
      ch.to = ch.current;
    }
  }
}

void startMove(int index, int us, uint32_t duration_ms)
{
  Channel &ch = channels[index];
  us = constrain(us, kPulseMin, kPulseMax);
  if (!ch.known || duration_ms == 0)
  {
    ch.current = ch.from = ch.to = us;
    ch.moving = false;
    ch.known = true;
    if (writePulse(index, us))
    {
      ch.written = us;
    }
    return;
  }
  ch.from = ch.current;
  ch.to = us;
  ch.start_ms = millis();
  ch.duration_ms = duration_ms;
  ch.moving = true;
}

void updateChannels()
{
  const uint32_t now = millis();
  for (int i = 0; i < kChannels; ++i)
  {
    Channel &ch = channels[i];
    if (!ch.moving)
    {
      continue;
    }
    float t = static_cast<float>(now - ch.start_ms) / static_cast<float>(ch.duration_ms);
    if (t >= 1.0f)
    {
      t = 1.0f;
      ch.moving = false;
    }
    const float eased = t * t * (3.0f - 2.0f * t); // 始めと終わりをゆっくり
    ch.current = ch.from + (ch.to - ch.from) * eased;
    const int us = static_cast<int>(ch.current + 0.5f);
    if (us != ch.written && writePulse(i, us))
    {
      ch.written = us;
    }
  }
}

int batteryLevel()
{
  // ATOM には電池が無い。StickC は内蔵電池(HAT の電池と並列)の残量。
  return kHasDisplay ? M5.Power.getBatteryLevel() : -1;
}

void sendStatus(const char *type)
{
  if (!ws_connected)
  {
    return;
  }
  JsonDocument doc;
  doc["type"] = type;
  doc["id"] = node_id;
  doc["board"] = kBoardName;
  doc["hat"] = hatName();
  doc["fw"] = SERVO_NODE_VERSION;
  doc["channels"] = kChannels;
  doc["powered"] = powered;
  const int battery = batteryLevel();
  if (battery >= 0)
  {
    doc["battery"] = battery;
  }
  String text;
  serializeJson(doc, text);
  ws.sendTXT(text);
}

void handleMessage(const uint8_t *payload, size_t length)
{
  JsonDocument doc;
  if (deserializeJson(doc, payload, length))
  {
    return;
  }
  last_server_ms = millis();
  const char *type = doc["type"] | "";
  if (strcmp(type, "ping") == 0)
  {
    ws.sendTXT("{\"type\":\"pong\"}");
  }
  else if (strcmp(type, "move") == 0)
  {
    Serial.println("RX move");
    if (hat == Hat::None)
    {
      lastPulse = "RX move: NO HAT";
      return;
    }
    if (!powered)
    {
      setPower(true);
    }
    remote_active = true;
    for (JsonObject move : doc["moves"].as<JsonArray>())
    {
      const int ch = move["ch"] | 0;
      if (ch < 1 || ch > kChannels)
      {
        continue;
      }
      const int us = move["us"] | kPulseCenter;
      const int ms = move["ms"] | 0;
      startMove(ch - 1, us, static_cast<uint32_t>(constrain(ms, 0, 10000)));
    }
  }
  else if (strcmp(type, "power") == 0)
  {
    const bool on = doc["on"] | false;
    if (!on)
    {
      stopAll();
    }
    setPower(on);
    remote_active = on;
    sendStatus("status");
  }
  else if (strcmp(type, "stop") == 0)
  {
    stopAll();
  }
}

void onWebSocketEvent(WStype_t type, uint8_t *payload, size_t length)
{
  switch (type)
  {
  case WStype_CONNECTED:
    ws_connected = true;
    last_server_ms = millis();
    Serial.println("server connected");
    sendStatus("hello");
    break;
  case WStype_DISCONNECTED:
    if (ws_connected)
    {
      Serial.println("server disconnected");
    }
    ws_connected = false;
    break;
  case WStype_TEXT:
    handleMessage(payload, length);
    break;
  default:
    break;
  }
}

void toggleLocalTest()
{
  if (hat == Hat::None)
  {
    return;
  }
  remote_active = false;
  if (powered)
  {
    stopAll();
    setPower(false);
  }
  else
  {
    setPower(true);
    for (int i = 0; i < kChannels; ++i)
    {
      startMove(i, kPulseCenter, 0);
    }
  }
  sendStatus("status");
}

void setLed(uint8_t r, uint8_t g, uint8_t b)
{
  if (kLedPin >= 0)
  {
    rgbLedWrite(kLedPin, r, g, b);
  }
}

void drawStatus()
{
  const bool wifi = WiFi.status() == WL_CONNECTED;
  bool moving = false;
  for (const auto &ch : channels)
  {
    moving = moving || ch.moving;
  }

  if (kLedPin >= 0)
  {
    // 赤=Wi-Fi待ち 黄=サーバ待ち 紫=HATなし 緑=接続中 青=動作中
    if (!wifi)
      setLed(24, 0, 0);
    else if (!ws_connected)
      setLed(20, 14, 0);
    else if (hat == Hat::None)
      setLed(14, 0, 20);
    else if (moving)
      setLed(0, 0, 28);
    else
      setLed(0, 20, 0);
  }

  if (!kHasDisplay)
  {
    return;
  }
  String screen;
  if (diagnostics)
  {
    char buf[128];
    snprintf(buf, sizeof(buf), "PC:%s HAT:%s\n", ws_connected ? "OK" : "--",
             hat == Hat::V10 ? "38" : hat == Hat::V11 ? "36" : "--");
    screen = buf;
    screen += lastPulse + "\n";
    if (sample.ok)
    {
      snprintf(buf, sizeof(buf), "BAT %.3fV %s %s\nIN %4.1f OUT %4.1f mA\nUSB %.3fV %.1fmA %s\n",
               sample.batV, sample.present ? "DET" : "---", sample.charging ? "CHG" : "",
               sample.inMA, sample.outMA, sample.usbV, sample.usbMA, sample.usb ? "ON" : "--");
      screen += buf;
      if (reference.ok)
      {
        snprintf(buf, sizeof(buf), "REF %.3fV %+.0fmV\n", reference.batV,
                 (sample.batV - reference.batV) * 1000);
        screen += buf;
      }
    }
    else screen += "AXP192: no sample\n";
    screen += "B:status  hold B:ref";
  }
  else
  {
    const int battery = batteryLevel();
    screen += node_id;
    screen += "\nWiFi: ";
    screen += wifi ? WiFi.localIP().toString() : String("connecting");
    screen += "\nPC  : ";
    screen += ws_connected ? "connected" : NODE_SERVER_HOST;
    screen += "\nHAT : ";
    screen += hat == Hat::None ? "not found" : hatName();
    screen += "\nServo: ";
    screen += powered ? "ON" : "OFF";
    if (battery >= 0)
    {
      screen += "  Bat ";
      screen += battery;
      screen += "%";
    }
    screen += "\nA:center/off  B:diag";
  }
  if (screen == last_screen)
  {
    return;
  }
  last_screen = screen;
  M5.Display.fillScreen(TFT_BLACK);
  M5.Display.setCursor(0, 0);
  M5.Display.setTextColor(ws_connected ? TFT_GREEN : TFT_YELLOW, TFT_BLACK);
  M5.Display.print(screen);
}
wl_status_t last_wifi = WL_IDLE_STATUS;

void scanAndRetry()
{
  // 設定のSSIDが見えない時は、届いている2.4GHzのネットワークを出して原因を探せるようにする。
  WiFi.disconnect(); // 接続処理中はスキャンできない
  delay(100);
  const int count = WiFi.scanNetworks();
  Serial.printf("WiFi: '%s' not found. visible 2.4GHz networks: %d\n", NODE_WIFI_SSID, count);
  for (int i = 0; i < count; ++i)
  {
    Serial.printf("  ch%2d %4ddBm %s\n", static_cast<int>(WiFi.channel(i)), static_cast<int>(WiFi.RSSI(i)), WiFi.SSID(i).c_str());
  }
  WiFi.scanDelete();
  WiFi.begin(NODE_WIFI_SSID, NODE_WIFI_PASSWORD);
}

wl_status_t checkWifi()
{
  const wl_status_t status = WiFi.status();
  if (status != last_wifi)
  {
    Serial.printf("WiFi status: %d\n", static_cast<int>(status));
    last_wifi = status;
    if (status == WL_NO_SSID_AVAIL)
    {
      scanAndRetry();
    }
  }
  return status;
}
} // namespace

void setup()
{
  auto cfg = M5.config();
  cfg.serial_baudrate = 115200;
  M5.begin(cfg);
  if (kHasDisplay)
  {
    M5.Display.setRotation(3);
    M5.Display.setBrightness(64);
    M5.Display.setTextSize(1);
  }

  M5.Ex_I2C.begin(I2C_NUM_0, kHatSda, kHatScl);
  probeHat();
  if (kHasDisplay) Serial.println("BAT,ms,bat_V,in_mA,out_mA,usb_V,usb_mA,usb,charging,detected");

  WiFi.mode(WIFI_STA);
  uint8_t mac[6] = {};
  esp_read_mac(mac, ESP_MAC_WIFI_STA); // Wi-Fi開始前でも読める(efuse)
  snprintf(node_id, sizeof(node_id), "%s-%02x%02x%02x", kIdPrefix, mac[3], mac[4], mac[5]);
  Serial.printf("servo node %s fw %s\n", node_id, SERVO_NODE_VERSION);
  WiFi.setSleep(false); // 命令の遅れを減らす
  WiFi.begin(NODE_WIFI_SSID, NODE_WIFI_PASSWORD);
  Serial.printf("WiFi: connecting to %s\n", NODE_WIFI_SSID);

  ws.onEvent(onWebSocketEvent);
  ws.setReconnectInterval(2000);
}

void loop()
{
  M5.update();
  const wl_status_t wifi_status = checkWifi();
  if (!ws_started && wifi_status == WL_CONNECTED)
  {
    Serial.printf("WiFi connected: %s\n", WiFi.localIP().toString().c_str());
    ws.begin(NODE_SERVER_HOST, NODE_SERVER_PORT, NODE_SERVER_PATH);
    ws_started = true;
  }
  if (ws_started)
  {
    ws.loop();
  }
#if defined(SERVO_NODE_BOARD_STICKC)
  if (wifi_status == WL_CONNECTED) pollNodeOta(node_id, powered);
#endif

  if (M5.BtnA.wasClicked())
  {
    toggleLocalTest();
  }
  if (kHasDisplay && M5.BtnB.wasClicked()) diagnostics = !diagnostics;
  if (kHasDisplay && M5.BtnB.wasHold() && sample.ok)
  {
    reference = sample;
    diagnostics = true;
    Serial.printf("REF,%.3f,%.1f,%.1f\n", sample.batV, sample.inMA, sample.outMA);
  }
  samplePower();

  // ws.loop() 内で last_server_ms が進む。受信前の時刻との差は符号なしで桁あふれする。
  const uint32_t now = millis();
  if (now - last_update_ms >= kUpdateIntervalMs)
  {
    last_update_ms = now;
    updateChannels();
  }

  // 操作中に PC との通信が途絶えたら止める。
  if (remote_active && powered && now - last_server_ms > kFailsafeMs)
  {
    Serial.println("failsafe: server lost, servo power off");
    stopAll();
    setPower(false);
    remote_active = false;
  }

  if (hat == Hat::None && now - last_probe_ms >= kHatProbeIntervalMs)
  {
    last_probe_ms = now;
    probeHat();
    if (hat != Hat::None)
    {
      sendStatus("status");
    }
  }

  if (now - last_status_ms >= kStatusIntervalMs)
  {
    last_status_ms = now;
    sendStatus("status");
  }

  if (now - last_draw_ms >= 300)
  {
    last_draw_ms = now;
    drawStatus();
  }
  delay(1);
}
