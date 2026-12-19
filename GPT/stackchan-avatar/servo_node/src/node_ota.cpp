#if defined(SERVO_NODE_BOARD_STICKC)
#include "node_ota.h"
#include "node_config.h"
#include <WiFi.h>
#include <esp_ota_ops.h>
#include <esp_random.h>
#include <lwip/sockets.h>
#include <mbedtls/ssl.h>

namespace
{
WiFiServer server(3232, 1);
constexpr uint8_t key[] = NODE_OTA_KEY;
static_assert(sizeof(key) == 32);

int randomBytes(void *, unsigned char *out, size_t len)
{
  esp_fill_random(out, len); // Wi-Fi 動作中
  return 0;
}

int sendBytes(void *ctx, const unsigned char *data, size_t len)
{
  return send(*static_cast<int *>(ctx), data, len, 0);
}

int receiveBytes(void *ctx, unsigned char *data, size_t len)
{
  return recv(*static_cast<int *>(ctx), data, len, 0);
}

bool readExact(mbedtls_ssl_context &tls, uint8_t *data, size_t len)
{
  while (len)
  {
    int n = mbedtls_ssl_read(&tls, data, len);
    if (n <= 0) return false;
    data += n;
    len -= n;
  }
  return true;
}

bool updateImage(mbedtls_ssl_context &tls)
{
  // 応答は起動スロットと実行中イメージの SHA-256。照会だけなら長さ 0。
  const auto *current = esp_ota_get_running_partition();
  uint8_t info[33] = {static_cast<uint8_t>(current->subtype)};
  if (esp_partition_get_sha256(current, info + 1) != ESP_OK ||
      mbedtls_ssl_write(&tls, info, sizeof(info)) != sizeof(info)) return false;

  uint32_t size = 0;
  if (!readExact(tls, reinterpret_cast<uint8_t *>(&size), sizeof(size))) return false;
  size = ntohl(size);
  const auto *next = esp_ota_get_next_update_partition(nullptr);
  uint8_t expected[32];
  if (!size || !next || size > next->size || !readExact(tls, expected, sizeof(expected))) return false;

  esp_ota_handle_t handle;
  if (esp_ota_begin(next, OTA_WITH_SEQUENTIAL_WRITES, &handle) != ESP_OK) return false;
  Serial.printf("OTA: %lu bytes -> %s\n", (unsigned long)size, next->label);
  static uint8_t buffer[4096];
  while (size)
  {
    const size_t count = std::min<size_t>(size, sizeof(buffer));
    if (!readExact(tls, buffer, count) || esp_ota_write(handle, buffer, count) != ESP_OK)
    {
      esp_ota_abort(handle);
      return false;
    }
    size -= count;
  }
  uint8_t actual[32];
  return esp_ota_end(handle) == ESP_OK &&
         esp_partition_get_sha256(next, actual) == ESP_OK &&
         memcmp(actual, expected, sizeof(actual)) == 0 &&
         esp_ota_set_boot_partition(next) == ESP_OK;
}

bool serve(int fd, const char *nodeId)
{
  // 受信待ちで制御ループが止まり続けないようにする。
  timeval timeout = {3, 0};
  if (setsockopt(fd, SOL_SOCKET, SO_RCVTIMEO, &timeout, sizeof(timeout)) ||
      setsockopt(fd, SOL_SOCKET, SO_SNDTIMEO, &timeout, sizeof(timeout))) return false;
  static const int suites[] = {MBEDTLS_TLS_PSK_WITH_AES_128_GCM_SHA256, 0};
  mbedtls_ssl_config cfg;
  mbedtls_ssl_context tls;
  mbedtls_ssl_config_init(&cfg);
  mbedtls_ssl_init(&tls);
  bool success = false;
  if (mbedtls_ssl_config_defaults(&cfg, MBEDTLS_SSL_IS_SERVER, MBEDTLS_SSL_TRANSPORT_STREAM,
                                  MBEDTLS_SSL_PRESET_DEFAULT) == 0)
  {
    mbedtls_ssl_conf_rng(&cfg, randomBytes, nullptr);
    mbedtls_ssl_conf_ciphersuites(&cfg, suites);
    // TLS の PSK identity が自機 ID に一致した場合だけ受け付ける。
    if (mbedtls_ssl_conf_psk(&cfg, key, sizeof(key), reinterpret_cast<const uint8_t *>(nodeId),
                             strlen(nodeId)) == 0 && mbedtls_ssl_setup(&tls, &cfg) == 0)
    {
      mbedtls_ssl_set_bio(&tls, &fd, sendBytes, receiveBytes, nullptr);
      int result = mbedtls_ssl_handshake(&tls);
      if (result == 0)
      {
        success = updateImage(tls);
        if (success) mbedtls_ssl_write(&tls, reinterpret_cast<const uint8_t *>("OK"), 2);
        mbedtls_ssl_close_notify(&tls);
      }
      else Serial.printf("OTA TLS: %d\n", result);
    }
  }
  mbedtls_ssl_free(&tls);
  mbedtls_ssl_config_free(&cfg);
  return success;
}
} // namespace

void pollNodeOta(const char *nodeId, bool powered)
{
  static uint32_t last = 0;
  if (millis() - last < 50) return;
  last = millis();
  if (!server) server.begin();
  WiFiClient client = server.accept();
  if (client.fd() < 0) return;
  // サーボ ON 中は TLS 処理にも入らず、通信断の監視と PWM 制御を維持する。
  if (!powered && serve(client.fd(), nodeId))
  {
    client.stop();
    delay(300);
    ESP.restart();
  }
  client.stop();
}
#endif
