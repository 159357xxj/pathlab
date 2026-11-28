# 补充注释：DeepSeek Harness，2026-11-21，R0补记；修改：R1 2026-11-21；修改：R1-fix1 2026-11-21；修改：R1-fix2 2026-11-21；修改：R8 2026-11-28；修改：R8-fix1 2026-11-28
"""PathLab 后端入口：健康检查、离线接口文档、盲道障碍检测接口，以及前端构建产物的托管。"""

from __future__ import annotations

import io
import json
import logging
import math
from contextlib import asynccontextmanager
from email.message import Message
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.openapi.docs import get_swagger_ui_html
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from PIL import Image, ImageOps, UnidentifiedImageError
from python_multipart import MultipartParser
from python_multipart.exceptions import FormParserError
from python_multipart.multipart import parse_options_header
from starlette.concurrency import run_in_threadpool
from starlette.exceptions import HTTPException as StarletteHTTPException

from backend.app import detect as detector
from backend.app.config import (
    CONF_FLOOR,
    DEFAULT_DISPLAY_THRESHOLD,
    MAX_UPLOAD_BYTES,
    REVIEW_OVERLAP_RATIO,
)
from backend.app.image_open import pristine_image_open, restore_image_open
from backend.app.occupancy import polygon_problem
from backend.app.schemas import DetectResponse, HealthResponse

logger = logging.getLogger(__name__)

MAX_POLYGONS = 20
MIN_POLYGON_POINTS = 3
MAX_POLYGON_POINTS = 200
BOUNDARY_TOLERANCE = 0.05
MAX_MULTIPART_BYTES = MAX_UPLOAD_BYTES + 1024 * 1024

STATIC_DIR = Path(__file__).resolve().parent / "static"

# 前端构建产物目录：backend/app/main.py -> backend/app -> backend -> 项目根目录。
FRONTEND_DIST = Path(__file__).resolve().parents[2] / "frontend" / "dist"
FRONTEND_INDEX = FRONTEND_DIST / "index.html"
FRONTEND_MISSING_MESSAGE = "前端尚未构建：请在项目根目录运行 setup.bat，或在前端目录运行 npm run build"

JPEG_MAGIC = b"\xff\xd8\xff"
PNG_MAGIC = b"\x89PNG\r\n\x1a\n"

MODEL_MISSING_MESSAGE = "模型文件缺失，请把 yolo11n.pt 放到 backend/models/ 目录"

DETECT_OPENAPI_EXTRA = {
    "requestBody": {
        "required": True,
        "content": {
            "multipart/form-data": {
                "schema": {
                    "type": "object",
                    "required": ["file"],
                    "properties": {
                        "file": {"type": "string", "format": "binary", "description": "JPEG 或 PNG 图片"},
                        "polygons": {
                            "type": "string",
                            "default": "[]",
                            "description": "盲道多边形 JSON，例如 [[[100,200],[500,200],[500,800]]]",
                        },
                    },
                }
            }
        },
    }
}


class PolygonError(ValueError):
    """盲道多边形不合法。"""


class MultipartError(ValueError):
    """multipart 请求无法解析。"""


class UploadTooLargeError(ValueError):
    """请求体或文件超过大小限制。"""


def _error(status_code: int, code: str, message: str) -> JSONResponse:
    return JSONResponse(status_code=status_code, content={"error": {"code": code, "message": message}})


async def _read_multipart_body(request: Request) -> tuple[str, bytes]:
    """在内存里读取 multipart 请求体，超过上限立即拒绝，不交给框架的临时文件解析器。"""
    content_type = request.headers.get("content-type", "")
    if not content_type.lower().startswith("multipart/form-data"):
        raise MultipartError("请求必须是 multipart/form-data")

    declared_length = request.headers.get("content-length")
    if declared_length is not None:
        try:
            declared = int(declared_length)
        except ValueError as exc:
            raise MultipartError("Content-Length 不是有效数字") from exc
        if declared > MAX_MULTIPART_BYTES:
            raise UploadTooLargeError

    body = bytearray()
    async for chunk in request.stream():
        body.extend(chunk)
        if len(body) > MAX_MULTIPART_BYTES:
            raise UploadTooLargeError
    return content_type, bytes(body)


def _multipart_boundary(content_type: str) -> bytes:
    message = Message()
    message["content-type"] = content_type
    boundary = message.get_param("boundary")
    if not boundary or not isinstance(boundary, str):
        raise MultipartError("multipart 请求缺少 boundary，请使用标准表单上传")
    return boundary.encode("latin-1")


