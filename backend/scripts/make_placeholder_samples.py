# AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-22，R4A
"""生成两张可离线演示的占位示例（示意图 + 冻结检测结果 + 标准答案）。

这些图片是 Pillow 画的“教学示意”，只用于在组员准备真实照片前测试
示例画廊、比对逻辑、错误徽标和练习入口。运行方式（项目根目录）：

    backend\\.venv\\Scripts\\python.exe backend\\scripts\\make_placeholder_samples.py
"""

from __future__ import annotations

import json
import random
import sys
from pathlib import Path

from PIL import Image, ImageDraw

PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from backend.app.occupancy import judge  # noqa: E402

SAMPLES_DIR = PROJECT_ROOT / "frontend" / "public" / "samples"
WIDTH = 1600
HEIGHT = 1200
SUPERSAMPLE = 2

POLYGON = [
    [500, 1200],
    [930, 1200],
    [820, 690],
    [620, 690],
]


def scaled_box(box):
    return tuple(round(value * SUPERSAMPLE) for value in box)


def scaled_points(points):
    return [(round(x * SUPERSAMPLE), round(y * SUPERSAMPLE)) for x, y in points]


def road_background(draw):
    """灰色路面 + 远处横缝 + 两侧道路边线。"""
    height = HEIGHT * SUPERSAMPLE
    width = WIDTH * SUPERSAMPLE
    for y in range(height):
        ratio = y / max(1, height - 1)
        start = (112, 118, 124)
        end = (151, 156, 160)
        color = tuple(
            round(start[index] + (end[index] - start[index]) * ratio) for index in range(3)
        )
        draw.line([(0, y), (width, y)], fill=color)

    rng = random.Random(20261122)
    for _ in range(900):
        x = rng.randrange(0, WIDTH)
        y = rng.randrange(0, HEIGHT)
        radius = rng.choice([1, 1, 1, 2])
        shade = rng.choice([(130, 134, 138), (164, 168, 171), (102, 108, 114)])
        draw.ellipse(
            scaled_box([x - radius, y - radius, x + radius, y + radius]),
            fill=shade,
        )

    for y in (250, 520, 810, 1110):
        draw.line(
            scaled_points([(0, y), (WIDTH, y)]),
            fill=(126, 131, 136),
            width=3 * SUPERSAMPLE,
        )
    draw.line(
        scaled_points([(90, 0), (70, 1200)]),
        fill=(202, 198, 190),
        width=6 * SUPERSAMPLE,
    )
    draw.line(
        scaled_points([(1515, 0), (1560, 1200)]),
        fill=(202, 198, 190),
        width=6 * SUPERSAMPLE,
    )


def path_edges_at(y):
    ratio = (y - 690) / (1200 - 690)
    left = 620 + (500 - 620) * ratio
    right = 820 + (930 - 820) * ratio
    return left, right


def draw_blind_path(draw):
    draw.polygon(
        scaled_points(POLYGON),
        fill=(239, 184, 20),
        outline=(151, 111, 0),
        width=4 * SUPERSAMPLE,
    )

    # 横向砖缝，沿透视方向逐渐变密。
    y = 706
    row = 0
    while y < 1200:
        left, right = path_edges_at(y)
        draw.line(
            scaled_points([(left, y), (right, y)]),
            fill=(197, 145, 0),
            width=2 * SUPERSAMPLE,
        )
        if row % 2 == 0:
            columns = 4
            for column in range(columns):
                x = left + (right - left) * (column + 0.5) / columns
                draw.rounded_rectangle(
                    scaled_box([x - 12, y + 6, x + 12, y + 13]),
                    radius=3 * SUPERSAMPLE,
                    fill=(250, 205, 61),
                )
        y += 28 if y > 900 else 24
        row += 1

    # 纵向砖缝，用两段折线近似透视。
    for fraction in (0.25, 0.5, 0.75):
        top_left, top_right = path_edges_at(690)
        bottom_left, bottom_right = path_edges_at(1200)
        draw.line(
            scaled_points(
                [
                    (top_left + (top_right - top_left) * fraction, 690),
                    (bottom_left + (bottom_right - bottom_left) * fraction, 1200),
                ]
            ),
            fill=(199, 148, 3),
            width=2 * SUPERSAMPLE,
        )

    draw.rounded_rectangle(
        scaled_box([604, 682, 837, 700]),
        radius=6 * SUPERSAMPLE,
        fill=(170, 124, 0),
    )


def draw_shadow(draw, box, _opacity=62):
    """近地面的扁平影子；opacity 参数保留给不同物体微调视觉重量。"""
    x1, y1, x2, y2 = box
    draw.ellipse(
        scaled_box([x1, y2 - 24, x2, y2 + 20]),
        fill=(108, 113, 118),
    )


