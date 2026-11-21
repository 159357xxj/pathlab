# AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R1
"""PathLab 后端配置。"""

from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
MODEL_DIR = BACKEND_DIR / "models"
MODEL_PATH = MODEL_DIR / "yolo11n.pt"

# 推理参数
CONF_FLOOR = 0.05  # 推理时的置信度下限
DEFAULT_DISPLAY_THRESHOLD = 0.25  # 告诉前端的默认显示阈值，不在后端过滤
NMS_IOU = 0.7
IMG_SIZE = 640
MAX_DET = 300

# 上传与规则参数
MAX_UPLOAD_BYTES = 10 * 1024 * 1024
REVIEW_OVERLAP_RATIO = 0.20

# COCO 类别按“名称”匹配，不在代码里硬编码类别编号
CLASS_WHITELIST: dict[str, str] = {
    "person": "行人",
    "bicycle": "自行车",
    "motorcycle": "摩托车/电动车",
    "car": "汽车",
    "bus": "公交车",
    "truck": "卡车",
    "bench": "长椅",
    "chair": "椅子",
    "potted plant": "盆栽",
    "fire hydrant": "消防栓",
    "suitcase": "行李箱",
    "dog": "狗",
}
