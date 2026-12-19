from __future__ import annotations

import asyncio
import base64
import json
import os
from collections import deque
from collections.abc import Sequence
from typing import Any, Protocol, runtime_checkable

from stackchan_server.ws_proxy import ServoCommand, ServoMoveType, ServoWaitType

from .servo_nodes import SERVO_TOOL_NAMES, ServoNodeRegistry


class DeviceController(Protocol):
    async def set_volume(self, level: int) -> int: ...

    async def capture_image(self) -> Any: ...

    async def move_servo(self, commands: Sequence[ServoCommand]) -> None: ...

    async def wait_servo_complete(self, timeout_seconds: float | None = 120.0) -> None: ...


DEVICE_TOOLS = [
    {
        "type": "function",
        "name": "set_volume",
        "description": (
            "スタックちゃん本体のスピーカー音量を変更する。"
            "0は消音、120前後が普通、230が安全上限。200を超える値は明示的に頼まれた時だけ使う。"
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "level": {"type": "integer", "minimum": 0, "maximum": 230},
            },
            "required": ["level"],
            "additionalProperties": False,
        },
        "strict": True,
    },
    {
        "type": "function",
        "name": "take_photo",
        "description": (
            "ユーザーが見て、撮って、カメラなどと明示的に頼んだ時だけ、"
            "スタックちゃん正面のカメラで静止画を1枚撮る。"
        ),
        "parameters": {
            "type": "object",
            "properties": {},
            "required": [],
            "additionalProperties": False,
        },
        "strict": True,
    },
    {
        "type": "function",
        "name": "move_head",
        "description": (
            "スタックちゃん自身の首を安全な定型動作で動かす。"
            "ユーザーが首や顔の向き、うなずき、首振り、ダンスを頼んだ時に使う。"
            "この機能を使えるので、首を動かせないとは答えない。"
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "motion": {
                    "type": "string",
                    "enum": [
                        "nod",
                        "shake",
                        "look_left",
                        "look_right",
                        "look_up",
                        "look_down",
                        "center",
                        "dance",
                    ],
                    "description": (
                        "nod=うなずく、shake=首を横に振る、look_left/right/up/down=その方向を見る、"
                        "center=正面へ戻る、dance=首で短く踊る"
                    ),
                },
                "repetitions": {
                    "type": "integer",
                    "minimum": 1,
                    "maximum": 3,
                    "description": "nod、shake、danceの繰り返し回数。通常は1。",
                },
            },
            "required": ["motion", "repetitions"],
            "additionalProperties": False,
        },
        "strict": True,
    },
]

WEB_SEARCH_TOOL = {
    "type": "web_search",
    "search_context_size": "low",
}


def _build_head_motion(motion: str, repetitions: int) -> list[ServoCommand]:
    repeat = max(1, min(3, int(repetitions)))
    pause = (ServoWaitType.SLEEP, 90)

    if motion == "nod":
        commands: list[ServoCommand] = []
        for _ in range(repeat):
            commands.extend(
                [
                    (ServoMoveType.MOVE_Y, 104, 220),
                    pause,
                    (ServoMoveType.MOVE_Y, 78, 220),
                    pause,
                ]
            )
        commands.append((ServoMoveType.MOVE_Y, 90, 220))
        return commands
    if motion == "shake":
        commands = []
        for _ in range(repeat):
            commands.extend(
                [
                    (ServoMoveType.MOVE_X, 62, 240),
                    pause,
                    (ServoMoveType.MOVE_X, 118, 300),
                    pause,
                ]
            )
        commands.append((ServoMoveType.MOVE_X, 90, 240))
        return commands
    if motion == "look_left":
        return [(ServoMoveType.MOVE_X, 62, 350)]
    if motion == "look_right":
        return [(ServoMoveType.MOVE_X, 118, 350)]
    if motion == "look_up":
        return [(ServoMoveType.MOVE_Y, 105, 350)]
    if motion == "look_down":
        return [(ServoMoveType.MOVE_Y, 75, 350)]
    if motion == "center":
        return [
            (ServoMoveType.MOVE_X, 90, 350),
            (ServoMoveType.MOVE_Y, 90, 350),
        ]
    if motion == "dance":
        commands = []
        for _ in range(repeat):
            commands.extend(
                [
                    (ServoMoveType.MOVE_X, 70, 220),
                    (ServoMoveType.MOVE_Y, 104, 180),
                    (ServoMoveType.MOVE_X, 110, 300),
                    (ServoMoveType.MOVE_Y, 76, 180),
                ]
            )
        commands.extend(
            [
                (ServoMoveType.MOVE_X, 90, 240),
                (ServoMoveType.MOVE_Y, 90, 220),
            ]
        )
        return commands
    raise ValueError(f"未対応の首動作です: {motion}")