def draw_bicycle(draw):
    left, right = 545, 900
    draw_shadow(draw, [left + 16, 875, right - 12, 1120], 70)
    color = (35, 39, 44)
    wheel_radius = 74
    wheel_y = 1042
    for center_x in (646, 810):
        draw.ellipse(
            scaled_box(
                [
                    center_x - wheel_radius,
                    wheel_y - wheel_radius,
                    center_x + wheel_radius,
                    wheel_y + wheel_radius,
                ]
            ),
            outline=color,
            width=9 * SUPERSAMPLE,
        )
        draw.ellipse(
            scaled_box([center_x - 10, wheel_y - 10, center_x + 10, wheel_y + 10]),
            fill=(238, 238, 234),
            outline=color,
            width=3 * SUPERSAMPLE,
        )
        for delta in (-48, -24, 0, 24, 48):
            draw.line(
                scaled_points(
                    [
                        (center_x + delta, wheel_y - (wheel_radius * wheel_radius - delta * delta) ** 0.5),
                        (center_x + delta, wheel_y + (wheel_radius * wheel_radius - delta * delta) ** 0.5),
                    ]
                ),
                fill=(87, 92, 98),
                width=2 * SUPERSAMPLE,
            )

    frame = [(646, 1042), (714, 906), (810, 1042), (646, 1042), (730, 1042), (714, 906)]
    draw.line(scaled_points(frame), fill=color, width=11 * SUPERSAMPLE, joint="curve")
    draw.line(
        scaled_points([(714, 906), (755, 866), (792, 870)]),
        fill=color,
        width=9 * SUPERSAMPLE,
    )
    draw.line(
        scaled_points([(730, 904), (690, 874)]),
        fill=color,
        width=9 * SUPERSAMPLE,
    )
    draw.line(
        scaled_points([(690, 874), (657, 877)]),
        fill=color,
        width=8 * SUPERSAMPLE,
    )
    draw.ellipse(
        scaled_box([763, 850, 815, 867]),
        fill=(53, 57, 61),
    )
    draw.line(
        scaled_points([(682, 875), (709, 869)]),
        fill=(53, 57, 61),
        width=12 * SUPERSAMPLE,
    )
    draw.line(
        scaled_points([(646, 1042), (646, 1004)]),
        fill=(95, 100, 106),
        width=3 * SUPERSAMPLE,
    )


def draw_cone(draw):
    center_x = 720
    top_y = 720
    base_y = 854
    draw_shadow(draw, [667, 704, 773, 860], 60)
    draw.polygon(
        scaled_points(
            [
                (center_x, top_y),
                (center_x + 46, base_y),
                (center_x - 46, base_y),
            ]
        ),
        fill=(225, 108, 42),
        outline=(132, 54, 18),
        width=4 * SUPERSAMPLE,
    )
    draw.polygon(
        scaled_points(
            [
                (center_x - 23, 790),
                (center_x + 23, 790),
                (center_x + 31, 820),
                (center_x - 31, 820),
            ]
        ),
        fill=(248, 242, 227),
    )
    draw.rounded_rectangle(
        scaled_box([center_x - 68, base_y - 4, center_x + 68, base_y + 17]),
        radius=4 * SUPERSAMPLE,
        fill=(101, 67, 40),
    )
    draw.line(
        scaled_points([(center_x, top_y + 20), (center_x + 13, 772)]),
        fill=(250, 160, 99),
        width=5 * SUPERSAMPLE,
    )


def draw_person(draw):
    head_x, head_y = 1230, 816
    draw_shadow(draw, [1170, 770, 1294, 1140], 58)
    draw.ellipse(
        scaled_box([head_x - 45, head_y - 48, head_x + 45, head_y + 42]),
        fill=(213, 172, 139),
        outline=(49, 43, 39),
        width=4 * SUPERSAMPLE,
    )
    draw.arc(
        scaled_box([head_x - 47, head_y - 54, head_x + 47, head_y + 23]),
        start=180,
        end=360,
        fill=(58, 48, 43),
        width=17 * SUPERSAMPLE,
    )
    draw.line(
        scaled_points([(head_x, head_y + 42), (head_x, 1025)]),
        fill=(52, 94, 150),
        width=35 * SUPERSAMPLE,
    )
    draw.line(
        scaled_points([(head_x, 900), (head_x - 66, 988)]),
        fill=(52, 94, 150),
        width=17 * SUPERSAMPLE,
    )
    draw.line(
        scaled_points([(head_x, 900), (head_x + 70, 985)]),
        fill=(52, 94, 150),
        width=17 * SUPERSAMPLE,
    )
    draw.line(
        scaled_points([(head_x, 1025), (head_x - 38, 1135)]),
        fill=(45, 48, 55),
        width=22 * SUPERSAMPLE,
    )
    draw.line(
        scaled_points([(head_x, 1025), (head_x + 42, 1135)]),
        fill=(45, 48, 55),
        width=22 * SUPERSAMPLE,
    )
    draw.ellipse(
        scaled_box([head_x - 76, 1118, head_x - 18, 1142]),
        fill=(32, 34, 38),
    )
    draw.ellipse(
        scaled_box([head_x + 20, 1118, head_x + 78, 1142]),
        fill=(32, 34, 38),
    )


