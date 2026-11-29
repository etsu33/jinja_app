"""英語版（travel モード）の入力：興味の6択と、地域（都道府県）。

正本はドライブ「KAMI MUSUBI 海外市場向け推薦機能拡張 指示書 v1.1」。
このファイルはその写し。直すときはドライブを先に直し、ここへ手で反映する。

- 興味：4章② と「興味の対応表」タブ（2026-11-29 決定）。
  選んだ興味につなぐ特徴語を、相談文から拾った特徴語に足して、②相談への合い方の点数に使う。
  点数の式は変えない（travel_ranking.match_score：重なった語の数 ÷ 相談の語の数）。
- 地域：4章① と未決事項4（2026-11-29 決定）。
  単位は都道府県で、神社の住所の先頭で判定する。①出すかどうかの絞り込みに使い、点数にはしない。
  地域を送らない相談は絞り込まない。当てはまる神社が0件のときは他の県で埋めない。
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Dict, Iterable, List, Optional, Sequence, Tuple

from temples.domain.feature_words_en import FEATURE_WORDS

_VOCAB_ORDER: Tuple[str, ...] = tuple(w.id for w in FEATURE_WORDS)


@dataclass(frozen=True)
class TravelInterest:
    id: str
    label: str
    word_ids: Tuple[str, ...]


# 「興味の対応表」タブの写し（並び順も同じ）。初期MVPは1つだけ選ぶ。
TRAVEL_INTERESTS: Tuple[TravelInterest, ...] = (
    TravelInterest(
        "japanese_history",
        "Japanese History",
        ("ST_SHOGUN", "ST_SAMURAI", "ST_SCHOLAR", "ST_IMPERIAL", "ST_ANCIENT", "C_OLDEST"),
    ),
    TravelInterest(
        "mythology_legends",
        "Mythology & Legends",
        ("ST_MYTH", "ST_SPIRIT_LEGEND", "ST_ANIMAL", "ST_SYNCRETISM"),
    ),
    TravelInterest(
        "sacred_nature",
        "Sacred Nature",
        (
            "S_FOREST",
            "S_GIANT_TREE",
            "S_MOUNTAIN",
            "S_SEA",
            "S_TREE_AVENUE",
            "S_VIEW",
            "S_POND",
            "ST_MOUNTAIN_WORSHIP",
        ),
    ),
    TravelInterest(
        "architecture_treasures",
        "Architecture & Treasures",
        (
            "C_ORIGINAL_BUILDINGS",
            "C_CARVINGS",
            "C_VERMILION",
            "C_SHIMENAWA",
            "C_NATIONAL_TREASURE",
            "C_WORLD_HERITAGE",
            "C_HERITAGE",
            "C_TREASURE_HALL",
        ),
    ),
    TravelInterest(
        "goshuin_charms",
        "Goshuin & Charms",
        ("F_GOSHUIN", "F_CHARM"),
    ),
    TravelInterest(
        "rituals_performances",
        "Rituals & Performances",
        ("F_CEREMONY", "F_PERFORMANCE", "F_FESTIVAL"),
    ),
)

TRAVEL_INTEREST_BY_ID: Dict[str, TravelInterest] = {i.id: i for i in TRAVEL_INTERESTS}


def resolve_travel_interest(value: object) -> Optional[TravelInterest]:
    """送られた興味のIDを、対応表の興味に直す。知らない値は None。"""
    if not isinstance(value, str):
        return None
    return TRAVEL_INTEREST_BY_ID.get(value.strip().lower())


def merge_request_feature_ids(
    text_ids: Sequence[str],
    interest: Optional[TravelInterest],
) -> List[str]:
    """相談文から拾った特徴語と、選んだ興味の特徴語を合わせる（重複は1つ。語彙の並び順）。"""
    wanted = set(text_ids)
    if interest is not None:
        wanted.update(interest.word_ids)
    return [word_id for word_id in _VOCAB_ORDER if word_id in wanted]


@dataclass(frozen=True)
class TravelRegion:
    id: str
    label: str
    address_prefix: str


# 47都道府県。id は英語名の小文字（ハイフン・空白なし）。address_prefix は住所の先頭。
_PREFECTURES: Tuple[Tuple[str, str], ...] = (
    ("Hokkaido", "北海道"),
    ("Aomori", "青森県"),
    ("Iwate", "岩手県"),
    ("Miyagi", "宮城県"),
    ("Akita", "秋田県"),
    ("Yamagata", "山形県"),
    ("Fukushima", "福島県"),
    ("Ibaraki", "茨城県"),
    ("Tochigi", "栃木県"),
    ("Gunma", "群馬県"),
    ("Saitama", "埼玉県"),
    ("Chiba", "千葉県"),
    ("Tokyo", "東京都"),
    ("Kanagawa", "神奈川県"),
    ("Niigata", "新潟県"),
    ("Toyama", "富山県"),
    ("Ishikawa", "石川県"),
    ("Fukui", "福井県"),
    ("Yamanashi", "山梨県"),
    ("Nagano", "長野県"),
    ("Gifu", "岐阜県"),
    ("Shizuoka", "静岡県"),
    ("Aichi", "愛知県"),
    ("Mie", "三重県"),
    ("Shiga", "滋賀県"),
    ("Kyoto", "京都府"),
    ("Osaka", "大阪府"),
    ("Hyogo", "兵庫県"),
    ("Nara", "奈良県"),
    ("Wakayama", "和歌山県"),
    ("Tottori", "鳥取県"),
    ("Shimane", "島根県"),
    ("Okayama", "岡山県"),
    ("Hiroshima", "広島県"),
    ("Yamaguchi", "山口県"),
    ("Tokushima", "徳島県"),
    ("Kagawa", "香川県"),
    ("Ehime", "愛媛県"),
    ("Kochi", "高知県"),
    ("Fukuoka", "福岡県"),
    ("Saga", "佐賀県"),
    ("Nagasaki", "長崎県"),
    ("Kumamoto", "熊本県"),
    ("Oita", "大分県"),
    ("Miyazaki", "宮崎県"),
    ("Kagoshima", "鹿児島県"),
    ("Okinawa", "沖縄県"),
)

TRAVEL_REGIONS: Tuple[TravelRegion, ...] = tuple(
    TravelRegion(en.lower(), en, ja) for en, ja in _PREFECTURES
)

_REGION_LOOKUP: Dict[str, TravelRegion] = {}
for _region in TRAVEL_REGIONS:
    _REGION_LOOKUP[_region.id] = _region
    _REGION_LOOKUP[_region.address_prefix] = _region


def resolve_travel_region(value: object) -> Optional[TravelRegion]:
    """送られた地域を都道府県に直す。

    受け付ける形：英語名（大文字小文字は問わない。"Tokyo"・"tokyo"・"Tokyo Prefecture"）、
    日本語の正式名（"東京都"）。知らない値は None。
    """
    if not isinstance(value, str):
        return None
    raw = value.strip()
    if not raw:
        return None
    if raw in _REGION_LOOKUP:
        return _REGION_LOOKUP[raw]
    key = raw.lower()
    for suffix in (" prefecture", " metropolis", "-ken", "-fu", "-to"):
        if key.endswith(suffix):
            key = key[: -len(suffix)]
            break
    return _REGION_LOOKUP.get(key.replace(" ", "").replace("-", ""))


def filter_candidates_by_region(
    candidates: Iterable[dict],
    region: TravelRegion,
) -> List[dict]:
    """住所の先頭が選んだ都道府県の候補だけ残す。住所の無い候補は外す（地域を判定できないため）。"""
    out: List[dict] = []
    for candidate in candidates:
        if not isinstance(candidate, dict):
            continue
        address = str(candidate.get("address") or "").strip()
        if address.startswith(region.address_prefix):
            out.append(candidate)
    return out
