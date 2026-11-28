# AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-28，R8-fix1
"""R8-01 回归：运行阶段不联网、不触发 pip，缺少 pi-heif 时坏图片仍然是 400。

背景：Ultralytics 8.4.215 在导入时把 `PIL.Image.open` 换成包装函数，遇到 Pillow 认不出的图片
会先 `check_requirements("pi-heif")`（pip 联网安装）再重试。本站只收 JPEG/PNG，运行阶段不允许
装包；缺少可选依赖时必须是中文 400，而不是 500。

这些用例同时做了三件事：
1. 把 `check_requirements` 换成“一调用就失败”，证明整条链路没有尝试安装；
2. 把 `socket` 的连接函数换成“一连接就报错”，模拟禁网；
3. 把 `pi_heif` 从 `sys.modules` 里拿掉（设为 None，导入必失败），模拟没装可选包。
"""

from __future__ import annotations

import io
import json
import os
import socket
import subprocess
import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from PIL import Image

from backend.app import image_open as pil_guard
from backend.app.main import app

PROJECT_ROOT = Path(__file__).resolve().parents[2]
SAMPLES = PROJECT_ROOT / "frontend" / "public" / "samples"
BAD_JPEG = b"\xff\xd8\xff\xe0" + b"\x00" * 4  # 8 字节：JPEG 头 + 垃圾
BAD_PNG = b"\x89PNG\r\n\x1a\n" + b"\x00" * 4
UNREADABLE_MESSAGE = "图片无法读取，请上传有效的 JPEG 或 PNG 图片"


@pytest.fixture(scope="module")
def client():
    # 进入 TestClient 会执行 lifespan：加载模型，并把 PIL.Image.open 换回原生函数。
    with TestClient(app) as test_client:
        yield test_client


def _png_bytes(width: int = 64, height: int = 48) -> bytes:
    image = Image.new("RGB", (width, height), (240, 235, 220))
    buffer = io.BytesIO()
    image.save(buffer, format="PNG")
    return buffer.getvalue()


def _sample_bytes(name: str) -> bytes:
    path = SAMPLES / name
    if not path.is_file():
        pytest.skip(f"预设示例图片缺失：{path}")
    return path.read_bytes()


def _install_network_block(monkeypatch: pytest.MonkeyPatch) -> None:
    """拦截所有非本机地址的连接；本机回环放行（asyncio 自带的 socketpair 需要它）。"""
    real_connect = socket.socket.connect
    real_connect_ex = socket.socket.connect_ex
    real_create = socket.create_connection

    def _is_loopback(address) -> bool:
        if isinstance(address, tuple) and address:
            return str(address[0]) in ("127.0.0.1", "::1", "localhost")
        return True  # 非 AF_INET 地址（如 Windows 上的 AF_UNIX）不走网络

    def _blocked(sock, address, *args, **kwargs):
        if _is_loopback(address):
            return real_connect(sock, address, *args, **kwargs)
        raise OSError(101, "Network is unreachable（测试模拟禁网）")

    def _blocked_ex(sock, address, *args, **kwargs):
        if _is_loopback(address):
            return real_connect_ex(sock, address, *args, **kwargs)
        return 101

    def _blocked_create(address, *args, **kwargs):
        if _is_loopback(address):
            return real_create(address, *args, **kwargs)
        raise OSError(101, "Network is unreachable（测试模拟禁网）")

    monkeypatch.setattr(socket.socket, "connect", _blocked)
    monkeypatch.setattr(socket.socket, "connect_ex", _blocked_ex)
    monkeypatch.setattr(socket, "create_connection", _blocked_create)


@pytest.fixture()
def offline_environment(monkeypatch: pytest.MonkeyPatch):
    """模拟“缺少 pi-heif + 禁网 + 一装包就失败”的运行环境。"""
    # 1. 没装可选包：sys.modules 里设为 None，任何 import 都会抛 ImportError。
    monkeypatch.setitem(sys.modules, "pi_heif", None)

    # 2. 禁网：非本机地址一律连不通。
    _install_network_block(monkeypatch)

    # 3. 运行阶段一旦试图 pip 安装就立刻失败，让测试报出来。
    import ultralytics.utils.checks as ultra_checks

    def _forbidden(*_args, **_kwargs):
        raise AssertionError("运行阶段不允许调用 check_requirements 安装依赖")

    monkeypatch.setattr(ultra_checks, "check_requirements", _forbidden)


