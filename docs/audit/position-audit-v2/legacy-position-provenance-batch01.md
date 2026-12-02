# LEGACY_UNTRACED Position Provenance Audit — Batch 01

> **2026-12-02 追記（Decision 95）：**
> 本監査記録には、Google Maps由来と確認された座標および関連する距離計算結果が含まれる。
> 当該データの取得方法・適用規約・商用利用・永続保存・保持条件については確認中である。
> 新規Seedへの転用および新規採用の根拠としての使用を停止する。
> 本注記は利用許可または規約適合性を証明するものではない。保持・削除・既存利用に関する対応は、適用条件の確認および母艦承認後に実施する。

## Status

- Status: `IN_PROGRESS`
- Recorded at: `2026-09-21`
- Batch: `LEGACY_UNTRACED Batch 01`
- Targets: 10 Shrines
- Complete: `10/10`
- PASS: `8`
- HOLD_POSITION_REVIEW: `2`
- NOT_ADJUDICATED: `0`
- Production write during audit: `NONE`
- Base Seed write during audit: `NONE`
- Post-audit remediation completed: `5/8`

本書は Position Contract の変更ではない。採用ルールの authority は
`docs/knowledge/shrine-position-contract.md` のままである。

## 1. Batch Scope / Production Snapshot

### Target Shrines

1. 明治神宮
2. 伏見稲荷大社
3. 伊勢神宮（内宮）
4. 出雲大社
5. 春日大社
6. 太宰府天満宮
7. 熱田神宮
8. 宇佐神宮
9. 日光東照宮
10. 鶴岡八幡宮

### Production Snapshot

- source: repo-external `~/production-position-snapshot.txt`
- recorded_at: `2026-09-21 12:56:35 JST`
- sha256: `a19b8d3b0868a3b7d2122583140115066258e805c6b0b3b9325a1c5fad8a861f`
- production_total: `113`
- batch_target_count: `10`
- fields: `id / name_jp / address / latitude / longitude / kind / place_ref_id`

Raw Production snapshot は repository に commit しない。

### Current Stored Positions

| # | Shrine | Production ID | Address | Latitude | Longitude | place_ref_id |
| --- | --- | ---: | --- | ---: | ---: | --- |
| 01 | 明治神宮 | 1 | 東京都渋谷区代々木神園町1-1 | 35.6764 | 139.6993 | null |
| 02 | 伏見稲荷大社 | 2 | 京都府京都市伏見区深草薮之内町68 | 34.9671 | 135.7727 | null |
| 03 | 伊勢神宮（内宮） | 3 | 三重県伊勢市宇治館町1 | 34.455 | 136.7256 | null |
| 04 | 出雲大社 | 4 | 島根県出雲市大社町杵築東195 | 35.4016 | 132.6853 | null |
| 05 | 春日大社 | 5 | 奈良県奈良市春日野町160 | 34.6814 | 135.8481 | null |
| 06 | 太宰府天満宮 | 6 | 福岡県太宰府市宰府4-7-1 | 33.5213 | 130.5351 | null |
| 07 | 熱田神宮 | 7 | 愛知県名古屋市熱田区神宮1-1-1 | 35.1279 | 136.9114 | null |
| 08 | 宇佐神宮 | 8 | 大分県宇佐市南宇佐2859 | 33.531 | 131.379 | null |
| 09 | 日光東照宮 | 9 | 栃木県日光市山内2301 | 36.7579 | 139.5986 | null |
| 10 | 鶴岡八幡宮 | 10 | 神奈川県鎌倉市雪ノ下2-1-31 | 35.3256 | 139.5566 | null |

## 2. Audit Rules

Authoritative contract:

`docs/knowledge/shrine-position-contract.md`

Machine-audit reference:

`docs/audit/shrine-position-ground-truth-v2.md`

Canonical meaning:

```text
Shrine.latitude / Shrine.longitude
= Visitor / Navigation Anchor
```

Evaluation layers:

```text
Official Identity
↓
Primary Position Source
↓
Coordinate Traceability
↓
Visitor / Navigation Anchor Semantics
↓
Corroboration when required
↓
Human Position Adjudication
PASS / HOLD_POSITION_REVIEW
```

Rules:

1. Stored Production coordinates are observations, not proof of correctness.
2. Base Seed equality with Production is artifact synchronization only.
3. Shrine identity is established independently from coordinates.
4. Primary Position Source must identify the same real-world Shrine.
5. Adopted coordinates must be reproducible from the recorded Primary Source.
6. Coordinate deltas are observational evidence only; no fixed meter threshold yields PASS or HOLD.
7. Parking, office, trailhead, parcel/precinct centroid, or unrelated auxiliary points are not automatically Visitor / Navigation Anchors.
8. Corroboration is required when stored and current candidates conflict, multiple plausible POIs exist, or Anchor semantics are unclear.
9. Incomplete audit state is `NOT_ADJUDICATED`, not `HOLD_POSITION_REVIEW`.
10. `HOLD_POSITION_REVIEW` is used only after adjudication finds a blocking unresolved conflict.
11. This audit performs no Production DB, Base Seed, Candidate Master, Recommendation, Compass, or Ranking write.

## 3. Batch 1 Adjudication Status

| # | Shrine | Audit Status | Position Status |
| --- | --- | --- | --- |
| 01 | 明治神宮 | COMPLETE | PASS |
| 02 | 伏見稲荷大社 | COMPLETE | PASS |
| 03 | 伊勢神宮（内宮） | COMPLETE | PASS |
| 04 | 出雲大社 | COMPLETE | PASS |
| 05 | 春日大社 | COMPLETE | PASS |
| 06 | 太宰府天満宮 | COMPLETE | HOLD_POSITION_REVIEW |
| 07 | 熱田神宮 | COMPLETE | PASS |
| 08 | 宇佐神宮 | COMPLETE | PASS |
| 09 | 日光東照宮 | COMPLETE | PASS |
| 10 | 鶴岡八幡宮 | COMPLETE | HOLD_POSITION_REVIEW |

```text
BATCH_TARGETS   = 10
COMPLETE        = 10
PASS            = 8
HOLD            = 2
NOT_ADJUDICATED = 0
```

## 4. 出雲大社 — Completed Record

### 4.1 Identity

```text
production_shrine_id = 4
official_name = 出雲大社
official_address = 島根県出雲市大社町杵築東195
identity_status = SUPPORTED
```

### 4.2 Current Production Position

```text
latitude = 35.4016
longitude = 132.6853
place_ref_id = null
provenance = LEGACY_UNTRACED
```

The stored numeric value alone does not provide reconstructable Primary Position provenance under the current Position Contract.

### 4.3 Primary Position Source

```text
primary_source_type = map_provider_poi
primary_source_provider = Mapion
primary_source_url = https://www.mapion.co.jp/phonebook/M06005/32203/ILSP0000082374_ipclm/

primary_latitude = 35.40190463
primary_longitude = 132.68547534

retrieval_status = OK
entity_match = SAME
coordinate_precision_policy = PRESERVE_PRIMARY_SOURCE_PRECISION
```

The adopted coordinate preserves the exact coordinate precision exposed by the Primary Source.

### 4.4 Corroboration

```text
corroboration_source_type = independent_map_provider_poi
corroboration_source_provider = MapFan
corroboration_latitude = 35.4019047
corroboration_longitude = 132.6854754
corroboration_status = SATISFIED
```

Observed deltas:

