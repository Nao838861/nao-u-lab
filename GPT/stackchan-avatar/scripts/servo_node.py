"""サーボ端末(M5StickC / ATOM + 8Servos HAT)のファームをビルド・書き込みする。

Wi-Fi と PC のアドレスは、スタックちゃん本体と同じ stackchan.local.json から読む。

例:
    python scripts/servo_node.py build --board stickc
    python scripts/servo_node.py ota --node stickc-123456
    python scripts/servo_node.py upload --board atom --port COM7
    python scripts/servo_node.py monitor --port COM7
"""

from __future__ import annotations

import argparse
import hashlib
import ipaddress
import json
import os
import re
import secrets
import socket
import ssl
import struct
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from stackchan_avatar.firmware_paths import platformio_core_dir

PROJECT = ROOT / "servo_node"
TEMPLATE = PROJECT / "include" / "node_config.template.h"
OUTPUT = PROJECT / "include" / "node_config.h"
LOCAL_CONFIG = ROOT / "stackchan.local.json"
OTA_KEY = PROJECT / "ota.key"
BOARDS = {"stickc": "stickc", "atom": "atom"}


def _c_string(value: str) -> str:
    return value.replace("\\", "\\\\").replace('"', '\\"')


def ota_key(create: bool) -> bytes:
    if create and not OTA_KEY.exists():
        with OTA_KEY.open("x", encoding="ascii") as stream:
            stream.write(secrets.token_hex(32) + "\n")
    try:
        key = bytes.fromhex(OTA_KEY.read_text(encoding="ascii"))
        if len(key) != 32:
            raise ValueError
        return key
    except (OSError, ValueError) as exc:
        raise SystemExit(
            "servo_node/ota.key を復元するか、初回 USB 書き込みを行ってください"
        ) from exc


def render_config(ssid: str, password: str, host: str, port: int, key: bytes) -> str:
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
        .replace("__OTA_KEY__", ", ".join(f"0x{byte:02x}" for byte in key))
        .replace("__PASSWORD__", _c_string(password))
        .replace("__HOST__", host)
        .replace("__PORT__", str(port))
    )


def write_config(port: int, key: bytes) -> None:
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
            key,
        )
    except ValueError as exc:
        raise SystemExit(f"{LOCAL_CONFIG.name}: {exc}") from exc
    if not OUTPUT.exists() or OUTPUT.read_text(encoding="utf-8") != text:
        OUTPUT.write_text(text, encoding="utf-8")
    # パスワードは表示しない。
    print(f"接続先: {data.get('server_host')}:{port}")


def run(*args: str) -> Path:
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
    workspace = Path(environment.get("PLATFORMIO_WORKSPACE_DIR", PROJECT / ".pio"))
    return Path(environment.get("PLATFORMIO_BUILD_DIR", workspace / "build"))


def find_node(node: str, port: int) -> str:
    with urllib.request.urlopen(f"http://127.0.0.1:{port}/api/servo-nodes", timeout=3) as res:
        devices = json.load(res)["nodes"]
    for item in devices:
        if item["id"] != node:
            continue
        if item["board"] != "m5stick-c" or item["seconds_since_seen"] > 10:
            raise ValueError("対象の StickC が応答していません")
        if item["powered"]:
            raise ValueError("操作画面から対象のサーボを OFF にしてください")
        return str(ipaddress.IPv4Address(item["ip"]))
    raise ValueError(f"{node} が未接続です。端末IDを確認してください")


def read_exact(conn: ssl.SSLSocket, count: int) -> bytes:
    data = bytearray()
    while len(data) < count:
        chunk = conn.recv(count - len(data))
        if not chunk:
            raise OSError("端末との接続が切れました")
        data.extend(chunk)
    return bytes(data)


def check_image(image: bytes, key: bytes) -> bytes:
    if not 32 < len(image) <= 0x1E0000 or image[0] != 0xE9:
        raise ValueError("StickC の OTA 領域に書き込めないイメージです")
    digest = hashlib.sha256(image[:-32]).digest()
    if digest != image[-32:] or key not in image or b"m5stick-c" not in image:
        raise ValueError("イメージの整合性、機種または更新鍵が一致しません")
    return digest


