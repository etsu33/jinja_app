from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any


@dataclass(frozen=True)
class RecommendationReasonV4:
    reason_text: str
    fact: dict[str, Any] = field(default_factory=dict)
    interpretation: dict[str, Any] = field(default_factory=dict)
    action: dict[str, Any] = field(default_factory=dict)
    used_fact: dict[str, Any] = field(default_factory=dict)
    used_interpretation: dict[str, Any] = field(default_factory=dict)
    used_action: dict[str, Any] = field(default_factory=dict)
    quality: dict[str, Any] = field(default_factory=dict)
    source: dict[str, Any] = field(default_factory=dict)

    def as_dict(self) -> dict[str, Any]:
        return {
            "reason_text": self.reason_text,
            "fact": self.fact,
            "interpretation": self.interpretation,
            "action": self.action,
            "used_fact": self.used_fact,
            "used_interpretation": self.used_interpretation,
            "used_action": self.used_action,
            "quality": self.quality,
            "source": self.source,
        }


def _as_dict(value: Any) -> dict[str, Any]:
    return value if isinstance(value, dict) else {}


def _as_list(value: Any) -> list[Any]:
    return value if isinstance(value, list) else []


def _first_string(*values: Any) -> str | None:
    for value in values:
        if isinstance(value, str) and value.strip():
            return value.strip()
        if isinstance(value, list):
            for item in value:
                if isinstance(item, str) and item.strip():
                    return item.strip()
        if isinstance(value, tuple):
            for item in value:
                if isinstance(item, str) and item.strip():
                    return item.strip()
    return None


NEED_COPY: dict[str, str] = {
    "mental": "気持ちを落ち着け、今の状態を整理したい",
    "rest": "疲れを整え、静かに回復したい",
    "career": "仕事や働き方を見直したい",
    "money": "生活や収入の土台を整えたい",
    "love": "人との縁や関係性を見直したい",
    "study": "学びや積み重ねを続けたい",
    "courage": "次に進むための一歩を決めたい",
}

DECISION_COPY: dict[str, str] = {
    "career_decision": "仕事や働き方について判断したい",
    "relationship_decision": "人との関係について見直したい",
    "money_decision": "お金や生活の判断を整えたい",
    "rest_or_action": "休むか動くかを見極めたい",
}

CONSTRAINT_COPY: dict[str, str] = {
    "time": "時間の余裕が少ない",
    "money": "お金や収入への不安がある",
    "energy": "体力や気力が落ちている",
    "relationship": "人間関係の制約がある",
}

OUTCOME_COPY: dict[str, str] = {
    "decide": "判断材料を持ち帰りたい",
    "calm": "気持ちを落ち着けたい",
    "move_forward": "小さく前に進みたい",
    "clarify": "考えを整理したい",
}

CONSULTATION_AXIS_COPY: dict[str, str] = {
    "career_decision": "仕事や働き方の判断",
    "relationship_review": "人との関係の見直し",
    "money_foundation": "生活や収入の土台",
    "rest_or_action": "休むか動くかの見極め",
    "mental_reset": "気持ちの切り替え",
    "study_growth": "学びや成長の積み重ね",
    "love_relationship": "人との縁や関係性",
}

ACTION_INTENT_COPY: dict[str, str] = {
    "visit": "実際に足を運んで確認したい",
    "reflect": "問いを一つに絞って整理したい",
    "save": "今回の相談を残して振り返りたい",
}

VISIT_STYLE_COPY: dict[str, str] = {
    "quiet": "静かに参拝しやすい",
    "nature": "自然を感じながら過ごしやすい",
    "classic": "昔ながらの神社らしさを感じやすい",
    "less_crowded": "人の多さを避けて落ち着きやすい",
    "business": "仕事や日々の判断を意識しやすい",
    "reset": "気持ちを切り替えやすい",
}


def _copy_visit_style_tags(tags: list[Any]) -> list[str]:
    copies: list[str] = []
    for tag in tags:
        if not isinstance(tag, str):
            continue
        copied = VISIT_STYLE_COPY.get(tag.strip())
        if copied:
            copies.append(copied)
    return copies