```text
stored_vs_primary_delta_m ≈ 37.416
primary_vs_corroboration_delta_m ≈ 0.0095
```

The deltas are observational only and are not PASS thresholds.

### 4.5 Anchor Semantics

```text
anchor_type = SHRINE_POI / PRECINCT_CORE
anchor_semantics = CONFIRMED
```

The Primary Position is explainable as the representative Shrine / precinct-core point rather than an identified parking location or unrelated auxiliary facility.

The Shrine has multiple visitor-access elements. A future vehicle-specific navigation destination may therefore be modeled separately from the canonical Shrine Position.

### 4.6 Adjudication

```text
identity_match = SAME
coordinate_traceability = OK
anchor_semantics = CONFIRMED
corroboration_status = SATISFIED
blocking_conflict = NONE

POSITION_STATUS = PASS
ADOPTED_COORDINATE = 35.40190463, 132.68547534
```

### 4.7 Remediation Decision

```text
current_stored_coordinate = 35.4016, 132.6853
adopted_coordinate = 35.40190463, 132.68547534

remediation_decision = UPDATE_TO_ADOPTED_PRIMARY
production_write = NOT_YET_PERFORMED
base_seed_write = NOT_YET_PERFORMED
verified_at = 2026-09-21
```

This decision exists at the audit/adoption layer only. It does not assert that Production or Base Seed has already been modified.

## 5. 明治神宮 — Completed Record

### 5.1 Identity

```text
production_shrine_id = 1
official_name = 明治神宮
official_address = 東京都渋谷区代々木神園町1-1
identity_status = SUPPORTED
```

Official visitor information identifies the same Shrine and distinguishes the
canonical Shrine address from vehicle-specific navigation guidance.

### 5.2 Current Production Position

```text
latitude = 35.6764
longitude = 139.6993
place_ref_id = null
provenance = LEGACY_UNTRACED
```

The stored numeric value is not itself reconstructable from a recorded Primary
Position Source under the current Position Contract.

### 5.3 Primary Position Source

```text
primary_source_type = map_provider_poi
primary_source_provider = Mapion
primary_source_url = https://www.mapion.co.jp/phonebook/M06005/13113/ILSP0000081979_ipclm/

primary_latitude = 35.67623602
primary_longitude = 139.69934113

retrieval_status = OK
entity_match = SAME
coordinate_precision_policy = PRESERVE_PRIMARY_SOURCE_PRECISION
```

### 5.4 Corroboration

```text
corroboration_source_type = independent_map_provider_poi
corroboration_source_provider = MapFan
corroboration_latitude = 35.6762360
corroboration_longitude = 139.6993411
corroboration_status = SATISFIED
```

Observed deltas:

```text
stored_vs_primary_delta_m ≈ 18.608
primary_vs_corroboration_delta_m ≈ 0.004
```

These are observations, not PASS thresholds.

### 5.5 Anchor Semantics

```text
anchor_type = SHRINE_POI / PRECINCT_CORE
anchor_semantics = CONFIRMED

pedestrian_entry_anchor = SEPARATE_CONCEPT
vehicle_entry_anchor = SEPARATE_CONCEPT
parking_anchor = SEPARATE_CONCEPT
```

Official visitor guidance describes three pedestrian entrances and separately
directs vehicle access through the Yoyogi-side entrance. This supports treating
the canonical Shrine Position as a Shrine-level representative point rather
than equating it with a specific gate, parking area, or vehicle destination.

### 5.6 Adjudication

```text
identity_match = SAME
coordinate_traceability = OK
anchor_semantics = CONFIRMED
corroboration_status = SATISFIED
blocking_conflict = NONE_OBSERVED

POSITION_STATUS = PASS
ADOPTED_COORDINATE = 35.67623602, 139.69934113
```

### 5.7 Remediation Decision

```text
current_stored_coordinate = 35.6764, 139.6993
adopted_coordinate = 35.67623602, 139.69934113

remediation_decision = UPDATE_TO_ADOPTED_PRIMARY
production_write = NOT_YET_PERFORMED
base_seed_write = NOT_YET_PERFORMED
verified_at = 2026-09-21
```

The remediation decision is based on replacing a legacy-untraced stored value
with a traceable PASS-adjudicated Primary Position. The approximately 18.6 m
delta is not itself the reason for remediation.

## 6. 伏見稲荷大社 — Completed Record

### 6.1 Identity

```text
production_shrine_id = 2
official_name = 伏見稲荷大社
official_address = 京都市伏見区深草薮之内町68番地
identity_status = SUPPORTED
```

Production address "京都府京都市伏見区深草薮之内町68" is treated as the same
visitor-facing identity with an administrative-prefix / suffix notation difference.

### 6.2 Current Production Position

```text
latitude = 34.9671
longitude = 135.7727
place_ref_id = null
provenance = LEGACY_UNTRACED
```

The stored numeric value alone does not provide reconstructable Primary Position
provenance under the current Position Contract.

### 6.3 Primary Position Source

```text
primary_source_type = map_provider_poi
primary_source_provider = MapFan
primary_source_url = https://mapfan.com/directions/points/34.969276371576%2C135.76926894994%2C%E4%BC%8F%E8%A6%8B%E7%A8%B2%E8%8D%B7%E9%A7%85%EF%BC%88%E4%BA%AC%E9%98%AA%E6%9C%AC%E7%B7%9A%EF%BC%89%2CSCH%2CJ%2CIZ7%2C/34.967133624329%2C135.77318468005%2C%E4%BC%8F%E8%A6%8B%E7%A8%B2%E8%8D%B7%E5%A4%A7%E7%A4%BE%2CSC3W3%2CJ%2C6R%2C/types/walk/settings/now%2C4%2C101

primary_latitude = 34.967133624329
primary_longitude = 135.77318468005

retrieval_status = OK
entity_match = SAME
coordinate_precision_policy = PRESERVE_PRIMARY_SOURCE_PRECISION
```

Mapion was not adopted as Primary for this Shrine because multiple same-name /
auxiliary POIs were observed during evidence collection, making the candidate less
clear than the explicit MapFan Shrine destination.

### 6.4 Corroboration

```text
corroboration_source_type = independent_shrine_reference_database
corroboration_source_provider = 國學院大學デジタル・ミュージアム
corroboration_source_url = https://jmapps.ne.jp/kokugakuin/det.html?data_id=53356

corroboration_latitude = 34.967125
corroboration_longitude = 135.77310833333334
corroboration_status = SATISFIED
entity_match = SAME
```

Observed deltas:

```text
stored_vs_primary_delta_m ≈ 44.323
primary_vs_corroboration_delta_m ≈ 7.023
```

These are observations only and are not PASS thresholds.

### 6.5 Anchor Semantics

```text
anchor_type = SHRINE_POI / PRECINCT_CORE
anchor_semantics = CONFIRMED

station_access_point = SEPARATE_CONCEPT
parking_anchor = SEPARATE_CONCEPT
specific_gate_anchor = SEPARATE_CONCEPT
mountain_or_trail_route_point = SEPARATE_CONCEPT
```

The adopted candidate is an explicit Fushimi Inari Taisha Shrine destination and
is independently corroborated near the same precinct-core area. It is therefore
explainable as a Shrine-level Visitor / Navigation Anchor rather than a station,
parking location, specific gate, or mountain/trail route point.

### 6.6 Adjudication

