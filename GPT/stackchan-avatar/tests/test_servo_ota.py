import hashlib
import io
import json

import pytest

from scripts import servo_node as node


def test_key_persists_and_ota_does_not_replace_it(tmp_path, monkeypatch):
    path = tmp_path / "ota.key"
    monkeypatch.setattr(node, "OTA_KEY", path)
    with pytest.raises(SystemExit):
        node.ota_key(create=False)
    assert not path.exists()
    key = node.ota_key(create=True)
    assert len(key) == 32 and key == node.ota_key(create=True) == node.ota_key(create=False)
    path.write_text("invalid")
    with pytest.raises(SystemExit):
        node.ota_key(create=True)
    assert path.read_text() == "invalid"


def test_checks_firmware_before_connecting():
    key = bytes(range(32))
    body = b"\xe9m5stick-c" + key
    digest = hashlib.sha256(body).digest()
    image = body + digest
    assert node.check_image(image, key) == digest
    for invalid in (body, body + bytes(32), bytes(0x1E0001), b""):
        with pytest.raises(ValueError):
            node.check_image(invalid, key)
    with pytest.raises(ValueError):
        node.check_image(image, bytes(32))


def test_only_explicit_idle_stickc_is_selected(monkeypatch):
    device = {
        "id": "stickc-123456",
        "board": "m5stick-c",
        "powered": False,
        "seconds_since_seen": 1,
        "ip": "192.168.1.30",
    }

    def listing(url, timeout):
        assert url == "http://127.0.0.1:8000/api/servo-nodes"
        return io.StringIO(json.dumps({"nodes": [device]}))

    monkeypatch.setattr(node.urllib.request, "urlopen", listing)
    assert node.find_node("stickc-123456", 8000) == "192.168.1.30"
    for field, value in (
        ("powered", True),
        ("seconds_since_seen", 20),
        ("board", "m5stack-atom"),
        ("id", "stickc-000000"),
    ):
        old = device[field]
        device[field] = value
        with pytest.raises(ValueError):
            node.find_node("stickc-123456", 8000)
        device[field] = old


def test_read_fragmented_and_interrupted_responses():
    class Stream:
        def __init__(self):
            self.chunks = iter([b"a", b"bc", b"d", b""])

        def recv(self, n):
            return next(self.chunks)

    stream = Stream()
    assert node.read_exact(stream, 3) == b"abc"
    with pytest.raises(OSError):
        node.read_exact(stream, 2)
