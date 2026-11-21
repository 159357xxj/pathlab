# AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R1-fix1
"""准备步骤：把 YOLO11n 权重下载到 backend/models/，应用启动时只加载本地文件。"""

from __future__ import annotations

import sys
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from backend.app.config import MODEL_DIR, MODEL_PATH  # noqa: E402


def main() -> int:
    MODEL_DIR.mkdir(parents=True, exist_ok=True)
    if MODEL_PATH.exists():
        print(f"模型已存在：{MODEL_PATH}")
        return 0

    from ultralytics.utils.downloads import attempt_download_asset

    print(f"正在下载 YOLO11n 权重到 {MODEL_PATH}（需要联网，只在本准备步骤执行）")
    try:
        attempt_download_asset(str(MODEL_PATH), progress=True)
    except Exception as exc:  # noqa: BLE001 - 准备脚本需要把失败原因告诉用户
        print(f"下载失败：{exc}", file=sys.stderr)
        return 1

    if not MODEL_PATH.exists():
        print(f"下载后仍未找到模型文件：{MODEL_PATH}", file=sys.stderr)
        return 1
    print(f"模型已就绪：{MODEL_PATH}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