```text
identity_match = SAME
coordinate_traceability = OK
anchor_semantics = CONFIRMED
corroboration_status = SATISFIED
blocking_conflict = NONE_OBSERVED

POSITION_STATUS = PASS
ADOPTED_COORDINATE = 34.967133624329, 135.77318468005
```

### 6.7 Remediation Decision

```text
current_stored_coordinate = 34.9671, 135.7727
adopted_coordinate = 34.967133624329, 135.77318468005

remediation_decision = UPDATE_TO_ADOPTED_PRIMARY
production_write = NOT_YET_PERFORMED
base_seed_write = NOT_YET_PERFORMED
verified_at = 2026-09-21
```

The remediation decision replaces a legacy-untraced stored coordinate with a
traceable PASS-adjudicated Primary Position. The approximately 44.3 m delta is
not itself the reason for remediation.

## 7. 伊勢神宮（内宮） — Completed Record

### 7.1 Identity

```text
production_shrine_id = 3
official_name = 伊勢神宮（内宮）
official_address = 三重県伊勢市宇治館町1
identity_status = SUPPORTED
```

The official access information identifies 皇大神宮（内宮） at the same address
recorded in Production.

### 7.2 Current Production Position

```text
latitude = 34.455
longitude = 136.7256
place_ref_id = null
provenance = LEGACY_UNTRACED
```

The stored numeric value alone does not provide reconstructable Primary Position
provenance under the current Position Contract.

### 7.3 Primary Position Source

```text
primary_source_type = map_provider_poi
primary_source_provider = MapFan

primary_latitude = 34.4549588
primary_longitude = 136.7251689

retrieval_status = OK
entity_match = SAME
coordinate_precision_policy = PRESERVE_PRIMARY_SOURCE_PRECISION
```

The Primary candidate is an explicit 伊勢神宮皇大神宮（内宮） Shrine POI.

### 7.4 Corroboration

```text
corroboration_source_type = independent_shrine_reference_database
corroboration_source_provider = 國學院大學 古典文化学事業

corroboration_latitude = 34.455111111111115
corroboration_longitude = 136.7258888888889
corroboration_status = SATISFIED
entity_match = SAME
```

Observed deltas:

```text
stored_vs_primary_delta_m ≈ 39.79
primary_vs_corroboration_delta_m ≈ 68.15
```

The approximately 68 m Primary/corroboration spread is explicitly recorded as an
observation. It does not itself create a PASS or HOLD threshold.

### 7.5 Anchor Semantics

```text
anchor_type = SHRINE_POI / PRECINCT_CORE
anchor_semantics = CONFIRMED

uji_bridge_entry_anchor = SEPARATE_CONCEPT
parking_anchor = SEPARATE_CONCEPT
shogu_building_anchor = SEPARATE_CONCEPT
```

The Inner Shrine is a large precinct with multiple meaningful visitor points.
The adopted candidate is treated as the Shrine-level representative POI, not as
an assertion that the same coordinate represents Uji Bridge, a parking facility,
or the Shogu building itself.

### 7.6 Adjudication

```text
identity_match = SAME
coordinate_traceability = OK
anchor_semantics = CONFIRMED
corroboration_status = SATISFIED
primary_vs_corroboration_spread = OBSERVED
blocking_conflict = NONE_OBSERVED

POSITION_STATUS = PASS
ADOPTED_COORDINATE = 34.4549588, 136.7251689
```

The corroboration spread does not block adoption because both sources identify the
same real-world Shrine and the differing coordinates are explainable within the
large precinct-level anchor semantics. No evidence collected so far establishes
that the Primary is a parking-only, gate-only, building-only, or unrelated point.

### 7.7 Remediation Decision

```text
current_stored_coordinate = 34.455, 136.7256
adopted_coordinate = 34.4549588, 136.7251689

remediation_decision = UPDATE_TO_ADOPTED_PRIMARY
production_write = NOT_YET_PERFORMED
base_seed_write = NOT_YET_PERFORMED
verified_at = 2026-09-21
```

The remediation decision replaces a legacy-untraced stored coordinate with the
traceable PASS-adjudicated Primary Position. The approximately 39.8 m stored /
Primary delta is not itself the reason for remediation.

## 8. 春日大社 — Completed Record

### 8.1 Identity

```text
production_shrine_id = 5
official_name = 春日大社
official_address = 奈良県奈良市春日野町160
identity_status = SUPPORTED
```

### 8.2 Current Production Position

```text
latitude = 34.6814
longitude = 135.8481
place_ref_id = null
provenance = LEGACY_UNTRACED
```

The stored numeric value alone does not provide reconstructable Primary Position
provenance under the current Position Contract.

### 8.3 Primary Position Source

```text
primary_source_type = map_provider_poi
primary_source_provider = MapFan
primary_source_url = https://mapfan.com/spots/SC3W3%2CJ%2CE1

primary_latitude = 34.6812901
primary_longitude = 135.8482531

retrieval_status = OK
entity_match = SAME
coordinate_precision_policy = PRESERVE_PRIMARY_SOURCE_PRECISION
```

The previously observed official short-link remained unresolved, so it was not
used as the coordinate-bearing Primary Position Source. The directly
reproducible MapFan Shrine POI was adopted as Primary instead.

### 8.4 Corroboration

```text
corroboration_source_type = independent_shrine_reference_database
corroboration_source_provider = 國學院大學デジタル・ミュージアム
corroboration_source_url = https://jmapps.ne.jp/kokugakuin/det.html?data_id=180677

corroboration_latitude = 34.681336
corroboration_longitude = 135.848348
corroboration_status = SATISFIED
entity_match = SAME
```

Observed deltas:

```text
stored_vs_primary_delta_m ≈ 18.58
primary_vs_corroboration_delta_m ≈ 10.07
```

These are observations only and are not PASS thresholds.

### 8.5 Anchor Semantics

```text
anchor_type = SHRINE_POI / PRECINCT_CORE
anchor_semantics = CONFIRMED

main_sanctuary_anchor = SEPARATE_CONCEPT
parking_anchor = SEPARATE_CONCEPT
bus_stop_anchor = SEPARATE_CONCEPT
museum_anchor = SEPARATE_CONCEPT
botanical_garden_anchor = SEPARATE_CONCEPT
```

The adopted candidate is an explicit Kasuga Taisha Shrine POI rather than an
identified parking area, bus stop, museum, botanical garden, or other auxiliary
facility. It is therefore explainable as a Shrine-level representative
Visitor / Navigation Anchor.

### 8.6 Adjudication

```text
identity_match = SAME
coordinate_traceability = OK
anchor_semantics = CONFIRMED
corroboration_status = SATISFIED
blocking_conflict = NONE_OBSERVED

POSITION_STATUS = PASS
ADOPTED_COORDINATE = 34.6812901, 135.8482531
```

The unresolved official short-link is not a blocking conflict because the
adopted coordinate is independently reproducible from the recorded Primary
Source and corroborated by a separate source for the same Shrine.

### 8.7 Remediation Decision

```text
current_stored_coordinate = 34.6814, 135.8481
adopted_coordinate = 34.6812901, 135.8482531

remediation_decision = UPDATE_TO_ADOPTED_PRIMARY
production_write = NOT_YET_PERFORMED
base_seed_write = NOT_YET_PERFORMED
verified_at = 2026-09-21
```

This remediation decision replaces a legacy-untraced stored coordinate with the
traceable PASS-adjudicated Primary Position. The approximately 18.6 m stored /
Primary delta is observational and is not itself the reason for remediation.
This decision does not itself perform a Production or Base Seed write.