def ota(node: str, ip: str, key: bytes, image: bytes) -> None:
    digest = check_image(image, key)
    if not getattr(ssl, "HAS_PSK", False):
        raise ValueError("OTA には TLS-PSK 対応の Python 3.13 が必要です")
    context = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
    context.maximum_version = ssl.TLSVersion.TLSv1_2
    context.check_hostname = False
    context.verify_mode = ssl.CERT_NONE  # 証明書の代わりに PSK で相互認証
    context.set_ciphers("PSK-AES128-GCM-SHA256")
    context.set_psk_client_callback(lambda hint: (node, key))

    def connect() -> ssl.SSLSocket:
        with socket.create_connection((ip, 3232), timeout=5) as sock:
            return context.wrap_socket(sock)

    print(f"{node} ({ip}) へ Wi-Fi 転送中 ({len(image)} bytes)", flush=True)
    with connect() as conn:
        slot = read_exact(conn, 33)[0]
        if slot not in (0x10, 0x11):
            raise ValueError("OTA 非対応の起動領域です")
        conn.settimeout(90)
        conn.sendall(struct.pack("!I", len(image)) + digest + image)
        if read_exact(conn, 2) != b"OK":
            raise OSError("端末の書き込み検証に失敗しました")

    print("書き込み完了。再起動を確認中…", flush=True)
    deadline = time.monotonic() + 45
    while time.monotonic() < deadline:
        time.sleep(1)
        try:
            with connect() as conn:
                info = read_exact(conn, 33)
                conn.sendall(bytes(4))
        except OSError:
            continue
        if info[0] == slot:
            continue
        if info[0] != (slot ^ 1) or info[1:] != digest:
            raise ValueError("再起動後のイメージが一致しません")
        print(f"{node} OTA 成功 (app{slot & 1} → app{info[0] & 1}, SHA-256 一致)")
        return
    raise OSError("書き込み済みですが、再起動後の確認ができません。電源と IP を確認してください")


def main() -> None:
    parser = argparse.ArgumentParser(description="サーボ端末ファームの操作")
    parser.add_argument("action", choices=("build", "upload", "monitor", "ota"))
    parser.add_argument("--node", help="OTA 対象の端末ID。例: stickc-123456")
    parser.add_argument("--ip", type=ipaddress.IPv4Address, help="PC サーバ未接続時の端末 IP")
    parser.add_argument("--board", choices=sorted(BOARDS), default="stickc")
    parser.add_argument("--port", help="例: COM7")
    parser.add_argument("--server-port", type=int, default=8000)
    args = parser.parse_args()
    if args.action == "ota":
        if (
            args.board != "stickc"
            or args.port
            or not re.fullmatch("stickc-[0-9a-f]{6}", args.node or "")
        ):
            parser.error("OTA は --node stickc-xxxxxx で指定してください（USB ポート不要）")
    elif args.node or args.ip:
        parser.error("--node と --ip は ota 専用です")

    if args.action == "monitor":
        command = ["device", "monitor", "--baud", "115200"]
        if args.port:
            command.extend(("--port", args.port))
        run(*command)
        return

    key = ota_key(create=args.action != "ota") if args.board == "stickc" else b""
    write_config(args.server_port, key)
    command = ["run", "-d", str(PROJECT), "-e", BOARDS[args.board]]
    if args.action == "upload":
        command.extend(("-t", "upload"))
        if args.port:
            command.extend(("--upload-port", args.port))
    build = run(*command)
    if args.action == "ota":
        try:
            ip = str(args.ip) if args.ip else find_node(args.node, args.server_port)
            ota(args.node, ip, key, (build / args.board / "firmware.bin").read_bytes())
        except (ValueError, OSError) as exc:
            raise SystemExit(f"OTA エラー: {exc}") from exc


if __name__ == "__main__":
    main()