def _copy_for_key(mapping: dict[str, str], key: str | None) -> str | None:
    if not key:
        return None
    return mapping.get(key, key)


# PR-B follow-up: 複数Deity（または複数Fact）のconfidenceが一致しない場合に使う
# Recommendation Reason内部専用のsentinel値。
# temples.models.KNOWLEDGE_CONFIDENCE_CHOICES（low/medium/high）には存在しない
# 値であり、Model/Migration/Public APIへは一切露出しない
# （candidate_profile["deity_confidence"]等、内部dictの中だけを流れる）。
#
# "confidenceが1つも設定されていない(空文字のみ)"状態と、
# "confidenceが複数Deity間で一致しない(空文字を含む混在も含む)"状態を、
# 同じNoneへ丸めてしまうと、後者が誤って"legacy-compatible assertive"
# （現行互換の通常表現）として扱われてしまう。両者は明確に別状態として扱う。
CONFIDENCE_MIXED = "__mixed__"

# PR-B: Knowledge Fact confidence(high/medium/low/CONFIDENCE_MIXED)から
# Recommendation Reasonの表現強度への変換。
# Evidence Gate(temples.services.evidence_gate)のusable判定には一切影響しない、
# Reason生成内部だけで完結する変換であることに注意。
_CONFIDENCE_TO_REASON_STRENGTH: dict[str, str] = {
    "high": "assertive",
    "medium": "weakened",
    "low": "suppressed",
    # mixedはどの単一confidenceにも安全に倒せないため、lowと同様suppressed
    # （Knowledge Deity/HistoryをReasonの生成材料として使わない）として扱う。
    CONFIDENCE_MIXED: "suppressed",
}


def _reason_strength_from_confidence(confidence: Any) -> str:
    """confidence(""/None/CONFIDENCE_MIXED/未知の値を含む)をreason_strengthへ変換する。

    空文字・None・未知の値は全て"assertive"(現行互換の通常表現)とする。
    これはconfidence未設定を"high"の意味へ格上げするものではなく、単に
    PR-A以前からの既存Reason文体を変更しないための後方互換上の選択。
    CONFIDENCE_MIXEDは明示的に"suppressed"へ変換される。
    """
    if isinstance(confidence, str) and confidence in _CONFIDENCE_TO_REASON_STRENGTH:
        return _CONFIDENCE_TO_REASON_STRENGTH[confidence]
    return "assertive"


# TRADITION_ALWAYS_HEDGED契約（docs/core/recommendation-reason-contract.md）:
# confidenceはSourceへの信頼度であり、history_type（記述がその出来事を確定した
# 史実として書いているか、伝承として書いているか）とは責務が別の軸である。
# confidence=highは「Sourceは信頼できる」ことしか意味せず、「記述内容が史実として
# 確定している」ことは意味しない。history_type="tradition"のFactは、Source信頼度に
# 関わらず断定表現(assertive)を出してはならない。
_TRADITION_HISTORY_TYPE = "tradition"


def _apply_tradition_hedge_floor(reason_strength: str, history_type: Any) -> str:
    """history_type="tradition"のFactについて、reason_strengthの下限をweakenedに引き上げる。

    confidence由来で既にsuppressedと判定されているFactはそのまま
    suppressed（最も安全側）を維持し、ここでは書き戻さない。assertiveのみを
    weakenedへ引き下げる。content本文が手動でhedge表現を含んでいるかには依存しない
    （_build_fact_text()のテンプレート選択自体を強制する設計）。
    """
    if history_type == _TRADITION_HISTORY_TYPE and reason_strength == "assertive":
        return "weakened"
    return reason_strength


# weakened分岐のhistory本文が、既に伝承・伝聞としてhedge済みの語尾で終わっているか。
# 表現強度（weakened）の判定には使わない。判定の正本はhistory_type +
# _apply_tradition_hedge_floor()であり、ここはweakened分岐内で同義hedgeの
# 重複（「〜と伝えられていると伝えられています。」）を避けるための表示専用判定。
_HEDGED_HISTORY_TAILS = (
    "と伝えられている",
    "と伝えられています",
    "が伝えられている",
    "とされている",
    "とされています",
    "とされる",
    "と伝わる",
    "という伝承がある",
)
_TRAILING_PUNCTUATION = "。、．.，,！!？? 　"


