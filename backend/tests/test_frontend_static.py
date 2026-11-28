# AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-28，R8
"""R8：后端托管前端构建产物（frontend/dist）与单页应用回退的测试。"""

from __future__ import annotations

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from backend.app import main as app_main


@pytest.fixture()
def client() -> TestClient:
    with TestClient(app_main.app) as test_client:
        yield test_client


def _dist_ready() -> bool:
    return app_main.FRONTEND_INDEX.is_file()


def test_root_serves_built_index(client: TestClient) -> None:
    if not _dist_ready():
        pytest.skip("frontend/dist 尚未构建，跳过真实构建产物检查")
    response = client.get("/")
    assert response.status_code == 200
    assert "<div id=\"root\"" in response.text
    assert response.headers["content-type"].startswith("text/html")


def test_spa_routes_fall_back_to_index(client: TestClient) -> None:
    if not _dist_ready():
        pytest.skip("frontend/dist 尚未构建，跳过真实构建产物检查")
    for route in ("/detect", "/practice", "/learn", "/about", "/no-such-page"):
        response = client.get(route)
        assert response.status_code == 200, route
        assert "<div id=\"root\"" in response.text


def test_built_asset_is_served_from_dist(client: TestClient) -> None:
    if not _dist_ready():
        pytest.skip("frontend/dist 尚未构建，跳过真实构建产物检查")
    assets = sorted((app_main.FRONTEND_DIST / "assets").glob("*.js"))
    if not assets:
        pytest.skip("dist/assets 下没有 js 文件")
    response = client.get(f"/assets/{assets[0].name}")
    assert response.status_code == 200
    assert len(response.content) > 0


def test_built_sample_image_is_served(client: TestClient) -> None:
    sample = app_main.FRONTEND_DIST / "samples" / "sample-01.jpg"
    if not sample.is_file():
        pytest.skip("dist/samples 下没有示例图片")
    response = client.get("/samples/sample-01.jpg")
    assert response.status_code == 200
    assert response.content[:3] == b"\xff\xd8\xff"


def test_unknown_api_path_still_returns_json(client: TestClient) -> None:
    response = client.get("/api/does-not-exist")
    assert response.status_code == 404
    assert response.json()["error"]["code"] == "invalid_format"


def test_api_prefix_is_not_hijacked_by_index(client: TestClient) -> None:
    for route in ("/api", "/api/"):
        response = client.get(route)
        assert response.status_code == 404
        assert response.headers["content-type"].startswith("application/json")


def test_path_traversal_cannot_read_outside_dist(client: TestClient) -> None:
    if not _dist_ready():
        pytest.skip("frontend/dist 尚未构建，跳过真实构建产物检查")
    response = client.get("/%2e%2e/AGENTS.md")
    assert response.status_code == 200
    # 越出 dist 的路径一律回退到 index.html，不能读到项目根目录里的文件。
    assert "PathLab 项目规则" not in response.text
    assert "<div id=\"root\"" in response.text


def test_missing_dist_returns_clear_message(
    client: TestClient, monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    monkeypatch.setattr(app_main, "FRONTEND_DIST", tmp_path)
    monkeypatch.setattr(app_main, "FRONTEND_INDEX", tmp_path / "index.html")
    response = client.get("/detect")
    assert response.status_code == 503
    body = response.json()
    assert body["error"]["code"] == "frontend_missing"
    assert "setup.bat" in body["error"]["message"]


def test_existing_static_docs_route_is_not_shadowed(client: TestClient) -> None:
    response = client.get("/docs")
    assert response.status_code == 200
    assert "PathLab API" in response.text