# AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R1
"""接口的请求校验和响应结构。"""

from __future__ import annotations

from pydantic import BaseModel, Field


class ImageSize(BaseModel):
    width: int
    height: int


class Detection(BaseModel):
    id: str
    class_name: str
    label_zh: str
    confidence: float
    box: list[float] = Field(min_length=4, max_length=4)
    ground_point: list[float] = Field(min_length=2, max_length=2)
    overlap_ratio: float
    status: str
    reason: str


class DetectResponse(BaseModel):
    image: ImageSize
    model: str
    conf_floor: float
    default_threshold: float
    review_overlap_ratio: float
    inference_ms: int
    detections: list[Detection]


class HealthResponse(BaseModel):
    status: str
    model_loaded: bool
    model: str | None = None


class ErrorDetail(BaseModel):
    code: str
    message: str


class ErrorResponse(BaseModel):
    error: ErrorDetail
