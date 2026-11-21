# AI 辅助生成：DeepSeek Harness / DeepSeek V4.1 Flash，2026-11-21，R1；修改：R1-fix1 2026-11-21
"""用共享用例验证前台后端都需遵守的占用判断规则。"""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from backend.app.occupancy import judge, polygon_problem

CASES_PATH = Path(__file__).resolve().parents[2] / "shared" / "occupancy_cases.json"
CASES = json.loads(CASES_PATH.read_text(encoding="utf-8"))


@pytest.mark.parametrize("case", CASES, ids=[case["name"] for case in CASES])
def test_occupancy_matches_shared_cases(case: dict) -> None:
    result = judge(case["box"], case["polygons"], case["class_name"])
    assert result["status"] == case["expected_status"]
    assert abs(result["overlap_ratio"] - case["expected_overlap_ratio"]) <= 0.001


def test_shared_cases_cover_required_scenarios() -> None:
    assert len(CASES) >= 14
    assert any(case["polygons"] == [] for case in CASES)
    assert any(case["class_name"] == "person" for case in CASES)
    assert any(len(case["polygons"]) > 1 for case in CASES)


def test_person_reason_has_extra_note() -> None:
    person_case = next(case for case in CASES if case["class_name"] == "person")
    result = judge(person_case["box"], person_case["polygons"], "person")
    assert "行人多为临时经过" in str(result["reason"])


def test_no_polygon_is_undetermined() -> None:
    result = judge([10, 10, 50, 50], [], "bicycle")
    assert result["status"] == "undetermined"
    assert result["reason"] == "尚未标注盲道区域"
    assert result["overlap_ratio"] == 0.0


def test_zero_area_bowtie_is_reported_as_crossing() -> None:
    problem = polygon_problem([[0, 0], [100, 100], [0, 100], [100, 0]])
    assert problem == "盲道区域的边线有交叉，请调整顶点"


def test_collinear_zero_area_polygon_is_reported_as_area_zero() -> None:
    problem = polygon_problem([[0, 0], [50, 0], [100, 0]])
    assert problem == "盲道区域的面积为 0，请调整顶点"