def _history_already_hedged(history_text: str) -> bool:
    return history_text.rstrip(_TRAILING_PUNCTUATION).endswith(_HEDGED_HISTORY_TAILS)


def _hedge_history_text(history_text: str) -> str:
    """weakenedのhistory本文を、伝聞の文にして返す。

    本文自身が既にhedge済みの語尾なら尊重し、同義のhedgeを重ねない。
    """
    if _history_already_hedged(history_text):
        return f"{history_text.rstrip(_TRAILING_PUNCTUATION)}。"
    return f"{history_text.rstrip('。')}と伝えられています。"


def build_history_note(candidate_profile: dict[str, Any] | None) -> dict[str, str] | None:
    """由緒1件を、補助情報として表示するための {history_type, text} にする。

    推薦理由（fact / reason_text / quality）とは別の表示専用の値で、順位・点数には
    使わない。表現強度はRecommendation Reasonと同じ規則（confidence +
    TRADITION_ALWAYS_HEDGED）で決める。

    history_typeが無い由緒（legacyのdescriptionからのfallback）はEvidence Gateを
    通っていないため、Noneを返す。confidenceがlow（suppressed）の場合もNone。
    """
    candidate = _as_dict(candidate_profile)
    history_type = _first_string(candidate.get("shrine_history_type"))
    history_text = _first_string(candidate.get("shrine_history"))
    if not history_type or not history_text:
        return None

    strength = _apply_tradition_hedge_floor(
        _reason_strength_from_confidence(candidate.get("shrine_history_confidence")),
        history_type,
    )
    if strength == "suppressed":
        return None

    text = _hedge_history_text(history_text) if strength == "weakened" else history_text
    return {"history_type": history_type, "text": text}


def _build_fact(
    candidate_profile: dict[str, Any], meaning_translation: dict[str, Any]
) -> tuple[dict[str, Any], dict[str, str]]:
    """Build the Fact layer from shrine-side information only.

    Fact must not interpret the user's state or suggest the next action.

    Returns a tuple of (fact, reason_strength). `fact`のkey構成はPR-B以前と
    完全に同一（reason_strengthをfact dictへは混ぜない）。reason_strengthは
    `_build_fact_text()`がテンプレート選択にのみ使う内部専用の値であり、
    RecommendationReasonV4の公開dictへは含めない。
    """
    # culture_translation is Derived Meaning (Explanation-only), not a raw
    # shrine fact.  It remains available to Interpretation/Action below.
    history_theme = _first_string(candidate_profile.get("history_theme"))
    deity = _first_string(candidate_profile.get("deity"), candidate_profile.get("main_deity"), candidate_profile.get("enshrined_deity"))
    shrine_history = _first_string(candidate_profile.get("history"), candidate_profile.get("shrine_history"), candidate_profile.get("origin"))
    place_context = _first_string(candidate_profile.get("place_context"), candidate_profile.get("area_context"), candidate_profile.get("location_context"))
    goriyaku = _first_string(candidate_profile.get("goriyaku"), candidate_profile.get("goriyaku_tags"))
    visit_style_tags = _as_list(candidate_profile.get("visit_style_tags"))
    name = _first_string(candidate_profile.get("name"))

    deity_reason_strength = _reason_strength_from_confidence(candidate_profile.get("deity_confidence"))
    shrine_history_reason_strength = _reason_strength_from_confidence(candidate_profile.get("shrine_history_confidence"))
    shrine_history_reason_strength = _apply_tradition_hedge_floor(
        shrine_history_reason_strength, candidate_profile.get("shrine_history_type")
    )

    # confidence=low(suppressed)のKnowledge Factは、Recommendation Reason
    # （fact/evidence/used_fact/quality監査を含む）へ一切使用しない。
    # EvidenceDecision.usable自体は変えない。DB・Knowledge selector・Detail APIには
    # 影響しない（Reason生成内部だけのsuppression）。
    if deity_reason_strength == "suppressed":
        deity = None
    if shrine_history_reason_strength == "suppressed":
        shrine_history = None

    # label は互換目的の補助フィールド（既存テスト・evidence表示のみで参照）。
    # _build_reason_text の主判定には使用しない。place_context(住所)を含む算出方法は
    # 従来のまま維持し、reason_text生成側でplace_contextを除外することで
    # 「住所が神社の特徴として表示される」不具合のみを止める。
    label = _first_string(deity, shrine_history, place_context, history_theme, goriyaku, name, "候補神社") or "候補神社"
    evidence: list[str] = []

    if deity:
        evidence.append(f"deity:{deity}")
    if shrine_history:
        evidence.append(f"shrine_history:{shrine_history}")
    if place_context:
        evidence.append(f"place_context:{place_context}")
    if history_theme:
        evidence.append(f"history_theme:{history_theme}")
    if goriyaku:
        evidence.append(f"goriyaku:{goriyaku}")
    if visit_style_tags:
        evidence.append(f"visit_style_tags:{','.join(str(tag) for tag in visit_style_tags)}")
    if name:
        evidence.append(f"name:{name}")

    fact = {
        "label": label,
        "name": name,
        "deity": deity,
        "shrine_history": shrine_history,
        "place_context": place_context,
        "history_theme": history_theme,
        "goriyaku": goriyaku,
        "visit_style_tags": visit_style_tags,
        "evidence": evidence,
    }
    reason_strength = {
        "deity": deity_reason_strength,
        "shrine_history": shrine_history_reason_strength,
    }
    return fact, reason_strength


