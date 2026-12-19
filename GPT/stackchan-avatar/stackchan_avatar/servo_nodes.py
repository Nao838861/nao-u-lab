"""M5StickC / ATOM + 8Servos HAT を「サーボ端末」としてつなぐためのサーバ側。

端末は ``/ws/servo-node`` へ WebSocket(JSON テキスト) で接続する。
サーバは 1 秒ごとに ping を送り、端末は 3 秒途絶えるとサーボの電源を切る。

名前付きの関節と動き(モーション)は ``servo_nodes.json`` に書く。
ファイルは更新時刻を見て読み直すので、アプリの再起動は不要。
"""

from __future__ import annotations

import asyncio
import contextlib
import json
import time
from dataclasses import dataclass, field
from logging import getLogger
from pathlib import Path
from typing import Any, Literal

from fastapi import WebSocket, WebSocketDisconnect

logger = getLogger(__name__)

PULSE_MIN_US = 500
PULSE_MAX_US = 2500
PULSE_STOP_US = 1500
MAX_MOVE_MS = 10_000
MAX_MOTION_SECONDS = 30.0
PING_INTERVAL_SECONDS = 1.0
CHANNEL_COUNT = 8


class ServoNodeError(RuntimeError):
    """端末が無い、設定が無いなど、呼び出し側へそのまま伝える失敗。"""


def _clamp(value: float, low: float, high: float) -> float:
    return max(low, min(high, value))


@dataclass(frozen=True)
class JointSpec:
    """設定ファイル上の 1 関節。"""

    key: str  # "node.joint"
    node: str
    ch: int
    kind: Literal["position", "continuous"] = "position"
    label: str = ""
    range_deg: float = 180.0
    min_deg: float = 0.0
    max_deg: float = 180.0
    home_deg: float = 90.0
    min_us: int = PULSE_MIN_US
    max_us: int = PULSE_MAX_US
    stop_us: int = PULSE_STOP_US
    invert: bool = False

    def clamp_value(self, value: float) -> float:
        if self.kind == "continuous":
            return _clamp(value, -100.0, 100.0)
        return _clamp(value, self.min_deg, self.max_deg)

    def to_us(self, value: float) -> int:
        """角度(位置サーボ)または速度%(連続回転サーボ)をパルス幅へ。"""
        value = self.clamp_value(value)
        if self.kind == "continuous":
            if self.invert:
                value = -value
            half_span = min(self.stop_us - self.min_us, self.max_us - self.stop_us)
            us = self.stop_us + half_span * value / 100.0
        else:
            if self.invert:
                value = self.range_deg - value
            us = self.min_us + (self.max_us - self.min_us) * value / self.range_deg
        return round(_clamp(us, PULSE_MIN_US, PULSE_MAX_US))

    def describe(self) -> str:
        name = f"{self.key}({self.label})" if self.label else self.key
        if self.kind == "continuous":
            return f"{name}: 回転, 速度-100〜100"
        return f"{name}: 角度{self.min_deg:g}〜{self.max_deg:g}度, 基準{self.home_deg:g}度"


@dataclass(frozen=True)
class MotionSpec:
    name: str
    description: str
    steps: tuple[dict[str, Any], ...]


@dataclass(frozen=True)
class ServoConfig:
    node_ids: dict[str, str] = field(default_factory=dict)  # 別名 -> 端末ID
    joints: dict[str, JointSpec] = field(default_factory=dict)
    motions: dict[str, MotionSpec] = field(default_factory=dict)

    @property
    def position_joints(self) -> list[JointSpec]:
        return [j for j in self.joints.values() if j.kind == "position"]


def _require(condition: bool, message: str) -> None:
    """設定の誤りは、型の誤りも含めて ValueError で利用者向けの文に揃える。"""
    if not condition:
        raise ValueError(message)


