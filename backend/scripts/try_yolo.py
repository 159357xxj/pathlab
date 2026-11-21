# AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R1
"""用校园盲道照片试跑 YOLO11n，输出画框图并生成试跑报告。"""

from __future__ import annotations

import argparse
import sys
from datetime import datetime
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from PIL import Image, ImageDraw, ImageFont, ImageOps  # noqa: E402

from backend.app import detect as detector  # noqa: E402
from backend.app.config import DEFAULT_DISPLAY_THRESHOLD  # noqa: E402

IMAGE_SUFFIXES = {".jpg", ".jpeg", ".png"}
OUTPUT_DIR = PROJECT_ROOT / "data" / "r1_out"
REPORT_PATH = PROJECT_ROOT / "docs" / "R1_YOLO试跑报告.md"
BOX_COLOR = (214, 69, 69)


def _load_font(size: int = 24) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    for font_path in ("C:/Windows/Fonts/msyh.ttc", "C:/Windows/Fonts/simhei.ttf"):
        try:
            return ImageFont.truetype(font_path, size)
        except OSError:
            continue
    return ImageFont.load_default()


def _draw_detections(image: Image.Image, detections: list[dict]) -> Image.Image:
    """只画置信度不低于默认显示阈值（0.25）的框。"""
    canvas = image.copy()
    draw = ImageDraw.Draw(canvas)
    font = _load_font()
    for item in detections:
        confidence = float(item["confidence"])
        if confidence < DEFAULT_DISPLAY_THRESHOLD:
            continue
        x1, y1, x2, y2 = [int(round(value)) for value in item["box"]]
        draw.rectangle([x1, y1, x2, y2], outline=BOX_COLOR, width=3)
        label = f"{item['label_zh']} {confidence * 100:.0f}%"
        left, top, right, bottom = draw.textbbox((0, 0), label, font=font)
        text_width = right - left
        text_height = bottom - top
        label_top = max(0, y1 - text_height - 8)
        draw.rectangle([x1, label_top, x1 + text_width + 10, label_top + text_height + 8], fill=BOX_COLOR)
        draw.text((x1 + 5, label_top + 4), label, fill=(255, 255, 255), font=font)
    return canvas


def _format_classes(detections: list[dict]) -> str:
    best: dict[str, float] = {}
    for item in detections:
        label = str(item["label_zh"])
        best[label] = max(best.get(label, 0.0), float(item["confidence"]))
    if not best:
        return "无"
    ordered = sorted(best.items(), key=lambda pair: pair[1], reverse=True)
    return "；".join(f"{label} {confidence:.3f}" for label, confidence in ordered)


