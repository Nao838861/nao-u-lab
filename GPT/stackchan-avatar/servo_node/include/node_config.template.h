// scripts/servo_node.py が stackchan.local.json から node_config.h を生成する。
// node_config.h には Wi-Fi のパスワードが入るため Git に入れない。
#pragma once

#define NODE_WIFI_SSID "__SSID__"
#define NODE_WIFI_PASSWORD "__PASSWORD__"
#define NODE_SERVER_HOST "__HOST__"
#define NODE_SERVER_PORT __PORT__
#define NODE_SERVER_PATH "/ws/servo-node"
#define NODE_OTA_KEY {__OTA_KEY__}