def _build_used_fact(fact: dict[str, Any]) -> dict[str, Any]:
    """Return shrine-side values actually available for the recommendation reason."""
    return {
        "deity": fact.get("deity"),
        "shrine_history": fact.get("shrine_history"),
        "place_context": fact.get("place_context"),
        "goriyaku": fact.get("goriyaku"),
        "history_theme": fact.get("history_theme"),
        "evidence": fact.get("evidence") or [],
    }


def _build_interpretation(
    interpretation_profile: dict[str, Any],
    meaning_translation: dict[str, Any],
) -> dict[str, Any]:
    """Build the Interpretation layer from the consultation profile only.

    Interpretation may use history_theme as a meaning label, but must not write shrine facts or action steps.
    """
    state_profile = _as_dict(interpretation_profile.get("state_profile"))
    emotion_profile = _as_dict(interpretation_profile.get("emotion_profile"))
    need_profile = _as_dict(interpretation_profile.get("need_profile"))
    decision_context = _as_dict(interpretation_profile.get("decision_context"))
    constraint_profile = _as_dict(interpretation_profile.get("constraint_profile"))
    outcome_hint = _as_dict(interpretation_profile.get("outcome_hint"))

    consultation_axis = _first_string(
        interpretation_profile.get("consultation_axis"),
        interpretation_profile.get("axis"),
        need_profile.get("consultation_axis"),
    )
    consultation_axis_copy = _copy_for_key(CONSULTATION_AXIS_COPY, consultation_axis)

    theme = _first_string(
        consultation_axis,
        meaning_translation.get("history_theme"),
        need_profile.get("primary_need_tag"),
        decision_context.get("primary_decision"),
        constraint_profile.get("primary_constraint"),
        outcome_hint.get("primary_outcome"),
    ) or "相談文脈"

    shrine_context_need = _first_string(meaning_translation.get("shrine_context_need"))
    primary_need = _copy_for_key(
        NEED_COPY,
        _first_string(need_profile.get("primary_need_tag"), need_profile.get("need_tags")),
    )
    primary_state = _first_string(state_profile.get("primary_state"))
    emotion_intensity = _first_string(emotion_profile.get("intensity"))
    state_copy = {
        "uncertain": "判断に迷う様子",
        "tired": "無理なく休みたい様子",
        "anxious": "不安や心配",
        "stuck": "停滞を見直したい様子",
        "ready_to_change": "流れを切り替えたい様子",
    }.get(primary_state)

    parts: list[str] = []
    if consultation_axis_copy:
        parts.append(f"{consultation_axis_copy}を中心にした相談として受け取れます")
    if shrine_context_need:
        parts.append(shrine_context_need)
    if state_copy:
        if primary_need and not shrine_context_need and not consultation_axis_copy:
            parts.append(f"{primary_need}相談として受け取れます")
        # 利用者の状態を言い切らず、「相談の言葉から読み取ったこと」として伝える。
        state_degree = "強く感じられます" if emotion_intensity == "high" else "感じられます"
        parts.append(f"相談の言葉からは、{state_copy}が{state_degree}")
    else:
        primary_decision = _copy_for_key(
            DECISION_COPY,
            _first_string(decision_context.get("primary_decision"), decision_context.get("decision_candidates")),
        )
        if primary_need and not consultation_axis_copy:
            parts.append(f"{primary_need}相談として受け取れます")
        elif primary_decision and not consultation_axis_copy:
            parts.append(f"{primary_decision}相談として受け取れます")

    text = "。".join(parts) + "。" if parts else "相談内容から、今扱いたいテーマを読み取っています。"

    return {
        "theme": theme,
        "text": text,
    }