def draw_potted_plant(draw):
    draw_shadow(draw, [820, 790, 1035, 1035], 66)
    # 花盆
    draw.polygon(
        scaled_points([(842, 926), (1024, 926), (992, 1032), (874, 1032)]),
        fill=(173, 100, 64),
        outline=(103, 58, 37),
        width=4 * SUPERSAMPLE,
    )
    draw.rectangle(
        scaled_box([828, 906, 1038, 934]),
        fill=(188, 112, 72),
        outline=(103, 58, 37),
        width=3 * SUPERSAMPLE,
    )
    # 叶片，画成左右两簇
    for center, width, height, color in [
        ((872, 848), 60, 96, (55, 126, 78)),
        ((916, 820), 58, 112, (47, 112, 70)),
        ((970, 834), 64, 104, (61, 137, 84)),
        ((1012, 872), 54, 88, (43, 102, 65)),
    ]:
        x, y = center
        draw.ellipse(
            scaled_box([x - width, y - height, x + width, y + height]),
            fill=color,
            outline=(31, 77, 49),
            width=3 * SUPERSAMPLE,
        )
    draw.line(
        scaled_points([(930, 916), (930, 842)]),
        fill=(38, 86, 53),
        width=9 * SUPERSAMPLE,
    )
    draw.line(
        scaled_points([(930, 872), (884, 838)]),
        fill=(38, 86, 53),
        width=7 * SUPERSAMPLE,
    )
    draw.line(
        scaled_points([(930, 855), (984, 828)]),
        fill=(38, 86, 53),
        width=7 * SUPERSAMPLE,
    )