def test_import_does_not_leave_installing_image_open(client: TestClient) -> None:
    """导入 ultralytics 之后，全局 Image.open 必须是原生函数，且包装器被禁用。"""
    import ultralytics.utils.patches as patches

    assert Image.open is not patches.image_open, "ultralytics 的自动装包包装仍然在全局生效"
    assert pil_guard.is_patched() is False
    # 包装器被标记为“插件已处理”，即使有人重新贴回包装函数也不会再走安装分支。
    assert patches._pil_plugins_registered is True
    # 接口仍然可用。
    assert client.get("/api/health").json()["model_loaded"] is True


def test_bad_jpeg_returns_chinese_400_without_install(
    client: TestClient, offline_environment
) -> None:
    response = client.post(
        "/api/detect",
        files={"file": ("broken.jpg", BAD_JPEG, "image/jpeg")},
        data={"polygons": "[]"},
    )
    assert response.status_code == 400
    body = response.json()
    assert body["error"]["code"] == "invalid_format"
    assert body["error"]["message"] == UNREADABLE_MESSAGE


def test_bad_png_returns_chinese_400_without_install(
    client: TestClient, offline_environment
) -> None:
    response = client.post(
        "/api/detect",
        files={"file": ("broken.png", BAD_PNG, "image/png")},
        data={"polygons": "[]"},
    )
    assert response.status_code == 400
    assert response.json()["error"]["message"] == UNREADABLE_MESSAGE


def test_pristine_open_is_stock_pillow() -> None:
    """pristine_image_open() 返回的函数只做原生解码，认不出就抛 UnidentifiedImageError。"""
    opener = pil_guard.pristine_image_open()
    with opener(io.BytesIO(_png_bytes())) as image:
        assert image.format == "PNG"
    with pytest.raises(Image.UnidentifiedImageError):
        opener(io.BytesIO(BAD_JPEG))


def test_real_images_still_detect(client: TestClient, offline_environment) -> None:
    """正常 PNG 和两张预设示例图片在缺可选包 + 禁网的条件下依然能真实推理。"""
    png_response = client.post(
        "/api/detect",
        files={"file": ("road.png", _png_bytes(), "image/png")},
        data={"polygons": "[]"},
    )
    assert png_response.status_code == 200, png_response.text
    assert isinstance(png_response.json()["detections"], list)

    for name in ("sample-01.jpg", "sample-02.jpg"):
        response = client.post(
            "/api/detect",
            files={"file": (name, _sample_bytes(name), "image/jpeg")},
            data={
                "polygons": (
                    "[[[100,600],[1500,600],[1500,1150],[100,1150]]]"
                )
            },
        )
        assert response.status_code == 200, f"{name}: {response.text}"
        body = response.json()
        assert body["image"]["width"] > 0 and body["image"]["height"] > 0
        assert isinstance(body["detections"], list)
        assert body["inference_ms"] >= 0


CHILD_SCRIPT = """
import json, sys
from fastapi.testclient import TestClient
from pathlib import Path
from PIL import Image

SAMPLE = Path({sample!r})
BAD = b"\\xff\\xd8\\xff\\xe0" + b"\\x00" * 4

import backend.app.image_open as pil_guard
from backend.app.main import app

result = {{}}
assert "pi_heif" not in sys.modules or sys.modules.get("pi_heif", 1) is None
with TestClient(app) as client:
    bad = client.post("/api/detect", files={{"file": ("bad.jpg", BAD, "image/jpeg")}}, data={{"polygons": "[]"}})
    good = client.post("/api/detect", files={{"file": ("good.jpg", SAMPLE.read_bytes(), "image/jpeg")}}, data={{"polygons": "[]"}})
    result["bad_status"] = bad.status_code
    result["bad_body"] = bad.json()
    result["good_status"] = good.status_code
    result["good_detections"] = len(good.json().get("detections", []))
    result["good_inference_ms"] = good.json().get("inference_ms")
    import ultralytics.utils.patches as patches
    result["patched_after_start"] = Image.open is patches.image_open
    result["plugins_flagged"] = bool(getattr(patches, "_pil_plugins_registered", False))
print("RESULT=" + json.dumps(result))
"""

