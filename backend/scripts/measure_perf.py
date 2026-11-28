# AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-28，R8
"""测量单张图片的检测耗时与后端内存占用，结果写入 README 的“运行要求”一节。

用法（项目根目录）：
    backend\\.venv\\Scripts\\python.exe backend\\scripts\\measure_perf.py

默认使用 frontend/public/samples/sample-01.jpg（已提交，断网可用），
可用第一个参数指定其他图片，第二个参数指定重复次数（默认 10 次）。
"""

from __future__ import annotations

import ctypes
import ctypes.wintypes
import statistics
import sys
import time
from pathlib import Path

PROJECT_ROOT = Path(__file__).resolve().parents[2]
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))

from PIL import Image  # noqa: E402

from backend.app import detect as detector  # noqa: E402

DEFAULT_IMAGE = PROJECT_ROOT / "frontend" / "public" / "samples" / "sample-01.jpg"


class PROCESS_MEMORY_COUNTERS(ctypes.Structure):
    _fields_ = [
        ("cb", ctypes.wintypes.DWORD),
        ("PageFaultCount", ctypes.wintypes.DWORD),
        ("PeakWorkingSetSize", ctypes.c_size_t),
        ("WorkingSetSize", ctypes.c_size_t),
        ("QuotaPeakPagedPoolUsage", ctypes.c_size_t),
        ("QuotaPagedPoolUsage", ctypes.c_size_t),
        ("QuotaPeakNonPagedPoolUsage", ctypes.c_size_t),
        ("QuotaNonPagedPoolUsage", ctypes.c_size_t),
        ("PagefileUsage", ctypes.c_size_t),
        ("PeakPagefileUsage", ctypes.c_size_t),
    ]


def working_set_mb() -> float:
    """当前进程的工作集（任务管理器里的“内存”），单位 MB。"""
    counters = PROCESS_MEMORY_COUNTERS()
    counters.cb = ctypes.sizeof(PROCESS_MEMORY_COUNTERS)
    kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)
    psapi = ctypes.WinDLL("psapi", use_last_error=True)
    kernel32.GetCurrentProcess.restype = ctypes.wintypes.HANDLE
    psapi.GetProcessMemoryInfo.argtypes = [
        ctypes.wintypes.HANDLE,
        ctypes.POINTER(PROCESS_MEMORY_COUNTERS),
        ctypes.wintypes.DWORD,
    ]
    psapi.GetProcessMemoryInfo.restype = ctypes.wintypes.BOOL
    handle = kernel32.GetCurrentProcess()
    ok = psapi.GetProcessMemoryInfo(handle, ctypes.byref(counters), counters.cb)
    if not ok:
        raise OSError(ctypes.get_last_error(), "GetProcessMemoryInfo 调用失败")
    return counters.WorkingSetSize / (1024 * 1024)


def main() -> int:
    image_path = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_IMAGE
    rounds = int(sys.argv[2]) if len(sys.argv) > 2 else 10
    if not image_path.is_file():
        print(f"找不到图片：{image_path}", file=sys.stderr)
        return 1

    print(f"图片：{image_path}")
    with Image.open(image_path) as opened:
        image = opened.convert("RGB")
    print(f"尺寸：{image.width} × {image.height}")
    print(f"模型：{detector.MODEL_PATH}")
    print(f"内存（加载模型前）：{working_set_mb():.0f} MB")

    load_started = time.perf_counter()
    if detector.load_model() is None:
        print("模型加载失败，请先运行 backend\\scripts\\download_model.py", file=sys.stderr)
        return 1
    load_ms = (time.perf_counter() - load_started) * 1000
    print(f"模型加载 + 预热耗时：{load_ms:.0f} ms")
    print(f"内存（加载模型后）：{working_set_mb():.0f} MB")

    # 盲道多边形用一个覆盖图片下半部的大区域，尽量让占用判断也参与计算。
    polygons = [
        [
            [image.width * 0.1, image.height * 0.4],
            [image.width * 0.9, image.height * 0.4],
            [image.width * 0.95, image.height * 0.98],
            [image.width * 0.05, image.height * 0.98],
        ]
    ]

    timings: list[int] = []
    detection_counts: list[int] = []
    for index in range(1, rounds + 1):
        started = time.perf_counter()
        detections, inference_ms = detector.detect(image, polygons)
        wall_ms = int(round((time.perf_counter() - started) * 1000))
        timings.append(inference_ms)
        detection_counts.append(len(detections))
        print(f"第 {index:2d} 次：{inference_ms} ms（含后处理 {wall_ms} ms），共 {len(detections)} 个目标")

    first = timings[0]
    rest = timings[1:] or timings
    print()
    print(f"首次耗时：{first} ms")
    print(f"平均耗时（{len(timings)} 次）：{statistics.mean(timings):.0f} ms")
    print(f"平均耗时（跳过首次）：{statistics.mean(rest):.0f} ms")
    print(f"最快 / 最慢：{min(timings)} / {max(timings)} ms")
    print(f"中位数：{statistics.median(timings):.0f} ms")
    print(f"内存（{rounds} 次检测后）：{working_set_mb():.0f} MB")
    print(f"每次检测到的目标数：{detection_counts}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())