def finish(image: Image.Image) -> Image.Image:
    """缩回目标尺寸，并加一层很淡的纸张颗粒，避免像纯色矢量图。"""
    result = image.resize((WIDTH, HEIGHT), Image.Resampling.LANCZOS).convert("RGB")
    grain = Image.new("L", (WIDTH, HEIGHT))
    grain_pixels = grain.load()
    rng = random.Random(20261122)
    for y in range(HEIGHT):
        for x in range(WIDTH):
            grain_pixels[x, y] = rng.randrange(0, 9)
    overlay = Image.new("RGB", (WIDTH, HEIGHT), (255, 255, 255))
    return Image.composite(overlay, result, grain.point(lambda value: value // 3))


def render_sample(decoration) -> Image.Image:
    image = Image.new("RGBA", (WIDTH * SUPERSAMPLE, HEIGHT * SUPERSAMPLE), (120, 120, 120, 255))
    draw = ImageDraw.Draw(image)
    road_background(draw)
    draw_blind_path(draw)
    decoration(draw)
    return finish(image)


def detection_record(identifier, class_name, label_zh, confidence, box, polygons):
    verdict = judge([float(value) for value in box], polygons, class_name)
    return {
        "id": identifier,
        "class_name": class_name,
        "label_zh": label_zh,
        "confidence": confidence,
        "box": [round(float(value), 2) for value in box],
        **verdict,
    }


def build_sample_01():
    polygons = [POLYGON]
    detections = [
        detection_record(
            "d1",
            "bicycle",
            "自行车",
            0.92,
            [548, 872, 898, 1122],
            polygons,
        ),
        detection_record(
            "d2",
            "person",
            "行人",
            0.83,
            [1160, 755, 1300, 1143],
            polygons,
        ),
    ]
    sample = {
        "id": "sample-01",
        "title": "自行车停在盲道上",
        "description": "自行车占住盲道，AI 判断正确；锥桶不在模型认识的类别里。",
        "image": "sample-01.jpg",
        "width": WIDTH,
        "height": HEIGHT,
        "featured": True,
        "errorCase": "unknown_class",
        "placeholder": True,
        "polygons": polygons,
        "detections": detections,
        "groundTruth": [
            {
                "id": "g1",
                "class_name": "bicycle",
                "label_zh": "自行车",
                "box": [545, 875, 900, 1120],
                "occupies": "yes",
                "note": "车轮压在盲道上，接地点在盲道内。",
            },
            {
                "id": "g2",
                "class_name": "traffic_cone",
                "label_zh": "锥桶",
                "box": [665, 700, 775, 860],
                "occupies": "yes",
                "note": "锥桶立在盲道中间；COCO 80 类里没有锥桶，模型无法检出。",
            },
            {
                "id": "g3",
                "class_name": "person",
                "label_zh": "行人",
                "box": [1165, 760, 1295, 1140],
                "occupies": "no",
                "note": "行人站在盲道外，只是临时经过。",
            },
        ],
        "errorExplanation": (
            "锥桶是校园盲道常见的障碍物，但 COCO 80 类里没有锥桶。"
            "模型不是“看见了却画错”，而是根本没有这个概念；"
            "这类目标只能靠人工复核或补充训练数据。"
        ),
    }
    image = render_sample(lambda draw: (draw_bicycle(draw), draw_cone(draw), draw_person(draw)))
    return image, sample


def build_sample_02():
    polygons = [POLYGON]
    detections = [
        detection_record(
            "d1",
            "potted plant",
            "盆栽",
            0.76,
            [800, 770, 1055, 1040],
            polygons,
        ),
        detection_record(
            "d2",
            "bicycle",
            "自行车",
            0.62,
            [530, 890, 890, 1185],
            polygons,
        ),
        detection_record(
            "d3",
            "dog",
            "狗",
            0.32,
            [1180, 880, 1310, 1010],
            polygons,
        ),
    ]
    sample = {
        "id": "sample-02",
        "title": "框偏了，还有一个误检",
        "description": "自行车框明显偏了，右侧空地上多出一个误检框；盆栽需要人工复核。",
        "image": "sample-02.jpg",
        "width": WIDTH,
        "height": HEIGHT,
        "featured": False,
        "errorCase": "false_positive",
        "placeholder": True,
        "polygons": polygons,
        "detections": detections,
        "groundTruth": [
            {
                "id": "g1",
                "class_name": "bicycle",
                "label_zh": "自行车",
                "box": [430, 820, 790, 1115],
                "occupies": "yes",
                "note": "自行车停在盲道上，AI 框整体向右下偏移。",
            },
            {
                "id": "g2",
                "class_name": "potted plant",
                "label_zh": "盆栽",
                "box": [805, 775, 1050, 1035],
                "occupies": "unsure",
                "note": "盆栽压到盲道边缘，接地点在外，重叠较多，需要人工复核。",
            },
        ],
        "errorExplanation": (
            "右侧空地上没有任何物体，模型却给出了 0.32 的低分“狗”框。"
            "这是典型的误检：低置信度不等于一定存在，调高阈值可以过滤掉它；"
            "但真实遮挡或小目标也可能分数偏低，所以仍要人工看。"
        ),
    }
    image = render_sample(
        lambda draw: (
            draw_potted_plant(draw),
            draw_bicycle(draw),
        )
    )
    return image, sample


def main():
    SAMPLES_DIR.mkdir(parents=True, exist_ok=True)
    sample_01_image, sample_01 = build_sample_01()
    sample_02_image, sample_02 = build_sample_02()

    sample_01_image.save(SAMPLES_DIR / sample_01["image"], quality=90, optimize=True)
    sample_02_image.save(SAMPLES_DIR / sample_02["image"], quality=90, optimize=True)

    for sample in (sample_01, sample_02):
        (SAMPLES_DIR / f"{sample['id']}.json").write_text(
            json.dumps(sample, ensure_ascii=False, indent=2) + "\n",
            encoding="utf-8",
        )

    index = [
        {
            "id": sample["id"],
            "title": sample["title"],
            "description": sample["description"],
            "tags": (
                ["含 AI 错误", "占位", "模型局限"]
                if sample["id"] == "sample-01"
                else ["含 AI 错误", "占位", "误检"]
            ),
            "featured": sample["featured"],
            "errorCase": sample["errorCase"],
            "placeholder": sample["placeholder"],
            "thumbnail": sample["image"],
        }
        for sample in (sample_01, sample_02)
    ]
    (SAMPLES_DIR / "index.json").write_text(
        json.dumps(index, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    for sample in (sample_01, sample_02):
        print(
            f"{sample['id']}: {sample['title']} / "
            f"{len(sample['groundTruth'])} 条标准答案 / {len(sample['detections'])} 个 AI 结果"
        )


if __name__ == "__main__":
    main()