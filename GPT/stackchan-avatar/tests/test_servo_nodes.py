from __future__ import annotations

import json
import os
from types import SimpleNamespace
from typing import Any

import pytest
from fastapi.testclient import TestClient
from starlette.websockets import WebSocketDisconnect

from stackchan_avatar.app import create_application
from stackchan_avatar.brain import OpenAIBrain
from stackchan_avatar.config import Settings
from stackchan_avatar.servo_nodes import ServoNodeRegistry, parse_config


class DummyRecognizer:
    async def transcribe(self, pcm_bytes: bytes) -> str:
        return ""


class DummySynthesizer:
    async def synthesize(self, text: str) -> bytes:
        return b""


class EchoBrain:
    async def reply(self, text: str, *, device: Any = None) -> str:
        return text


CONFIG = {
    "nodes": {
        "arms": {
            "id": "stickc-aaaaaa",
            "channels": {
                "right": {"ch": 1, "label": "右肩", "min_deg": 20, "max_deg": 160, "home_deg": 90},
                "left": {"ch": 2, "invert": True},
            },
        },
        "car": {
            "id": "atom-bbbbbb",
            "channels": {"wheel": {"ch": 1, "kind": "continuous"}},
        },
    },
    "motions": {
        "wave": {
            "description": "手を振る",
            "steps": [{"move": {"arms.right": 150}, "ms": 10}, {"wait_ms": 5}],
        },
        "drive": {
            "description": "進む",
            "steps": [{"move": {"car.wheel": 50}, "ms": 0}, {"wait_ms": 5}],
        },
    },
}


def test_angle_and_speed_mapping():
    config = parse_config(CONFIG)
    right = config.joints["arms.right"]
    assert right.to_us(90) == 1500
    assert right.to_us(0) == right.to_us(20)  # 安全範囲へ丸める
    assert right.to_us(180) == right.to_us(160)
    left = config.joints["arms.left"]
    assert left.to_us(0) == 2500  # invert
    wheel = config.joints["car.wheel"]
    assert wheel.to_us(0) == 1500
    assert wheel.to_us(100) == 2500
    assert wheel.to_us(-500) == 500


@pytest.mark.parametrize(
    ("patch", "message"),
    [
        ({"nodes": {"a": {"channels": {}}}}, "id"),
        ({"nodes": {"a": {"id": "x", "channels": {"j": {"ch": 9}}}}}, "ch"),
        (
            {"nodes": {"a": {"id": "x", "channels": {"j": {"ch": 1}, "k": {"ch": 1}}}}},
            "同じチャンネル",
        ),
        ({"motions": {"m": {"steps": [{"move": {"nope.j": 1}}]}}}, "nodes に無い"),
        (
            {
                "nodes": {
                    "a": {"id": "x", "channels": {"j": {"ch": 1, "min_deg": 100, "max_deg": 50}}}
                }
            },
            "min_deg",
        ),
    ],
)
def test_invalid_config_is_rejected(patch, message):
    with pytest.raises(ValueError, match=message):
        parse_config(patch)


def test_config_reload_keeps_last_good_config(tmp_path):
    path = tmp_path / "servo_nodes.json"
    path.write_text(json.dumps(CONFIG), encoding="utf-8")
    registry = ServoNodeRegistry(path)
    assert "wave" in registry.config.motions
    path.write_text("{ broken", encoding="utf-8")
    os.utime(path, (1, 1))
    assert "wave" in registry.config.motions
    assert registry.config_error


def test_tool_definitions_list_only_position_joints():
    registry = ServoNodeRegistry()
    registry.set_config(parse_config(CONFIG))
    tools = {tool["name"]: tool for tool in registry.tool_definitions()}
    assert tools["play_motion"]["parameters"]["properties"]["motion"]["enum"] == ["wave", "drive"]
    joints = tools["set_servo_pose"]["parameters"]["properties"]["targets"]["items"]
    assert joints["properties"]["joint"]["enum"] == ["arms.right", "arms.left"]
    assert ServoNodeRegistry().tool_definitions() == []


def _app(registry: ServoNodeRegistry) -> TestClient:
    application = create_application(
        settings=Settings(brain="echo"),
        brain=EchoBrain(),
        speech_recognizer=DummyRecognizer(),
        speech_synthesizer=DummySynthesizer(),
        servo_nodes=registry,
    )
    return TestClient(application.fastapi)


