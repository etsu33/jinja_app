# -*- coding: utf-8 -*-
from temples.models_photos import ShrinePhoto
import math

from drf_spectacular.utils import extend_schema, extend_schema_view
from rest_framework import serializers
from rest_framework.views import APIView
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework import status

from django.conf import settings
from django.db import IntegrityError
from django.db.models import F, Q, Value
from django.db.models.functions import Coalesce

from rest_framework import filters
from rest_framework import status, viewsets
from rest_framework.generics import ListAPIView
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.permissions import AllowAny, IsAdminUser
from shrine_project.throttling import ScopedRateThrottle
from rest_framework.decorators import action

from temples.api.serializers.places import (
    ShrineCollisionConflictSerializer,
    ShrineIngestRequestSerializer,
    ShrineNotRegisteredSerializer,
)
from temples.services.places import (
    SHRINE_COLLISION_PUBLIC_CODE,
    SHRINE_COLLISION_PUBLIC_DETAIL,
    SHRINE_NOT_REGISTERED_PUBLIC_CODE,
    SHRINE_NOT_REGISTERED_PUBLIC_DETAIL,
    get_or_create_shrine_by_place_id,
    PlacesError,
    resolve_shrine_by_place_id,
    ShrineCollisionReviewRequired,
)
from rest_framework import serializers
from drf_spectacular.utils import extend_schema
from django.http import Http404
from django.db.models import Prefetch, Q
from temples.services import places

from temples.api.serializers.shrine import (
    ADMITTED_DEITY_COLLECTIVES_CONTEXT_KEY,
    ShrineDetailSerializer,
    ShrineListSerializer,
    ShrineWriteSerializer,
)
from temples.services.collective_runtime_selector import fetch_runtime_admitted_collectives
from temples.models import (
    Shrine,
    ShrineDeity,
    ShrineHistory,
    ShrineKnowledgeSource,
    ShrineHighlight,
)
from temples.services import evidence_gate
from temples.queries import (
    nearest_queryset as q_nearest_queryset,
    nearest_shrines as q_nearest_shrines,
)

from temples.services.places_rank import (
  tokenize as _tokenize,
  is_parentish_token as _is_parentish_token,
  place_text as _place_text,
  count_contains as _count_contains,
  score_place,
)


EARTH_RADIUS_M = 6371000.0

# is_favorite 注釈はあれば使う
try:
    from temples.api.utils import annotate_is_favorite
except Exception:
    def annotate_is_favorite(qs, request):
        return qs


def _apply_q_terms(qs, params):
    q = (params.get("q") or "").strip()
    if not q:
        return qs

    terms = [t for t in q.replace("　", " ").split(" ") if t]
    if not terms:
        return qs

    qq = Q()
    for t in terms:
        qq |= (
            Q(name_jp__icontains=t)
            | Q(name_romaji__icontains=t)
            | Q(address__icontains=t)
            | Q(goriyaku__icontains=t)
            | Q(goriyaku_tags__name__icontains=t)
        )
    return qs.filter(qq)

def _use_real_gis() -> bool:
    return bool(getattr(settings, "USE_GIS", False)) and not bool(
        getattr(settings, "DISABLE_GIS_FOR_TESTS", False)
    )

class NearestShrineItemSerializer(serializers.Serializer):
    id = serializers.IntegerField()
    name_jp = serializers.CharField(required=False, allow_blank=True)
    address = serializers.CharField(required=False, allow_blank=True)
    latitude = serializers.FloatField(required=False)
    longitude = serializers.FloatField(required=False)
    distance = serializers.FloatField(required=False)

class NearestShrinesResponseSerializer(serializers.Serializer):
    results = NearestShrineItemSerializer(many=True)

