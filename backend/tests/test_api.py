# AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R1；修改：R1-fix1 2026-11-21；修改：R1-fix2 2026-11-21
"""检测接口与健康检查的测试。"""

from __future__ import annotations

import io
import struct
import tempfile
import zlib
from pathlib import Path

import pytest
import starlette.formparsers
from fastapi.testclient import TestClient
from PIL import Image

from backend.app import detect as detector
from backend.app.config import MAX_UPLOAD_BYTES
from backend.app.main import app


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as test_client:
        yield test_client


def _png_bytes(width: int = 320, height: int = 240) -> bytes:
    image = Image.new("RGB", (width, height), (240, 235, 220))
    buffer = io.BytesIO()
    image.save(buffer, format="PNG")
    return buffer.getvalue()


def _png_bytes_with_total_size(total_bytes: int) -> bytes:
    """在合法 PNG 的 IEND 前插入 tEXt 块，得到精确字节数的有效图片。"""
    base = _png_bytes(64, 64)
    # IEND 块固定 12 字节：长度 0 + "IEND" + CRC
    overhead = 4 + 4 + 4 + 4  # 长度、类型、关键字末尾的 \0、CRC
    padding_length = total_bytes - len(base) - overhead
    if padding_length < 0:
        raise ValueError("目标字节数太小")
    text_data = b"pad\x00" + b"A" * padding_length
    chunk = struct.pack(">I", len(text_data)) + b"tEXt" + text_data
    chunk += struct.pack(">I", zlib.crc32(b"tEXt" + text_data) & 0xFFFFFFFF)
    return base[:-12] + chunk + base[-12:]


def _png_bytes_with_text(text: bytes) -> bytes:
    """在合法 PNG 的 IEND 前插入带自定义内容的 tEXt 块。"""
    base = _png_bytes(320, 240)
    text_data = b"note\x00" + text
    chunk = struct.pack(">I", len(text_data)) + b"tEXt" + text_data
    chunk += struct.pack(">I", zlib.crc32(b"tEXt" + text_data) & 0xFFFFFFFF)
    return base[:-12] + chunk + base[-12:]


def _multipart_payload(boundary: bytes, file_bytes: bytes, polygons: str = "[]") -> bytes:
    """按标准 CRLF 构造 file + polygons 两个部分的 multipart 请求体。"""
    return b"".join(
        [
            b"--" + boundary + b"\r\n",
            b'Content-Disposition: form-data; name="file"; filename="audit.png"\r\n',
            b"Content-Type: image/png\r\n\r\n",
            file_bytes,
            b"\r\n--" + boundary + b"\r\n",
            b'Content-Disposition: form-data; name="polygons"\r\n\r\n',
            polygons.encode("utf-8"),
            b"\r\n--" + boundary + b"--\r\n",
        ]
    )


def _jpeg_with_orientation_6(width: int = 80, height: int = 40) -> bytes:
    image = Image.new("RGB", (width, height), (200, 180, 100))
    exif = Image.Exif()
    exif[0x0112] = 6  # 顺时针旋转 90 度
    buffer = io.BytesIO()
    image.save(buffer, format="JPEG", exif=exif)
    return buffer.getvalue()


def _model_ready(client: TestClient) -> bool:
    response = client.get("/api/health")
    return bool(response.json().get("model_loaded"))