## 9. 太宰府天満宮 — Completed Record

### 9.1 Identity

```text
production_shrine_id = 6
official_name = 太宰府天満宮
official_address = 福岡県太宰府市宰府4丁目7-1
identity_status = SUPPORTED
```

Official visitor source:

```text
https://www.dazaifutenmangu.or.jp/access
```

The Production address `福岡県太宰府市宰府4-7-1` is treated as the same
visitor-facing identity with notation differences only.

### 9.2 Current Production Position

```text
latitude = 33.5213
longitude = 130.5351
place_ref_id = null
provenance = LEGACY_UNTRACED
```

The stored coordinate is an observation only. It does not provide reconstructable
Primary Position provenance under the current Position Contract.

### 9.3 Primary Position Candidate

```text
primary_source_type = map_provider_poi
primary_source_provider = MapFan
primary_source_url = https://mapfan.com/spots/SC3W3%2CJ%2CZ2

primary_latitude = 33.5205509
primary_longitude = 130.5346633

retrieval_status = OK
entity_match = SAME
candidate_status = TRACEABLE_SAME_ENTITY_NOT_ADOPTED
coordinate_precision_policy = PRESERVE_PRIMARY_SOURCE_PRECISION
```

The MapFan record identifies 太宰府天満宮 as a 神社・寺 POI and exposes a
traceable coordinate for the same visitor-facing Shrine identity.

### 9.4 Corroboration

```text
corroboration_source_type = independent_shrine_reference_database
corroboration_source_provider = 國學院大學デジタル・ミュージアム
corroboration_source_url = https://jmapps.ne.jp/kokugakuin/det.html?data_id=53444

corroboration_latitude = 33.5213916667
corroboration_longitude = 130.5348694444
corroboration_entity_match = SAME
corroboration_status = LOCATION_CONFLICT_OBSERVED
```

Observed deltas:

```text
stored_vs_primary_delta_m ≈ 92.613
primary_vs_corroboration_delta_m ≈ 95.422
stored_vs_corroboration_delta_m ≈ 23.679
```

These distances are observations only and are not PASS/HOLD thresholds.

### 9.5 Anchor Semantics

```text
candidate_anchor_type = SHRINE_POI
anchor_semantics = REVIEW_REQUIRED

main_sanctuary_anchor = DISTINCT_VISITOR_POINT
roumon_anchor = DISTINCT_VISITOR_POINT
taiko_bridge_shinji_ike_anchor = DISTINCT_VISITOR_POINT
information_center_anchor = DISTINCT_VISITOR_POINT
```

The official precinct guidance explicitly distinguishes the 御本殿, 楼門,
太鼓橋・心字池, 案内所, and other visitor-facing points. The official guidance
also describes crossing the 太鼓橋・心字池 before proceeding toward the
御本殿.

This explains why multiple meaningful coordinates can exist within the same
Shrine precinct, but the official material reviewed here does not expose
georeferenced coordinates that deterministically identify the MapFan point as
the canonical Shrine-level Visitor / Navigation Anchor.

### 9.6 Blocking Conflict Adjudication

```text
identity_match = SAME
coordinate_traceability = OK
primary_candidate_entity = SAME_SHRINE
independent_corroboration_entity = SAME_SHRINE
primary_vs_corroboration_spread = OBSERVED
anchor_semantics = REVIEW_REQUIRED
blocking_conflict = UNRESOLVED_ANCHOR_SEMANTICS_CONFLICT
```

The conflict is not the approximately 95.4 m distance itself.

The blocking issue is that two traceable sources identify the same Shrine but
place its representative point in materially different parts of the precinct,
while the reviewed official visitor guidance establishes multiple distinct
visitor points without providing enough georeferenced evidence to determine
which source represents the canonical Shrine-level anchor.

It is plausible that the positions encode different semantics such as approach /
entry-side navigation versus precinct-core representation. That explanation is
not proven by the current evidence and therefore is not used to force a PASS.

Under Position Contract §Existing Coordinate Conflict, a deterministic Visitor /
Navigation Anchor cannot currently be selected without inference.

### 9.7 Adjudication

```text
POSITION_STATUS = HOLD_POSITION_REVIEW
ADOPTED_COORDINATE = NOT_DETERMINED

production_write = NONE
base_seed_write = NONE
candidate_master_write = NONE
verified_at = 2026-09-22
```

No coordinate is adopted by this adjudication. The current Production and Base
Seed values remain unchanged. HOLD is caused by unresolved anchor semantics, not
by a meter threshold and not by Shrine identity uncertainty.

### 9.8 HOLD Resolution Condition

The HOLD may be reopened only when evidence or Mother Ship policy can
deterministically resolve the canonical Visitor / Navigation Anchor, for example:

1. an authoritative or map-provider navigation source that explicitly identifies
   the semantic role of the selected Shrine-level destination; or
2. additional traceable evidence that resolves the current same-entity location
   conflict; or
3. an explicit Position policy decision defining which precinct semantic
   (for example Shrine-level representative point versus approach/entry anchor)
   owns the canonical `Shrine.latitude / Shrine.longitude`.

Until then, do not change Production or Base Seed coordinates for 太宰府天満宮.

## 10. 熱田神宮 — Completed Record

### 10.1 Identity

```text
production_shrine_id = 7
official_name = 熱田神宮
official_address = 愛知県名古屋市熱田区神宮1丁目1番1号
identity_status = SUPPORTED
```

Official Shrine source:

```text
https://www.atsutajingu.or.jp/contact/
```

The official site records 熱田神宮宮庁 at the same visitor-facing address as
Production, with only numeric notation differences.

### 10.2 Current Production Position

```text
latitude = 35.1279
longitude = 136.9114
place_ref_id = null
provenance = LEGACY_UNTRACED
```

The stored numeric value alone does not provide reconstructable Primary Position
provenance under the current Position Contract.

### 10.3 Primary Position Source

```text
primary_source_type = map_provider_poi
primary_source_provider = Mapion
primary_source_url = https://www.mapion.co.jp/phonebook/M06005/23109/ILSP0000082070_ipclm/

primary_latitude = 35.12737043
primary_longitude = 136.90868002

retrieval_status = OK
entity_match = SAME
coordinate_precision_policy = PRESERVE_PRIMARY_SOURCE_PRECISION
```

The Mapion record is an explicit 熱田神宮 Shrine POI. Its "large map" target
exposes the coordinate above directly in the map URL, so the adopted coordinate is
reconstructable from the recorded Primary Source.

### 10.4 Corroboration

Independent shrine-reference corroboration:

```text
corroboration_source_type = independent_shrine_reference_database
corroboration_source_provider = 國學院大學デジタル・ミュージアム
corroboration_source_url = https://jmapps.ne.jp/kokugakuin/det.html?data_id=53374

corroboration_latitude = 35.1269027778
corroboration_longitude = 136.9087055556
corroboration_status = SATISFIED
entity_match = SAME
```

Additional current map-provider corroboration:

```text
google_maps_entity = 熱田神宮
google_maps_address = 1 Chome-1-1 Jingu, Atsuta Ward, Nagoya, Aichi
google_maps_plus_code = 4WG5+WF Nagoya, Aichi, Japan
plus_code_cell_center = 35.1273125, 136.9086875
```

Observed deltas:

```text
stored_vs_primary_delta_m ≈ 254.276
primary_vs_kokugakuin_delta_m ≈ 52.052
primary_vs_google_plus_code_center_delta_m ≈ 6.477
```