def _build_used_interpretation(
    interpretation_profile: dict[str, Any],
    meaning_translation: dict[str, Any],
    interpretation: dict[str, Any],
    fact: dict[str, Any],
) -> dict[str, Any]:
    """Return consultation-side values used to explain the recommendation."""
    state_profile = _as_dict(interpretation_profile.get("state_profile"))
    need_profile = _as_dict(interpretation_profile.get("need_profile"))
    consultation_axis = _first_string(
        interpretation_profile.get("consultation_axis"),
        interpretation_profile.get("axis"),
        need_profile.get("consultation_axis"),
    )
    historical_interpretation = None
    shrine_history = _first_string(fact.get("shrine_history"))
    if shrine_history:
        historical_interpretation = f"{shrine_history}を、今回の相談を受け取る補助材料として参照しています。"

    return {
        "consultation_axis": consultation_axis,
        "need_profile": {
            "primary_need_tag": _first_string(need_profile.get("primary_need_tag"), need_profile.get("need_tags")),
            "need_tags": _as_list(need_profile.get("need_tags")),
        },
        "state_profile": {
            "primary_state": _first_string(state_profile.get("primary_state")),
            "secondary_states": _as_list(state_profile.get("secondary_states")),
        },
        "historical_interpretation": historical_interpretation,
        "theme": interpretation.get("theme"),
    }


USER_SELECTED_TAG_FALLBACK_LABEL_PREFIX = "goriyaku_tag:"


def _user_selected_tag_note(authority: dict[str, Any]) -> str:
    """Describe a user-selected condition without claiming a consultation match."""
    primary_fact = _as_dict(authority.get("primary_reason_fact"))
    label = _first_string(primary_fact.get("label"))
    # タグ名が引けなかったときは "goriyaku_tag:<id>" が入るため、条件名なしの文にする。
    if label and not label.startswith(USER_SELECTED_TAG_FALLBACK_LABEL_PREFIX):
        condition = f"選んだ条件「{label}」"
    else:
        condition = "選んだ条件"
    return f"{condition}にゆかりのある神社です。今の相談内容との結びつきは、詳細ページで確かめられます。"


def _align_interpretation_with_authority(
    interpretation: dict[str, Any],
    authority_context: dict[str, Any] | None,
) -> dict[str, Any]:
    """Keep consultation understanding without inventing ranking authority."""
    authority = _as_dict(authority_context)
    primary_source = _first_string(authority.get("primary_reason_source"))
    text = _first_string(interpretation.get("text")) or "相談内容から、今扱いたいテーマを読み取っています。"

    if primary_source == "user_selected_tag":
        # 条件だけを根拠に「相談に最適」と読める言い方はしない
        # (docs/product/recommendation-signal-authority.md)。
        text = f"{text.rstrip('。')}。{_user_selected_tag_note(authority)}"
    elif primary_source in {"element", "visit_style", "fallback"}:
        text = (
            f"{text.rstrip('。')}。"
            "今回は明確な意味的一致が確認できないため、条件に近い候補として整理しています。"
        )

    return {**interpretation, "text": text}