class _InMemoryMultipartCollector:
    """用 python_multipart 解析 multipart，只把数据收集到内存，不创建临时文件。"""

    def __init__(self, boundary: bytes) -> None:
        self.boundary = boundary
        self.file_data: bytes | None = None
        self.polygons_text: str | None = None
        self._part_name = ""
        self._part_data = bytearray()
        self._header_field = bytearray()
        self._header_value = bytearray()
        self._content_disposition = b""

    def callbacks(self) -> dict[str, object]:
        return {
            "on_part_begin": self._on_part_begin,
            "on_part_data": self._on_part_data,
            "on_part_end": self._on_part_end,
            "on_header_begin": self._on_header_begin,
            "on_header_field": self._on_header_field,
            "on_header_value": self._on_header_value,
            "on_header_end": self._on_header_end,
            "on_headers_finished": self._on_headers_finished,
            "on_end": self._on_end,
        }

    def feed(self, body: bytes) -> None:
        parser = MultipartParser(self.boundary, self.callbacks(), max_size=MAX_MULTIPART_BYTES)
        try:
            parser.write(body)
            parser.finalize()
        except MultipartError:
            raise
        except (FormParserError, ValueError) as exc:
            raise MultipartError("multipart 请求格式不正确") from exc

    def _on_part_begin(self) -> None:
        self._part_name = ""
        self._part_data = bytearray()
        self._header_field = bytearray()
        self._header_value = bytearray()
        self._content_disposition = b""

    def _on_part_data(self, data: bytes, start: int, end: int) -> None:
        self._part_data.extend(data[start:end])

    def _on_part_end(self) -> None:
        if self._part_name == "file" and self.file_data is None:
            self.file_data = bytes(self._part_data)
        elif self._part_name == "polygons":
            try:
                self.polygons_text = self._part_data.decode("utf-8")
            except UnicodeDecodeError as exc:
                raise MultipartError("polygons 必须是 UTF-8 文本") from exc
        self._part_data = bytearray()

    def _on_header_begin(self) -> None:
        self._header_field = bytearray()
        self._header_value = bytearray()

    def _on_header_field(self, data: bytes, start: int, end: int) -> None:
        self._header_field.extend(data[start:end])

    def _on_header_value(self, data: bytes, start: int, end: int) -> None:
        self._header_value.extend(data[start:end])

    def _on_header_end(self) -> None:
        if bytes(self._header_field).lower() == b"content-disposition":
            self._content_disposition = bytes(self._header_value)
        self._header_field = bytearray()
        self._header_value = bytearray()

    def _on_headers_finished(self) -> None:
        try:
            _disposition, options = parse_options_header(self._content_disposition)
        except (FormParserError, ValueError) as exc:
            raise MultipartError("multipart 请求头格式不正确") from exc
        raw_name = options.get(b"name")
        self._part_name = raw_name.decode("latin-1") if raw_name else ""

    def _on_end(self) -> None:
        return None


def _parse_multipart(content_type: str, body: bytes) -> tuple[bytes | None, str]:
    """用标准 multipart 解析器还原字段，支持任意二进制内容。"""
    boundary = _multipart_boundary(content_type)
    collector = _InMemoryMultipartCollector(boundary)
    collector.feed(body)
    polygons_text = collector.polygons_text if collector.polygons_text is not None else "[]"
    return collector.file_data, polygons_text


def _parse_polygons(raw: str, width: int, height: int) -> list[list[list[float]]]:
    """解析并校验 polygons 表单字段，返回夹到图片边界内的多边形坐标。"""
    if raw is None or raw.strip() == "":
        raw = "[]"
    try:
        data = json.loads(raw)
    except (TypeError, ValueError, RecursionError) as exc:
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
            try:
                x, y = float(point[0]), float(point[1])
            except (OverflowError, ValueError) as exc:
                raise PolygonError("顶点坐标超出可处理范围") from exc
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
    """按文件内容识别 JPEG/PNG，校正 EXIF 方向并转成 RGB。

    这里必须用原生 ``PIL.Image.open``：Ultralytics 导入后会把 ``Image.open`` 换成
    遇到坏图片就 pip 安装 pi-heif 的包装函数，运行阶段不允许联网装包。
    """
    if data.startswith(JPEG_MAGIC):
        expected = "JPEG"
    elif data.startswith(PNG_MAGIC):
        expected = "PNG"
    else:
        raise ValueError("unsupported")

    opener = pristine_image_open()
    try:
        with opener(io.BytesIO(data)) as opened:
            if opened.format != expected:
                raise ValueError("mismatch")
            image = ImageOps.exif_transpose(opened)
            return image.convert("RGB")
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        raise ValueError("unreadable") from exc


@asynccontextmanager
async def lifespan(_app: FastAPI):
    detector.load_model()
    # 启动后再兜一次：任何模块导入 ultralytics 都会把 Image.open 换成会联网装包的包装函数。
    restore_image_open()
    yield


