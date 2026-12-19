"""サーボ端末(M5StickC / ATOM + 8Servos HAT)のファームをビルド・書き込みする。

Wi-Fi と PC のアドレスは、スタックちゃん本体と同じ stackchan.local.json から読む。

例:
    python scripts/servo_node.py build --board stickc
    python scripts/servo_node.py upload --board atom --port COM7
    python scripts/servo_node.py monitor --port COM7
"""

from __future__ import annotations

import argparse
import ipaddress
import json
import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from stackchan_avatar.firmware_paths import platformio_core_dir

PROJECT = ROOT / "servo_node"
TEMPLATE = PROJECT / "include" / "node_config.template.h"
OUTPUT = PROJECT / "include" / "node_config.h"
LOCAL_CONFIG = ROOT / "stackchan.local.json"
BOARDS = {"stickc": "stickc", "atom": "atom"}


def _c_string(value: str) -> str:
    return value.replace("\\", "\\\\").replace('"', '\\"')


def render_config(ssid: str, password: str, host: str, port: int) -> str:
    if not ssid:
        raise ValueError("Wi-Fi名(wifi_ssid)が空です")
    try:
        address = ipaddress.ip_address(host)
    except ValueError as exc:
        raise ValueError("server_host はPCのLAN IPv4アドレスにしてください") from exc
    if address.version != 4:
        raise ValueError("server_host はPCのLAN IPv4アドレスにしてください")
    if not 1 <= port <= 65535:
        raise ValueError("ポートは1〜65535です")
    text = TEMPLATE.read_text(encoding="utf-8")
    return (
        text.replace("__SSID__", _c_string(ssid))
        .replace("__PASSWORD__", _c_string(password))
        .replace("__HOST__", host)
        .replace("__PORT__", str(port))
    )


def write_config(port: int) -> None:
    if not LOCAL_CONFIG.exists():
        raise SystemExit(
            f"{LOCAL_CONFIG.name} がありません。先にスタックちゃんのセットアップ画面で保存してください"
        )
    data = json.loads(LOCAL_CONFIG.read_text(encoding="utf-8"))
    try:
        text = render_config(
            str(data.get("wifi_ssid", "")),
            str(data.get("wifi_password", "")),
            str(data.get("server_host", "")),
            port,
        )
    except ValueError as exc:
        raise SystemExit(f"{LOCAL_CONFIG.name}: {exc}") from exc
    if not OUTPUT.exists() or OUTPUT.read_text(encoding="utf-8") != text:
        OUTPUT.write_text(text, encoding="utf-8")
    # パスワードは表示しない。
    print(f"接続先: {data.get('server_host')}:{port} / Wi-Fi: {data.get('wifi_ssid')}")


def run(*args: str) -> None:
    command = [sys.executable, "-m", "platformio", *args]
    environment = os.environ.copy()
    environment.setdefault("PLATFORMIO_CORE_DIR", str(platformio_core_dir(ROOT)))
    environment.setdefault("PLATFORMIO_SETTING_ENABLE_TELEMETRY", "no")
    # ビルド成果物とライブラリ展開は数百MBになる。アプリのドライブが一杯でも
    # 止まらないよう、Windowsではユーザーのローカルデータ側へ置く。
    local_data = os.environ.get("LOCALAPPDATA")
    if local_data:
        work = Path(local_data) / "StackChan" / "servo-node-pio"
        environment.setdefault("PLATFORMIO_WORKSPACE_DIR", str(work / "workspace"))
        environment.setdefault("PLATFORMIO_CACHE_DIR", str(work / "cache"))
    print("+", " ".join(command))
    subprocess.run(command, check=True, env=environment)


def main() -> None:
    parser = argparse.ArgumentParser(description="サーボ端末ファームの操作")
    parser.add_argument("action", choices=("build", "upload", "monitor"))
    parser.add_argument("--board", choices=sorted(BOARDS), default="stickc")
    parser.add_argument("--port", help="例: COM7")
    parser.add_argument("--server-port", type=int, default=8000)
    args = parser.parse_args()

    if args.action == "monitor":
        command = ["device", "monitor", "--baud", "115200"]
        if args.port:
            command.extend(("--port", args.port))
        run(*command)
        return

    write_config(args.server_port)
    command = ["run", "-d", str(PROJECT), "-e", BOARDS[args.board]]
    if args.action == "upload":
        command.extend(("-t", "upload"))
        if args.port:
            command.extend(("--upload-port", args.port))
    run(*command)


if __name__ == "__main__":
    main()