def _receive(ws, wanted: str) -> dict[str, Any]:
    for _ in range(20):
        message = ws.receive_json()
        if message["type"] == wanted:
            return message
    raise AssertionError(f"{wanted} not received")


def test_node_connects_and_receives_moves():
    registry = ServoNodeRegistry()
    registry.set_config(parse_config(CONFIG))
    client = _app(registry)
    with client.websocket_connect("/ws/servo-node") as ws:
        ws.send_text(
            json.dumps(
                {
                    "type": "hello",
                    "id": "stickc-aaaaaa",
                    "board": "m5stick-c",
                    "hat": "8servos-v1.1",
                    "battery": 80,
                }
            )
        )
        _receive(ws, "ping")
        listing = client.get("/api/servo-nodes").json()
        assert listing["nodes"][0]["alias"] == "arms"
        assert listing["nodes"][0]["battery"] == 80

        response = client.post(
            "/api/servo-nodes/stickc-aaaaaa/move",
            json={"moves": [{"ch": 3, "us": 1800, "ms": 100}]},
        )
        assert response.status_code == 200
        assert _receive(ws, "move")["moves"] == [{"ch": 3, "us": 1800, "ms": 100}]

        response = client.post("/api/servo-motions/wave/play", json={"repetitions": 1})
        assert response.status_code == 200
        assert _receive(ws, "move")["moves"] == [{"ch": 1, "us": 2167, "ms": 10}]

        assert (
            client.post("/api/servo-nodes/stickc-aaaaaa/power", json={"on": False}).status_code
            == 200
        )
        assert _receive(ws, "power") == {"type": "power", "on": False}


def test_missing_node_and_out_of_range_requests():
    registry = ServoNodeRegistry()
    registry.set_config(parse_config(CONFIG))
    client = _app(registry)
    response = client.post("/api/servo-nodes/nobody/move", json={"moves": [{"ch": 1, "us": 1500}]})
    assert response.status_code == 409
    response = client.post("/api/servo-nodes/nobody/move", json={"moves": [{"ch": 1, "us": 3000}]})
    assert response.status_code == 422


def test_continuous_joint_is_stopped_after_motion():
    registry = ServoNodeRegistry()
    registry.set_config(parse_config(CONFIG))
    client = _app(registry)
    with client.websocket_connect("/ws/servo-node") as ws:
        ws.send_text(json.dumps({"type": "hello", "id": "atom-bbbbbb"}))
        _receive(ws, "ping")
        assert client.post("/api/servo-motions/drive/play", json={}).status_code == 200
        assert _receive(ws, "move")["moves"] == [{"ch": 1, "us": 2000, "ms": 0}]
        assert _receive(ws, "move")["moves"] == [{"ch": 1, "us": 1500, "ms": 0}]


def test_node_without_hello_is_closed():
    client = _app(ServoNodeRegistry())
    with client.websocket_connect("/ws/servo-node") as ws:
        ws.send_text(json.dumps({"type": "status"}))
        with pytest.raises(WebSocketDisconnect):
            ws.receive_json()


class FakeServoRegistry:
    def __init__(self) -> None:
        self.calls: list[tuple[str, dict[str, Any]]] = []

    def tool_definitions(self):
        return [{"type": "function", "name": "play_motion"}]

    async def execute_tool(self, name, arguments):
        self.calls.append((name, arguments))
        return {"ok": True}


class FakeResponses:
    def __init__(self) -> None:
        self.requests: list[dict[str, Any]] = []
        self.outputs = [
            SimpleNamespace(
                output=[
                    SimpleNamespace(
                        type="function_call",
                        name="play_motion",
                        arguments='{"motion":"wave","repetitions":1}',
                        call_id="c1",
                    )
                ],
                output_text="",
            ),
            SimpleNamespace(output=[], output_text="手を振ったよ"),
        ]

    def create(self, **kwargs):
        self.requests.append(kwargs)
        return self.outputs.pop(0)


async def test_brain_uses_servo_tools_without_stackchan_device():
    registry = FakeServoRegistry()
    responses = FakeResponses()
    brain = OpenAIBrain(
        system_prompt="test",
        web_search_enabled=False,
        client=SimpleNamespace(responses=responses),
        servo_nodes=registry,  # type: ignore[arg-type]
    )
    answer = await brain.reply("手を振って", device=None)
    assert answer == "手を振ったよ"
    assert registry.calls == [("play_motion", {"motion": "wave", "repetitions": 1})]
    assert responses.requests[0]["tools"] == [{"type": "function", "name": "play_motion"}]