These are observations only and are not PASS thresholds.

### 10.5 Official Access / Precinct Semantics

The official Shrine precinct guide distinguishes the 本宮, 宮庁, 祈祷殿,
授与所 and other facilities. It also identifies the 本宮 as the core worship
area and separately describes vehicle access for 祈祷殿.

The official access page separately lists 東門, 西門 and 南門 parking.

Aichi Prefecture's official tourism page likewise distinguishes visitor access
through 本宮(西門), 正門(南門), and 東門, and exposes an access-map coordinate:

```text
official_tourism_access_map_center = 35.1255890, 136.9089650
primary_vs_access_map_center_delta_m ≈ 199.774
access_map_center_semantics = SEPARATE_ACCESS_OVERVIEW_CONCEPT
```

The access-map center is therefore not treated as evidence that the Shrine-level
POI is wrong; the source itself presents multiple access points around a large
precinct.

### 10.6 Anchor Semantics

```text
anchor_type = SHRINE_POI / PRECINCT_CORE
anchor_semantics = CONFIRMED

hongu_anchor = DISTINCT_VISITOR_POINT
east_gate_anchor = SEPARATE_CONCEPT
west_gate_anchor = SEPARATE_CONCEPT
south_gate_anchor = SEPARATE_CONCEPT
parking_anchor = SEPARATE_CONCEPT
kyucho_anchor = SEPARATE_CONCEPT
```

The Primary coordinate is an explicit same-Shrine POI and is tightly corroborated
by the current Google Maps Shrine entity. Independent 國學院 data places the same
Shrine within the same northern precinct-core area.

No evidence reviewed identifies the Primary point as a parking-only, office-only,
gate-only, or unrelated auxiliary facility.

### 10.7 Adjudication

```text
identity_match = SAME
coordinate_traceability = OK
anchor_semantics = CONFIRMED
corroboration_status = SATISFIED
access_map_spread = EXPLAINED_BY_SEPARATE_ACCESS_SEMANTICS
blocking_conflict = NONE_OBSERVED

POSITION_STATUS = PASS
ADOPTED_COORDINATE = 35.12737043, 136.90868002
```

The approximately 254 m difference from the legacy Production coordinate is an
observation, not the reason for PASS or remediation.

### 10.8 Remediation Decision

```text
current_stored_coordinate = 35.1279, 136.9114
adopted_coordinate = 35.12737043, 136.90868002

remediation_decision = UPDATE_TO_ADOPTED_PRIMARY
production_write = NOT_YET_PERFORMED
base_seed_write = NOT_YET_PERFORMED
verified_at = 2026-09-22
```

The remediation decision replaces a legacy-untraced stored coordinate with the
traceable PASS-adjudicated Primary Position. It does not itself perform any
Production or Base Seed write.

## 11. 宇佐神宮 — Completed Record

### 11.1 Identity

```text
production_shrine_id = 8
official_name = 宇佐神宮
official_address = 大分県宇佐市南宇佐2859
identity_status = SUPPORTED
```

Official / public visitor sources identify the same Shrine at 南宇佐2859:

```text
https://www.usajinguu.com/
https://www.city.usa.oita.jp/tourist/touristspot/touristspot2/touristspot3/10171.html
```

The Mapion and 國學院 records also identify the same 宇佐神宮 / 宇佐八幡宮
visitor-facing identity.

### 11.2 Current Production Position

```text
latitude = 33.531
longitude = 131.379
place_ref_id = null
provenance = LEGACY_UNTRACED
```

The stored numeric value alone does not provide reconstructable Primary Position
provenance under the current Position Contract.

### 11.3 Primary Position Source

```text
primary_source_type = map_provider_poi
primary_source_provider = Mapion
primary_source_url = https://www.mapion.co.jp/phonebook/M06005/44211/ILSP0000082451_ipclm/

primary_latitude = 33.52344557
primary_longitude = 131.37716659

retrieval_status = OK
entity_match = SAME
coordinate_precision_policy = PRESERVE_PRIMARY_SOURCE_PRECISION
```

The Mapion record is an explicit 宇佐神宮 Shrine / temple POI at
大分県宇佐市大字南宇佐2859. The embedded map source exposes the coordinate
directly, so the Primary Position is reconstructable from the recorded source.

### 11.4 Corroboration

```text
corroboration_source_type = independent_shrine_reference_database
corroboration_source_provider = 國學院大學デジタル・ミュージアム
corroboration_source_url = https://jmapps.ne.jp/kokugakuin/det.html?data_id=53379&data_idx=0

corroboration_latitude = 33.5233833333
corroboration_longitude = 131.3771777778
corroboration_status = SATISFIED
entity_match = SAME
```

Observed deltas:

```text
stored_vs_primary_delta_m ≈ 857.033
primary_vs_corroboration_delta_m ≈ 6.998
```

These distances are observations only and are not PASS thresholds.

### 11.5 Official Access / Precinct Semantics

Official and local-government visitor guidance establishes a large Shrine
precinct with distinct visitor concepts, including the 上宮, lower-area
facilities, 西参道 / 呉橋, bus access and parking.

宇佐市 separately identifies parking facilities rather than treating them as the
Shrine itself, including 宇佐八幡駐車場 at 南宇佐2181-1 and a separate
表参道駐車場.

Current MapFan auxiliary POIs likewise place distinct facilities away from the
Primary Shrine point:

```text
treasure_museum = 33.5259278, 131.374671
omotesando_parking = 33.5281052, 131.3748836

primary_vs_treasure_museum_delta_m ≈ 360.136
primary_vs_omotesando_parking_delta_m ≈ 559.679
```

These auxiliary coordinates are not used as canonical Shrine Position evidence.

### 11.6 Anchor Semantics

```text
anchor_type = SHRINE_POI / PRECINCT_CORE
anchor_semantics = CONFIRMED

upper_shrine_anchor = DISTINCT_VISITOR_POINT
lower_shrine_area = DISTINCT_VISITOR_CONCEPT
kurehashi_west_approach = SEPARATE_CONCEPT
treasure_museum_anchor = SEPARATE_CONCEPT
parking_anchor = SEPARATE_CONCEPT
bus_stop_anchor = SEPARATE_CONCEPT
```

The Primary is an explicit same-Shrine POI and is independently corroborated
within approximately 7 m by 國學院大學. The reviewed official / public visitor
sources separately identify parking, access and internal precinct destinations.

No evidence reviewed identifies the Primary point as a parking-only, museum-only,
bus-stop-only, office-only, or unrelated auxiliary facility.

### 11.7 Adjudication

```text
identity_match = SAME
coordinate_traceability = OK
anchor_semantics = CONFIRMED
corroboration_status = SATISFIED
blocking_conflict = NONE_OBSERVED

POSITION_STATUS = PASS
ADOPTED_COORDINATE = 33.52344557, 131.37716659
```

The approximately 857 m difference from the legacy Production coordinate is an
observation, not the reason for PASS or remediation.

### 11.8 Remediation Decision

```text
current_stored_coordinate = 33.531, 131.379
adopted_coordinate = 33.52344557, 131.37716659

remediation_decision = UPDATE_TO_ADOPTED_PRIMARY
production_write = NOT_YET_PERFORMED
base_seed_write = NOT_YET_PERFORMED
verified_at = 2026-09-22
```

The remediation decision replaces a legacy-untraced stored coordinate with the
traceable PASS-adjudicated Primary Position. It does not itself perform any
Production or Base Seed write.