def parse_config(data: dict[str, Any]) -> ServoConfig:
    _require(isinstance(data, dict), "設定の一番外側は {} にしてください")
    node_ids: dict[str, str] = {}
    joints: dict[str, JointSpec] = {}
    nodes = data.get("nodes", {}) or {}
    _require(isinstance(nodes, dict), "nodes は {名前: {...}} の形にしてください")
    for alias, node in nodes.items():
        _require(
            isinstance(node, dict) and bool(str(node.get("id", "")).strip()),
            f"nodes.{alias} に端末の id を書いてください",
        )
        node_ids[alias] = str(node["id"]).strip()
        for joint_name, spec in (node.get("channels", {}) or {}).items():
            key = f"{alias}.{joint_name}"
            _require(isinstance(spec, dict), f"{key} の設定が不正です")
            ch = int(spec.get("ch", 0))
            if not 1 <= ch <= CHANNEL_COUNT:
                raise ValueError(f"{key} の ch は 1〜8 です")
            kind = spec.get("kind", "position")
            if kind not in ("position", "continuous"):
                raise ValueError(f"{key} の kind は position か continuous です")
            range_deg = float(spec.get("range_deg", 180))
            if range_deg <= 0:
                raise ValueError(f"{key} の range_deg は正の数です")
            min_deg = float(spec.get("min_deg", 0))
            max_deg = float(spec.get("max_deg", range_deg))
            if not 0 <= min_deg < max_deg <= range_deg:
                raise ValueError(f"{key} は 0 <= min_deg < max_deg <= range_deg にしてください")
            min_us = int(spec.get("min_us", PULSE_MIN_US))
            max_us = int(spec.get("max_us", PULSE_MAX_US))
            stop_us = int(spec.get("stop_us", PULSE_STOP_US))
            if not PULSE_MIN_US <= min_us < stop_us < max_us <= PULSE_MAX_US:
                raise ValueError(
                    f"{key} のパルス幅は 500 <= min_us < stop_us < max_us <= 2500 です"
                )
            joints[key] = JointSpec(
                key=key,
                node=alias,
                ch=ch,
                kind=kind,
                label=str(spec.get("label", "")),
                range_deg=range_deg,
                min_deg=min_deg,
                max_deg=max_deg,
                home_deg=_clamp(
                    float(spec.get("home_deg", (min_deg + max_deg) / 2)), min_deg, max_deg
                ),
                min_us=min_us,
                max_us=max_us,
                stop_us=stop_us,
                invert=bool(spec.get("invert", False)),
            )
    used: dict[tuple[str, int], str] = {}
    for joint in joints.values():
        slot = (joint.node, joint.ch)
        if slot in used:
            raise ValueError(f"{joint.key} と {used[slot]} が同じチャンネルです")
        used[slot] = joint.key

    motions: dict[str, MotionSpec] = {}
    for name, motion in (data.get("motions", {}) or {}).items():
        _require(
            isinstance(motion, dict) and isinstance(motion.get("steps"), list),
            f"motions.{name} に steps の配列を書いてください",
        )
        for index, step in enumerate(motion["steps"]):
            _require(isinstance(step, dict), f"motions.{name} の {index + 1} 番目が不正です")
            if "move" in step:
                for key in step["move"]:
                    if key not in joints:
                        raise ValueError(f"motions.{name} の {key} は nodes に無い関節です")
            elif "wait_ms" not in step:
                raise ValueError(f"motions.{name} の {index + 1} 番目は move か wait_ms です")
        motions[name] = MotionSpec(
            name=name,
            description=str(motion.get("description", name)),
            steps=tuple(motion["steps"]),
        )
    return ServoConfig(node_ids=node_ids, joints=joints, motions=motions)


@dataclass
class ServoNodeConnection:
    websocket: WebSocket
    node_id: str
    ip: str
    board: str = ""
    hat: str = ""
    firmware: str = ""
    battery: int | None = None
    powered: bool = False
    connected_at: float = field(default_factory=time.time)
    last_seen: float = field(default_factory=time.monotonic)
    send_lock: asyncio.Lock = field(default_factory=asyncio.Lock)
    closed: bool = False

    async def send(self, message: dict[str, Any]) -> None:
        if self.closed:
            raise ServoNodeError(f"{self.node_id} は切断されています")
        async with self.send_lock:
            await self.websocket.send_text(json.dumps(message, separators=(",", ":")))

    def summary(self) -> dict[str, Any]:
        return {
            "id": self.node_id,
            "ip": self.ip,
            "board": self.board,
            "hat": self.hat,
            "firmware": self.firmware,
            "battery": self.battery,
            "powered": self.powered,
            "seconds_since_seen": round(time.monotonic() - self.last_seen, 1),
        }


