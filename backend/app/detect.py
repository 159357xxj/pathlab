# AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R1；修改：R1-fix1 2026-11-21；修改：R8-fix1 2026-11-28
"""YOLO11n 本地模型加载与单张图片推理。"""

from __future__ import annotations

import logging
import time

from PIL import Image

from backend.app.config import (
    CLASS_WHITELIST,
    CONF_FLOOR,
    IMG_SIZE,
    MAX_DET,
    MODEL_PATH,
    NMS_IOU,
)
from backend.app.image_open import restore_image_open
from backend.app.occupancy import judge

logger = logging.getLogger(__name__)

_model = None


class ModelUnavailableError(RuntimeError):
    """模型未加载时抛出，接口据此返回 503。"""


def load_model():
    """加载一次 YOLO11n 并预热；失败时返回 None，不让服务崩溃。"""
    global _model
    if _model is not None:
        return _model

    if not MODEL_PATH.exists():
        logger.warning(
            "模型文件缺失：%s。应用只使用本地权重，请先运行准备脚本 "
            "backend\\scripts\\download_model.py",
            MODEL_PATH,
        )
        return None

    try:
        from ultralytics import YOLO

        # ultralytics 导入时会把 PIL.Image.open 换成“坏图片就 pip 装 pi-heif”的包装函数，
        # 本站运行阶段不允许联网装包，这里立刻换回原生函数。
        restore_image_open()

        model = YOLO(str(MODEL_PATH))
        names = model.names
        available = set(names.values()) if isinstance(names, dict) else set(names)
        missing = [name for name in CLASS_WHITELIST if name not in available]
        if missing:
            logger.warning("模型类别中缺少以下白名单名称：%s", ", ".join(missing))

        # 用空白图预热一次，避免第一张真实图片承担初始化耗时
        blank = Image.new("RGB", (IMG_SIZE, IMG_SIZE), (127, 127, 127))
        model.predict(
            source=blank,
            conf=CONF_FLOOR,
            iou=NMS_IOU,
            imgsz=IMG_SIZE,
            max_det=MAX_DET,
            verbose=False,
            device="cpu",
        )
        _model = model
        logger.info("YOLO11n 模型已加载并预热：%s", MODEL_PATH)
        return _model
    except Exception:  # noqa: BLE001 - 任何加载异常都只记录，不让服务崩溃
        logger.exception("YOLO11n 模型加载失败")
        return None


def is_model_loaded() -> bool:
    return _model is not None


def detect(image: Image.Image, polygons: list[list[list[float]]]) -> tuple[list[dict], int]:
    """对一张已校正方向、已转 RGB 的图片推理，返回检测结果和耗时（毫秒）。"""
    model = _model
    if model is None:
        raise ModelUnavailableError("模型未加载")

    started = time.perf_counter()
    results = model.predict(
        source=image,
        conf=CONF_FLOOR,
        iou=NMS_IOU,
        imgsz=IMG_SIZE,
        max_det=MAX_DET,
        verbose=False,
        device="cpu",
    )
    elapsed_ms = int(round((time.perf_counter() - started) * 1000))

    detections: list[dict] = []
    for result in results:
        boxes = result.boxes
        if boxes is None:
            continue
        names = result.names
        xyxy = boxes.xyxy.cpu().numpy()
        confidences = boxes.conf.cpu().numpy()
        classes = boxes.cls.cpu().numpy().astype(int)
        for box, confidence, class_id in zip(xyxy, confidences, classes, strict=True):
            class_name = str(names[class_id])
            label_zh = CLASS_WHITELIST.get(class_name)
            if label_zh is None:
                continue
            box_list = [round(float(value), 2) for value in box]
            verdict = judge(box_list, polygons, class_name)
            detections.append(
                {
                    "class_name": class_name,
                    "label_zh": label_zh,
                    "confidence": round(float(confidence), 3),
                    "box": box_list,
                    **verdict,
                }
            )

    # 按置信度从高到低排序，再按顺序编号
    detections.sort(key=lambda item: item["confidence"], reverse=True)
    for index, item in enumerate(detections, start=1):
        item["id"] = f"d{index}"

    return detections, elapsed_ms