## 12. 日光東照宮 — Completed Record

### 12.1 Identity

```text
production_shrine_id = 9
official_name = 日光東照宮
official_address = 栃木県日光市山内2301
identity_status = SUPPORTED
```

Official Shrine source:

```text
https://toshogu.jp/
```

Additional authoritative visitor source（日光市観光協会公式）:

```text
https://www.nikko-kankou.org/public/spot/2
```

Both sources list the same visitor-facing address and telephone number as
Production:

```text
〒321-1431 栃木県日光市山内2301
TEL 0288-54-0560
```

Production stores the identical address notation, so no address-notation
difference arises for this Shrine.

### 12.2 Current Production Position

```text
latitude = 36.7579
longitude = 139.5986
place_ref_id = null
provenance = LEGACY_UNTRACED
```

The stored numeric value alone does not provide reconstructable Primary Position
provenance under the current Position Contract.

### 12.3 Primary Position Source

```text
primary_source_type = map_provider_poi
primary_source_provider = Mapion
primary_source_url = https://www.mapion.co.jp/phonebook/M06005/09206/ILSP0000081956_ipclm/

primary_latitude = 36.75811138
primary_longitude = 139.59874963

retrieval_status = OK
entity_match = SAME
coordinate_traceability = OK
coordinate_precision_policy = PRESERVE_PRIMARY_SOURCE_PRECISION
```

The Mapion record is an explicit 日光東照宮 POI under the 神社・寺院・仏閣
category and carries the same name, address and telephone number as the official
sources:

```text
name = 日光東照宮
address = 栃木県日光市山内2301
phone = 0288-54-0560
category = 神社・寺院・仏閣
```

Its "large map" target exposes the coordinate directly in the map URL, so the
adopted coordinate is reconstructable from the recorded Primary Source:

```text
https://www.mapion.co.jp/m2/15.00/36.75811138/139.59874963/0/0?poi=ILSP0000081956_ipclm
```

Additional same-Shrine POI observation from a second map provider:

```text
mapfan_url = https://mapfan.com/spots/SC3W3%2CJ%2CR
mapfan_latitude = 36.7581114
mapfan_longitude = 139.5987496

primary_vs_mapfan_delta_m ≈ 0.004
```

MapFan resolves to the same point as the Mapion Primary at 7-decimal precision.
It is recorded as a cross-provider consistency observation, not as the
independent corroboration required by the Position Contract.

### 12.4 Corroboration

Independent shrine-reference corroboration:

```text
corroboration_source_type = independent_shrine_reference_database
corroboration_source_provider = 國學院大學デジタル・ミュージアム
corroboration_source_url = https://jmapps.ne.jp/kokugakuin/det.html?data_id=53533

corroboration_latitude = 36.7579108333
corroboration_longitude = 139.5988244444
corroboration_status = SATISFIED
entity_match = SAME
```

The 國學院大學 record identifies 東照宮 / 日光東照宮 / Nikko Toshogu at
日光市山内 and publishes the position in DMS notation:

```text
latitude = 北緯36度45分28.479秒
longitude = 東経139度35分55.768秒
```

Decimal conversion:

```text
36 + 45/60 + 28.479/3600  = 36.7579108333
139 + 35/60 + 55.768/3600 = 139.5988244444
```

Observed deltas:

```text
stored_vs_primary_delta_m ≈ 27.021
primary_vs_corroboration_delta_m ≈ 23.275
stored_vs_corroboration_delta_m ≈ 20.031
```

These are observations only and are not PASS thresholds.

### 12.5 Google Maps Surrounding-View QA

Human QA opened each point independently in normal map / place view. The
directions screen and long-distance walking-route comparison were deliberately
not used, because a route line is not Position evidence.

```text
google_named_poi_relation = SAME_SHRINE / MAIN_PRECINCT
address_geocode_relation = SAME_SHRINE_PRECINCT / NO_BLOCKING_CONFLICT_OBSERVED
primary_point_relation = INSIDE_MAIN_TOSHOGU_PRECINCT
stored_point_relation = INSIDE_MAIN_TOSHOGU_PRECINCT / LEGACY_UNTRACED
primary_auxiliary_conflict = NONE_OBSERVED
```

The Primary point was checked against auxiliary-facility failure modes and is
not a parking-only point, museum-only point, road-only point, or an unrelated
shrine / temple / private facility. The address geocode is recorded as a
separate observation and was not adopted as the canonical coordinate.

The stored legacy point also falls inside the main 日光東照宮 precinct. It is
therefore **not** being rejected as geographically wrong; its weakness is
provenance (`LEGACY_UNTRACED`) alone.

### 12.6 Anchor Semantics

```text
anchor_type = SHRINE_POI / PRECINCT_CORE
anchor_semantics = CONFIRMED

main_sanctuary_anchor = DISTINCT_VISITOR_POINT
worship_area_anchor = DISTINCT_VISITOR_CONCEPT
entrance_anchor = SEPARATE_CONCEPT
gate_anchor = SEPARATE_CONCEPT
parking_anchor = SEPARATE_CONCEPT
office_anchor = SEPARATE_CONCEPT
museum_anchor = SEPARATE_CONCEPT
bus_stop_anchor = SEPARATE_CONCEPT
```

日光の社寺 is a World Heritage complex in which 日光東照宮, 日光二荒山神社 and
日光山輪王寺 occupy adjacent precincts, so same-area POIs do not automatically
share Shrine identity. The adopted Primary is an explicit 日光東照宮 POI, is
corroborated as the same Shrine by 國學院大學, and was confirmed by
surrounding-view QA to fall inside the main 東照宮 precinct rather than a
neighbouring institution.

### 12.7 Navigation Sanity Check

```text
navigation_destination = 36.75811138, 139.59874963
navigation_context = REASONABLE
```

Recorded as a sanity check only. The Primary Position evidence is the Mapion
Shrine POI together with the independent corroboration, not the navigation
result.

### 12.8 Adjudication

```text
identity_match = SAME
coordinate_traceability = OK
anchor_semantics = CONFIRMED
corroboration_status = SATISFIED
navigation_context = REASONABLE
blocking_conflict = NONE_OBSERVED

POSITION_STATUS = PASS
ADOPTED_COORDINATE = 36.75811138, 139.59874963
```

The approximately 27 m difference from the legacy Production coordinate is an
observation, not the reason for PASS or remediation.

### 12.9 Remediation Decision

```text
current_stored_coordinate = 36.7579, 139.5986
adopted_coordinate = 36.75811138, 139.59874963

remediation_decision = UPDATE_TO_ADOPTED_PRIMARY
production_write = NOT_YET_PERFORMED
base_seed_write = NOT_YET_PERFORMED
verified_at = 2026-09-22
```

The remediation value here is provenance normalization, not spatial correction.
Both the stored and the adopted coordinate lie inside the main 東照宮 precinct;
the change replaces a legacy-untraced stored coordinate with a traceable,
same-Shrine, independently corroborated Primary Position. It does not itself
perform any Production or Base Seed write.

## 13. 鶴岡八幡宮 — Completed Record

### 13.1 Identity

```text
production_shrine_id = 10
official_name = 鶴岡八幡宮
official_address = 神奈川県鎌倉市雪ノ下2-1-31
official_phone = 0467-22-0315
identity_status = SUPPORTED
```

Official Shrine source:

```text
https://www.hachimangu.or.jp/access/
```

