# AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R1
"""检测接口与健康检查的测试。"""

from __future__ import annotations

import io

import pytest
from fastapi.testclient import TestClient
from PIL import Image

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
