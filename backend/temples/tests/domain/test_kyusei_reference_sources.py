# -*- coding: utf-8 -*-
"""九星気学：原典参照テストと、現行の固定日境界の挙動維持テスト（Task 06 Phase 1A）。

承認：判断台帳 49行（P1A-D01〜D05・D07、2026-12-09 母艦承認）
      「KAMI MUSUBI — Phase 1A 母艦承認記録（2026-12-09）」
      https://docs.google.com/document/d/1Cq3xTZdkc8SNVGWvTlNkyK3vSiHExIDRPfYQvkYZaxA

原典（PDF頁は1始まり。印刷頁とは異なる）：
  S-KI-01 田中胎東編『氣學入門』1929、NDL PID 1101281、PDF 52頁
          SHA256 7c837d5e3dc9a2d3c694b0bff4800bbd501d7d806b3b83a8cb8f149c7f4cc67f
  S-KI-02 同 1937年第2版、NDL PID 1101041、PDF 53頁
          SHA256 5b383667838b08035b21048b380ed92f0aea21439d3d942d45f5bfa198b60a10
参照値：nine-star-ki-reference-tests.json（SHA256 e6a59fe9…ae741308445）の
        kind=year_center / month_center（evidence=DIRECT_TRANSCRIPTION）と
        kind=board_placement（evidence=DIRECT_TRANSCRIPTION_REPRESENTATIVE）の47件。
        Task 06-J2 で両版の原典を目視確認し、47件・代表27セルが一致。

期待値はすべて原典の転記値（リテラル）であり、本番コードから作っていない。
後半の固定日境界テストは「現行挙動の維持（legacy）」であり、天文上の節入りの正しさを示すものではない。
"""

from datetime import date, timedelta

import pytest

from temples.domain.kyusei import (
    _board_stars,
    _month_center_star,
    _solar_month_index,
    _star_num_from_year,
    honmei_star,
    monthly_lucky_directions,
    year_star,
)


# ---------------------------------------------------------------------------
# Y8：年盤の中宮（S-KI-01 PDF 26頁 / S-KI-02 PDF 27頁「四盤表 年盤」上元始、cell 1〜8）
# ---------------------------------------------------------------------------

YEAR_CENTER_CASES = [
    # (id, ki_year, 干支, expected, cell)
    ("Y01", 1864, "甲子", 1, 1),
    ("Y02", 1865, "乙丑", 9, 2),
    ("Y03", 1866, "丙寅", 8, 3),
    ("Y04", 1867, "丁卯", 7, 4),
    ("Y05", 1868, "戊辰", 6, 5),
    ("Y06", 1869, "己巳", 5, 6),
    ("Y07", 1870, "庚午", 4, 7),
    ("Y08", 1871, "辛未", 3, 8),
]


@pytest.mark.parametrize("case_id,ki_year,eto,expected,cell", YEAR_CENTER_CASES)
def test_year_center_matches_source(case_id, ki_year, eto, expected, cell):
    # 6月1日は固定日境界（2/4）から十分に離れており、気学年＝ki_year になる。
    mid_year = date(ki_year, 6, 1)
    assert _star_num_from_year(ki_year) == expected
    annual = year_star(today=mid_year)
    assert annual.ki_year == ki_year
    assert annual.num == expected
    honmei = honmei_star(mid_year.isoformat())
    assert honmei is not None
    assert honmei.num == expected


# ---------------------------------------------------------------------------
# M36：月盤の中宮
#   子卯午酉年：S-KI-01 PDF 38頁 / S-KI-02 PDF 39頁
#   丑辰未戌年：S-KI-01 PDF 39頁 / S-KI-02 PDF 40頁
#   寅巳申亥年：S-KI-01 PDF 40頁 / S-KI-02 PDF 41頁
#   solar_month 1＝正月節（立春）… 12＝十二月節（小寒）
# ---------------------------------------------------------------------------

MONTH_CENTER_SOURCE = {
    "子卯午酉": [8, 7, 6, 5, 4, 3, 2, 1, 9, 8, 7, 6],
    "丑辰未戌": [5, 4, 3, 2, 1, 9, 8, 7, 6, 5, 4, 3],
    "寅巳申亥": [2, 1, 9, 8, 7, 6, 5, 4, 3, 2, 1, 9],
}

# 十二支の順番（子=0）。年支の定義表であり、計算式ではない。
BRANCH_INDEX = {
    "子": 0, "丑": 1, "寅": 2, "卯": 3, "辰": 4, "巳": 5,
    "午": 6, "未": 7, "申": 8, "酉": 9, "戌": 10, "亥": 11,
}

MONTH_CENTER_CASES = [
    (group, solar_month, expected)
    for group, values in MONTH_CENTER_SOURCE.items()
    for solar_month, expected in enumerate(values, start=1)
]


def test_month_center_case_count_is_36():
    assert len(MONTH_CENTER_CASES) == 36


@pytest.mark.parametrize("group,solar_month,expected", MONTH_CENTER_CASES)
def test_month_center_matches_source_for_every_branch_in_group(group, solar_month, expected):
    # _month_center_star の month_index は寅月（正月節）=0。
    month_index = solar_month - 1
    for branch_char in group:
        assert _month_center_star(BRANCH_INDEX[branch_char], month_index) == expected