@extend_schema_view(
    get=extend_schema(
        operation_id="api_shrines_nearest_list",
        responses={200: NearestShrinesResponseSerializer},
        tags=["shrines"],
    )
)
# ---- Legacy shim: /api/shrines/nearest/ を JSON 配列で返す ----
class NearestShrinesAPIView(APIView):
    permission_classes = [AllowAny]

    def get(self, request, *args, **kwargs):
        q = (request.query_params.get("q") or "").strip()
        limit = int(request.query_params.get("limit") or 5)

        if not q or len(q) < 2:
            return Response({"results": []}, status=status.HTTP_200_OK)

        data = places.places_text_search({"query": q, "language": "ja", "region": "jp"})
        results = (data or {}).get("results") or []
        if not results:
            return Response({"results": []}, status=status.HTTP_200_OK)

        toks = _tokenize(q)
        parent_toks = [t for t in toks if _is_parentish_token(t)]

        # ✅ 元のトップが親っぽいなら、全面ソートしない（副作用を抑える）
        top_name, _ = _place_text(results[0])
        top_is_parent = any(_count_contains(top_name, pt) for pt in parent_toks) if     parent_toks else False

        scored = []
        for i, r in enumerate(results):
            try:
                s = score_place(q, r, base_rank=i)
            except Exception:
                s = 10_000 - i
            scored.append((s, i, r))

        if top_is_parent:
            # bestだけ先頭にできる権利を与える。残りはGoogle順のまま。
            best = max(scored, key=lambda x: (x[0], -x[1]))
            best_i = best[1]
            if best_i != 0:
                best_r = best[2]
                rest = [r for j, r in enumerate(results) if j != best_i]
                results = [best_r] + rest
            # best_i==0なら何もしない（Google順尊重）
        else:
            # トップが親じゃないなら全面リランク
            scored.sort(key=lambda x: (x[0], -x[1]), reverse=True)
            results = [r for _, _, r in scored]

        results = results[: max(1, min(limit, 10))]
        return Response({"results": results}, status=status.HTTP_200_OK)

# ---- Popular API（Visitへは依存しない）----
class PopularShrineListView(ListAPIView):
    serializer_class = ShrineListSerializer
    permission_classes = [AllowAny]
    throttle_scope = "shrines"

    def get_queryset(self):
        qs = Shrine.objects.all()
        params = self.request.query_params

        # kind（既定 shrine / ?kind=temple / ?kind=all）
        kind = (params.get("kind") or "shrine").lower()
        if kind in ("shrine", "temple"):
            qs = qs.filter(kind=kind)
        elif kind != "all":
            qs = qs.filter(kind="shrine")

        # q（単語分割 OR）
        qs = _apply_q_terms(qs, params)

        # name（任意）
        name = params.get("name")
        if name:
            qs = qs.filter(Q(name_jp__icontains=name) | Q(name_romaji__icontains=name))

        # near + radius_km の簡易BBOXフィルタ
        near = params.get("near")
        radius_km = params.get("radius_km")
        if near and radius_km:
            try:
                lat0, lng0 = [float(x) for x in near.split(",", 1)]
                r = float(radius_km)
                lat_delta = r / 111.0
                lng_delta = r / (111.0 * max(0.1, math.cos(math.radians(lat0))))
                qs = qs.filter(
                    latitude__gte=lat0 - lat_delta,
                    latitude__lte=lat0 + lat_delta,
                    longitude__gte=lng0 - lng_delta,
                    longitude__lte=lng0 + lng_delta,
                )
            except Exception:
                pass

        qs = annotate_is_favorite(qs, self.request)
        return (
            qs.annotate(popular_val=Coalesce(F("popular_score"), Value(0.0)))
              .order_by(F("popular_val").desc(nulls_last=True), "-id")
              .distinct()
        )


# ---- ランキング API ----
class RankingAPIView(ListAPIView):
    serializer_class = ShrineListSerializer
    permission_classes = [AllowAny]
    throttle_scope = "shrines"

    def get_queryset(self):
        qs = Shrine.objects.all()

        # kind（既定 shrine / ?kind=temple / ?kind=all）
        params = self.request.query_params
        kind = (params.get("kind") or "shrine").lower()
        if kind in ("shrine", "temple"):
            qs = qs.filter(kind=kind)
        elif kind != "all":
            qs = qs.filter(kind="shrine")
        qs = _apply_q_terms(qs, params)

        # 簡易BBOX（near=LAT,LNG & radius_km=R）
        near = params.get("near")
        radius_km = params.get("radius_km")
        if near and radius_km:
            try:
                lat0, lng0 = [float(x) for x in near.split(",", 1)]
                r = float(radius_km)
                lat_delta = r / 111.0
                lng_delta = r / (111.0 * max(0.1, math.cos(math.radians(lat0))))
                qs = qs.filter(
                    latitude__gte=lat0 - lat_delta,
                    latitude__lte=lat0 + lat_delta,
                    longitude__gte=lng0 - lng_delta,
                    longitude__lte=lng0 + lng_delta,
                )
            except Exception:
                pass  # パラメータ不正は無視

        qs = qs.annotate(popular_val=Coalesce(F("popular_score"), Value(0.0))) \
               .order_by("-popular_val", "-id")
        return qs

    