def test_health(client: TestClient) -> None:
    response = client.get("/api/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert isinstance(body["model_loaded"], bool)
    if body["model_loaded"]:
        assert body["model"] == "yolo11n"
    else:
        assert "model" not in body


def test_non_image_returns_400(client: TestClient) -> None:
    response = client.post(
        "/api/detect",
        files={"file": ("note.txt", b"hello world", "text/plain")},
        data={"polygons": "[]"},
    )
    assert response.status_code == 400
    body = response.json()
    assert body["error"]["code"] == "invalid_format"
    assert "JPEG" in body["error"]["message"]


def test_too_large_returns_413(client: TestClient) -> None:
    payload = b"\xff\xd8\xff" + b"0" * (MAX_UPLOAD_BYTES - 2)
    assert len(payload) == MAX_UPLOAD_BYTES + 1
    response = client.post(
        "/api/detect",
        files={"file": ("big.jpg", payload, "image/jpeg")},
        data={"polygons": "[]"},
    )
    assert response.status_code == 413
    assert response.json()["error"]["code"] == "too_large"


def test_self_intersecting_polygon_returns_422(client: TestClient) -> None:
    response = client.post(
        "/api/detect",
        files={"file": ("road.png", _png_bytes(), "image/png")},
        data={"polygons": "[[[0,0],[100,0],[20,100],[80,100]]]"},
    )
    assert response.status_code == 422
    body = response.json()
    assert body["error"]["code"] == "bad_polygons"
    assert "交叉" in body["error"]["message"]


def test_out_of_bounds_polygon_returns_422(client: TestClient) -> None:
    response = client.post(
        "/api/detect",
        files={"file": ("road.png", _png_bytes(), "image/png")},
        data={"polygons": "[[[0,0],[100,0],[100,300],[0,100]]]"},
    )
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "bad_polygons"


def test_polygon_within_five_percent_is_clamped(client: TestClient) -> None:
    if not _model_ready(client):
        pytest.skip("模型不可用，跳过需要推理的测试")
    response = client.post(
        "/api/detect",
        files={"file": ("road.png", _png_bytes(), "image/png")},
        data={"polygons": "[[[-2,-2],[100,0],[100,100],[0,100]]]"},
    )
    assert response.status_code == 200
    assert response.json()["image"] == {"width": 320, "height": 240}


def test_exif_orientation_returns_rotated_size(client: TestClient) -> None:
    if not _model_ready(client):
        pytest.skip("模型不可用，跳过需要推理的测试")
    response = client.post(
        "/api/detect",
        files={"file": ("photo.jpg", _jpeg_with_orientation_6(), "image/jpeg")},
        data={"polygons": "[]"},
    )
    assert response.status_code == 200
    assert response.json()["image"] == {"width": 40, "height": 80}


def test_detect_without_polygons_returns_undetermined(client: TestClient) -> None:
    if not _model_ready(client):
        pytest.skip("模型不可用，跳过需要推理的测试")
    response = client.post(
        "/api/detect",
        files={"file": ("road.png", _png_bytes(), "image/png")},
        data={"polygons": "[]"},
    )
    assert response.status_code == 200
    body = response.json()
    assert set(body) == {
        "image",
        "model",
        "conf_floor",
        "default_threshold",
        "review_overlap_ratio",
        "inference_ms",
        "detections",
    }
    assert body["model"] == "yolo11n"
    assert body["image"] == {"width": 320, "height": 240}
    confidences = [item["confidence"] for item in body["detections"]]
    assert confidences == sorted(confidences, reverse=True)
    for index, item in enumerate(body["detections"], start=1):
        assert item["id"] == f"d{index}"
        assert item["status"] == "undetermined"
        assert len(item["box"]) == 4
        assert len(item["ground_point"]) == 2


def test_missing_boundary_returns_json_400(client: TestClient) -> None:
    response = client.post(
        "/api/detect",
        content=b"x",
        headers={"Content-Type": "multipart/form-data"},
    )
    assert response.status_code == 400
    body = response.json()
    assert body["error"]["code"] == "invalid_format"
    assert "boundary" in body["error"]["message"]


def test_overflowing_coordinate_returns_json_422(client: TestClient) -> None:
    huge_integer = "1" + "0" * 400
    polygons = f"[[[0,0],[100,0],[{huge_integer},100]]]"
    response = client.post(
        "/api/detect",
        files={"file": ("road.png", _png_bytes(), "image/png")},
        data={"polygons": polygons},
    )
    assert response.status_code == 422
    body = response.json()
    assert body["error"]["code"] == "bad_polygons"
    assert "超出可处理范围" in body["error"]["message"]


def test_zero_area_bowtie_reports_crossing(client: TestClient) -> None:
    response = client.post(
        "/api/detect",
        files={"file": ("road.png", _png_bytes(), "image/png")},
        data={"polygons": "[[[0,0],[100,100],[0,100],[100,0]]]"},
    )
    assert response.status_code == 422
    body = response.json()
    assert body["error"]["code"] == "bad_polygons"
    assert body["error"]["message"] == "盲道区域的边线有交叉，请调整顶点"


def test_truly_zero_area_still_reports_area(client: TestClient) -> None:
    response = client.post(
        "/api/detect",
        files={"file": ("road.png", _png_bytes(), "image/png")},
        data={"polygons": "[[[0,0],[50,0],[100,0]]]"},
    )
    assert response.status_code == 422
    body = response.json()
    assert body["error"]["code"] == "bad_polygons"
    assert "面积为 0" in body["error"]["message"]


def test_docs_and_assets_are_local(client: TestClient) -> None:
    response = client.get("/docs")
    assert response.status_code == 200
    html = response.text
    assert "cdn.jsdelivr.net" not in html
    assert "fastapi.tiangolo.com" not in html
    assert "https://" not in html
    assets = (
        "/static/swagger-ui/swagger-ui-bundle.js",
        "/static/swagger-ui/swagger-ui.css",
        "/static/swagger-ui/favicon-32x32.png",
    )
    for asset in assets:
        assert asset in html
        asset_response = client.get(asset)
        assert asset_response.status_code == 200
        assert len(asset_response.content) > 0


def test_unknown_api_path_returns_json(client: TestClient) -> None:
    response = client.get("/api/does-not-exist")
    assert response.status_code == 404
    body = response.json()
    assert body["error"]["code"] == "invalid_format"
    assert body["error"]["message"] == "接口不存在"


def test_model_unavailable_returns_503(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(detector, "_model", None)
    response = client.post(
        "/api/detect",
        files={"file": ("road.png", _png_bytes(), "image/png")},
        data={"polygons": "[]"},
    )
    assert response.status_code == 503
    body = response.json()
    assert body["error"]["code"] == "model_unavailable"
    assert "yolo11n.pt" in body["error"]["message"]


def test_health_without_model_returns_false(client: TestClient, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(detector, "_model", None)
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "model_loaded": False}


def test_runtime_loader_does_not_download_model() -> None:
    source = Path(detector.__file__).read_text(encoding="utf-8")
    assert "attempt_download_asset" not in source
    download_script = Path(__file__).resolve().parents[1] / "scripts" / "download_model.py"
    assert "attempt_download_asset" in download_script.read_text(encoding="utf-8")


def test_large_valid_png_never_creates_temp_files(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    payload = _png_bytes_with_total_size(2 * 1024 * 1024)
    model_ready = _model_ready(client)

    def forbidden(*_args, **_kwargs):
        raise AssertionError("上传链路不应创建磁盘临时文件")

    monkeypatch.setattr(tempfile, "SpooledTemporaryFile", forbidden)
    monkeypatch.setattr(tempfile, "NamedTemporaryFile", forbidden)
    monkeypatch.setattr(tempfile, "TemporaryFile", forbidden)
    monkeypatch.setattr(starlette.formparsers, "SpooledTemporaryFile", forbidden)

    response = client.post(
        "/api/detect",
        files={"file": ("large.png", payload, "image/png")},
        data={"polygons": "[]"},
    )
    if model_ready:
        assert response.status_code == 200
    else:
        assert response.status_code == 503
        assert response.json()["error"]["code"] == "model_unavailable"


def test_exactly_ten_megabyte_png_is_accepted(client: TestClient) -> None:
    payload = _png_bytes_with_total_size(MAX_UPLOAD_BYTES)
    assert len(payload) == MAX_UPLOAD_BYTES
    model_ready = _model_ready(client)
    response = client.post(
        "/api/detect",
        files={"file": ("boundary.png", payload, "image/png")},
        data={"polygons": "[]"},
    )
    if model_ready:
        assert response.status_code == 200
    else:
        assert response.status_code == 503
        assert response.json()["error"]["code"] == "model_unavailable"


def test_boundary_string_inside_png_metadata_is_not_split(client: TestClient) -> None:
    boundary = b"PATHLAB_AUDIT_BOUNDARY_20261121"
    metadata = (
        b"normal text contains --PATHLAB_AUDIT_BOUNDARY_20261121 inside PNG metadata, "
        b"not at a line boundary"
    )
    png_bytes = _png_bytes_with_text(metadata)
    with Image.open(io.BytesIO(png_bytes)) as image:
        image.load()
        assert image.size == (320, 240)

    response = client.post(
        "/api/detect",
        content=_multipart_payload(boundary, png_bytes),
        headers={"Content-Type": f"multipart/form-data; boundary={boundary.decode()}"},
    )
    assert response.status_code == 200
    body = response.json()
    assert body["image"] == {"width": 320, "height": 240}
    assert all(item["status"] == "undetermined" for item in body["detections"])


def test_ten_megabyte_plus_one_is_rejected(client: TestClient) -> None:
    payload = _png_bytes_with_total_size(MAX_UPLOAD_BYTES + 1)
    assert len(payload) == MAX_UPLOAD_BYTES + 1
    response = client.post(
        "/api/detect",
        files={"file": ("boundary.png", payload, "image/png")},
        data={"polygons": "[]"},
    )
    assert response.status_code == 413
    assert response.json()["error"]["code"] == "too_large"


def test_oversized_multipart_body_is_rejected(client: TestClient) -> None:
    payload = b"\xff\xd8\xff" + b"0" * (12 * 1024 * 1024)
    response = client.post(
        "/api/detect",
        files={"file": ("huge.jpg", payload, "image/jpeg")},
        data={"polygons": "[]"},
    )
    assert response.status_code == 413
    assert response.json()["error"]["code"] == "too_large"


def test_error_paths_never_create_temp_files(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    def forbidden(*_args, **_kwargs):
        raise AssertionError("错误路径也不应创建磁盘临时文件")

    monkeypatch.setattr(tempfile, "SpooledTemporaryFile", forbidden)
    monkeypatch.setattr(tempfile, "NamedTemporaryFile", forbidden)
    monkeypatch.setattr(tempfile, "TemporaryFile", forbidden)
    monkeypatch.setattr(starlette.formparsers, "SpooledTemporaryFile", forbidden)

    bad_format = client.post(
        "/api/detect",
        files={"file": ("note.txt", b"hello", "text/plain")},
        data={"polygons": "[]"},
    )
    assert bad_format.status_code == 400

    missing_boundary = client.post(
        "/api/detect",
        content=b"x",
        headers={"Content-Type": "multipart/form-data"},
    )
    assert missing_boundary.status_code == 400

    too_large_body = client.post(
        "/api/detect",
        files={"file": ("huge.jpg", b"\xff\xd8\xff" + b"0" * (12 * 1024 * 1024), "image/jpeg")},
        data={"polygons": "[]"},
    )
    assert too_large_body.status_code == 413