# ---------------------------------------------------------------------------
# P3：代表3盤（S-KI-01 PDF 26頁 / S-KI-02 PDF 27頁）
#   原典は南が上（巽=左上・坤=右上・艮=左下・乾=右下）。
#   ここでは北を上にした並び NW,N,NE,W,C,E,SW,S,SE に変換済み。
# ---------------------------------------------------------------------------

BOARD_ORDER = ["北西", "北", "北東", "西", None, "東", "南西", "南", "南東"]  # None＝中宮

BOARD_CASES = [
    # (id, center, source year, expected 9 cells north-up)
    ("P01", 1, 1864, [2, 6, 4, 3, 1, 8, 7, 5, 9]),
    ("P09", 9, 1865, [1, 5, 3, 2, 9, 7, 6, 4, 8]),
    ("P05", 5, 1869, [6, 1, 8, 7, 5, 3, 2, 9, 4]),
]


@pytest.mark.parametrize("case_id,center,source_year,expected", BOARD_CASES)
def test_board_outer_cells_match_source(case_id, center, source_year, expected):
    # 中宮セルは入力として与える値であり、_board_stars の出力ではない（参照値どうしの整合として確認）。
    assert expected[BOARD_ORDER.index(None)] == center

    stars = _board_stars(center)
    assert len(stars) == 8
    for label, expected_star in zip(BOARD_ORDER, expected, strict=True):
        if label is None:
            continue
        assert stars[label] == expected_star, (case_id, label)


def test_board_stars_preserves_direction_iteration_order():
    assert list(_board_stars(1).keys()) == ["北", "北東", "東", "南東", "南", "南西", "西", "北西"]


# ---------------------------------------------------------------------------
# Legacy：現行の固定日境界（2/4・節入り固定日表）の挙動維持。天文上の正しさは主張しない。
# ---------------------------------------------------------------------------

BIRTHDATE = "1984-05-15"

# (月, 日, その日の solarMonthIndex)。前日は1つ前の値。寅月（2/4）＝1 … 丑月（1/6）＝12。
LEGACY_SOLAR_MONTH_TRANSITIONS = [
    (2, 4, 1),
    (3, 6, 2),
    (4, 5, 3),
    (5, 6, 4),
    (6, 6, 5),
    (7, 7, 6),
    (8, 8, 7),
    (9, 8, 8),
    (10, 8, 9),
    (11, 7, 10),
    (12, 7, 11),
    (1, 6, 12),
]


def _solar_month_index_output(d: date) -> int:
    result = monthly_lucky_directions(BIRTHDATE, d.isoformat())
    assert result is not None
    return result["solarMonthIndex"]


@pytest.mark.parametrize("month,day,expected_index", LEGACY_SOLAR_MONTH_TRANSITIONS)
def test_legacy_all_twelve_solar_month_transitions(month, day, expected_index):
    year = 2027 if month == 1 else 2026
    boundary = date(year, month, day)
    previous_index = 12 if expected_index == 1 else expected_index - 1
    assert _solar_month_index_output(boundary - timedelta(days=1)) == previous_index
    assert _solar_month_index_output(boundary) == expected_index


def test_legacy_february_3_to_4_year_transition():
    before = year_star(today=date(2026, 2, 3))
    after = year_star(today=date(2026, 2, 4))
    assert (before.ki_year, before.num) == (2025, 2)
    assert (after.ki_year, after.num) == (2026, 1)


def test_legacy_january_5_to_6_transition_stays_in_previous_ki_year():
    jan5 = monthly_lucky_directions(BIRTHDATE, "2027-01-05")
    jan6 = monthly_lucky_directions(BIRTHDATE, "2027-01-06")
    assert (jan5["targetYear"], jan5["solarMonthIndex"]) == (2026, 11)
    assert (jan6["targetYear"], jan6["solarMonthIndex"]) == (2026, 12)


def test_legacy_january_1_through_february_3_belongs_to_previous_ki_year():
    d = date(2027, 1, 1)
    while d <= date(2027, 2, 3):
        assert year_star(today=d).ki_year == 2026, d
        d += timedelta(days=1)
    assert year_star(today=date(2027, 2, 4)).ki_year == 2027


def test_legacy_december_31_to_january_1_continuity():
    dec31 = monthly_lucky_directions(BIRTHDATE, "2026-12-31")
    jan1 = monthly_lucky_directions(BIRTHDATE, "2027-01-01")
    assert (dec31["targetYear"], dec31["solarMonthIndex"]) == (2026, 11)
    assert (jan1["targetYear"], jan1["solarMonthIndex"]) == (2026, 11)
    assert _solar_month_index(date(2026, 12, 31)) == _solar_month_index(date(2027, 1, 1)) == 10


def test_legacy_birthdate_boundary_on_february_4():
    before = honmei_star("1984-02-03")
    after = honmei_star("1984-02-04")
    assert (before.ki_year, before.num) == (1983, 8)
    assert (after.ki_year, after.num) == (1984, 7)