app = FastAPI(
    title="PathLab",
    docs_url=None,
    redoc_url=None,
    openapi_url="/openapi.json",
    lifespan=lifespan,
)
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


@app.get("/docs", include_in_schema=False)
def swagger_ui():
    """使用本地 Swagger UI 资源提供接口文档，断网也能打开。"""
    return get_swagger_ui_html(
        openapi_url=app.openapi_url,
        title="PathLab API",
        swagger_js_url="/static/swagger-ui/swagger-ui-bundle.js",
        swagger_css_url="/static/swagger-ui/swagger-ui.css",
        swagger_favicon_url="/static/swagger-ui/favicon-32x32.png",
        swagger_ui_parameters={"validatorUrl": None},
    )


@app.exception_handler(RequestValidationError)
async def _request_validation_error(_request, _exc: RequestValidationError) -> JSONResponse:
    return _error(422, "invalid_format", "请求格式不正确，请检查 file 和 polygons 字段")


@app.exception_handler(StarletteHTTPException)
async def _http_exception(request: Request, exc: StarletteHTTPException) -> JSONResponse:
    if request.url.path.startswith("/api/"):
        message = "接口不存在" if exc.status_code == 404 else "请求处理失败"
        return _error(exc.status_code, "invalid_format", message)
    return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail}, headers=exc.headers)


@app.exception_handler(Exception)
async def _unhandled_exception(request: Request, exc: Exception) -> JSONResponse:
    logger.exception("未处理的异常：%s", exc)
    return _error(500, "internal_error", "服务器处理请求时出错，请稍后重试")


@app.get("/api/health", response_model=HealthResponse, response_model_exclude_none=True)
def health() -> dict[str, object]:
    if detector.is_model_loaded():
        return {"status": "ok", "model_loaded": True, "model": "yolo11n"}
    return {"status": "ok", "model_loaded": False}


@app.post("/api/detect", response_model=DetectResponse, openapi_extra=DETECT_OPENAPI_EXTRA)
async def detect_endpoint(request: Request) -> dict[str, object] | JSONResponse:
    try:
        content_type, body = await _read_multipart_body(request)
    except UploadTooLargeError:
        return _error(413, "too_large", "图片超过 10MB，请压缩后再上传")
    except MultipartError as exc:
        return _error(400, "invalid_format", str(exc))

    try:
        file_data, polygons_raw = _parse_multipart(content_type, body)
    except MultipartError as exc:
        return _error(400, "invalid_format", str(exc))

    if file_data is None:
        return _error(400, "invalid_format", "请求中缺少 file 文件字段")
    if len(file_data) > MAX_UPLOAD_BYTES:
        return _error(413, "too_large", "图片超过 10MB，请压缩后再上传")
    if not (file_data.startswith(JPEG_MAGIC) or file_data.startswith(PNG_MAGIC)):
        return _error(400, "invalid_format", "只支持 JPEG 或 PNG 图片，请重新选择文件")

    try:
        image = _decode_image(file_data)
    except ValueError:
        return _error(400, "invalid_format", "图片无法读取，请上传有效的 JPEG 或 PNG 图片")

    width, height = image.size
    try:
        polygon_list = _parse_polygons(polygons_raw, width, height)
    except PolygonError as exc:
        return _error(422, "bad_polygons", str(exc))

    if not detector.is_model_loaded():
        return _error(503, "model_unavailable", MODEL_MISSING_MESSAGE)

    try:
        detections, inference_ms = await run_in_threadpool(detector.detect, image, polygon_list)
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


@app.get("/{frontend_path:path}", include_in_schema=False, response_model=None)
def serve_frontend(frontend_path: str) -> FileResponse | JSONResponse:
    """提供 frontend/dist 的静态文件；非 /api 的未知路径回退到 index.html（单页应用路由）。

    这样演示时只需要一个进程、一个地址。开发时仍可用 Vite 开发服务器。
    """
    if frontend_path == "api" or frontend_path.startswith("api/"):
        # 未匹配到任何接口时，/api 下仍返回与其他接口一致的 JSON 错误，不回退到网页。
        return _error(404, "invalid_format", "接口不存在")

    if not FRONTEND_INDEX.is_file():
        return _error(503, "frontend_missing", FRONTEND_MISSING_MESSAGE)

    if frontend_path:
        candidate = (FRONTEND_DIST / frontend_path).resolve()
        # 只允许读取 dist 目录内的真实文件，防止 ../ 之类的路径读到项目其他文件。
        if candidate.is_file() and candidate.is_relative_to(FRONTEND_DIST):
            return FileResponse(candidate)

    # 单页应用：/detect、/learn 等前端路由都由 index.html 接管。
    return FileResponse(FRONTEND_INDEX)