# ---- ShrineViewSet ----
class ShrineViewSet(viewsets.ModelViewSet):
    queryset = Shrine.objects.all()
    throttle_scope = "shrines"
    http_method_names = ["get", "post", "patch", "delete", "head", "options"]
    filter_backends = [filters.SearchFilter]
    search_fields = ["name_jp", "name_romaji", "address", "goriyaku"]

    # 公開するのは読み取りと throttle 付きの ingest だけ（ingest も Shrine マスタの新規作成は
    # staff 限定。staff 以外は登録済み Shrine の解決のみ）。それ以外の action（create / update /
    # partial_update / destroy や将来追加される action）は、どの URL route から到達しても
    # staff 限定に倒す（default-deny）。Shrine は所有者を持たない共有カタログのため、
    # 一般ユーザーに object-level の書き込み権限は無い。
    PUBLIC_ACTIONS = frozenset({"list", "retrieve", "nearest", "ingest"})

    def get_permissions(self):
        if self.action in self.PUBLIC_ACTIONS:
            return [AllowAny()]
        return [IsAdminUser()]

    def get_serializer_class(self):
        if self.action in ("create", "update", "partial_update"):
            return ShrineWriteSerializer
        if self.action in ("list", "nearest"):
            return ShrineListSerializer
        return ShrineDetailSerializer

    def get_throttles(self):
        if getattr(self, "action", None) == "ingest":
            self.throttle_scope = "shrines_ingest"
            return [ScopedRateThrottle()]
        return super().get_throttles()

    def get_queryset(self):
        qs = super().get_queryset()

        params = self.request.query_params

        kind = (params.get("kind") or "shrine").lower()
        if kind in ("shrine", "temple"):
            qs = qs.filter(kind=kind)
        elif kind != "all":
            qs = qs.filter(kind="shrine")

        qs = _apply_q_terms(qs, params)

        name = params.get("name")
        if name:
            qs = qs.filter(Q(name_jp__icontains=name) | Q(name_romaji__icontains=name))

        qs = annotate_is_favorite(qs, self.request)
        qs = qs.distinct()

        # Shrine Detail APIのみdeities/historiesをprefetchする（N+1回避）。
        # ここではFact自身のverification_statusによる候補絞り込みと、ネストする
        # sourcesのfact-ready絞り込みのみを行う（クエリ件数を減らすための事前フィルタ）。
        # 候補集合はDETAIL_CANDIDATE_VERIFICATION_STATUSES（full相当 + disputed）で
        # あり、これはあくまで「候補に含めてよい範囲」に過ぎない。
        # 実際にfull/disputed/hiddenのどれになるか（Source条件を含む最終判定）は
        # temples.services.evidence_gate.decide_detail_display_state()へ一本化しており、
        # ShrineDetailSerializer.get_deities()/get_histories()で行う
        # （PR-C4B1。Recommendation側のshrine_knowledge_selector.pyとは別のPolicy）。
        if self.action in ("retrieve",):

            def _fact_ready_sources_prefetch() -> Prefetch:
                return Prefetch(
                    "sources",
                    queryset=ShrineKnowledgeSource.objects.filter(
                        verification_status__in=evidence_gate.FACT_READY_VERIFICATION_STATUSES
                    ),
                )

            qs = qs.prefetch_related(
                Prefetch("photos", queryset=ShrinePhoto.objects.eligible_representative(), to_attr="eligible_photos"),
                Prefetch(
                    "deities",
                    queryset=ShrineDeity.objects.filter(
                        verification_status__in=evidence_gate.DETAIL_CANDIDATE_VERIFICATION_STATUSES
                    )
                    .prefetch_related(_fact_ready_sources_prefetch())
                    .order_by("sort_order", "id"),
                ),
                Prefetch(
                    "histories",
                    queryset=ShrineHistory.objects.filter(
                        verification_status__in=evidence_gate.DETAIL_CANDIDATE_VERIFICATION_STATUSES
                    )
                    .prefetch_related(_fact_ready_sources_prefetch())
                    .order_by("sort_order", "id"),
                ),
                # 見どころ（Highlights PR-4）。published かつ確認済みだけを候補として先読みし、
                # 出典・翻訳を含む最終判定は highlight_publication（Serializer側）で行う。
                Prefetch(
                    "highlights",
                    queryset=ShrineHighlight.objects.filter(
                        publication_status=ShrineHighlight.PublicationStatus.PUBLISHED,
                        verification_status__in=evidence_gate.FACT_READY_VERIFICATION_STATUSES,
                    )
                    .prefetch_related("translations", "source_links__source", "history_links")
                    .order_by("sort_order", "id"),
                ),
            )

        return qs

    def retrieve(self, request, *args, **kwargs):
        # A6-02 Step 2: Shrine Detail の deity_collectives は A6-01 selector が admit した
        # Collective だけ。selector はこの request で 1 回だけ呼び、結果を serializer context で渡す
        # （Serializer は admission を再判定せず、model relation も読まない）。
        instance = self.get_object()
        context = self.get_serializer_context()
        context[ADMITTED_DEITY_COLLECTIVES_CONTEXT_KEY] = fetch_runtime_admitted_collectives(
            [instance.pk]
        )
        serializer = self.get_serializer(instance, context=context)
        response = Response(serializer.data)
        response["Cache-Control"] = "private, no-store"
        return response



    @extend_schema(
        operation_id="api_shrines_ingest_create",
        request=ShrineIngestRequestSerializer,
        responses={
            200: ShrineDetailSerializer,
            # F-6B: 登録済み Shrine がこの Place を表しうる場合。作成も束縛もしない。
            # Shrine マスタ未登録で、呼び出しに作成権限（staff）が無い場合。作成しない。
            404: ShrineNotRegisteredSerializer,
            409: ShrineCollisionConflictSerializer,
        },
        tags=["shrines"],
    )
    @action(
        detail=False,
        methods=["post"],
        url_path="ingest",
        permission_classes=[AllowAny],
        throttle_classes=[ScopedRateThrottle],
    )
    def ingest(self, request):
        place_id = (request.data or {}).get("place_id")
        if not place_id:
            return Response({"detail": "place_id is required"}, status=400)

        # 呼び出し自体は誰でもできるが、Shrine マスタを新規作成できるのは staff だけ。
        # staff 以外は登録済み Shrine の解決だけを行い、未登録なら作らずに 404 を返す。
        user = getattr(request, "user", None)
        can_create = bool(user and user.is_authenticated and user.is_staff)

        try:
            if can_create:
                shrine = get_or_create_shrine_by_place_id(place_id)
            else:
                resolution = resolve_shrine_by_place_id(place_id, allow_create=False)
                if resolution.is_review_required:
                    raise ShrineCollisionReviewRequired(place_id, resolution.candidates)
                if resolution.shrine is None:
                    return Response(
                        {
                            "detail": SHRINE_NOT_REGISTERED_PUBLIC_DETAIL,
                            "code": SHRINE_NOT_REGISTERED_PUBLIC_CODE,
                            "place_id": place_id,
                        },
                        status=status.HTTP_404_NOT_FOUND,
                    )
                shrine = resolution.shrine
            data = ShrineDetailSerializer(shrine, context={"request": request}).data
            data["place_id"] = place_id
            return Response(data, status=status.HTTP_200_OK)
        # F-6B: collision は PlacesError のサブクラスなので、必ず先に捕まえる。
        #
        # 例外を文字列化しない（CodeQL: information exposure through an exception）。
        # public body は固定定数のみで構成する。候補 Shrine の id は載せない
        # （AUTO_BIND_ON_SINGLE_CANDIDATE = PROHIBITED）。レビューは server log。
        except ShrineCollisionReviewRequired:
            return Response(
                {
                    "detail": SHRINE_COLLISION_PUBLIC_DETAIL,
                    "code": SHRINE_COLLISION_PUBLIC_CODE,
                },
                status=status.HTTP_409_CONFLICT,
            )
        except PlacesError as e:
            return Response({"detail": str(e)}, status=getattr(e, "status", 502) or 502)
        # F-6B S-5: ingest は IntegrityError を捕捉していなかった（未処理 500）。
        except IntegrityError:
            return Response({"detail": "db_integrity_error"}, status=500)