class ServoNodeRegistry:
    def __init__(self, config_path: Path | None = None) -> None:
        self.config_path = config_path
        self._nodes: dict[str, ServoNodeConnection] = {}
        self._lock = asyncio.Lock()
        self._motion_lock = asyncio.Lock()
        self._config = ServoConfig()
        self._config_mtime: float | None = None
        self.config_error: str | None = None

    # ---- 設定 -------------------------------------------------------------
    @property
    def config(self) -> ServoConfig:
        self._reload_if_changed()
        return self._config

    def set_config(self, config: ServoConfig) -> None:
        """テストや埋め込み用。ファイル監視を止めて直接設定する。"""
        self.config_path = None
        self._config = config
        self.config_error = None

    def _reload_if_changed(self) -> None:
        if self.config_path is None:
            return
        try:
            mtime = self.config_path.stat().st_mtime
        except FileNotFoundError:
            self._config, self._config_mtime, self.config_error = ServoConfig(), None, None
            return
        if mtime == self._config_mtime:
            return
        self._config_mtime = mtime
        try:
            data = json.loads(self.config_path.read_text(encoding="utf-8"))
            self._config = parse_config(data)
            self.config_error = None
            logger.info(
                "Loaded servo config: %d joints, %d motions",
                len(self._config.joints),
                len(self._config.motions),
            )
        except (OSError, ValueError, TypeError) as exc:
            # 書きかけの設定で以前の動きを壊さない。直前の正しい設定を使い続ける。
            self.config_error = f"{self.config_path.name}: {exc}"
            logger.warning("Servo config error: %s", self.config_error)

    # ---- 接続 -------------------------------------------------------------
    async def handle_websocket(self, websocket: WebSocket) -> None:
        await websocket.accept()
        ip = websocket.client.host if websocket.client else "unknown"
        try:
            hello = json.loads(await asyncio.wait_for(websocket.receive_text(), timeout=10))
        except Exception:  # noqa: BLE001 - 名乗らない接続は閉じるだけ
            await websocket.close()
            return
        node_id = str(hello.get("id", "")).strip() if isinstance(hello, dict) else ""
        if hello.get("type") != "hello" or not node_id:
            await websocket.close()
            return
        connection = ServoNodeConnection(websocket=websocket, node_id=node_id, ip=ip)
        self._apply_status(connection, hello)
        async with self._lock:
            previous = self._nodes.get(node_id)
            self._nodes[node_id] = connection
        if previous is not None:
            previous.closed = True
            with contextlib.suppress(Exception):
                await previous.websocket.close()
        logger.info("Servo node connected: %s (%s, %s)", node_id, ip, connection.hat)

        pinger = asyncio.create_task(self._ping_loop(connection))
        try:
            while True:
                message = json.loads(await websocket.receive_text())
                connection.last_seen = time.monotonic()
                if isinstance(message, dict) and message.get("type") in ("status", "hello"):
                    self._apply_status(connection, message)
        except (WebSocketDisconnect, RuntimeError, json.JSONDecodeError):
            pass
        finally:
            connection.closed = True
            pinger.cancel()
            await asyncio.gather(pinger, return_exceptions=True)
            async with self._lock:
                if self._nodes.get(node_id) is connection:
                    self._nodes.pop(node_id, None)
            logger.info("Servo node disconnected: %s", node_id)

    @staticmethod
    def _apply_status(connection: ServoNodeConnection, message: dict[str, Any]) -> None:
        for attr, key in (("board", "board"), ("hat", "hat"), ("firmware", "fw")):
            if key in message:
                setattr(connection, attr, str(message[key]))
        if "battery" in message:
            battery = message["battery"]
            connection.battery = int(battery) if isinstance(battery, int | float) else None
        if "powered" in message:
            connection.powered = bool(message["powered"])

    async def _ping_loop(self, connection: ServoNodeConnection) -> None:
        while not connection.closed:
            try:
                await connection.send({"type": "ping"})
            except Exception:  # noqa: BLE001 - 受信側のループが切断を処理する
                return
            await asyncio.sleep(PING_INTERVAL_SECONDS)

    async def list_nodes(self) -> list[dict[str, Any]]:
        config = self.config
        aliases = {node_id: alias for alias, node_id in config.node_ids.items()}
        async with self._lock:
            items = [c.summary() for c in self._nodes.values() if not c.closed]
        for item in items:
            item["alias"] = aliases.get(item["id"])
        return sorted(items, key=lambda item: item["id"])

    async def _get(self, node_id: str) -> ServoNodeConnection:
        async with self._lock:
            connection = self._nodes.get(node_id)
        if connection is None or connection.closed:
            raise ServoNodeError(f"サーボ端末 {node_id} が接続されていません")
        return connection

    def _resolve(self, node: str) -> str:
        return self.config.node_ids.get(node, node)

    # ---- 低レベル操作 -----------------------------------------------------
    async def move_raw(self, node: str, moves: list[tuple[int, int, int]]) -> None:
        """(ch 1〜8, パルス幅us, 所要ms) の列を送る。値は安全な範囲へ丸める。"""
        connection = await self._get(self._resolve(node))
        payload = []
        for ch, us, ms in moves:
            if not 1 <= int(ch) <= CHANNEL_COUNT:
                raise ServoNodeError(f"チャンネル {ch} はありません(1〜8)")
            payload.append(
                {
                    "ch": int(ch),
                    "us": int(_clamp(int(us), PULSE_MIN_US, PULSE_MAX_US)),
                    "ms": int(_clamp(int(ms), 0, MAX_MOVE_MS)),
                }
            )
        if payload:
            await connection.send({"type": "move", "moves": payload})
            connection.powered = True

    async def set_power(self, node: str, on: bool) -> None:
        connection = await self._get(self._resolve(node))
        await connection.send({"type": "power", "on": bool(on)})
        connection.powered = bool(on)

    async def stop_all(self) -> None:
        async with self._lock:
            connections = [c for c in self._nodes.values() if not c.closed]
        for connection in connections:
            with contextlib.suppress(Exception):
                await connection.send({"type": "stop"})

    # ---- 名前付き関節・モーション -----------------------------------------
    async def move_joints(self, targets: dict[str, float], duration_ms: int) -> dict[str, float]:
        """関節名 -> 値。値は各関節の安全範囲へ丸め、実際に使った値を返す。"""
        config = self.config
        grouped: dict[str, list[tuple[int, int, int]]] = {}
        applied: dict[str, float] = {}
        for key, value in targets.items():
            joint = config.joints.get(key)
            if joint is None:
                raise ServoNodeError(f"関節 {key} は設定にありません")
            clamped = joint.clamp_value(float(value))
            applied[key] = clamped
            grouped.setdefault(joint.node, []).append((joint.ch, joint.to_us(clamped), duration_ms))
        for node, moves in grouped.items():
            await self.move_raw(node, moves)
        return applied

    async def play_motion(self, name: str, repetitions: int = 1) -> dict[str, Any]:
        config = self.config
        motion = config.motions.get(name)
        if motion is None:
            raise ServoNodeError(f"動き {name} は設定にありません")
        repeat = int(_clamp(int(repetitions), 1, 3))
        touched_continuous: set[str] = set()
        loop = asyncio.get_running_loop()
        deadline = loop.time() + MAX_MOTION_SECONDS
        async with self._motion_lock:
            try:
                for _ in range(repeat):
                    for step in motion.steps:
                        if loop.time() > deadline:
                            raise ServoNodeError("動きが長すぎるため途中で止めました")
                        if "move" in step:
                            ms = int(_clamp(int(step.get("ms", 300)), 0, MAX_MOVE_MS))
                            await self.move_joints(step["move"], ms)
                            touched_continuous.update(
                                key
                                for key in step["move"]
                                if config.joints[key].kind == "continuous"
                            )
                            await asyncio.sleep(ms / 1000)
                        else:
                            await asyncio.sleep(_clamp(int(step["wait_ms"]), 0, MAX_MOVE_MS) / 1000)
            finally:
                # 車輪などの連続回転サーボは、失敗時も含め動きの最後に必ず止める。
                if touched_continuous:
                    with contextlib.suppress(Exception):
                        await self.move_joints(dict.fromkeys(touched_continuous, 0.0), 0)
        return {"motion": name, "repetitions": repeat}

    async def home(self) -> None:
        """位置サーボを基準角へ、連続回転サーボを停止へ戻す。"""
        config = self.config
        targets = {
            joint.key: (joint.home_deg if joint.kind == "position" else 0.0)
            for joint in config.joints.values()
        }
        if targets:
            await self.move_joints(targets, 600)

    # ---- LLM 用の道具 -----------------------------------------------------
    def tool_definitions(self) -> list[dict[str, Any]]:
        config = self.config
        tools: list[dict[str, Any]] = []
        if config.motions:
            listing = "、".join(f"{m.name}={m.description}" for m in config.motions.values())
            tools.append(
                {
                    "type": "function",
                    "name": "play_motion",
                    "description": (
                        "スタックちゃんにつながったレゴの体(サーボ)で、登録済みの動きをする。"
                        f"使える動き: {listing}。"
                        "ユーザーが体の動きを頼んだ時や、会話の気持ちを身振りで表したい時に使う。"
                    ),
                    "parameters": {
                        "type": "object",
                        "properties": {
                            "motion": {"type": "string", "enum": list(config.motions)},
                            "repetitions": {
                                "type": "integer",
                                "minimum": 1,
                                "maximum": 3,
                                "description": "繰り返し回数。通常は1。",
                            },
                        },
                        "required": ["motion", "repetitions"],
                        "additionalProperties": False,
                    },
                    "strict": True,
                }
            )
        position_joints = config.position_joints
        if position_joints:
            listing = "、".join(j.describe() for j in position_joints)
            tools.append(
                {
                    "type": "function",
                    "name": "set_servo_pose",
                    "description": (
                        "レゴの体の関節を指定の角度へ動かし、その姿勢で止める。"
                        "登録済みの動きに無い姿勢を頼まれた時に使う。範囲外の角度は自動で範囲内に収まる。"
                        f"関節: {listing}"
                    ),
                    "parameters": {
                        "type": "object",
                        "properties": {
                            "targets": {
                                "type": "array",
                                "items": {
                                    "type": "object",
                                    "properties": {
                                        "joint": {
                                            "type": "string",
                                            "enum": [j.key for j in position_joints],
                                        },
                                        "degrees": {"type": "number"},
                                    },
                                    "required": ["joint", "degrees"],
                                    "additionalProperties": False,
                                },
                            },
                            "duration_ms": {
                                "type": "integer",
                                "minimum": 100,
                                "maximum": 3000,
                                "description": "動きにかける時間。普通は400前後。",
                            },
                        },
                        "required": ["targets", "duration_ms"],
                        "additionalProperties": False,
                    },
                    "strict": True,
                }
            )
        return tools

    async def execute_tool(self, name: str, arguments: dict[str, Any]) -> dict[str, Any]:
        if name == "play_motion":
            result = await self.play_motion(
                str(arguments["motion"]), int(arguments.get("repetitions", 1))
            )
            return {"ok": True, **result}
        if name == "set_servo_pose":
            config = self.config
            targets: dict[str, float] = {}
            for item in arguments.get("targets", [])[:16]:
                key = str(item["joint"])
                joint = config.joints.get(key)
                if joint is None or joint.kind != "position":
                    raise ServoNodeError(f"関節 {key} は角度指定できません")
                targets[key] = float(item["degrees"])
            if not targets:
                raise ServoNodeError("動かす関節がありません")
            ms = int(_clamp(int(arguments.get("duration_ms", 400)), 100, 3000))
            applied = await self.move_joints(targets, ms)
            await asyncio.sleep(ms / 1000)
            return {"ok": True, "applied_degrees": applied}
        raise ServoNodeError(f"未対応の操作です: {name}")


SERVO_TOOL_NAMES = frozenset({"play_motion", "set_servo_pose"})

__all__ = [
    "SERVO_TOOL_NAMES",
    "JointSpec",
    "MotionSpec",
    "ServoConfig",
    "ServoNodeError",
    "ServoNodeRegistry",
    "parse_config",
]
