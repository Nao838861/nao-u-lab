#pragma once

// Wi-Fi 接続後の loop から呼ぶ。更新成功時だけ再起動する。
void pollNodeOta(const char *nodeId, bool powered);