def _build_action(interpretation_profile: dict[str, Any], meaning_translation: dict[str, Any]) -> dict[str, Any]:
    """Build the Action layer as one concrete next step.

    Action must not explain history_theme or repeat the consultation interpretation.
    """
    action_intent = _as_dict(interpretation_profile.get("action_intent"))
    outcome_hint = _as_dict(interpretation_profile.get("outcome_hint"))

    action_context = _first_string(meaning_translation.get("action_context"))
    reflection_question_seed = _first_string(meaning_translation.get("reflection_question_seed"))
    intent = _first_string(action_intent.get("intent"), action_intent.get("candidates"))
    outcome = _first_string(outcome_hint.get("primary_outcome"), outcome_hint.get("outcome_candidates"))

    if reflection_question_seed:
        text = f"参拝後は「{reflection_question_seed}」を一つだけ振り返ると、次の行動に残しやすくなります。"
        source = "meaning_translation.reflection_question_seed"
    elif action_context:
        text = f"参拝前に、{action_context}ことを一つだけ決めておくと、行動につなげやすくなります。"
        source = "meaning_translation.action_context"
    elif intent:
        intent_copy = _copy_for_key(ACTION_INTENT_COPY, intent) or "次に取りたい行動"
        text = f"次に取る行動として、{intent_copy}ことを小さく確認します。"
        source = "interpretation_profile.action_intent"
    elif outcome:
        outcome_copy = _copy_for_key(OUTCOME_COPY, outcome) or outcome
        text = f"望む着地点として、{outcome_copy}方向に向けた小さな確認を行います。"
        source = "interpretation_profile.outcome_hint"
    else:
        text = "参拝前に、次に確認したいことを一つだけ決めておきます。"
        source = "fallback"

    return {
        "text": text,
        "source": source,
    }



def _build_used_action(interpretation_profile: dict[str, Any], meaning_translation: dict[str, Any], action: dict[str, Any]) -> dict[str, Any]:
    """Return action-side values used to build the next-step suggestion."""
    action_intent = _as_dict(interpretation_profile.get("action_intent"))
    return {
        "action_context": _first_string(meaning_translation.get("action_context")),
        "reflection_question_seed": _first_string(meaning_translation.get("reflection_question_seed")),
        "action_intent": _first_string(action_intent.get("intent"), action_intent.get("candidates")),
        "source": action.get("source") or "fallback",
    }


def _rate(count: int, total: int) -> float:
    if total <= 0:
        return 0.0
    return round(count / total, 4)


# 品質指標(shrine_data_rate / evidence_rate / is_ai_inference_only)がFact根拠として
# 数えるキー集合。神社固有の由緒・祭神・意味的根拠のみを対象とする。
#
# place_context(住所)とname(神社名)は意図的に含めない。
# - place_contextの実体は生の郵便住所であり、神社固有の由緒・祭神・意味的根拠ではない
#   (PR1で推薦理由本文のFact候補からも除外済み)。
# - nameは常に存在しうる識別子であり、Fact根拠の有無を判定する材料にならない。
# visit_style_tagsも今回は品質指標へ含めない。参拝体験の補助属性であり、
# 神社固有の由緒・祭神・意味的根拠とは性質が異なるため。
QUALITY_FACT_KEYS: tuple[str, ...] = ("deity", "shrine_history", "goriyaku", "history_theme")


def _is_present_fact_value(value: Any) -> bool:
    """Return True only for a non-empty string. Guards against None/int/list/dict noise."""
    return isinstance(value, str) and bool(value.strip())


def _evidence_key(entry: Any) -> str | None:
    if not isinstance(entry, str) or ":" not in entry:
        return None
    key, _, _ = entry.partition(":")
    return key