def _build_report(rows: list[dict], photo_count: int, average_ms: float, class_counts: dict[str, int], no_hit_files: list[str], started_at: str) -> str:
    lines = [
        "# R1 YOLO 试跑报告",
        "",
        f"- 生成时间：{started_at}",
        "- 运行命令：`backend\\.venv\\Scripts\\python.exe backend\\scripts\\try_yolo.py data\\raw_photos`",
        "- 推理参数：conf=0.05（推理下限）、iou=0.7、imgsz=640、max_det=300，CPU 推理。",
        "- 说明：表中“≥0.25 目标数”只统计达到默认显示阈值的框；“≥0.05 目标数”统计全部推理结果。框画在 `data/r1_out/`，本报告不放照片。",
        "",
        "## 明细",
        "",
        "| 文件名 | 尺寸 | 耗时（毫秒） | ≥0.25 目标数 | ≥0.05 目标数 | 检出的类别和最高置信度 | 人工备注 |",
        "|---|---|---|---|---|---|---|",
    ]
    for row in rows:
        lines.append(
            f"| {row['name']} | {row['width']}×{row['height']} | {row['elapsed_ms']} | "
            f"{row['count_display']} | {row['count_all']} | {row['classes']} | |"
        )

    lines.extend(
        [
            "",
            "## 汇总",
            "",
            f"- 照片数量：{photo_count} 张。",
            f"- 平均单张耗时：{average_ms:.0f} 毫秒（含推理和结果整理，不含画框和写文件）。",
            "- 各类别出现次数（按 ≥0.05 的检测框统计）：",
        ]
    )
    if class_counts:
        for label, count in sorted(class_counts.items(), key=lambda pair: pair[1], reverse=True):
            lines.append(f"  - {label}：{count} 次")
    else:
        lines.append("  - 无")

    lines.extend(["", "- 没有任何 ≥0.25 目标的照片："])
    if no_hit_files:
        for name in no_hit_files:
            lines.append(f"  - {name}")
    else:
        lines.append("  - 无")

    lines.extend(
        [
            "",
            "## 人工备注",
            "",
            "请在“人工备注”一列补充漏检、误检和值得讲解的案例。",
            "",
        ]
    )
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser(description="PathLab R1 YOLO 试跑")
    parser.add_argument("photo_dir", nargs="?", default=str(PROJECT_ROOT / "data" / "raw_photos"))
    args = parser.parse_args()

    photo_dir = Path(args.photo_dir)
    if not photo_dir.is_absolute():
        photo_dir = PROJECT_ROOT / photo_dir

    started_at = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    if detector.load_model() is None:
        print("模型不可用，试跑未执行。请确认 backend/models/yolo11n.pt 存在。", file=sys.stderr)
        return 1

    photos = sorted(
        path for path in photo_dir.glob("*") if path.is_file() and path.suffix.lower() in IMAGE_SUFFIXES
    ) if photo_dir.is_dir() else []

    if not photos:
        REPORT_PATH.write_text(
            "\n".join(
                [
                    "# R1 YOLO 试跑报告",
                    "",
                    f"- 生成时间：{started_at}",
                    "- 结果：未提供照片，试跑未执行。",
                    f"- 照片目录：`{photo_dir}`",
                    "",
                    "请把校园盲道照片放入 `data/raw_photos/` 后重新运行：",
                    "",
                    "```powershell",
                    "backend\\.venv\\Scripts\\python.exe backend\\scripts\\try_yolo.py data\\raw_photos",
                    "```",
                    "",
                ]
            ),
            encoding="utf-8",
        )
        print(f"未找到照片，已写入报告：{REPORT_PATH}")
        return 0

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    rows: list[dict] = []
    class_counts: dict[str, int] = {}
    no_hit_files: list[str] = []
    total_ms = 0
    total_count = 0

    for photo in photos:
        with Image.open(photo) as opened:
            image = ImageOps.exif_transpose(opened).convert("RGB")
        detections, elapsed_ms = detector.detect(image, [])
        output_name = f"{photo.stem}_detected.jpg"
        _draw_detections(image, detections).save(OUTPUT_DIR / output_name, format="JPEG", quality=90)

        count_display = sum(
            1 for item in detections if float(item["confidence"]) >= DEFAULT_DISPLAY_THRESHOLD
        )
        if count_display == 0:
            no_hit_files.append(photo.name)
        for item in detections:
            label = str(item["label_zh"])
            class_counts[label] = class_counts.get(label, 0) + 1

        rows.append(
            {
                "name": photo.name,
                "width": image.width,
                "height": image.height,
                "elapsed_ms": elapsed_ms,
                "count_display": count_display,
                "count_all": len(detections),
                "classes": _format_classes(detections),
            }
        )
        total_ms += elapsed_ms
        total_count += len(detections)
        print(f"{photo.name}: {len(detections)} 个目标（≥0.25 的 {count_display} 个），{elapsed_ms} ms")

    average_ms = total_ms / len(rows)
    REPORT_PATH.write_text(
        _build_report(rows, len(rows), average_ms, class_counts, no_hit_files, started_at),
        encoding="utf-8",
    )
    print(f"共 {len(rows)} 张照片、{total_count} 个目标，平均 {average_ms:.0f} ms")
    print(f"报告：{REPORT_PATH}")
    print(f"输出图片：{OUTPUT_DIR}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