Production stores the same visitor-facing address. The Mapion record writes the
same address in 丁目 notation (`神奈川県鎌倉市雪ノ下2丁目1-31`); this is a
notation difference only and is not treated as a different address.

### 13.2 Current Production Position

```text
latitude = 35.3256
longitude = 139.5566
place_ref_id = null
provenance = LEGACY_UNTRACED
```

The stored numeric value alone does not provide reconstructable Primary Position
provenance under the current Position Contract.

### 13.3 Primary Position Candidate

```text
primary_source_type = map_provider_poi
primary_source_provider = Mapion
primary_source_url = https://www.mapion.co.jp/phonebook/M06005/14204/ILSP0000081980_ipclm/

primary_latitude = 35.32485562
primary_longitude = 139.55608923

retrieval_status = OK
entity_match = SAME
coordinate_traceability = OK
coordinate_precision_policy = PRESERVE_PRIMARY_SOURCE_PRECISION
```

The Mapion record is an explicit 鶴岡八幡宮 POI under the 神社・寺院・仏閣
category and carries the same name, address and telephone number as the official
source:

```text
name = 鶴岡八幡宮
address = 神奈川県鎌倉市雪ノ下2丁目1-31
phone = 0467-22-0315
category = 神社・寺院・仏閣
```

The candidate is traceable and identifies the same Shrine. It is recorded as a
Primary Position **candidate** rather than an adopted Primary because the anchor
semantics adjudication below is unresolved.

Additional same-Shrine POI observation from a second map provider:

```text
mapfan_latitude = 35.32485559939
mapfan_longitude = 139.556089204
relation = SAME_POINT_AS_PRIMARY
primary_vs_mapfan_delta_m ≈ 0.003
```

MapFan resolves to the same point as the Mapion candidate. It is recorded as a
cross-provider consistency observation and is **not** counted as the independent
corroboration required by the Position Contract.

### 13.4 Corroboration

```text
corroboration_source_type = independent_shrine_reference_database
corroboration_source_provider = 國學院大學デジタル・ミュージアム
corroboration_source_url = https://jmapps.ne.jp/kokugakuin/det.html?data_id=53485

corroboration_latitude = 35.3258925
corroboration_longitude = 139.5563380556
corroboration_status = SATISFIED
entity_match = SAME
```

The 國學院大學 record publishes the position in DMS notation:

```text
latitude = 北緯35度19分33.213秒
longitude = 東経139度33分22.817秒
```

Decimal conversion:

```text
35 + 19/60 + 33.213/3600  = 35.3258925
139 + 33/60 + 22.817/3600 = 139.5563380556
```

Observed deltas:

```text
stored_vs_primary_delta_m ≈ 94.860
primary_vs_corroboration_delta_m ≈ 117.485
stored_vs_corroboration_delta_m ≈ 40.281
primary_vs_mapfan_delta_m ≈ 0.003
```

These distances are observations only and are not PASS / HOLD thresholds.

Unlike the PASS records in this Batch, the independent corroboration here does
not cluster with the Primary candidate. The corroboration sits closer to the
stored legacy coordinate than to the Primary.

### 13.5 Official Access / Precinct Semantics

The official precinct guide distinguishes multiple visitor concepts, including:

```text
本宮（上宮）
若宮（下宮）
舞殿
白旗神社
宝物殿
鶴岡文庫
鎌倉文華館 鶴岡ミュージアム
```

Official access guidance separately identifies visitor parking and a second
parking area. Known separate auxiliary POIs:

```text
鶴岡八幡宮宝物殿 = 35.3259395, 139.5561629
鶴岡八幡宮駐車場 = 35.3261076, 139.556453
鶴岡八幡宮第二駐車場 = 35.3250748, 139.5541405
```

No auxiliary point is adopted.

### 13.6 Google Maps Surrounding-View QA

Human QA opened each point independently in normal map / place view.

```text
google_named_poi_relation = SAME_SHRINE / PRECINCT
address_geocode_relation = SAME_SHRINE_PRECINCT
primary_point_relation = SHRINE_ADMIN / OFFICE_AREA
stored_point_relation = WAKAMIYA / LOWER_SHRINE_AREA
corroboration_point_relation = HONGU / UPPER_SHRINE_AREA
```

Observed semantics:

```text
Primary        -> 社務所 / administrative-side concept
Stored         -> 若宮 / lower-shrine concept
Corroboration  -> 上宮・本宮-side concept
```

All three points lie inside the broader 鶴岡八幡宮 precinct. None of them is on
an unrelated facility. However each resolves to a **materially different
internal visitor concept**, and no observation alone establishes which internal
concept should become the single canonical Shrine-level Visitor / Navigation
Anchor.

### 13.7 Anchor Semantics

```text
anchor_type = NOT_DETERMINED
anchor_semantics = REVIEW_REQUIRED

hongu_upper_shrine_anchor = DISTINCT_VISITOR_POINT
wakamiya_lower_shrine_anchor = DISTINCT_VISITOR_POINT
shamusho_office_anchor = DISTINCT_VISITOR_POINT
maidono_anchor = SEPARATE_CONCEPT
shirahata_shrine_anchor = SEPARATE_CONCEPT
treasure_hall_anchor = SEPARATE_CONCEPT
museum_anchor = SEPARATE_CONCEPT
parking_anchor = SEPARATE_CONCEPT
```

The traceable Primary candidate resolves to the 社務所 / administrative side.
Under the Position Contract an office point is explicitly not automatically the
Visitor / Navigation Anchor, so the candidate cannot be promoted on traceability
alone.

### 13.8 Blocking Conflict Adjudication

```text
identity_match = SAME
coordinate_traceability = OK
primary_candidate_entity = SAME_SHRINE
independent_corroboration_entity = SAME_SHRINE
primary_vs_corroboration_spread = OBSERVED
anchor_semantics = REVIEW_REQUIRED
blocking_conflict = UNRESOLVED_ANCHOR_SEMANTICS_CONFLICT
```

The conflict is not the observed metre distances.

The blocking issue is that three coordinates identify the same Shrine while
resolving to three different internal visitor concepts — 社務所 (Primary),
若宮/下宮 (stored legacy), and 本宮/上宮 (corroboration) — and the active
Position Contract does not define which internal concept owns the canonical
Shrine-level anchor for a large multi-concept precinct.

Adopting the Primary would silently elevate an administrative/office-side point.
Retaining the stored coordinate would silently keep a lower-shrine point that is
also `LEGACY_UNTRACED`. Adopting the corroboration point would promote an
OSM-class reference source over the primary source, which the Position Contract
forbids where a primary/corroboration conflict exists.

Under Position Contract §Existing Coordinate Conflict, a deterministic Visitor /
Navigation Anchor cannot currently be selected without inference.

This is the same class of blocking conflict already recorded for 太宰府天満宮 in
Section 9.

### 13.9 Adjudication

```text
identity_match = SAME
coordinate_traceability = OK
anchor_semantics = REVIEW_REQUIRED
corroboration_status = SATISFIED
blocking_conflict = UNRESOLVED_ANCHOR_SEMANTICS_CONFLICT

POSITION_STATUS = HOLD_POSITION_REVIEW
ADOPTED_COORDINATE = NOT_DETERMINED
```

### 13.10 Remediation Decision

```text
remediation_decision = NONE
production_write = NONE
base_seed_write = NONE
verified_at = 2026-09-22
```