def build_recommendation_reason_quality_audit(reason: dict[str, Any]) -> dict[str, Any]:
    """Calculate lightweight quality metrics for Recommendation Reason v4.

    This audit is deterministic and only evaluates the generated payload.
    It does not change recommendation ranking or copy generation.

    shrine_data_rate / evidence_rate / is_ai_inference_only are all derived from the
    same QUALITY_FACT_KEYS set so a shrine name or a raw address is never counted as
    shrine-specific Fact grounding.
    """
    used_fact = _as_dict(reason.get("used_fact"))
    used_interpretation = _as_dict(reason.get("used_interpretation"))
    used_action = _as_dict(reason.get("used_action"))

    consultation_keys = ["consultation_axis", "need_profile", "state_profile", "historical_interpretation"]
    action_keys = ["action_context", "reflection_question_seed", "action_intent"]

    shrine_data_count = sum(
        1 for key in QUALITY_FACT_KEYS if _is_present_fact_value(used_fact.get(key))
    )

    evidence_keys_present = {
        _evidence_key(entry) for entry in _as_list(used_fact.get("evidence"))
    }
    evidence_count = sum(1 for key in QUALITY_FACT_KEYS if key in evidence_keys_present)

    consultation_count = 0
    for key in consultation_keys:
        value = used_interpretation.get(key)
        if isinstance(value, dict):
            if any(v for v in value.values()):
                consultation_count += 1
        elif value:
            consultation_count += 1
    action_count = sum(1 for key in action_keys if used_action.get(key))

    source = _first_string(used_action.get("source")) or "fallback"
    is_fallback = source == "fallback"
    is_ai_inference_only = shrine_data_count == 0

    return {
        "shrine_data_rate": _rate(shrine_data_count, len(QUALITY_FACT_KEYS)),
        "consultation_reflection_rate": _rate(consultation_count, len(consultation_keys)),
        "fallback_reason_rate": 1.0 if is_fallback else 0.0,
        "evidence_rate": _rate(evidence_count, len(QUALITY_FACT_KEYS)),
        "action_grounding_rate": _rate(action_count, len(action_keys)),
        "is_ai_inference_only": is_ai_inference_only,
        "fallback_source": source if is_fallback else None,
    }


def _build_fact_text(fact: dict[str, Any], reason_strength: dict[str, str] | None = None) -> str:
    """Compose the Fact sentence by branching on Fact type.

    Each Fact type (deity / shrine_history / goriyaku / history_theme) has its own
    sentence form instead of being flattened into a single "label" template.
    place_context (raw address) is never used as the sentence subject: an address is
    not a shrine-specific feature, and stating "shrine X has the feature of <address>"
    reads as broken Japanese and misrepresents empty Fact data as grounded content.

    `reason_strength`（PR-B）はKnowledge Fact confidenceから変換された表現強度
    （"assertive"/"weakened"/"suppressed"）。fact["deity"]/fact["shrine_history"]は
    suppressed時点で既にNoneになっている（`_build_fact()`側で処理済み）ため、ここでは
    "weakened"時のみ文体を変える。値そのものは一切加工しない。
    """
    strength = reason_strength or {}
    fact_name = _first_string(fact.get("name"))
    fact_deity = _first_string(fact.get("deity"))
    fact_shrine_history = _first_string(fact.get("shrine_history"))
    fact_goriyaku = _first_string(fact.get("goriyaku"))
    fact_history_theme = _first_string(fact.get("history_theme"))
    visit_style_copies = _copy_visit_style_tags(_as_list(fact.get("visit_style_tags")))

    subject = fact_name or "この神社"
    fact_details: list[str] = []

    if fact_deity:
        if strength.get("deity") == "weakened":
            fact_text = f"{subject}では、{fact_deity}が祀られているとされています。"
        else:
            fact_text = f"{subject}では、{fact_deity}が祀られています。"
        if fact_goriyaku:
            fact_details.append(f"{fact_goriyaku}の要素")
    elif fact_shrine_history:
        history_text = fact_shrine_history.rstrip("。")
        if strength.get("shrine_history") == "weakened":
            fact_text = f"{subject}には、{_hedge_history_text(history_text)}"
        else:
            fact_text = f"{subject}には、{history_text}という背景があります。"
        if fact_goriyaku:
            fact_details.append(f"{fact_goriyaku}の要素")
    elif fact_goriyaku:
        fact_text = f"{subject}には、{fact_goriyaku}に関する情報があります。"
    elif fact_history_theme:
        fact_text = f"{subject}は、{fact_history_theme}という文脈で整理されています。"
    else:
        # deity / shrine_history / goriyaku / history_theme が一つもない場合。
        # （confidence=lowによりsuppressされた場合を含む。）
        # place_context(住所)や神社名だけでは神社固有Factがあるとは表現しない。
        fact_text = "神社固有情報が十分でないため、確認できる情報をもとに候補として整理しています。"

    if visit_style_copies:
        fact_details.extend(visit_style_copies[:2])

    if fact_details:
        detail_text = "、".join(fact_details)
        fact_text = f"{fact_text.rstrip('。')}。{detail_text}も確認材料になります。"

    return fact_text