SITECUSTOMIZE = """
import socket, sys

# 模拟禁网：非本机地址一律连不通；回环放行，asyncio 的 socketpair 才能工作。
_real_connect = socket.socket.connect
_real_connect_ex = socket.socket.connect_ex
_real_create = socket.create_connection


def _is_loopback(address):
    if isinstance(address, tuple) and address:
        return str(address[0]) in ("127.0.0.1", "::1", "localhost")
    return True


def _blocked(sock, address, *args, **kwargs):
    if _is_loopback(address):
        return _real_connect(sock, address, *args, **kwargs)
    raise OSError(101, "Network is unreachable（sitecustomize 模拟禁网）")


def _blocked_ex(sock, address, *args, **kwargs):
    if _is_loopback(address):
        return _real_connect_ex(sock, address, *args, **kwargs)
    return 101


def _blocked_create(address, *args, **kwargs):
    if _is_loopback(address):
        return _real_create(address, *args, **kwargs)
    raise OSError(101, "Network is unreachable（sitecustomize 模拟禁网）")


socket.socket.connect = _blocked
socket.socket.connect_ex = _blocked_ex
socket.create_connection = _blocked_create

# 模拟没装可选包 pi-heif：导入必失败。
sys.modules["pi_heif"] = None
"""


def test_cold_start_subprocess_without_pi_heif_and_network(tmp_path: Path) -> None:
    """冷启动的真实进程：缺 pi-heif + 禁网 + 禁止 pip，坏图片 400、正常图片 200。"""
    sample = SAMPLES / "sample-01.jpg"
    if not sample.is_file():
        pytest.skip(f"预设示例图片缺失：{sample}")
    if not (PROJECT_ROOT / "backend" / "models" / "yolo11n.pt").is_file():
        pytest.skip("模型文件缺失，跳过需要真实推理的冷启动用例")

    (tmp_path / "sitecustomize.py").write_text(SITECUSTOMIZE, encoding="utf-8")
    script_path = tmp_path / "cold_start_check.py"
    script_path.write_text(CHILD_SCRIPT.format(sample=str(sample)), encoding="utf-8")

    env = dict(os.environ)
    existing_paths = [p for p in env.get("PYTHONPATH", "").split(os.pathsep) if p]
    env.update(
        {
            "PYTHONPATH": os.pathsep.join([str(tmp_path), str(PROJECT_ROOT), *existing_paths]),
            "PYTHONUTF8": "1",
            # 禁止 pip 联网：即使有人触发安装也只会失败，不会真的下载。
            "PIP_NO_INDEX": "1",
            "PIP_DISABLE_PIP_VERSION_CHECK": "1",
            # 让 ultralytics 把配置写到临时目录，避免污染用户目录。
            "YOLO_CONFIG_DIR": str(tmp_path / "ultralytics-config"),
            "TEMP": str(tmp_path),
            "TMP": str(tmp_path),
        }
    )
    completed = subprocess.run(
        [sys.executable, str(script_path)],
        cwd=str(PROJECT_ROOT),
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        env=env,
        timeout=300,
    )
    assert completed.returncode == 0, completed.stderr[-4000:]
    result_line = [line for line in completed.stdout.splitlines() if line.startswith("RESULT=")]
    assert result_line, completed.stdout[-2000:]
    result = json.loads(result_line[-1][len("RESULT=") :])

    assert result["bad_status"] == 400, result
    assert result["bad_body"]["error"]["message"] == UNREADABLE_MESSAGE
    assert result["good_status"] == 200, result
    assert result["good_detections"] >= 0
    assert result["patched_after_start"] is False
    assert result["plugins_flagged"] is True