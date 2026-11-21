# 补充注释：DeepSeek Harness，2026-11-21，R0补记；修改：R1 2026-11-21
"""PathLab 后端入口：健康检查与盲道障碍检测接口。"""

from __future__ import annotations

import io
import json
import logging
import math
from contextlib import asynccontextmanager

from fastapi import FastAPI, File, Form, UploadFile
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from PIL import Image, ImageOps, UnidentifiedImageError

from backend.app import detect as detector
from backend.app.config import (
    CONF_FLOOR,
    DEFAULT_DISPLAY_THRESHOLD,
    MAX_UPLOAD_BYTES,
    REVIEW_OVERLAP_RATIO,
)
from backend.app.occupancy import polygon_problem
from backend.app.schemas import DetectResponse, HealthResponse

logger = logging.getLogger(__name__)

MAX_POLYGONS = 20
MIN_POLYGON_POINTS = 3
MAX_POLYGON_POINTS = 200
BOUNDARY_TOLERANCE = 0.05

JPEG_MAGIC = b"\xff\xd8\xff"
PNG_MAGIC = b"\x89PNG\r\n\x1a\n"

MODEL_MISSING_MESSAGE = "模型文件缺失，请把 yolo11n.pt 放到 backend/models/ 目录"


class PolygonError(ValueError):
    """盲道多边形不合法。"""


def _error(status_code: int, code: str, message: str) -> JSONResponse:
    return JSONResponse(status_code=status_code, content={"error": {"code": code, "message": message}})


def _parse_polygons(raw: str, width: int, height: int) -> list[list[list[float]]]:
    """解析并校验 polygons 表单字段，返回夹到图片边界内的多边形坐标。"""
    if raw is None or raw.strip() == "":
        raw = "[]"
    try:
        data = json.loads(raw)
    except (TypeError, json.JSONDecodeError) as exc:
        raise PolygonError("polygons 不是合法的 JSON") from exc

    if not isinstance(data, list):
        raise PolygonError("polygons 必须是数组")
    if len(data) > MAX_POLYGONS:
        raise PolygonError(f"盲道区域最多 {MAX_POLYGONS} 个")

    tolerance_x = width * BOUNDARY_TOLERANCE
    tolerance_y = height * BOUNDARY_TOLERANCE
    polygons: list[list[list[float]]] = []

    for index, polygon in enumerate(data, start=1):
        if not isinstance(polygon, list):
            raise PolygonError(f"第 {index} 个盲道区域必须是顶点数组")
        if not MIN_POLYGON_POINTS <= len(polygon) <= MAX_POLYGON_POINTS:
            raise PolygonError(
                f"第 {index} 个盲道区域需要 {MIN_POLYGON_POINTS} 到 {MAX_POLYGON_POINTS} 个顶点"
            )

        coords: list[list[float]] = []
        for point in polygon:
            if not isinstance(point, list) or len(point) != 2:
                raise PolygonError("每个顶点必须是 [x, y] 两个数字")
            if any(isinstance(value, bool) or not isinstance(value, (int, float)) for value in point):
                raise PolygonError("顶点坐标必须是数字")
            x, y = float(point[0]), float(point[1])
            if not (math.isfinite(x) and math.isfinite(y)):
                raise PolygonError("顶点坐标必须是有限数字")
            if x < -tolerance_x or x > width + tolerance_x or y < -tolerance_y or y > height + tolerance_y:
                raise PolygonError("盲道多边形顶点超出图片边界，请重新标注")
            coords.append([min(max(x, 0.0), float(width)), min(max(y, 0.0), float(height))])

        problem = polygon_problem(coords)
        if problem is not None:
            raise PolygonError(problem)
        polygons.append(coords)

    return polygons


def _decode_image(data: bytes) -> Image.Image:
    """按文件内容识别 JPEG/PNG，校正 EXIF 方向并转成 RGB。"""
    if data.startswith(JPEG_MAGIC):
        expected = "JPEG"
    elif data.startswith(PNG_MAGIC):
        expected = "PNG"
    else:
        raise ValueError("unsupported")

    try:
        with Image.open(io.BytesIO(data)) as opened:
            if opened.format != expected:
                raise ValueError("mismatch")
            image = ImageOps.exif_transpose(opened)
            return image.convert("RGB")
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        raise ValueError("unreadable") from exc


@asynccontextmanager
async def lifespan(_app: FastAPI):
    detector.load_model()
    yield


app = FastAPI(
    title="PathLab",
    docs_url="/docs",
    redoc_url=None,
    openapi_url="/openapi.json",
    lifespan=lifespan,
)


@app.exception_handler(RequestValidationError)
async def _request_validation_error(_request, _exc: RequestValidationError) -> JSONResponse:
    return _error(422, "invalid_format", "请求格式不正确，请检查 file 和 polygons 字段")


@app.get("/api/health", response_model=HealthResponse, response_model_exclude_none=True)
def health() -> dict[str, object]:
    if detector.is_model_loaded():
        return {"status": "ok", "model_loaded": True, "model": "yolo11n"}
    return {"status": "ok", "model_loaded": False}


@app.post("/api/detect", response_model=DetectResponse)
def detect_endpoint(
    file: UploadFile = File(...),
    polygons: str = Form("[]"),
) -> dict[str, object] | JSONResponse:
    data = file.file.read(MAX_UPLOAD_BYTES + 1)
    if len(data) > MAX_UPLOAD_BYTES:
        return _error(413, "too_large", "图片超过 10MB，请压缩后再上传")

    if not (data.startswith(JPEG_MAGIC) or data.startswith(PNG_MAGIC)):
        return _error(400, "invalid_format", "只支持 JPEG 或 PNG 图片，请重新选择文件")

    try:
        image = _decode_image(data)
    except ValueError:
        return _error(400, "invalid_format", "图片无法读取，请上传有效的 JPEG 或 PNG 图片")

    width, height = image.size
    try:
        polygon_list = _parse_polygons(polygons, width, height)
    except PolygonError as exc:
        return _error(422, "bad_polygons", str(exc))

    if not detector.is_model_loaded():
        return _error(503, "model_unavailable", MODEL_MISSING_MESSAGE)

    try:
        detections, inference_ms = detector.detect(image, polygon_list)
    except detector.ModelUnavailableError:
        return _error(503, "model_unavailable", MODEL_MISSING_MESSAGE)
    except Exception:  # noqa: BLE001 - 推理异常统一返回 internal_error
        logger.exception("检测失败")
        return _error(500, "internal_error", "检测失败，请稍后重试")

    return {
        "image": {"width": width, "height": height},
        "model": "yolo11n",
        "conf_floor": CONF_FLOOR,
        "default_threshold": DEFAULT_DISPLAY_THRESHOLD,
        "review_overlap_ratio": REVIEW_OVERLAP_RATIO,
        "inference_ms": inference_ms,
        "detections": detections,
    }
