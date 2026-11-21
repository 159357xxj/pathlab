# AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R1；修改：R1-fix1 2026-11-21
"""占用判断纯函数：不依赖 FastAPI，前后端按同一套规则实现。"""

from __future__ import annotations

import math

from shapely.geometry import Point, Polygon

from backend.app.config import REVIEW_OVERLAP_RATIO

Box = list[float]
Point2D = list[float]
PolygonCoords = list[list[float]]


def ground_point(box: Box) -> Point2D:
    """检测框底边中心，作为目标接地点。"""
    x1, _y1, x2, y2 = box
    return [(x1 + x2) / 2.0, y2]


def box_polygon(box: Box) -> Polygon | None:
    """把检测框转成 shapely 多边形；宽或高为 0 时返回 None。"""
    x1, y1, x2, y2 = box
    if x2 <= x1 or y2 <= y1:
        return None
    return Polygon([(x1, y1), (x2, y1), (x2, y2), (x1, y2)])


def point_in_polygons(point: Point2D, polygons: list[PolygonCoords]) -> bool:
    """点是否落在任一多边形内部或边上。"""
    p = Point(point)
    return any(Polygon(coords).covers(p) for coords in polygons)


def overlap_ratio(box: Box, polygons: list[PolygonCoords]) -> float:
    """重叠比例 = 各多边形与检测框交集面积之和 / 检测框面积，上限 1.0。

    按要求逐个多边形求交再相加，不先求并集，方便前端用简单算法复现。
    """
    box_poly = box_polygon(box)
    if box_poly is None or not polygons:
        return 0.0

    total_overlap = 0.0
    for coords in polygons:
        total_overlap += box_poly.intersection(Polygon(coords)).area
    ratio = total_overlap / box_poly.area
    return min(ratio, 1.0)


def _percent(ratio: float) -> int:
    """把比例转成四舍五入的整数百分比。"""
    return int(math.floor(ratio * 100 + 0.5))


def _cross(origin: Point2D, first: Point2D, second: Point2D) -> float:
    return (first[0] - origin[0]) * (second[1] - origin[1]) - (first[1] - origin[1]) * (
        second[0] - origin[0]
    )


def _proper_intersection(p1: Point2D, p2: Point2D, p3: Point2D, p4: Point2D) -> bool:
    """两条线段是否真正交叉（不含共线重叠或仅端点接触）。"""
    d1 = _cross(p3, p4, p1)
    d2 = _cross(p3, p4, p2)
    d3 = _cross(p1, p2, p3)
    d4 = _cross(p1, p2, p4)
    return ((d1 > 0 > d2) or (d1 < 0 < d2)) and ((d3 > 0 > d4) or (d3 < 0 < d4))


def _has_crossing(coords: PolygonCoords) -> bool:
    """检查多边形是否有非相邻边真正交叉（蝴蝶结等）。"""
    count = len(coords)
    edges = [(coords[index], coords[(index + 1) % count]) for index in range(count)]
    for i in range(count):
        for j in range(i + 1, count):
            if j == i + 1 or (i == 0 and j == count - 1):
                continue
            if _proper_intersection(edges[i][0], edges[i][1], edges[j][0], edges[j][1]):
                return True
    return False


def polygon_problem(coords: PolygonCoords) -> str | None:
    """检查多边形能否参与判断；有问题时返回给用户看的中文原因。"""
    # 先查真正的边线交叉：蝴蝶结等自交形状面积可能恰好为 0，不能先报“面积为 0”
    if _has_crossing(coords):
        return "盲道区域的边线有交叉，请调整顶点"

    polygon = Polygon(coords)
    if polygon.area <= 0:
        return "盲道区域的面积为 0，请调整顶点"
    if not polygon.is_valid:
        return "盲道区域的多边形无效，请调整顶点"
    return None


def judge(box: Box, polygons: list[PolygonCoords], class_name: str) -> dict[str, object]:
    """按顺序判断一个检测框的占用状态，返回状态、原因、接地点和重叠比例。"""
    ground = ground_point(box)

    if not polygons:
        status = "undetermined"
        reason = "尚未标注盲道区域"
        ratio = 0.0
    else:
        ratio = overlap_ratio(box, polygons)
        if point_in_polygons(ground, polygons):
            status = "suspected"
            reason = "底边中心点位于盲道区域内"
        elif ratio >= REVIEW_OVERLAP_RATIO:
            status = "review"
            reason = f"检测框与盲道重叠 {_percent(ratio)}%，但接地点在盲道外"
        else:
            status = "clear"
            reason = f"接地点不在盲道内，重叠比例 {_percent(ratio)}%"

    if class_name == "person":
        reason = f"{reason}（行人多为临时经过）"

    return {
        "status": status,
        "reason": reason,
        "ground_point": [round(ground[0], 3), round(ground[1], 3)],
        "overlap_ratio": round(ratio, 4),
    }