def _build_reason_text(
    fact: dict[str, Any],
    interpretation: dict[str, Any],
    action: dict[str, Any],
    reason_strength: dict[str, str] | None = None,
    authority_context: dict[str, Any] | None = None,
) -> str:
    """Compose reason_text as Fact -> Interpretation -> Action.

    Keep each sentence responsible for one layer only.
    """
    authority = _as_dict(authority_context)
    primary_source = _first_string(authority.get("primary_reason_source"))
    primary_fact = _as_dict(authority.get("primary_reason_fact"))
    semantic_authority = primary_source in {
        "history_theme",
        "need_tag",
        "text_hint",
        "goriyaku_tag",
    }

    fact_text = _build_fact_text(fact, reason_strength)
    has_shrine_fact = any(
        _is_present_fact_value(fact.get(key)) for key in QUALITY_FACT_KEYS
    )
    if semantic_authority and not has_shrine_fact:
        primary_label = _first_string(primary_fact.get("label"))
        if primary_label:
            label_copy = _copy_for_key(NEED_COPY, primary_label) or primary_label
            subject = _first_string(fact.get("name")) or "この神社"
            fact_text = f"{subject}には、{label_copy}ことに関わる登録情報があります。"
    elif primary_source and not semantic_authority and has_shrine_fact:
        fact_text = (
            f"{fact_text.rstrip('。')}。"
            "この情報は神社を説明する補助情報であり、今回の順位根拠ではありません。"
        )

    interpretation_text = _first_string(interpretation.get("text")) or "相談内容から、今扱いたいテーマを読み取っています。"
    action_text = _first_string(action.get("text")) or "次に確認したいことを一つだけ決めます。"

    reason_parts = [fact_text, interpretation_text, action_text]
    return "".join(reason_parts[:3])


def build_recommendation_reason_v4(
    *,
    recommendation_input_profile: dict[str, Any] | None = None,
    interpretation_profile: dict[str, Any] | None = None,
    meaning_translation: dict[str, Any] | None = None,
    candidate_profile: dict[str, Any] | None = None,
    authority_context: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Build a preview-only Recommendation Reason v4 payload.

    This function is deterministic and side-effect free.
    It does not change ranking, Score v3 weights, or existing recommendation reason output.
    """

    recommendation_input = _as_dict(recommendation_input_profile)
    interpretation = _as_dict(interpretation_profile) or _as_dict(recommendation_input.get("interpretation_profile"))
    meaning = _as_dict(meaning_translation) or _as_dict(recommendation_input.get("translation_result"))
    candidate = _as_dict(candidate_profile) or _as_dict(recommendation_input.get("candidate_profile"))

    fact, reason_strength = _build_fact(candidate, meaning)
    interpretation_layer = _align_interpretation_with_authority(
        _build_interpretation(interpretation, meaning),
        authority_context,
    )
    action = _build_action(interpretation, meaning)
    used_fact = _build_used_fact(fact)
    used_interpretation = _build_used_interpretation(interpretation, meaning, interpretation_layer, fact)
    used_action = _build_used_action(interpretation, meaning, action)

    reason = RecommendationReasonV4(
        reason_text=_build_reason_text(
            fact,
            interpretation_layer,
            action,
            reason_strength,
            authority_context,
        ),
        fact=fact,
        interpretation=interpretation_layer,
        action=action,
        used_fact=used_fact,
        used_interpretation=used_interpretation,
        used_action=used_action,
        source={
            "fact": "candidate_profile|meaning_translation",
            "interpretation": "interpretation_profile|meaning_translation",
            "action": action.get("source") or "fallback",
        },
    ).as_dict()
    reason["quality"] = build_recommendation_reason_quality_audit(reason)
    return reason



__all__ = [
    "CONFIDENCE_MIXED",
    "RecommendationReasonV4",
    "build_history_note",
    "build_recommendation_reason_quality_audit",
    "build_recommendation_reason_v4",
]