@runtime_checkable
class Brain(Protocol):
    async def reply(self, text: str, *, device: DeviceController | None = None) -> str: ...


class EchoBrain:
    """APIキーなしで通信経路を確認するための頭脳。"""

    async def reply(self, text: str, *, device: DeviceController | None = None) -> str:
        del device
        return f"「{text.strip()}」って聞こえたよ。通信は成功！"


class OpenAIBrain:
    def __init__(
        self,
        *,
        model: str | None = None,
        api_key: str | None = None,
        system_prompt: str,
        max_history_turns: int = 6,
        max_reply_chars: int = 180,
        web_search_enabled: bool = True,
        web_search_context_size: str = "low",
        client: object | None = None,
        servo_nodes: ServoNodeRegistry | None = None,
    ) -> None:
        self.model = model or os.getenv("OPENAI_CHAT_MODEL", "gpt-5.6-luna")
        self.api_key = api_key
        self.system_prompt = system_prompt
        self.max_reply_chars = max_reply_chars
        self.web_search_enabled = web_search_enabled
        self.web_search_context_size = web_search_context_size
        self._history: deque[dict[str, str]] = deque(maxlen=max_history_turns * 2)
        self._client = client
        self.servo_nodes = servo_nodes
        self._lock = asyncio.Lock()

    def _get_client(self):
        if self._client is None:
            from openai import OpenAI

            self._client = OpenAI(api_key=self.api_key)
        return self._client

    async def reply(self, text: str, *, device: DeviceController | None = None) -> str:
        clean_text = text.strip()
        if not clean_text:
            return "もう一度話してみてね。"

        async with self._lock:
            messages: list[Any] = [*self._history, {"role": "user", "content": clean_text}]
            response = await self._create_response(messages, device=device)
            for _ in range(3):
                calls = [
                    item
                    for item in getattr(response, "output", [])
                    if getattr(item, "type", "") == "function_call"
                ]
                if not calls:
                    break
                messages.extend(getattr(response, "output", []))
                for call in calls:
                    await self._execute_tool(call, messages, device=device)
                response = await self._create_response(messages, device=device)
            answer = (response.output_text or "").strip()
            if not answer:
                answer = "うまく答えを作れなかったよ。もう一度お願い。"
            answer = answer[: self.max_reply_chars]
            self._history.append({"role": "user", "content": clean_text})
            self._history.append({"role": "assistant", "content": answer})
            return answer

    async def _create_response(
        self, messages: list[Any], *, device: DeviceController | None
    ) -> Any:
        kwargs: dict[str, Any] = {
            "model": self.model,
            "instructions": self.system_prompt,
            "input": messages,
            # Reasoning and web-search models may consume part of this budget before
            # emitting the short spoken answer. The final text is still limited by
            # max_reply_chars in reply().
            "max_output_tokens": 600,
            "store": False,
        }
        tools: list[dict[str, Any]] = []
        if self.web_search_enabled:
            tools.append(
                {
                    **WEB_SEARCH_TOOL,
                    "search_context_size": self.web_search_context_size,
                }
            )
        if device is not None:
            tools.extend(DEVICE_TOOLS)
        if self.servo_nodes is not None:
            # サーボ端末の道具は、スタックちゃん本体の接続とは独立に使える。
            tools.extend(self.servo_nodes.tool_definitions())
        if tools:
            kwargs["tools"] = tools
            kwargs["tool_choice"] = "auto"
        return await asyncio.to_thread(self._get_client().responses.create, **kwargs)

    async def _execute_tool(
        self,
        call: Any,
        messages: list[Any],
        *,
        device: DeviceController | None,
    ) -> None:
        image_message: dict[str, Any] | None = None
        if call.name in SERVO_TOOL_NAMES:
            if self.servo_nodes is None:
                result = {"ok": False, "error": "サーボ端末の機能が無効です"}
            else:
                try:
                    result = await self.servo_nodes.execute_tool(
                        call.name, json.loads(call.arguments or "{}")
                    )
                except Exception as exc:  # noqa: BLE001 - tool failures are returned to the model
                    result = {"ok": False, "error": str(exc)}
        elif device is None:
            result = {"ok": False, "error": "スタックちゃん本体が接続されていません"}
        else:
            try:
                arguments = json.loads(call.arguments or "{}")
                if call.name == "set_volume":
                    applied = await device.set_volume(int(arguments["level"]))
                    result = {"ok": True, "level": applied}
                elif call.name == "take_photo":
                    photo = await device.capture_image()
                    result = {
                        "ok": True,
                        "width": photo.width,
                        "height": photo.height,
                    }
                    encoded = base64.b64encode(photo.data).decode("ascii")
                    image_message = {
                        "role": "user",
                        "content": [
                            {
                                "type": "input_text",
                                "text": (
                                    "要求に応じて今撮影した画像です。見える範囲だけを、"
                                    "子ども向けの短い1〜2文、80文字以内で答えてください。"
                                ),
                            },
                            {
                                "type": "input_image",
                                "image_url": f"data:{photo.mime_type};base64,{encoded}",
                                "detail": "low",
                            },
                        ],
                    }
                elif call.name == "move_head":
                    motion = str(arguments["motion"])
                    repetitions = int(arguments["repetitions"])
                    commands = _build_head_motion(motion, repetitions)
                    await device.move_servo(commands)
                    await device.wait_servo_complete(timeout_seconds=15.0)
                    result = {
                        "ok": True,
                        "motion": motion,
                        "repetitions": max(1, min(3, repetitions)),
                    }
                else:
                    result = {"ok": False, "error": "未対応の操作です"}
            except Exception as exc:  # noqa: BLE001 - tool failures are returned to the model
                result = {"ok": False, "error": str(exc)}
        messages.append(
            {
                "type": "function_call_output",
                "call_id": call.call_id,
                "output": json.dumps(result, ensure_ascii=False),
            }
        )
        if image_message is not None:
            messages.append(image_message)


def create_brain(settings, *, servo_nodes: ServoNodeRegistry | None = None) -> Brain:
    if settings.brain.lower() == "echo":
        return EchoBrain()
    if settings.brain.lower() == "openai":
        api_key = (
            settings.openai_api_key.get_secret_value() if settings.openai_api_key else None
        )
        return OpenAIBrain(
            api_key=api_key,
            system_prompt=settings.system_prompt,
            max_history_turns=settings.max_history_turns,
            max_reply_chars=settings.max_reply_chars,
            web_search_enabled=settings.web_search_enabled,
            web_search_context_size=settings.web_search_context_size,
            servo_nodes=servo_nodes,
        )
    raise ValueError(f"Unknown STACKCHAN_AVATAR_BRAIN: {settings.brain}")


__all__ = [
    "DEVICE_TOOLS",
    "WEB_SEARCH_TOOL",
    "Brain",
    "DeviceController",
    "EchoBrain",
    "OpenAIBrain",
    "create_brain",
]