No coordinate is adopted, so 鶴岡八幡宮 is not added as a remediation candidate.
Production keeps its existing `LEGACY_UNTRACED` coordinate unchanged.

### 13.11 HOLD Resolution Condition

Resolving this HOLD requires an explicit Position policy decision defining which
precinct semantic owns the canonical `Shrine.latitude` / `Shrine.longitude` for a
large multi-concept precinct — for example Shrine-level representative point
versus main-sanctuary point versus approach/entry anchor — together with a
primary source that demonstrably encodes the chosen semantic.

Until then, do not change Production or Base Seed coordinates for 鶴岡八幡宮.

## 14. Remaining Batch 1 Records

All 10 Batch 01 Shrines are adjudicated; no records remain outstanding.

## 15. Remediation Candidates

| Shrine | Position Status | Remediation Decision | Production Write | Base Seed Write |
| --- | --- | --- | --- | --- |
| 出雲大社 | PASS | UPDATE_TO_ADOPTED_PRIMARY | PERFORMED | PERFORMED |
| 明治神宮 | PASS | UPDATE_TO_ADOPTED_PRIMARY | NOT_YET_PERFORMED | NOT_YET_PERFORMED |
| 伏見稲荷大社 | PASS | UPDATE_TO_ADOPTED_PRIMARY | PERFORMED | PERFORMED |
| 伊勢神宮（内宮） | PASS | UPDATE_TO_ADOPTED_PRIMARY | NOT_YET_PERFORMED | NOT_YET_PERFORMED |
| 春日大社 | PASS | UPDATE_TO_ADOPTED_PRIMARY | PERFORMED | PERFORMED |
| 熱田神宮 | PASS | UPDATE_TO_ADOPTED_PRIMARY | PERFORMED | PERFORMED |
| 宇佐神宮 | PASS | UPDATE_TO_ADOPTED_PRIMARY | PERFORMED | PERFORMED |
| 日光東照宮 | PASS | UPDATE_TO_ADOPTED_PRIMARY | NOT_YET_PERFORMED | NOT_YET_PERFORMED |

The individual Remediation Decision blocks above preserve the state at the time
of adjudication. Current remediation execution state is recorded in this table
and in Section 16.

## 16. Post-audit Remediation Execution Record

This section records remediation executed after Position adjudication.

The original Production Snapshot and each Shrine's "Current Production Position"
remain unchanged because they represent the observed state at the time of audit.

### 16.1 出雲大社

```text
audit_status = COMPLETE
position_status = PASS
adopted_coordinate = 35.40190463, 132.68547534

production_remediation_pr = #2908
production_remediation_migration = temples.0109_adopt_izumo_taisha_position
production_write = PERFORMED
production_migration_status = APPLIED
production_post_check = PASS

base_seed_sync_pr = #2909
base_seed_write = PERFORMED
base_seed_coordinate = 35.40190463, 132.68547534

verified_at = 2026-09-21
```

Production read-only verification after migration confirmed:

```text
id = 4
name_jp = 出雲大社
address = 島根県出雲市大社町杵築東195
latitude = 35.40190463
longitude = 132.68547534
```

No Shrine identity or address change was performed.

### 16.2 伏見稲荷大社

```text
audit_status = COMPLETE
position_status = PASS
adopted_coordinate = 34.967133624329, 135.77318468005

production_remediation_pr = #2913
production_remediation_migration = temples.0110_adopt_fushimi_inari_position
production_write = PERFORMED
production_migration_status = APPLIED
production_post_check = PASS

base_seed_sync_pr = #2915
base_seed_write = PERFORMED
base_seed_coordinate = 34.967133624329, 135.77318468005

verified_at = 2026-09-21
```

Production read-only verification after migration confirmed:

```text
id = 2
name_jp = 伏見稲荷大社
address = 京都府京都市伏見区深草薮之内町68
latitude = 34.967133624329
longitude = 135.77318468005
```

No Shrine identity or address change was performed.

### 16.3 春日大社

```text
audit_status = COMPLETE
position_status = PASS
adopted_coordinate = 34.6812901, 135.8482531

production_remediation_pr = #2919
production_remediation_migration = temples.0111_adopt_kasuga_taisha_position
production_write = PERFORMED
production_migration_status = APPLIED
production_post_check = PASS

base_seed_sync_pr = #2920
base_seed_write = PERFORMED
base_seed_coordinate = 34.6812901, 135.8482531

verified_at = 2026-09-22
```

Production read-only verification after migration confirmed:

```text
id = 5
name_jp = 春日大社
address = 奈良県奈良市春日野町160
latitude = 34.6812901
longitude = 135.8482531
```

No Shrine identity or address change was performed.

### 16.4 熱田神宮

```text
audit_status = COMPLETE
position_status = PASS
adopted_coordinate = 35.12737043, 136.90868002

production_remediation_pr = #2924
production_remediation_migration = temples.0112_adopt_atsuta_jingu_position
production_write = PERFORMED
production_migration_status = APPLIED
production_post_check = PASS

base_seed_sync_pr = #2925
base_seed_write = PERFORMED
base_seed_coordinate = 35.12737043, 136.90868002

verified_at = 2026-09-22
```

Production read-only verification after migration confirmed:

```text
id = 7
name_jp = 熱田神宮
address = 愛知県名古屋市熱田区神宮1-1-1
latitude = 35.12737043
longitude = 136.90868002
```

No Shrine identity or address change was performed.

### 16.5 宇佐神宮

```text
audit_status = COMPLETE
position_status = PASS
adopted_coordinate = 33.52344557, 131.37716659

production_remediation_pr = #2928
production_remediation_migration = temples.0113_adopt_usa_jingu_position
production_write = PERFORMED
production_migration_status = APPLIED
production_post_check = PASS

base_seed_sync_pr = #2929
base_seed_write = PERFORMED
base_seed_coordinate = 33.52344557, 131.37716659

verified_at = 2026-09-22
```

Production read-only verification after migration confirmed:

```text
id = 8
name_jp = 宇佐神宮
address = 大分県宇佐市南宇佐2859
latitude = 33.52344557
longitude = 131.37716659
```

No Shrine identity or address change was performed.

### 16.6 Remediation State

```text
remediation_candidates = 8
production_remediation_completed = 5
base_seed_sync_completed = 5

completed:
- 出雲大社
- 伏見稲荷大社
- 春日大社
- 熱田神宮
- 宇佐神宮

not_yet_remediated:
- 明治神宮
- 伊勢神宮（内宮）
- 日光東照宮
```

Remediation completion does not change the Batch adjudication count.

```text
COMPLETE = 10/10
PASS = 8
HOLD_POSITION_REVIEW = 2
NOT_ADJUDICATED = 0
```

## 17. Non-Goals

The Batch adjudication itself does not:

- write Production DB;
- modify Base Seed;
- create or modify migrations;
- alter Recommendation / Ranking / Concierge / Compass logic;
- define a fixed coordinate-distance PASS threshold;
- treat an unfinished audit as HOLD;
- infer missing evidence.

Post-audit remediation is a separate execution phase and is recorded in
Section 16.

## 18. STOP

Current Batch 1 state:

```text
COMPLETE = 10/10
PASS = 8
HOLD_POSITION_REVIEW = 2
NOT_ADJUDICATED = 0
```

Batch 01 adjudication is complete. The two HOLD_POSITION_REVIEW records
(太宰府天満宮 / 鶴岡八幡宮) await an explicit Position policy decision, and
post-audit remediation continues separately for the adopted PASS records.
