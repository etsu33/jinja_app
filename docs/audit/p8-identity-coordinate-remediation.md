# P8 — Identity / Coordinate Remediation Audit

> **2026-12-02 追記（Decision 95）：**
> 本監査記録には、Google Maps由来と確認された座標および関連する距離計算結果が含まれる。
> 当該データの取得方法・適用規約・商用利用・永続保存・保持条件については確認中である。
> 新規Seedへの転用および新規採用の根拠としての使用を停止する。
> 本注記は利用許可または規約適合性を証明するものではない。保持・削除・既存利用に関する対応は、適用条件の確認および母艦承認後に実施する。

## 1. Executive Summary

Fresh read-only Production inspection (2026-08-30) **revalidates every historical
P8 finding** and adds the exact relation / user-data / runtime blast radius
needed to design remediation.

| Target | Fresh classification | Evidence (this audit, all `[prod]`) |
|---|---|---|
| **id 101 → id 22** (給田六所神社) | **`SAME_REAL_SHRINE_DUPLICATE`** — 101 is the shadow | identical `name_jp`; identical `address`; coordinates **byte-identical** (Δlat 0, Δlng 0); 101 has a `place_of_worship` `place_ref`, 22 has none; 101 created 2026-06-11 07:18 (~1.5 h after 22); 101 has 0 deity / 0 history / 0 Source / 0 `goriyaku` / 0 tags; 22 carries 2 deities + 4 histories (all `source_confirmed`) + `goriyaku` prose + tag `家内安全` |
| **id 103 → id 21** (長太稲荷神社) | **`SAME_REAL_SHRINE_DUPLICATE`** — 103 is the shadow | identical `name_jp` / `address`; coordinates **byte-identical**; 103 has a `place_of_worship` `place_ref`, 21 has none; 103 created 2026-06-11 08:00 (~2.2 h after 21); 103 zero-data; 21 carries `goriyaku` prose + tags `商売繁盛` / `五穀豊穣` (0 Knowledge) |
| **id 104 → id 49** (富岡八幡宮) | **`SAME_REAL_SHRINE_DUPLICATE`** — 104 is the shadow (re-confirms merged `docs/audit/tomioka-hachimangu-identity-resolution.md` §12) | identical `name_jp`; `address` `NORMALIZED_MATCH` (both → `東京都江東区富岡1-20-3`, = 江東区 `MUNICIPAL_OFFICIAL`); 104 has a `place_of_worship` + `tourist_attraction` `place_ref` whose coordinate **equals** 104's; 104 zero-data; 49 carries 1 deity + 2 histories (`shrine_official` Source) + `goriyaku` + tags. **Coordinate caveat:** 49's stored coordinate is ~**305.6 m** from 104 / the Google Place / the shrine's real location — a position-quality defect on the primary (see §10). |
| **id 105 `広島市`** | **`CONFIRMED_NON_SHRINE_ARTIFACT`** | `kind='shrine'` (mislabel); its `place_ref` Google types are **`["locality","political"]`** (a municipality, not `place_of_worship`); `address` `日本、広島県広島市`; 0 Knowledge / 0 tags / 0 `goriyaku` / 0 user data |
| **id 49 identity** | **`IDENTITY_MATCH`** | merged `tomioka-hachimangu-identity-resolution.md` §12 + this audit's fresh re-read |
| **id 49 coordinate** | **`COORDINATE_DRIFT`** | current `35.6733, 139.7967`; trusted reference `35.6717809, 139.799519` (id 104 Google `place_of_worship` PlaceRef; 6.6 m from the published Wikipedia coordinate; matches the `MUNICIPAL_OFFICIAL` address). Δlat **+0.0015191**, Δlng **−0.0028190**, ≈ **305.6 m** (haversine). |

**Blast radius (all targets):** user-owned rows exist on **only two** shadows —
`ShrineInteractionLog`: **1 row on id 101, 1 row on id 103**, both
`action_type='detail_view'`, both `user_id = 1` (username `test`,
`is_superuser=t` — the operator account), both `metadata={"ctx":"map",…}`,
each created **~4 s after** its shadow row — i.e. artefacts of the same
map-resolve workflow that created the shadows, not genuine end-user
engagement. **id 22 / 49 / 104 / 105 have zero rows** across every
Shrine-referencing table. No favourites, visits, reflections, goshuin,
concierge threads, or action events reference any target.

**Runtime — scoring:** the **canonical primaries** carry Recommendation
scoring evidence — id 21 = `SCORING_USED` (`goriyaku_tags` 4, 5), id 22 =
`SCORING_USED` (tag 7), id 49 = `SCORING_USED` (tags 4, 11). The **P8 removal
targets** carry none — id 101 / 103 / 104 / 105 = `SCORING_NOT_USED` (0
`goriyaku_tags`; scoring is `goriyaku_tag`-GID intersection only). Therefore
**removing the three shadows + the non-shrine artefact has
`RECOMMENDATION_IMPACT = NONE`** — the removal targets hold no scoring
evidence, and the primaries (21/22/49) are untouched.

**Runtime — display:** the removal targets **do** leak into **display**
surfaces — `PopularShrineListView`, `RankingAPIView`, `NearestShrinesAPIView`,
`ShrineViewSet`, `PublicShrineDetailView` all query `Shrine.objects.all()`
with **no `exclude_qa_fixture_shrines` call**, so `広島市` and the three
shadows are served as list cards / map pins / detail pages (sorted last,
`popular_score = 0`).

**Canonical denominator:** `UNIQUE_REAL_SHRINE_IDENTITIES = 103` is
**re-confirmed** (raw 108 − 1 QA fixture `id 102` − 1 non-shrine artefact
`id 105` − 3 duplicate shadows `101/103/104`). No fresh evidence contradicts
103 → **`P8_CANONICAL_DENOMINATOR_STATUS = CONFIRMED_103`**.

**This task changes nothing.** It is an audit + remediation design. Three
independent implementation packets (**P8-A** shadows, **P8-B** artefact,
**P8-C** id 49 coordinate) are designed but **not** built. All action fields
in the Mother Ship Decision Packet (§19) are `PENDING_MOTHER_SHIP`.

## 2. Scope / Baseline

| Field | Value |
|---|---|
| Task | P8 — audit + remediation **design** for known identity / coordinate targets. Audit-only. No Production write, no Spreadsheet write, no migration, no app-code change. Does not start P1. |
| Repository | `~/Developer/jinja_app` (control); isolated worktree `~/Developer/jinja_app-p8`. |
| Branch | `audit/p8-identity-coordinate-remediation` |
| Base | `origin/develop` @ `9e39bba024f2a4ca1044f05f96634a76d4fb77fe` — verified fresh (PR #2626 / #2627 / #2628 / #2629 all merged). Working tree clean; no unrelated files touched. |
| Date | 2026-08-30 |
| Production read | sanctioned read-only credential bridge (`scripts/migration_safety/readonly_query.sh` + repo-external `~/.config/kami-musubi/production-db.env`); every statement passed `guard.py` `is_readonly_sql`; credential value never printed / logged / in argv. **No Production write.** |
| Spreadsheet | `CODEX_SESSION_SPREADSHEET_ACCESS = BLOCKED` (no authenticated snapshot this session). Spreadsheet facts below are taken **only** from `[MS]`-verified statements already merged in `docs/audit/production-canonical-set-preflight.md`, `#2612`, `#2613`, `tomioka-hachimangu-identity-resolution.md`. **Not** a blocker — every identity was resolvable from Production + merged audits. **No Spreadsheet cell value is written or invented.** |
| Targets | Production ids **21, 22, 49, 101, 103, 104, 105** |

## 3. Production Fresh Read

### 3.1 Shrine identity

| id | kind | `name_jp` | `address` | `latitude` | `longitude` | `place_ref_id` | `created_at` | `updated_at` |
|---|---|---|---|---|---|---|---|---|
| 21 | shrine | 長太稲荷神社 | 日本、〒157-0065 東京都世田谷区上祖師谷１丁目３−１０ | 35.660614 | 139.6017688 | **NULL** | 2026-06-11 05:49:02 | 2026-08-10 01:18:53 (= migration 0091) |
| 22 | shrine | 給田六所神社 | 日本、〒157-0064 東京都世田谷区給田１丁目３−７ | 35.662443 | 139.5920237 | **NULL** | 2026-06-11 05:49:02 | 2026-08-10 01:18:53 |
| 49 | shrine | 富岡八幡宮 | 東京都江東区富岡1-20-3 | **35.6733** | **139.7967** | **NULL** | 2026-06-11 05:49:02 | 2026-06-11 05:49:02 (never touched) |
| 101 | shrine | 給田六所神社 | 日本、〒157-0064 東京都世田谷区給田１丁目３−７ | 35.662443 | 139.5920237 | ChIJl-MEepfxGGAR1Eo44p__GaE | 2026-06-11 07:18:01 | 2026-06-11 07:18:01 |
| 103 | shrine | 長太稲荷神社 | 日本、〒157-0065 東京都世田谷区上祖師谷１丁目３−１０ | 35.660614 | 139.6017688 | ChIJX19mq8nxGGARsA2kP4gX90M | 2026-06-11 08:00:18 | 2026-06-11 08:00:18 |
| 104 | shrine | 富岡八幡宮 | 日本、〒135-0047 東京都江東区富岡１丁目２０−３ | 35.6717809 | 139.799519 | ChIJK11I4BGJGGAR5mZswigcu58 | 2026-06-12 01:31:31 | 2026-06-12 01:31:31 |
| 105 | shrine | 広島市 | 日本、広島県広島市 | 34.3852894 | 132.4553055 | ChIJu0_z7giZWjURcvfBz1DO5Ac | 2026-06-19 16:04:10 | 2026-06-19 16:04:10 |

No `official_name` / `official_address` / `canonical_status` columns exist on
`temples_shrine` (those live only in the Spreadsheet). `name_romaji`, `element`,
`kyusei` are empty for all targets. `views_30d = favorites_30d = popular_score = 0`
for all seven.

### 3.2 `place_ref` (table `place_ref`, pk = Google `place_id`)

| `place_id` | `name` | `snapshot types` | `lat` / `lng` |
|---|---|---|---|
| ChIJl-MEepfxGGAR1Eo44p__GaE (id 101) | 給田六所神社 | `establishment, place_of_worship, point_of_interest` | 35.662443 / 139.5920237 |
| ChIJX19mq8nxGGARsA2kP4gX90M (id 103) | 長太稲荷神社 | `establishment, place_of_worship, point_of_interest` | 35.660614 / 139.6017688 |
| ChIJK11I4BGJGGAR5mZswigcu58 (id 104) | 富岡八幡宮 | `establishment, place_of_worship, point_of_interest, tourist_attraction` | 35.6717809 / 139.799519 |
| ChIJu0_z7giZWjURcvfBz1DO5Ac (id 105) | 広島市 | **`locality, political`** | 34.3852894 / 132.4553055 |

ids 21 / 22 / 49 have **no** `place_ref`.

### 3.3 Recommendation / semantic state

| id | `goriyaku` (raw) | `goriyaku_tags` | `history_theme` |
|---|---|---|---|
| 21 | `地域に根ざした稲荷社として、商売繁盛や五穀豊穣、日々の暮らしの安定を願う神社。` | `4 商売繁盛`, `5 五穀豊穣` | `守り` |
| 22 | `地域の氏神として、暮らしや家内安全、日々の無事を見守る神社。` | `7 家内安全` | `守り` |
| 49 | `勝運・商売繁盛` | `4 商売繁盛`, `11 勝運` | (empty) |
| 101 / 103 / 104 / 105 | **empty** | **none** | (empty) |

> Note: `goriyaku_tags` on ids 21 / 22 reflect state **before** migration
> `0097` (P5-DATA) and the `0096` Source backfill — both are **merged to
> `develop` but NOT applied to Production** (Production `django_migrations`
> latest `temples` = `0094`). P8 does not touch `goriyaku` or tags.

### 3.4 Knowledge state

| id | deities | deity fact-ready | histories | history fact-ready | Sources (distinct, on this shrine's Facts) |
|---|---|---|---|---|---|
| 21 | 0 | 0 | 0 | 0 | 0 |
| 22 | 2 (`大国魂大神` primary, `天照皇大神` secondary) | 2 | 4 (`founding` + 3 `historical_event`) | 4 | 2 — `六所神社 (世田谷区給田) - Wikipedia` (`secondary_editorial`), `tesshow.jp …roksho` (`local_history`), both `source_confirmed` |
| 49 | 1 (`応神天皇` primary, `high`) | 1 | 2 (`寛永4年(1627)の創建` + `明治維新…徳川将軍家の崇敬`, `high`) | 2 | 1 — `富岡八幡宮 御由緒` (`shrine_official`, `source_confirmed`) |
| 101 / 103 / 104 / 105 | 0 | 0 | 0 | 0 | 0 |

### 3.5 User / relational state — every Shrine-referencing table present in Production

| id | favorites | visits | reflections | goshuin | interaction_logs | action_events | concierge_threads (`main_shrine`) | `temples_shrine_deities` (legacy M2M) | goriyaku_tag links |
|---|---|---|---|---|---|---|---|---|---|
| 21 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 |
| 22 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 1 |
| 49 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 2 |
| **101** | 0 | 0 | 0 | 0 | **1** | 0 | 0 | 0 | 0 |
| **103** | 0 | 0 | 0 | 0 | **1** | 0 | 0 | 0 | 0 |
| 104 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 105 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

Production-wide totals for context: favourites 3, visits 2, reflections 1,
goshuin 0, interaction_logs 9, action_events 0, concierge threads 45,
`temples_shrine_deities` **0** (legacy table, empty).

The two interaction-log rows:

| row | shrine_id | user_id | `action_type` | `metadata` | `created_at` | shadow `created_at` |
|---|---|---|---|---|---|---|
| il #2 | 101 | 1 (`test`, superuser) | `detail_view` | `{"ctx":"map","event":"shrine_detail_view"}` | 2026-06-11 07:18:05 | 2026-06-11 07:18:01 (**+4 s**) |
| il #4 | 103 | 1 (`test`, superuser) | `detail_view` | `{"ctx":"map",…}` | 2026-06-11 08:00:22 | 2026-06-11 08:00:18 (**+4 s**) |

#### "What would break if this row disappeared today?"

| id | Answer |
|---|---|
| 22, 49 | These are **canonical primaries** — do **not** remove. Removing would drop real Knowledge (22: 2 deities + 4 histories; 49: 1 deity + 2 histories + the only `shrine_official` Source), `goriyaku`, tags, and every Recommendation surface for the shrine. |
| 21 | Canonical primary. Removing would drop its `goriyaku` prose + 2 tags (its only content; 0 Knowledge). |
| 101 | Nothing user-facing except: the `/shrines/101` detail page 404s; one duplicate 給田六所神社 card/pin disappears from list/map/ranking; **1 operator `detail_view` interaction-log row is CASCADE-deleted** (analytics only, `user_id=1`). No favourite / visit / reflection / goshuin / thread. |
| 103 | Same as 101 (its own 1 operator interaction-log row CASCADE-deleted). |
| 104 | Nothing — 0 relations of any kind. The duplicate 富岡八幡宮 card/pin disappears. **Caveat:** 104 holds the *correct* coordinate + the `place_of_worship` `place_ref`; if 104 is deleted without first fixing id 49's coordinate (P8-C), the accurate position is lost. |
| 105 | Nothing — 0 relations. A `広島市` "shrine" card/pin/detail-page stops being served. Coverage-tool default denominator drops by 1 (see §13). |

## 4. Shrine Reference / Relation Schema

Every model that references `Shrine` (directly or transitively). `on_delete`
from `temples/models.py`; "in Prod?" from `information_schema`
(`temples_like`, `temples_rankinglog`, `temples_conciergehistory` **do not
exist** in Production — their migrations are unapplied — so they can hold no
reference to any target).

| Relation / Model | FK / M2M | field | `on_delete` | in Prod? | user-owned? | rows on any P8 target | must migrate before delete? | class |
|---|---|---|---|---|---|---|---|---|
| `ShrineDeity` | FK | `shrine` | CASCADE | yes | no (Knowledge) | 22, 49 only (primaries) | n/a (primaries kept) | `KEEP_PRIMARY` |
| `ShrineHistory` | FK | `shrine` | CASCADE | yes | no (Knowledge) | 22, 49 only | n/a | `KEEP_PRIMARY` |
| `Shrine.goriyaku_tags` | M2M | through `temples_shrine_goriyaku_tags` | — | yes | no | 21, 22, 49 only | n/a (shadows have 0) | `KEEP_PRIMARY` |
| `Shrine.place_ref` | O2O | `place_ref` (Shrine side) | SET_NULL | yes | no | 101, 103, 104, 105 | on shadow delete, `PlaceRef` row is simply orphaned (harmless; `place_ref` is a cache table) | `DROP_SHADOW_ONLY` |
| `Favorite` | FK | `shrine` (null=True; alt `place_id`) | CASCADE | yes | **yes** | **0** on all targets | n/a (no rows) — if any appeared: `MOVE` + de-dupe on `UniqueConstraint(user, shrine)` | `MOVE` (contract only) |
| `Visit` | FK | `shrine` | CASCADE | yes | **yes** | **0** | n/a — else `MOVE` | `MOVE` (contract only) |
| `ShrineReflection` | FK | `shrine` | CASCADE | yes | **yes** | **0** | n/a — else `MOVE` | `MOVE` (contract only) |
| `Goshuin` (+ `GoshuinImage` via `Goshuin`) | FK | `shrine` (null=False) | CASCADE | yes | **yes** | **0** | n/a — else `MOVE` | `MOVE` (contract only) |
| `ShrineInteractionLog` | FK | `shrine` | CASCADE | yes | **yes** (analytics) | **1 on id 101, 1 on id 103** (`user_id=1`) | **YES** — `MOVE` to primary, or Mother Ship explicitly accepts CASCADE loss | `MOVE` / `HOLD_FOR_REVIEW` |
| `ActionEvent` | FK | `shrine` (null=True) | SET_NULL | yes | **yes** (analytics) | **0** | n/a (SET_NULL anyway) | `N_A` |
| `ConciergeThread` | FK | `main_shrine` (null=True) | SET_NULL | yes | **yes** | **0** | n/a (SET_NULL; thread survives) | `N_A` |
| `temples_shrine_deities` | legacy M2M table | `shrine_id` | — | yes (table) | no | 0 (table empty, no ORM model) | no | `N_A` |
| `Like` | FK | `shrine` | CASCADE | **NO** | yes | 0 (table absent) | no | `N_A` |
| `RankingLog` | FK | `shrine` | CASCADE | **NO** | no | 0 (table absent) | no | `N_A` |
| `ConciergeHistory` | FK | `shrine` (null=True) | SET_NULL | **NO** | yes | 0 (table absent) | no | `N_A` |

**Only `ShrineInteractionLog` requires a pre-delete relation migration**, and
only for ids 101 and 103 (1 row each). Every other user-owned relation has
**0 rows** on all P8 targets today; their migration rules are specified as a
**contract** (§12) in case rows appear before P8-A ships.

## 5. Spreadsheet Reconciliation (READ-ONLY; `[MS]`-sourced)

`CODEX_SESSION_SPREADSHEET_ACCESS = BLOCKED`. The following are
`[MS]`-verified facts already merged in prior audits — **no fresh
Spreadsheet read, no cell value invented, nothing written.**

Identity-match hierarchy applied: (1) id + verified identity → (2)
`official_name` / `name_jp` → (3) `official_address` / `address` → (4)
coordinate proximity → (5) Google Place / `place_ref` → (6) human review.

| Production target | Spreadsheet relationship | Evidence |
|---|---|---|
| id 22 給田六所神社 | **`MATCH`** | Spreadsheet has a 給田六所神社 row (identity `[MS]` via #2612); name + address align; the confirmed primary of the 22/101 pair. |
| id 101 給田六所神社 | **`SHADOW_DUPLICATE`** (no distinct Spreadsheet row) | #2612 `[MS]`: the confirmed duplicate pairs are 給田六所 {22 primary, 101 shadow} / 長太稲荷 {21 primary, 103 shadow}; **no Spreadsheet-side row corresponds to a Production shadow**. Join by name+address+coord, never id. |
| id 21 長太稲荷神社 | **`MATCH`** | Spreadsheet 長太稲荷神社 row `[MS]`; confirmed primary of the 21/103 pair. |
| id 103 長太稲荷神社 | **`SHADOW_DUPLICATE`** (no distinct Spreadsheet row) | as id 101. |
| id 49 富岡八幡宮 | **`MATCH`** | **Spreadsheet row id 49 = 富岡八幡宮** `[MS]` (#2612, tomioka §12). Spreadsheet id 49 has **no** `reference_latitude` / `reference_longitude` / `coordinate_delta_m` / `coordinate_status` populated `[MS]`. |
| id 104 富岡八幡宮 | **`SHADOW_DUPLICATE`** of the *shrine*; **NOT joinable to Spreadsheet id 104** | **Spreadsheet row id 104 = a QA fixture named `重複検証神社`** `[MS]` (`production-canonical-set-preflight.md` §11, tomioka §11) — an unrelated entity. |
| id 105 広島市 | **`NO_MATCH`** (`QA_FIXTURE_ONLY` / artefact) | Spreadsheet ids 101–105 are historical QA fixture rows `[MS]`; no Spreadsheet row identifies 広島市 as a shrine. |

**`PRODUCTION_ID ↔ SPREADSHEET_ID` MUST NOT be joined by id alone** — proven
by id 104: Production id 104 = a 富岡八幡宮 shadow; Spreadsheet id 104 = the
QA fixture `重複検証神社`. Different namespaces.

## 6. Duplicate Review — 101 ↔ 22 (給田六所神社)

| Signal | id 22 (primary) | id 101 (shadow) |
|---|---|---|
| `name_jp` | 給田六所神社 | 給田六所神社 (identical) |
| `address` | 日本、〒157-0064 …給田１丁目３−７ | identical |
| coordinate | 35.662443 / 139.5920237 | **byte-identical** (Δ 0 / 0) |
| `place_ref` | none | `ChIJl-MEepfxGGAR1Eo44p__GaE` — Google `place_of_worship` named 給田六所神社 at the same address, `synced_at` −0.5 s before 101's `created_at` |
| `created_at` | 2026-06-11 05:49:02 | 2026-06-11 07:18:01 (**+1.5 h**) |
| `updated_at` == `created_at` | no (0091 touched it) | **yes** (never touched) |
| `goriyaku` / tags | prose + `家内安全` | empty / none |
| Knowledge | 2 deity + 4 history (`source_confirmed`) + 2 Sources | 0 / 0 / 0 |
| user data | 0 | **1 `ShrineInteractionLog`** (`user_id=1`, `detail_view`, `ctx=map`, +4 s) |
| Spreadsheet | `MATCH` | `SHADOW_DUPLICATE` (no distinct row) |
| prior audit | primary `[MS]` #2612 §10 | confirmed shadow `[MS]` #2612 §10 |

**Classification: `SAME_REAL_SHRINE_DUPLICATE`.** Technically preferred
canonical row: **id 22** (data-bearing, earlier, Spreadsheet `MATCH`; §13).
**Technical recommendation: `KEEP_PRIMARY_REMOVE_SHADOW`** (drop id 101 after
moving its 1 interaction-log row to id 22).

## 7. Duplicate Review — 103 ↔ 21 (長太稲荷神社)

| Signal | id 21 (primary) | id 103 (shadow) |
|---|---|---|
| `name_jp` / `address` | 長太稲荷神社 / …上祖師谷１丁目３−１０ | identical / identical |
| coordinate | 35.660614 / 139.6017688 | **byte-identical** (Δ 0 / 0) |
| `place_ref` | none | `ChIJX19mq8nxGGARsA2kP4gX90M` — Google `place_of_worship` named 長太稲荷神社, `synced_at` −0.5 s before 103's `created_at` |
| `created_at` | 2026-06-11 05:49:02 | 2026-06-11 08:00:18 (**+2.2 h**) |
| `updated_at` == `created_at` | no (0091) | **yes** |
| `goriyaku` / tags | prose + `商売繁盛` / `五穀豊穣` | empty / none |
| Knowledge | 0 / 0 / 0 | 0 / 0 / 0 |
| user data | 0 | **1 `ShrineInteractionLog`** (`user_id=1`, `detail_view`, `ctx=map`, +4 s) |
| Spreadsheet | `MATCH` | `SHADOW_DUPLICATE` |
| prior audit | primary `[MS]` #2612 §10 | confirmed shadow `[MS]` #2612 §10 |

**Classification: `SAME_REAL_SHRINE_DUPLICATE`.** Preferred canonical row:
**id 21** (data-bearing — its `goriyaku` + tags are the shrine's only
content; earlier; Spreadsheet `MATCH`). **Technical recommendation:
`KEEP_PRIMARY_REMOVE_SHADOW`** (drop id 103 after moving its 1 interaction-log
row to id 21).

## 8. Duplicate Review — 104 ↔ 49 (富岡八幡宮)

**Why id-equality is invalid here:** **Production id 104** = a 富岡八幡宮
shadow row (this audit). **Spreadsheet id 104** = a QA fixture named
`重複検証神社` `[MS]` — a different entity. **Spreadsheet id 49** = 富岡八幡宮
`[MS]`, which corresponds to **Production id 49**. There is no id join
between the namespaces.

| Row | Identity | Evidence |
|---|---|---|
| Spreadsheet row id 104 | QA fixture `重複検証神社` | `[MS]` `production-canonical-set-preflight.md` §11 |
| Production id 104 | 富岡八幡宮 shadow (`place_ref`-only, zero-data) | this audit §3; merged `tomioka-hachimangu-identity-resolution.md` §11–§12 |
| Production id 49 | 富岡八幡宮 canonical primary (data-bearing) | this audit §3–§4; tomioka §5, §12; Spreadsheet id 49 = 富岡八幡宮 `[MS]` |

| Signal | id 49 (primary) | id 104 (shadow) |
|---|---|---|
| `name_jp` | 富岡八幡宮 | 富岡八幡宮 |
| `address` normalized | `東京都江東区富岡1-20-3` | `東京都江東区富岡1-20-3` (`NORMALIZED_MATCH`; = 江東区 `MUNICIPAL_OFFICIAL`) |
| coordinate | 35.6733 / 139.7967 | 35.6717809 / 139.799519 |
| coordinate Δ (49 − 104) | — | Δlat **+0.0015191**, Δlng **−0.0028190**, **≈ 305.6 m** (haversine) |
| `place_ref` | none | `ChIJK11I4BGJGGAR5mZswigcu58` — Google `place_of_worship` + `tourist_attraction`, name 富岡八幡宮, coordinate **equals** id 104's, 6.6 m from the published Wikipedia coordinate |
| `created_at` | 2026-06-11 05:49:02 | 2026-06-12 01:31:31 (**+~19.7 h**, next day) |
| `updated_at` == `created_at` | yes (never touched) | yes |
| `goriyaku` / tags | `勝運・商売繁盛` + `商売繁盛` / `勝運` | empty / none |
| Knowledge | 1 deity + 2 history (`high`, `source_confirmed`) + `shrine_official` Source | 0 / 0 / 0 |
| user data | 0 | 0 |
| Spreadsheet | `MATCH` (row id 49) | `SHADOW_DUPLICATE` of the shrine; **not** joinable to Spreadsheet id 104 |
| prior audit | primary; merged tomioka §12 | confirmed shadow; merged tomioka §11–§12 |

**Classification: `SAME_REAL_SHRINE_DUPLICATE`** (re-confirms the merged
`tomioka-hachimangu-identity-resolution.md` §12; the two structural
differences — 104 created next-day, 104's coordinate from its own geocode —
are explained there and do not indicate a second shrine). Preferred canonical
row: **id 49** (data-bearing, earliest, Spreadsheet `MATCH`).

**Technical recommendation: `KEEP_PRIMARY_REMOVE_SHADOW` — but coordinate-coupled.**
id 104 holds the **only accurate** coordinate + the `place_of_worship`
`place_ref`. Deleting id 104 alone would strip the good position, so id 49's
coordinate must be corrected **before or atomically with** the id-104
removal — via §16 **Design A** (a standalone P8-C applied first, after which
P8-A only **reads** id 49's coordinate for PRE validation and never mutates
it) **or** **Design B** (the coordinate update is P8-A's atomic step 1). The
two designs are **mutually exclusive**;
`NO_CHANGE_REQUIRED` (accept ~306 m) is also valid and leaves id 49's
coordinate as-is.

## 9. Artifact Review — id 105 `広島市`

| Attribute | Value |
|---|---|
| `name_jp` | 広島市 ("Hiroshima City") |
| `kind` | `shrine` (**mislabel** — it is a municipality) |
| `address` | `日本、広島県広島市` (prefecture + city only; no street) |
| coordinate | 34.3852894 / 132.4553055 (Hiroshima city centroid) |
| `place_ref` | `ChIJu0_z7giZWjURcvfBz1DO5Ac`, Google types **`["locality","political"]`** — an administrative area, **not** `place_of_worship` |
| `goriyaku` / tags / `history_theme` | empty / none / empty |
| Knowledge | 0 deity / 0 history / 0 Source |
| candidate eligibility | in `build_chat_candidates` pool for a **non-goriyaku** query (has coords + address, name not `テスト…`); scores 0 (0 tags) → never actually recommended |
| map / list / ranking / nearest | **served** — `PopularShrineListView`, `RankingAPIView`, `NearestShrinesAPIView`, `ShrineViewSet` query `Shrine.objects.all()` filtered only by `kind='shrine'`; `広島市` passes → appears as a card / map pin, sorted last (`popular_score=0`) |
| detail page | `/shrines/105` and `PublicShrineDetailView` render an empty "shrine" page for a city |
| admin | visible in the Shrine admin list |
| analytics / ranking participation | `views_30d = 0`, `popular_score = 0`, 0 `ShrineInteractionLog` / `ActionEvent` |
| user-owned relations | **0** across every table |

**Classification: `CONFIRMED_NON_SHRINE_ARTIFACT`.** A municipality row
accidentally created as a Shrine (`place_ref` type `locality/political`,
prefecture-only address, zero shrine data). **Technical recommendation:
`REMOVE_ARTIFACT`** (P8-B). No user data, no Knowledge, no runtime scoring
role; removal only stops it being served on display surfaces and aligns the
coverage-tool default denominator (§13).

## 10. id 49 富岡八幡宮 Identity / Coordinate Review

### Identity — **`IDENTITY_MATCH`**

Merged `tomioka-hachimangu-identity-resolution.md` §10–§12 established, and
this audit re-confirms: id 49's `name_jp` = 富岡八幡宮; its `address`
normalizes to `東京都江東区富岡1-20-3` = the 江東区 `MUNICIPAL_OFFICIAL`
address; Spreadsheet id 49 = 富岡八幡宮 `[MS]`; id 104's `place_of_worship`
`place_ref` independently identifies 富岡八幡宮 at that lot.

### Coordinate — **`COORDINATE_DRIFT`**

| Point | Coordinate | Source | Precision |
|---|---|---|---|
| **A** = id 49 stored | 35.6733, 139.7967 | manual seed on the pre-existing row | 4 dp (coarse) |
| **B** = id 104 stored | 35.6717809, 139.799519 | Google Place `ChIJK11I4BGJGGAR5mZswigcu58` (`place_of_worship`) geocode | 7 dp |
| **C** = id 104 `place_ref` coord | 35.6717809, 139.799519 | same Google Place record | 7 dp |
| **D** = published supplementary | 35.6717528, 139.7995833 | Wikipedia (EN) — corroboration only | — |

| Pair | Distance (haversine, WGS-84) |
|---|---|
| **A ↔ B** (id 49 vs id 104 / Google Place) | **305.6 m** |
| B ↔ C | 0.0 m |
| B ↔ D | 6.6 m (corroborates B/C) |
| A ↔ D | ~312 m |

**Deltas (A − B):** Δlat = **+0.0015191°**, Δlng = **−0.0028190°**,
≈ 305.6 m NW.

**Strongest reference: B / C** — id 104's coordinate. It (a) is a Google
`place_of_worship` geocode for 富岡八幡宮 at the confirmed municipal address,
(b) is 6.6 m from the independent published coordinate D, and (c) sits on the
real shrine grounds. id 49's coordinate A is a coarse manual seed ~306 m off
— the same defect class as `docs/audit/shrine-70-coordinate-correction.md`
(id 70 pointed ~250 m off). It is a **position-quality defect on the
primary**, not evidence of a second shrine.

**`P8_49_COORDINATE_ACTION` recommendation: UPDATE** id 49 to
`35.6717809, 139.799519` (adopt B/C). See P8-C (§16).

## 11. Runtime Blast Radius

Traced against actual code paths (`concierge_chat_candidates.build_chat_candidates`,
`shrine_qa_fixture_exclusion`, `shrine_knowledge_selector`, `evidence_gate`,
`concierge_chat` Reason builders, `temples/api/views/shrine.py`,
`behavior_funnel`, `concierge_history`, `knowledge_coverage_report`).

| Row | Recommendation candidate pool | Scoring / C1 / Need / Lead / Reason | Concierge / Compass | Shrine Detail API | Map / list / ranking / nearest | Favourites / Visits / Reflections / Goshuin | `ShrineInteractionLog` | Analytics (`behavior_funnel`) | Admin | Knowledge coverage | Classification |
|---|---|---|---|---|---|---|---|---|---|---|---|
| **21** | yes (2 tags) | `SCORING_USED` | used | `DISPLAY_USED` | `MAP_USED` / `DISPLAY_USED` | 0 rows | 0 | — | visible | counted (0-knowledge shrine) | `SCORING_USED, DISPLAY_USED, MAP_USED` |
| **22** | yes (1 tag) | `SCORING_USED` | used | `DISPLAY_USED` (2 deities + 4 histories) | `MAP_USED` | 0 | 0 | — | visible | counted (has knowledge) | `SCORING_USED, DISPLAY_USED, MAP_USED` |
| **49** | yes (2 tags) | `SCORING_USED` | used | `DISPLAY_USED` (1 deity + 2 histories) | `MAP_USED` (**at the drifted coordinate**) | 0 | 0 | — | visible | counted (has knowledge) | `SCORING_USED, DISPLAY_USED, MAP_USED` |
| **101** | only via non-goriyaku query; scores 0 → never recommended | **`SCORING_NOT_USED`** (0 tags → C1 NONE, `score_need`=0) | `NOT_USED` | `DISPLAY_USED` — `/shrines/101` renders (empty) | `MAP_USED` / `DISPLAY_USED` — duplicate 給田六所神社 pin/card (last) | 0 | **`USER_DATA_REFERENCED`** — 1 operator `detail_view` row; also read by `concierge_history` (per-user "already seen" check for user 1) & `behavior_funnel` counts | `ANALYTICS_USED` (1 row in funnel totals) | `ADMIN_ONLY` visible | **counted in the coverage-tool default (107)** as a 0-knowledge shrine | `SCORING_NOT_USED, DISPLAY_USED, MAP_USED, USER_DATA_REFERENCED, ANALYTICS_USED, ADMIN_ONLY` |
| **103** | as 101 | **`SCORING_NOT_USED`** | `NOT_USED` | `DISPLAY_USED` (empty) | `MAP_USED` / `DISPLAY_USED` — duplicate 長太稲荷神社 pin/card | 0 | **`USER_DATA_REFERENCED`** — 1 operator `detail_view` row | `ANALYTICS_USED` | `ADMIN_ONLY` | counted in default 107 | `SCORING_NOT_USED, DISPLAY_USED, MAP_USED, USER_DATA_REFERENCED, ANALYTICS_USED, ADMIN_ONLY` |
| **104** | as 101 | **`SCORING_NOT_USED`** | `NOT_USED` | `DISPLAY_USED` (empty) | `MAP_USED` / `DISPLAY_USED` — duplicate 富岡八幡宮 pin/card **at the correct coordinate** | 0 | 0 | — | `ADMIN_ONLY` | counted in default 107 | `SCORING_NOT_USED, DISPLAY_USED, MAP_USED, ADMIN_ONLY` |
| **105** | only via non-goriyaku query; scores 0 | **`SCORING_NOT_USED`** | `NOT_USED` | `DISPLAY_USED` — `/shrines/105` renders an empty "shrine" for a city | `MAP_USED` / `DISPLAY_USED` — `広島市` pin/card | 0 | 0 | — | `ADMIN_ONLY` | counted in default 107 | `SCORING_NOT_USED, DISPLAY_USED, MAP_USED, ADMIN_ONLY` |

**Not inferred from field presence** — every "DISPLAY_USED / MAP_USED" above
was traced to a view whose queryset is `Shrine.objects.all()` **without**
`exclude_qa_fixture_shrines` (only `build_chat_candidates` and
`knowledge_coverage_report` call that helper, and it filters by *name* — the
shadows' real names and `広島市` slip through).

**`RECOMMENDATION_IMPACT = NONE` for the P8 removal (shadows 101/103/104 +
artefact 105).** Those four rows are `SCORING_NOT_USED` — they carry 0
`goriyaku_tags`, and scoring reads only `goriyaku_tags`-GID intersection.
Removing them changes no candidate-eligibility, `score_need`, C1, ranking,
Need-match, Lead, or Reason output for any real shrine. The canonical
primaries **21 / 22 / 49 are `SCORING_USED`** (they carry the shrine's tags)
and are **not** touched by P8-A / P8-B.

## 12. User Data / Relation Migration Matrix

For the confirmed shadows **101, 103, 104**. "Primary" = 22, 21, 49
respectively.

| Relation | Primary state | Shadow state | Action | Conflict policy | User impact |
|---|---|---|---|---|---|
| `ShrineDeity` | 22: 2 · 21: 0 · 49: 1 | all 0 | `KEEP_PRIMARY` | n/a — **do not merge Facts**; shadows have none | none |
| `ShrineHistory` | 22: 4 · 21: 0 · 49: 2 | all 0 | `KEEP_PRIMARY` | n/a | none |
| `Shrine.goriyaku_tags` | 22: 1 · 21: 2 · 49: 2 | all 0 | `KEEP_PRIMARY` | n/a | none |
| `Shrine.goriyaku` (text) | populated on 21/22/49 | empty on shadows | `KEEP_PRIMARY` | n/a | none |
| `Shrine.place_ref` (O2O) | none on 21/22/49 | set on 101/103/104 | 101/103: `DROP_SHADOW_ONLY` (orphan the `place_ref` cache row — harmless). **104: `MOVE` to id 49** (attach 104's `place_ref` to id 49) **iff** the Mother Ship wants id 49 to gain the Google Place link; else `DROP_SHADOW_ONLY` | O2O uniqueness: clear the shadow's `place_ref_id` before/at delete | none (cache only) |
| `ShrineInteractionLog` | 0 on all primaries | **1 on 101, 1 on 103**, 0 on 104 | **`MOVE`** the 2 rows to id 22 / id 21 (`UPDATE … SET shrine_id = <primary> WHERE id IN (…)`), preserving `user_id`, `action_type`, `metadata`, `created_at` | no `UniqueConstraint` on this table → no conflict; if the Mother Ship deems operator `ctx=map` rows disposable, `DROP_SHADOW_ONLY` is an accepted alternative (explicit decision) | negligible — 2 operator (`user_id=1`) `detail_view` rows; end users unaffected |
| `ActionEvent` | 0 | 0 | `N_A` (SET_NULL anyway) | — | none |
| `ConciergeThread.main_shrine` | 0 | 0 | `N_A` (SET_NULL; thread survives) | — | none |
| `Favorite` / `Visit` / `ShrineReflection` / `Goshuin` | 0 | **0** | **`MOVE` (contract)** — if any row appears before P8-A ships: `UPDATE … SET shrine_id = <primary>`; then de-duplicate against `UniqueConstraint(user, shrine)` (`Favorite`) — on collision, keep the **older** `created_at`, drop the newer duplicate; preserve `user_id` + timestamps | `Favorite`: `uniq_favorite_user_shrine`; `Goshuin`/`Visit`/`Reflection`: none | none today; contract protects future rows |
| `Like` / `RankingLog` / `ConciergeHistory` | tables absent in Prod | absent | `N_A` | — | none |
| `temples_shrine_deities` (legacy M2M) | 0 | 0 | `DROP_SHADOW_ONLY` (table-level; empty everywhere) | — | none |

**Counters.** The only counter-like fields are `Shrine.views_30d`,
`favorites_30d`, `popular_score`, `last_popular_calc_at` — **all 0 / NULL on
every target**, and `RankingLog` (per-day view/like counts) **does not exist
in Production**. So **counter policy is moot for the current data**
(`PRIMARY_ONLY` trivially — the primary's 0 is kept; nothing to sum or
merge). If the Mother Ship wants a rule recorded for future counter columns:
`PRIMARY_ONLY` for `popular_score` / `last_popular_calc_at` (recomputed by
`recalc_popular_shrines`), `SUM` for raw view/favourite tallies — **flagged
as a product-semantics decision, not chosen here.**

**Knowledge.** Not merged. Shadows have 0 Facts / 0 Sources; primaries keep
theirs untouched. No Fact-content or Source-provenance rewrite anywhere in
P8.

## 13. Canonical Denominator Impact

`P8_CANONICAL_DENOMINATOR_STATUS = CONFIRMED_103` — fresh evidence matches
the merged value; not redefined here.

| Term | CURRENT `[prod]` | PROPOSED (P8-A + P8-B applied) | Note |
|---|---|---|---|
| raw Production `Shrine` rows | **108** | **104** (−3 shadows −1 artefact) | 106/107/108 are real (Batch 17, 2026-08-23) |
| QA fixture rows (name convention) | 1 — id 102 `テスト確認神社 20260611` | 1 (unchanged — id 102 out of P8 scope) | excluded by `exclude_qa_fixture_shrines` (name) |
| non-shrine artefact rows | 1 — id 105 `広島市` | **0** | P8-B removes it |
| duplicate-shadow rows | 3 — id 101, 103, 104 | **0** | P8-A removes them |
| **canonical real-shrine identities** | **103** | **103** (unchanged) | identity count is invariant — the removed rows were never canonical |
| Recommendation candidate denominator (effective) | 103 real + leakage of 101/103/104/105 into non-goriyaku queries | 103, no leakage | shadows/artefact currently enter the pool but score 0 |
| Knowledge coverage tool — **default** `audit_target_shrines` (`scope = qa_filtered_db`) | **107** (108 − id 102 only; 101/103/104/105 **not** name-excluded) | **103** (108 − id 102 − id 105 − 3 shadows) | P8 removal makes the default denominator equal the canonical 103 **without a policy change** |
| Knowledge coverage tool — **explicit canonical scope** | 103 (already) | 103 | unchanged; P9 (`#2615`) made scope injectable |
| geographic coverage denominator | tracks the same Shrine population; 广島市 currently adds a spurious Hiroshima point | −1 spurious point; −3 duplicate points | display-map only |

**Why the canonical denominator stays 103:** the four rows P8 removes
(101, 103, 104, 105) were **already excluded** from
`UNIQUE_REAL_SHRINE_IDENTITIES` by #2612 / #2613 / tomioka. Deleting them
makes the raw table and the coverage-tool *default* converge on 103; it does
not move the canonical identity count. No fresh evidence contradicts 103, so
no `REVIEW_REQUIRED`.

## 14. P8-A Remediation Design — Duplicate Shadows (101, 103, 104)

**Design only. Not implemented.**

### `P8_A_PRESTATE_POLICY = FAIL_CLOSED`

P8-A is a scoped remediation of a **specific audited Production state**. For
every Mother-Ship-approved pair, the migration must verify that the pair
matches its **exact approved PRE state** before any mutation. **Unexpected
state aborts the migration (`RAISE`) before any write** — it is **not**
treated as a "safe successful no-op", it is **not** described as
"idempotent after deletion", and forward must **not** be recordable as
applied when a mismatch is seen. Do not repair or guess.

The single exception is the **applicability boundary** (below): a fresh /
empty migration lineage where the audited Production subject *cannot* exist
(no row at the pk, no row with the audited identity anywhere) may be a
**narrowly documented clean no-op**. Absence produced *by a prior successful
P8-A run* is **not** the same state and must not reuse that no-op path.

### Preconditions (exact PRE dimensions — all must match, else `RAISE` / `ABORT`)

For each approved shadow pair:

1. **primary identity matches** — pk + exact `name_jp` + exact `address`
   (+ for id 49: 1 deity + 2 histories present).
2. **shadow identity matches** — pk + exact `name_jp` + exact `address`.
3. **expected `place_ref` matches** — shadow `place_ref_id` == the audited
   Google `place_id` (101 `ChIJl-MEepfxGGAR1Eo44p__GaE`, 103
   `ChIJX19mq8nxGGARsA2kP4gX90M`, 104 `ChIJK11I4BGJGGAR5mZswigcu58`).
4. **expected zero-data state matches** — shadow has 0 `ShrineDeity` / 0
   `ShrineHistory` / 0 Source / 0 `goriyaku_tags` / empty `goriyaku` /
   `updated_at == created_at`.
5. **expected relation counts match** — shadow: 0 `Favorite` / 0 `Visit` /
   0 `ShrineReflection` / 0 `Goshuin` / 0 `ActionEvent` / 0
   `ConciergeThread.main_shrine`.
6. **expected `ShrineInteractionLog` state matches** — **exactly 1** row on
   id 101 and **exactly 1** on id 103 (`action_type='detail_view'`,
   `user_id=1`), **0** on id 104. A count / attribute mismatch → `ABORT`.
7. **expected user-owned reference state matches** — no user-owned row
   (favourite / visit / reflection / goshuin) on any shadow. Any such row →
   `ABORT` (do not auto-move it without an explicit Mother Ship decision).
8. **coordinate-coupling requirement for id 104 matches** — id 104's
   coordinate == its audited value `35.6717809, 139.799519`, **and** id 49's
   coordinate matches what the chosen delivery design (§16) expects:
   - **Design A** (independent P8-C ran first): P8-A **reads** id 49's
     coordinate here and requires `35.6717809, 139.799519`; if it is still
     `35.6733, 139.7967` → `ABORT` (run P8-C first). P8-A performs **no**
     coordinate write in forward or reverse.
   - **Design B** (folded): id 49 == the audited drifted value `35.6733,
     139.7967`; P8-A step 1 updates it, fail-closed on that exact value.
   - **`NO_CHANGE_REQUIRED`**: id 49 == `35.6733, 139.7967`; P8-A reads and
     leaves it (no write).
   Any id 49 coordinate not matching the design's expected value → `ABORT`.

If an approved subject exists but **any** field/relation above differs:
`RAISE` / `ABORT`. Do not repair, do not guess, do not proceed with the
other pairs from a partially-mutated transaction (the whole `atomic()`
block rolls back).

### Applicability boundary (the only clean no-op)

If, at apply time, **no row exists at the approved pk and no row with the
approved shadow identity (`name_jp` + `address` + `place_ref_id`) exists
anywhere**, and the migration lineage shows P8-A has **never** been applied
in this environment (fresh DB / test DB seeded without the shadows), the pair
is a **documented clean no-op** — recorded explicitly as
`APPLICABILITY_BOUNDARY_FRESH_LINEAGE`, distinct from a mismatch. This path
exists so the migration runs on a fresh local/CI DB that never had the
Production shadows; it is **not** reachable after a real P8-A run deleted the
rows (that history makes reverse — not a re-forward — the correct operation).

### Migration number / sequencing

Confirmed against `develop` at implementation time — as of this audit the
highest is `0098_remove_stray_test_source_id1` (PR #2628), so P8 migrations
would start at **`0099`**. `0095`–`0098` are merged to `develop` but
**unapplied to Production** (ledger latest = `0094`) — sequencing decision
for the Mother Ship, §19.

### Relation-migration order (per pair, inside one `atomic()` block)

1. (104 only) copy `latitude` / `longitude` (and optionally `place_ref_id`)
   from id 104 → id 49 **iff** id 49's coordinate is still the drifted A and
   the Mother Ship chose `UPDATE` (P8-C).
2. `ShrineInteractionLog`: `UPDATE … SET shrine_id = <primary> WHERE
   shrine_id = <shadow>` — after Precondition 6 confirmed exactly 1 row on
   id 101 and 1 on id 103 (0 on id 104, so this UPDATE legitimately affects
   0 rows for that pair — an audited zero, not a mismatch).
3. `Favorite` / `Visit` / `ShrineReflection` / `Goshuin` / `ActionEvent` /
   `ConciergeThread.main_shrine`: Preconditions 5 & 7 already confirmed these
   are 0 on every shadow — so this step legitimately does nothing. (The §12
   `MOVE` + `Favorite` de-dupe contract is retained for the case a future
   Mother-Ship-approved PRE state *includes* such rows.)
4. Clear the shadow's `place_ref_id` (O2O) — either re-point to the primary
   (104 → 49, if chosen) or set NULL (101/103).
5. Delete the shadow row **only if** a final guard passes: shadow still
   zero-data, no remaining `ShrineDeity` / `ShrineHistory` / `Favorite` /
   `Visit` / `ShrineReflection` / `Goshuin` / `ShrineInteractionLog` /
   `goriyaku_tags` rows, `name_jp`/`address` unchanged from the audited value.

### Canonical identity guards (never act by pk alone)

- Guards are the PRE dimensions above. On a mismatch the migration **raises**
  (aborts the `atomic()` block) — it does **not** silently no-op a
  mismatched-but-present subject. This is stricter than, and the same
  contract class as, the P6 / `0098` and `0097` (PR #2629) fail-closed
  precondition corrections.

### Reverse-state strategy — deterministic static audited data (no ephemeral forward state)

A `RunPython` forward function's local variables **do not survive** until
reverse. Reverse must reconstruct the PRE state from data that is actually
available:

- **Strategy A (preferred, sufficient here): static audited snapshot baked
  into the migration module.** The shadow rows' full field values are known
  and fixed from this audit — bake a constant per pair:
  `{pk_hint, name_jp, address, latitude, longitude, place_ref_id,
  created_at, kind='shrine'}` for 101 / 103 / 104, plus the corrected id 49
  coordinate. Reverse re-creates each shadow from its constant (a **new pk** —
  pk is not identity; document this) and re-establishes its `place_ref`.
- **The 2 `ShrineInteractionLog` rows are identified by stable audited
  semantics, not by forward-run memory:** `shrine_id ∈ {21, 22}` (post-move)
  **AND** `user_id = 1` **AND** `action_type = 'detail_view'` **AND**
  `metadata->>'ctx' = 'map'` **AND** `created_at` == the audited value
  (`2026-06-11 07:18:05` for the id-101 row, `2026-06-11 08:00:22` for the
  id-103 row). Reverse moves exactly those back to the re-created shadows.
  Forward's `MOVE` is `UPDATE … SET shrine_id = <primary> WHERE` that same
  audited predicate (before the move it selects on the shadow's `shrine_id`).
- **Strategy B (only if A is judged insufficient): an explicitly persisted
  migration-owned marker** — e.g. a `note`/audit row the migration writes and
  reverse reads. Do **not** rely on anything that is not persisted.
- Reverse is exact for identity + relations; pk is best-effort (new pk) and
  documented — same contract as `0095` / `0096`.

### Reverse precondition

Reverse may assume the **exact approved PRE contract held** only because
forward `RAISE`s on any mismatch (it is never recorded as applied otherwise).
Reverse restores **only** the state this migration owns (the 3 shadow rows it
deleted, the 2 interaction-log rows it moved, and — if bundled — id 49's
coordinate). It must **not** re-create a shadow when a row with that shadow
identity already exists (guard reverse too), and it must **not** run on a
lineage that only ever hit the `APPLICABILITY_BOUNDARY_FRESH_LINEAGE` no-op.

### Exact deletion conditions (unchanged intent, restated under FAIL_CLOSED)

Delete shadow `S` (pair primary `P`) only after **all** PRE dimensions
(§Preconditions 1–8) have passed for that pair and steps 1–4 completed in the
same transaction. Any deviation detected at any step → `RAISE` → whole
`atomic()` block rolls back, nothing deleted.

### Rollback behaviour

After a **successfully recorded** P8-A, `migrate temples <prev>` re-creates
all three shadows from the static audited snapshots (new pks) and moves the 2
audited interaction-log rows back. Coordinate / `place_ref` changes to id 49
(if bundled) reverse to A / NULL. Reverse is a **no-op** for a pair whose
shadow identity already exists, and for a lineage that only ever hit the
fresh-lineage applicability boundary.

### Tests (a P8-A PR must add) — under `FAIL_CLOSED`

Valid path:

1. **valid forward** — each shadow removed; each primary's `ShrineDeity` /
   `ShrineHistory` / `goriyaku` / `goriyaku_tags` **unchanged**; the 2
   `ShrineInteractionLog` rows now point at id 22 / id 21 with `user_id` /
   `action_type` / `metadata` / `created_at` preserved.
2. **valid forward → reverse restores the exact audited PRE state** — 3
   shadow rows back (audited `name_jp` / `address` / coordinate /
   `place_ref_id`; new pks allowed), 2 interaction-log rows back on the
   shadows, id 49 coordinate back to A (if bundled).
3. **valid forward → reverse → forward is deterministic** (same end state as
   after test 1).
4. `Favorite` collision path: seed a favourite on both shadow and primary
   for one user ⇒ after migrate, exactly one row, older `created_at` kept.
5. other shrines untouched (spot-check a real shrine + id 105).
6. Recommendation snapshot for 給田六所神社 / 長太稲荷神社 / 富岡八幡宮
   byte-identical before/after (`SCORING_NOT_USED` targets removed;
   `SCORING_USED` primaries untouched).
7. Knowledge-coverage default denominator: 107 → 104 (before P8-B) exactly.

Abort path (each must `raise` and leave the DB **byte-unchanged**):

1. **wrong primary identity** (primary renamed / address changed / id 49
   missing its deity+histories) → raises / aborts.
2. **wrong shadow identity** (shadow renamed / address changed / different
   `place_ref_id`) → raises / aborts.
3. **unexpected shadow data** (shadow has a `ShrineDeity` / `ShrineHistory`
   / `goriyaku_tags` / non-empty `goriyaku` / `updated_at != created_at`) →
   raises / aborts.
4. **`ShrineInteractionLog` count / attribute mismatch** (0 or 2 rows on a
   shadow, or a row with a different `user_id` / `action_type` / `ctx`) →
   raises / aborts.
5. **unexpected user-owned reference** (a favourite / visit / reflection /
   goshuin on a shadow) → raises / aborts.
6. **id 104 coordinate-coupling not satisfied** (id 49 coordinate is neither
   A nor B) → raises / aborts.
7. **failed forward leaves the DB unchanged** — after any abort test, every
   row count and every target row is identical to before the migration ran
   (the whole `atomic()` block rolled back).

Applicability boundary:

1. **fresh / empty lineage** — on a DB where no row exists at the approved
   pks and no row with the approved shadow identity exists anywhere, and
   P8-A has never been recorded applied, forward is a documented clean
   no-op (`APPLICABILITY_BOUNDARY_FRESH_LINEAGE`); reverse on that lineage
   is also a no-op (does **not** create shadows).
2. **absence-after-cleanup is NOT the boundary** — after a valid forward
   deleted the shadows, re-running forward is **not** a "successful no-op":
   it either detects the recorded-applied state and is inert, or (if
   re-invoked) raises rather than silently re-passing; the correct operation
   on that lineage is reverse.

### Production deployment gate

Read-only ledger check that `temples` is at the expected migration; a dry-run
plan; post-deploy verification that raw `Shrine` count dropped by exactly 3,
canonical identity count still 103, and `SELECT count(*) FROM
temples_shrineinteractionlog` unchanged (moved, not deleted).

### Delivery mechanism comparison

| Mechanism | Assessment |
|---|---|
| **reversible data migration** (`RunPython`, scoped, identity-guarded) | Matches repo convention (0090–0098 are all scoped data migrations). Version-pinned, CI-tested, atomic, reversible, ledgered, single authorized `migrate` path. Handles the `ShrineInteractionLog` move + guarded delete in one transaction. **Recommended.** |
| management command | one-off, no ledger, no automatic reverse, easy to misrun; repo commands are for repeatable ingestion, not one-shot cleanup. Rejected. |
| manual Production edit | no guard, no test, no reverse, no audit trail; contradicts `migration_safety` posture. Rejected. |

**`P8_DELIVERY` recommendation:** `SPLIT_MIGRATIONS` — P8-A (shadows) and
P8-B (artefact) as two independent reversible migrations. The coordinate
change is handled by **exactly one** of §16's mutually exclusive designs:
**Design A** (a standalone P8-C migration, applied before P8-A; P8-C is the
only migration that mutates id 49's coordinate, and P8-A only reads it for
fail-closed PRE validation — never writes it, in forward or reverse) **or**
**Design B** (no standalone P8-C; the coordinate update is P8-A's atomic
step 1). **Both mechanisms must never coexist in one migration lineage.**
**Not selected — Mother Ship decision.**

## 15. P8-B Remediation Design — Non-shrine Artefact (id 105 `広島市`)

**Design only. Not implemented.**

### `P8_B_PRESTATE_POLICY = FAIL_CLOSED`

Same principle as P8-A. When the audited subject **exists**, the migration
requires its **exact approved PRE state** and **raises / aborts** on any
mismatch — a present-but-different id 105 is **not** a "safe successful
no-op". Forward is not recordable as applied on a mismatch. The only clean
no-op is the **applicability boundary**: a fresh / empty lineage where no row
exists at pk 105 and no row with the audited artefact identity
(`name_jp='広島市'` + `address` + `place_ref_id`) exists anywhere, and P8-B
has never been recorded applied. Absence produced by a prior successful P8-B
run is **not** that state (reverse is the correct operation there).

### Exact PRE dimensions (all must match, else `RAISE` / `ABORT`)

- pk 105 **and** `name_jp == '広島市'` **and** `address == '日本、広島県広島市'`
  **and** `place_ref_id == 'ChIJu0_z7giZWjURcvfBz1DO5Ac'` **and** the
  `place_ref` snapshot `types` contain `locality` (and not
  `place_of_worship`).
- 0 `ShrineDeity` / 0 `ShrineHistory` / 0 Source / 0 `goriyaku_tags` / empty
  `goriyaku`.
- **0 rows** in every user-owned / analytics table (`Favorite`, `Visit`,
  `ShrineReflection`, `Goshuin`, `ShrineInteractionLog`, `ActionEvent`,
  `ConciergeThread.main_shrine`). Any non-zero → `ABORT` (do **not** auto-move
  a real user row — there is no primary to move it to; escalate to the
  Mother Ship).

### Deletion + reverse

- All PRE dimensions pass ⇒ delete pk 105 inside `atomic()`; orphan its
  `place_ref` cache row (harmless). Any deviation → `RAISE` → rollback,
  nothing deleted.
- **Reverse-state strategy:** a static audited snapshot baked into the
  migration module (`kind='shrine'`, `name_jp='広島市'`, `address`,
  `latitude 34.3852894`, `longitude 132.4553055`,
  `place_ref_id='ChIJu0_z7giZWjURcvfBz1DO5Ac'`) — no ephemeral forward state.
- **Reverse precondition:** runs only after a forward whose exact PRE
  contract passed and was recorded applied. Reverse is a **no-op** if a row
  with the artefact identity already exists, and on a lineage that only hit
  the fresh-lineage boundary.

### Coverage / count effects

Raw `Shrine` 108 → 107 (with P8-A: → 104); coverage-tool default denominator
107 → 106 (with P8-A: → 103); `source_type` / knowledge metrics unchanged
(105 had none); one spurious Hiroshima map point removed. Canonical identity
count **unchanged (103)**.

### Tests — under `FAIL_CLOSED`

Valid: valid forward removes the artefact; valid forward → reverse restores
the exact audited snapshot; forward → reverse → forward deterministic; a
real shrine and the P8-A primaries untouched; coverage default denominator
delta exactly −1.
Abort (each must `raise`, DB byte-unchanged): wrong id-105 identity
(`name_jp` / `address` / `place_ref_id` differ); `place_ref` type is
`place_of_worship` not `locality`; any `ShrineDeity` / `ShrineHistory` /
`goriyaku_tags` present; **any user-owned / analytics row present** (seed a
favourite → migration raises, does **not** silently `HOLD`-skip); failed
forward leaves the DB unchanged.
Applicability boundary: fresh / empty lineage (no pk 105, no artefact
identity anywhere, never recorded applied) → documented clean no-op;
absence-after-cleanup is **not** that path.

## 16. P8-C Remediation Design — id 49 Coordinate

**Coordinate remediation IS required** (`COORDINATE_DRIFT`, §10) — **but it
is a low-severity position-quality defect and its necessity is a Mother Ship
call**, so this is a design, not an obligation.

- **Trusted source:** id 104's Google `place_of_worship` PlaceRef
  (`ChIJK11I4BGJGGAR5mZswigcu58`) coordinate = **`35.6717809, 139.799519`**
  (= its own stored coordinate; 6.6 m from the published Wikipedia
  coordinate; on the shrine grounds at the `MUNICIPAL_OFFICIAL` address).
  No paid API call — the value already exists in Production (`place_ref`
  table + id 104 row).
- **Expected old coordinate:** `35.6733, 139.7967`.
- **Expected new coordinate:** `35.6717809, 139.799519`.
- **Distance delta:** ≈ **305.6 m** (Δlat +0.0015191, Δlng −0.0028190).
- **`P8_C_PRESTATE_POLICY = FAIL_CLOSED` (no "already-corrected" no-op).**
  For an intended database where Shrine id 49 **exists**, forward may run
  **only if all**: pk == 49 **and** `name_jp == '富岡八幡宮'` **and**
  `address` normalizes to `東京都江東区富岡1-20-3` **and** the current
  coordinate is **exactly** the audited old value `35.6733, 139.7967`. If
  id 49 already holds `35.6717809, 139.799519` (or any third value), forward
  **`RAISE`s / `ABORT`s** — it is **not** treated as a successful no-op and
  is **not** recorded as applied. (Reason: a recorded-applied forward must
  imply id 49 held the exact old coordinate, so that reverse can restore it
  from the exact new coordinate without creating drift that never existed.)
  This mirrors `0094_fix_shrine_70_coordinates` and the P6 / `0097` (PR
  #2629) / `0098` fail-closed corrections.
- **Applicability boundary — `PENDING_IMPLEMENTATION_REVIEW`.** Coordinate
  state is a single scalar pair; reverse **cannot** distinguish
  "old→new by this migration" from "already-new, untouched" purely from the
  observable value. Therefore:
  - The **only** candidate clean no-op is **subject genuinely absent** (no
    row at pk 49 and no row whose identity matches 富岡八幡宮 anywhere) on a
    fresh migration lineage that never recorded P8-C applied — and even that
    is offered **only if** a fresh-schema / test DB needs it. "id 49 exists
    with the corrected coordinate" is **explicitly not** a boundary.
  - If subject-absent reverse still cannot be made symmetric from observable
    DB state, P8-C **must** use a persisted migration-owned marker (Strategy
    B of §14) or **omit the clean-no-op path entirely** and rely on Django's
    migration ledger (a recorded-applied P8-C is the only state from which
    reverse runs). Prefer the ledger-only contract.
- **Reverse contract.** A successfully applied forward implies id 49 held the
  exact audited old coordinate. Reverse restores `35.6733, 139.7967` **only
  from the exact new coordinate `35.6717809, 139.799519`**. If reverse sees
  any other value it **`RAISE`s / `ABORT`s** (or uses the repository's
  documented reverse fail-closed behaviour) — it does **not** silently
  overwrite an unexpected value.
- **Map / recommendation regression tests:** id 49 still appears in
  `NearestShrinesAPIView` / map for a Monzen-nakacho query (now at the
  correct spot); `build_chat_candidates` distance for a nearby `lat`/`lng`
  shifts by ~306 m (assert the new distance); scoring / Reason / Knowledge
  unchanged (coordinate is not a scoring input); `PopularShrineListView`
  ordering unchanged.

### Two mutually exclusive delivery designs (never both in one lineage)

Exactly one of the following is chosen. **A single migration lineage must
never contain both an independent P8-C migration and a P8-A that also mutates
id 49's coordinate.**

#### Design A — independent P8-C migration

Coordinate responsibility split:

- **P8-C is the ONLY migration that MUTATES `Shrine.latitude` / `longitude`
  for id 49** (`35.6733, 139.7967` → `35.6717809, 139.799519`), fail-closed
  on the exact old value per above.
- **P8-A MAY and MUST READ id 49's `latitude` / `longitude` — but ONLY for
  fail-closed PRE validation** (its Precondition 8). P8-A **MUST NOT**
  `UPDATE`, copy, restore, or otherwise mutate id 49's coordinate in forward
  **or** reverse.

Steps:

1. P8-C updates id 49's coordinate, fail-closed on the exact old value.
2. P8-A runs **later**.
3. P8-A **reads** id 49's coordinate for its Precondition 8 check and
   performs **zero** coordinate writes.
4. P8-A handles **only** the shadow relations / `place_ref` cleanup /
   deletion per the Mother Ship decision (for id 104, `place_ref` is
   `DROP_SHADOW_ONLY` or moved to id 49 — but the *coordinate* is already
   correct from P8-C).
5. P8-A's Precondition 8 (§14) requires the **exact corrected value**
   `35.6717809, 139.799519` **before** shadow id 104 deletion (P8-C already
   applied). If id 49 is still at the old / drifted coordinate → P8-A
   `RAISE`s / `ABORT`s (P8-C was skipped — run it first).
6. **P8-A reverse MUST NOT change id 49's coordinates** in Design A — reverse
   re-creates the shadow rows / moves the interaction-log rows only; the
   corrected coordinate stays as P8-C left it (P8-C's own reverse is the only
   thing that restores the old coordinate).

#### Design B — coordinate folded into P8-A

1. **No independent P8-C migration exists.**
2. P8-A validates id 49's exact old coordinate `35.6733, 139.7967` **and**
   id 104's trusted coordinate `35.6717809, 139.799519`.
3. P8-A updates id 49 to the trusted coordinate as part of the same
   `atomic()` remediation (its step 1).
4. P8-A then deletes id 104 after every guard (§14 Preconditions 1–8) passes.
5. Reverse restores **both** — id 104 (from its static audited snapshot) and
   id 49's old coordinate `35.6733, 139.7967` (from the exact new value,
   fail-closed).

**If the Mother Ship judges ~306 m acceptable for this app's map
granularity:** `P8_C_ACTION = NO_CHANGE_REQUIRED` — no coordinate migration
in either design; P8-A then treats id 104's `place_ref` per the Mother Ship
decision and leaves id 49's coordinate as the audited drifted value (its
Precondition 8 checks for `35.6733, 139.7967`).

### Tests (a P8-C PR — or the folded P8-A coordinate step — must add)

1. **exact old PRE → forward updates to new** — id 49 at `35.6733, 139.7967`
   ⇒ after forward, `35.6717809, 139.799519`.
2. **already-corrected PRE → forward raises** — id 49 at `35.6717809,
   139.799519` ⇒ forward `raise`s; DB unchanged.
3. **wrong identity → forward raises** — pk 49 renamed / address changed ⇒
   `raise`; DB unchanged.
4. **unexpected third coordinate → forward raises** — id 49 at any value
   other than the exact old pair ⇒ `raise`; DB unchanged.
5. **failed forward leaves the DB unchanged** — after tests 2–4, id 49's row
   is byte-identical to before.
6. **valid forward → reverse restores the exact old coordinate** —
   `35.6717809, 139.799519` → `35.6733, 139.7967`.
7. **valid forward → reverse → forward is deterministic** (ends at the new
   coordinate).
8. **reverse from an unexpected coordinate does not overwrite it** — seed
   id 49 with a third value, run reverse ⇒ `raise` / documented reverse
   fail-closed; the third value is **not** overwritten.
9. **independent-P8-C + P8-A sequencing does not apply the coordinate update
   twice** — after Design A's P8-C, P8-A **reads** id 49's coordinate for
   PRE validation but performs **zero** coordinate writes; both P8-A forward
   and P8-A reverse leave id 49 at the corrected `35.6717809, 139.799519`.
10. **folded (Design B) has no independent P8-C migration** — the migration
    lineage contains no standalone P8-C; the coordinate change is P8-A's
    step 1 and its reverse restores the old coordinate together with id 104.

## 17. Risks / Blockers

| # | Risk / blocker | Mitigation |
|---|---|---|
| 1 | **id 104 holds the only accurate 富岡八幡宮 coordinate + `place_of_worship` `place_ref`.** Deleting it without first correcting id 49's coordinate loses the good position. | §16 **Design A** (standalone P8-C is the only migration that mutates id 49's coordinate; P8-A only reads it for PRE validation, never writes it in forward or reverse) **XOR** **Design B** (coordinate update = P8-A atomic step 1). Never both in one lineage. `NO_CHANGE_REQUIRED` also valid. Hard precondition — §14 Precondition 8, §16. |
| 2 | `0095`–`0098` are **merged to `develop` but unapplied to Production** (ledger latest = `0094`). A new P8 migration's number (`0099`+), `dependencies`, and deploy order interact with them. | Mother Ship decides sequencing (§19). Each P8 migration is **`FAIL_CLOSED`**: when the audited Production subject is present it must match its exact approved PRE state or `RAISE` (never a silent successful no-op / "idempotent after deletion"). For P8-A / P8-B the only clean no-op is the narrowly documented fresh/empty **subject-absent** boundary (§14, §15). **P8-C has no "already-corrected" no-op** — an id 49 already at the corrected coordinate `RAISE`s; P8-C prefers a ledger-only contract (§16). Same contract class as the P6 / `0097` (PR #2629) / `0098` corrections. |
| 3 | 2 `ShrineInteractionLog` rows on 101/103 are **user-owned** (`user_id=1`). CASCADE would delete them silently. | P8-A explicitly `MOVE`s them (§12). Mother Ship may instead accept the loss (operator `ctx=map` rows) — an explicit decision, not a default. |
| 4 | Display endpoints (`Popular`, `Ranking`, `Nearest`, `ShrineViewSet`, `PublicShrineDetailView`) **do not** call `exclude_qa_fixture_shrines`. Even after P8, a *future* mis-created row would leak again. | Out of P8 scope, but recorded: consider centralising the canonical filter in a manager/queryset. **Not** a P8 change. |
| 5 | `CODEX_SESSION_SPREADSHEET_ACCESS = BLOCKED`. | All Spreadsheet facts are `[MS]`-verified & merged; every identity was resolvable without a fresh read. No blocker. |
| 6 | Local dev DB PK drift (`DEV_DB_PK_DRIFT_SCOPE = LOCAL_DEV_ONLY_CONFIRMED`). | All P8 migrations match by identity fields, never pk. |
| 7 | id 21 / id 22 tags shown here predate `0097` (P5-DATA). | P8 does not touch `goriyaku` / tags; the two migrations are independent. |

## 18. Technical Findings (evidence-final)

| # | Finding | Status |
|---|---|---|
| T1 | 101 ↔ 22 = `SAME_REAL_SHRINE_DUPLICATE`; 101 shadow, 22 canonical primary | **FINAL** (byte-identical coord + address + name; `place_of_worship` `place_ref`; zero-data; #2612 `[MS]`) |
| T2 | 103 ↔ 21 = `SAME_REAL_SHRINE_DUPLICATE`; 103 shadow, 21 canonical primary | **FINAL** (same basis) |
| T3 | 104 ↔ 49 = `SAME_REAL_SHRINE_DUPLICATE`; 104 shadow, 49 canonical primary | **FINAL** (re-confirms merged tomioka §12; `NORMALIZED_MATCH` address + `place_of_worship` `place_ref` + `SHADOW_PATTERN_MATCH=STRONG`) |
| T4 | id 105 `広島市` = `CONFIRMED_NON_SHRINE_ARTEFACT` | **FINAL** (`place_ref` types `locality/political`; prefecture-only address; zero data) |
| T5 | id 49 identity = `IDENTITY_MATCH` | **FINAL** |
| T6 | id 49 coordinate = `COORDINATE_DRIFT` ≈ 305.6 m from the trusted reference `35.6717809, 139.799519` | **FINAL** (measurement); remediation necessity = Mother Ship |
| T7 | User-owned rows on any P8 target = **2** `ShrineInteractionLog` (id 101, id 103; `user_id=1`, operator `ctx=map`). Everything else = 0. | **FINAL** |
| T8 | id 21 / 22 / 49 are `SCORING_USED` (carry `goriyaku_tags`); id 101 / 103 / 104 / 105 are `SCORING_NOT_USED` (0 `goriyaku_tags`). Removing the four `SCORING_NOT_USED` targets (shadows 101/103/104 + artefact 105) has `RECOMMENDATION_IMPACT = NONE` and **zero** Knowledge-content impact; the `SCORING_USED` primaries 21/22/49 are not touched by P8-A / P8-B | **FINAL** (traced code paths §11) |
| T9 | `UNIQUE_REAL_SHRINE_IDENTITIES = 103`; coverage-tool **default** denominator is currently **107** and would become **103** after P8-A + P8-B **without a policy change** | **FINAL** |
| T10 | `temples_like` / `temples_rankinglog` / `temples_conciergehistory` do not exist in Production; `temples_shrine_deities` is an empty legacy table | **FINAL** |
| T11 | Only `build_chat_candidates` and `knowledge_coverage_report` apply `exclude_qa_fixture_shrines`; all Shrine display APIs do not | **FINAL** |

## 19. Mother Ship Decision Packet

### Remediation safety contract (fixed by this audit — **not** a Mother Ship choice)

```text
P8_A_PRESTATE_POLICY = FAIL_CLOSED   # §14 — audited subject present ⇒ exact PRE match or RAISE; only clean no-op = fresh/empty applicability boundary
P8_B_PRESTATE_POLICY = FAIL_CLOSED   # §15 — same, for id 105
P8_C_PRESTATE_POLICY = FAIL_CLOSED   # §16 — id 49 present ⇒ current coord must be EXACTLY 35.6733,139.7967 or RAISE/ABORT; "already-corrected" is NOT a no-op; reverse restores old only from the exact new value or RAISE; no both-mechanisms lineage (Design A xor Design B)
```

- No P8 migration may treat an unexpected present state as a "safe
  successful no-op" or as "idempotent after deletion".
- Reverse-state is reconstructed from **static audited snapshots baked into
  the migration** (Strategy A) or an **explicitly persisted migration-owned
  marker** (Strategy B) — never from `RunPython` in-memory forward state,
  which does not survive to reverse.
- The 2 `ShrineInteractionLog` rows are addressed by a **stable audited
  predicate** (`user_id=1` + `action_type='detail_view'` + `ctx='map'` +
  audited `created_at`), not by ephemeral forward-run ids.
- Reverse may assume the exact approved PRE contract held **because** forward
  `RAISE`s on any mismatch; reverse restores only migration-owned state and
  is itself guarded (no re-create when the identity already exists; no-op on
  a fresh-lineage-only history).

### Mother Ship actions

Technical findings (§18) are evidence-final. **Product / governance actions
below are `PENDING_MOTHER_SHIP` — not inferred here.**

```text
P8_101_ACTION            = PENDING_MOTHER_SHIP   # audit recommends REMOVE_SHADOW (KEEP_PRIMARY_REMOVE_SHADOW → 22)
P8_103_ACTION            = PENDING_MOTHER_SHIP   # audit recommends REMOVE_SHADOW (→ 21)
P8_104_ACTION            = PENDING_MOTHER_SHIP   # audit recommends REMOVE_SHADOW (→ 49), coordinate-coupled to P8_49_COORDINATE_ACTION
P8_105_ACTION            = PENDING_MOTHER_SHIP   # audit recommends REMOVE_ARTIFACT
P8_49_COORDINATE_ACTION  = PENDING_MOTHER_SHIP   # audit recommends UPDATE → 35.6717809, 139.799519 (Δ ≈ 305.6 m); NO_CHANGE_REQUIRED is valid if ~306 m is within map tolerance
P8_DELIVERY              = PENDING_MOTHER_SHIP   # audit recommends SPLIT_MIGRATIONS: P8-A shadows + P8-B artefact as independent reversible RunPython migrations; the id 49 coordinate via §16 Design A (standalone P8-C, before P8-A) XOR Design B (folded into P8-A step 1) — never both
P8_C_DELIVERY_DESIGN     = PENDING_MOTHER_SHIP   # DESIGN_A_INDEPENDENT_P8C / DESIGN_B_FOLDED_INTO_P8A / NO_CHANGE_REQUIRED
P8_USER_DATA_POLICY      = PENDING_MOTHER_SHIP   # audit recommends MOVE_TO_PRIMARY (the 2 ShrineInteractionLog rows → 22 / 21). NO_USER_DATA is factually true for 104/105 but NOT for 101/103.
P8_COUNTER_POLICY        = PENDING_MOTHER_SHIP   # moot for current data (all counters 0 / RankingLog table absent); audit recommends PRIMARY_ONLY, with SUM reserved for any future raw tally column
```

Additional pending items:

1. **Sequencing** of the P8 migrations relative to the unapplied `0095`–`0098`
   (P8 starts at `0099`; `dependencies` + deploy order).
2. Whether id 104's `place_ref` (Google Place link) should be **moved to
   id 49** on removal (gives id 49 a `place_of_worship` provider record) or
   dropped.
3. Whether the id 49 coordinate is changed at all (`UPDATE` vs
   `NO_CHANGE_REQUIRED`) and, if changed, via §16 **Design A** (standalone
   P8-C) or **Design B** (folded into P8-A) — the two are mutually exclusive
   and must never both appear in one migration lineage.
4. Whether the 2 operator `ShrineInteractionLog` rows are moved or accepted
   as CASCADE loss.

## 20. STOP

- Every P8 target freshly inspected `[prod]`; every historical finding
  revalidated (all confirmed).
- All `Shrine` relations enumerated (§4); user-data blast radius known
  (§3.5, §12) — **2 rows**, both `ShrineInteractionLog`, both operator.
- id 49 identity + coordinate reconciled (§10); denominator effect known
  (§13) — canonical stays **103**.
- P8-A / P8-B / P8-C designed (§14–§16); Mother Ship Decision Packet prepared
  (§19), all action fields `PENDING_MOTHER_SHIP`.
- **No Production write. No Spreadsheet write. No migration created. No seed
  changed. No application code changed. No `Shrine` row deleted or merged.**
- This branch adds exactly one file:
  `docs/audit/p8-identity-coordinate-remediation.md`.
- Does **not** start P1. Does **not** implement P8-A / P8-B / P8-C.

Next step: Mother Ship decisions on §19, then independent P8-A / P8-B / P8-C
implementation PRs.

> **Superseded (2026-08-30).** The Mother Ship decisions were taken and the
> P8-A / P8-B / P8-C implementation PRs were merged into `develop`. See
> **§21 Closeout** for the adopted decision packet, the merged PR chain, and
> the repository-vs-Production status.

## 21. Closeout (2026-08-30)

All approved P8 remediation is **merged into `develop`**. This section records
the final state; §1–§20 remain the audit of record and are unchanged.

### 21.1 Two-axis verdict

```text
P8_REPOSITORY_STATUS = COMPLETE
P8_PRODUCTION_STATUS = PENDING_MIGRATION_APPLY
P8_DEPLOYMENT_STATE  = NOT_APPLIED
P8_CLOSEOUT_STATUS   = REPOSITORY_COMPLETE_DEPLOYMENT_PENDING
```

- **Repository:** every approved P8 remediation migration + tests is merged
  into `develop` (SHA `e5fd3a01b2aad2215488ba943a83cceea28d9aa2`).
- **Production:** a fresh read-only `django_migrations` check
  (`scripts/migration_safety/readonly_query.sh`, this session) shows the
  latest applied `temples` migration is **`0094_fix_shrine_70_coordinates`**
  (2026-08-23). `0095`–`0101` are **NOT applied**. `temples.0099` /
  `0100` / `0101` are `NOT_APPLIED`.

> **Repository merge state ≠ Production migration state.** Do **not** read this
> closeout as "Production cleanup complete", "Production raw row count is now
> 103", "ids 101/103/104/105 are removed", or "id 49's coordinate is
> corrected". None of that has happened in Production yet — it happens on the
> next authorized `migrate` / deploy (order `0095 → 0096 → 0097 → 0098 →
> 0099 → 0100 → 0101`), after which it must be independently verified.

### 21.2 Final decision packet (adopted)

```text
P8_101_ACTION           = REMOVE_SHADOW
P8_103_ACTION           = REMOVE_SHADOW
P8_104_ACTION           = REMOVE_SHADOW
P8_105_ACTION           = REMOVE_ARTIFACT
P8_49_COORDINATE_ACTION = UPDATE
P8_C_DELIVERY_DESIGN    = DESIGN_A_INDEPENDENT_P8C
P8_DELIVERY             = SPLIT_MIGRATIONS
P8_USER_DATA_POLICY     = MOVE_TO_PRIMARY
P8_COUNTER_POLICY       = PRIMARY_ONLY
P8_B_PLACE_REF_POLICY   = DROP_SHRINE_LINK_ONLY
```

(These supersede the `PENDING_MOTHER_SHIP` fields in §19 — §19 records the
audit-time packet, §21.2 the adopted result.)

### 21.3 Final identity / data outcomes (intended post-migration)

| Row | Final outcome (applies on deploy, not yet in Production) |
|---|---|
| **id 101** | duplicate shadow of canonical **id 22 給田六所神社** → `REMOVE_SHADOW`. Its one audited `ShrineInteractionLog` row (`user_id 1`, `detail_view`, `ctx=map`) → **`MOVE_TO_PRIMARY` id 22** before deletion. |
| **id 103** | duplicate shadow of canonical **id 21 長太稲荷神社** → `REMOVE_SHADOW`. Its one audited `ShrineInteractionLog` row → **`MOVE_TO_PRIMARY` id 21** before deletion. |
| **id 104** | duplicate shadow of canonical **id 49 富岡八幡宮** → `REMOVE_SHADOW`. No user-owned rows. Its `place_ref` cache row is orphaned (`DROP_SHADOW_ONLY`), not merged to id 49. |
| **id 105 `広島市`** | `CONFIRMED_NON_SHRINE_ARTIFACT` (Google-place types `["locality","political"]`, no shrine data) → `REMOVE_ARTIFACT`. **Recommendation impact: NONE** (0 `GoriyakuTag`). PlaceRef policy: **`DROP_SHRINE_LINK_ONLY`** — the `Shrine` row is deleted, the standalone `place_ref` cache row is kept; reverse re-links the exact same `place_ref_id`. |
| **id 49 富岡八幡宮** | coordinate `UPDATE`: **OLD `35.6733, 139.7967` → NEW `35.6717809, 139.799519`**. Coordinate ownership: **`temples.0099` only**. `temples.0100` (P8-A) treats id 49's coordinate as **READ-only** (a fail-closed PRE, never a write). |

### 21.4 Final migration ownership

| Migration | Track | Owns | Key safety properties (as merged) |
|---|---|---|---|
| **`0099_fix_shrine_49_coordinates`** | P8-C | **id 49 coordinate correction only** (`35.6733, 139.7967` → `35.6717809, 139.799519`). | fail-closed exact-old-coordinate PRE; applicability boundary = subject genuinely absent; reverse restores only from the exact new value; `.only()` `location` GEOSException guard. |
| **`0100_p8a_duplicate_shrine_shadow_cleanup`** | P8-A | duplicate-shadow cleanup **101 → 22, 103 → 21, 104 → 49**; moves the **two** audited `ShrineInteractionLog` rows to their canonical primaries before deletion. | fail-closed applicability boundary — clean no-op **only** when shadows **and** primaries **and** both audited interaction events are all absent (F1); reverse requires the exact audited post-forward state; each audited moved interaction event requires **exactly one global match on its expected primary** (F2); **id 49 coordinate is READ-only** (Design A — `0099` owns it); `place_ref` shadow policy `DROP_SHADOW_ONLY` (unchanged); raw-SQL delete; `Migration.atomic` default. |
| **`0101_p8b_remove_non_shrine_artifact_id105`** | P8-B | removal of the non-shrine artefact **id 105 only**. | exact identity PRE (`pk`/`kind`/`name_jp`/`address`); exact coordinate PRE (`34.3852894, 132.4553055`); **strict, unconditional PlaceRef type PRE** — `snapshot_json` must be a dict, `types` a list, `"locality"` present, `"place_of_worship"` absent (locality never inferred from name/address/coord/id); relation-zero PRE across every `Shrine`-FK table; **`DROP_SHRINE_LINK_ONLY`** (no `PlaceRef` create/delete/mutate); reversible from a static migration-owned snapshot; fail-closed; narrowest observable applicability boundary. |

Dependency chain (verified on `develop`): `0098 ← 0099 ← 0100 ← 0101`.

### 21.5 Final P8 PR chain (GitHub, fetched this session)

| PR | Title | State | Merge commit | Purpose |
|---|---|---|---|---|
| [#2631](https://github.com/etsu33/jinja_app/pull/2631) | docs: P8 identity / coordinate remediation監査 | **MERGED** | `421d9745577c1a3df460e1b3a177c53f79c0a6c5` | the P8 audit / remediation-design document (§1–§20 of this file). |
| [#2633](https://github.com/etsu33/jinja_app/pull/2633) | fix: 富岡八幡宮の座標を正規位置へ補正 | **MERGED** | `06898a1b0df4dd124fe98f92e2f0520007b15ca2` | **P8-C** — `temples.0099`, id 49 coordinate correction. |
| [#2635](https://github.com/etsu33/jinja_app/pull/2635) | fix: 重複神社shadow 101・103・104を安全に整理 | **MERGED** | `1fc2eaa920952717777d7ad5b46306423310a989` | **P8-A** — initial `temples.0100`, duplicate-shadow cleanup + interaction-log move. |
| [#2638](https://github.com/etsu33/jinja_app/pull/2638) | fix: P8-Aの適用境界をfail-closed化 | **MERGED** | `0526adada11d87f43251e38d7f5afb891106f451` | **P8-A F1** — narrowed `0100`'s fresh-lineage applicability boundary to fail-closed (in-place edit; `0100` unapplied in Production). |
| [#2639](https://github.com/etsu33/jinja_app/pull/2639) | fix: P8-A reverseの監査イベント一意性をfail-closed化 | **MERGED** | `c71db2bd1cfeb0a5eaf4eb0c46cafe04428065f0` | **P8-A F2** — `0100` reverse requires each audited moved interaction event to have exactly one global match on its expected primary. |
| [#2641](https://github.com/etsu33/jinja_app/pull/2641) | fix: 非神社artifact id105を安全に削除 | **MERGED** | `e5fd3a01b2aad2215488ba943a83cceea28d9aa2` | **P8-B** (+ F1) — `temples.0101`, id 105 artefact removal; F1 made the PlaceRef type PRE strict/unconditional and added an exact-coordinate PRE. |

(Old PR history is not rewritten; this is the audit trail only.)

### 21.6 Canonical denominator

The P8 audit's arithmetic (§13) is unchanged:

```text
RAW_PRODUCTION_SHRINE_ROWS (audit time)     = 108
QA_FIXTURE_EXCLUSION (id 102)               = 1
NON_SHRINE_ARTEFACT (id 105)                = 1
DUPLICATE_SHADOWS (id 101 / 103 / 104)      = 3
POST_P8_EXPECTED_CANONICAL_DENOMINATOR      = 103
```

- **`POST_P8_EXPECTED_CANONICAL_DENOMINATOR = 103`** — the intended count of
  unique real-shrine identities once P8-A + P8-B are applied. It was already
  103 as an *identity* count before P8 (the removed rows were never canonical).
- **Current physical Production state:** `SELECT COUNT(*) FROM temples_shrine`
  is still **108** (0100/0101 not applied). Do **not** label 103 as the
  current raw Production row count. After deploy, the raw row count becomes
  108 − 3 shadows − 1 artefact = **104**, and the QA-name-filtered /
  canonical-identity denominator becomes **103**.

### 21.7 Recommendation impact

**`P8_RECOMMENDATION_IMPACT = NONE`** for the removed shadow / artefact rows:

- shadows 101 / 103 / 104 carry **no** Recommendation evidence (0
  `goriyaku_tags`); Recommendation scoring reads only the
  `goriyaku_tags`-GID intersection.
- artefact 105 carries **no** `GoriyakuTag` evidence.
- canonical 21 / 22 / 49 remain untouched (identity, `goriyaku`,
  `goriyaku_tags`, `ShrineDeity` / `ShrineHistory` / `ShrineKnowledgeSource`).
- id 49's coordinate correction affects **map / nearest / distance-signal**
  quality only, **not** Need-scoring semantics (coordinate is not a
  Need-scoring input).

The Recommendation Engine's behaviour is **not** changed by P8.

### 21.8 Safety contracts P8 leaves behind

1. Identity is **not** joined by Spreadsheet id alone (Prod id 104 = a
   富岡八幡宮 shadow; Spreadsheet id 104 = an unrelated QA fixture).
2. Duplicate-shadow cleanup requires an **exact canonical identity PRE** for
   both the shadow and the primary.
3. Destructive data migrations are **fail-closed**: unexpected state raises,
   the whole transaction rolls back, the migration is not recorded applied.
4. A "clean no-op" boundary must be provable from **observable state** — the
   entire audited subject genuinely absent — never a bare `if not exists:
   return`.
5. Reverse must **not** infer or recreate ambiguous data; it restores only
   from a static migration-owned snapshot and its own fail-closed PRE.
6. User-owned data is **explicitly preserved** (`MOVE_TO_PRIMARY`) or
   **explicitly rejected** (`RAISE`) — never silently cascade-deleted.
7. Recommendation eligibility and data identity are **separate concerns**:
   removing a row with no `goriyaku_tags` has no scoring impact.
8. `PlaceRef` cache identity is **not** automatically `Shrine` identity —
   deleting a bogus `Shrine` keeps the standalone `PlaceRef`
   (`DROP_SHRINE_LINK_ONLY`).
9. Repository merge state and Production migration state are **separate** —
   "merged" is not "applied".
10. Coordinate ownership belongs to **one** migration only (`0099` owns id
    49's coordinate; `0100` reads it, never writes it).

### 21.9 Closeout no-write confirmation

- Production access this session was **read-only** (migration-ledger
  inspection via the sanctioned bridge; `guard.py`-checked; credential never
  exposed). No `migrate`, `UPDATE`, `DELETE`, `INSERT`, manual `Shrine` /
  `PlaceRef` / `django_migrations` edit.
- **No Spreadsheet access.** P8 identity classification is not reopened.
- This closeout **modifies no migration** (`0099` / `0100` / `0101`
  unchanged), **creates no `0102`**, changes **no application code, no test,
  no seed**. The only change is this `## 21` section appended to
  `docs/audit/p8-identity-coordinate-remediation.md`.
- `README_UPDATE = NOT_REQUIRED`, `ARCHITECTURE_UPDATE = NOT_REQUIRED`,
  `ROADMAP_UPDATE = NOT_REQUIRED` — the repository has no
  `architecture.md` / `roadmap.md`, and `README.md` / `docs/README.md` carry
  no P8 or canonical-shrine-count status to go stale.
- Does **not** start P1. Does **not** deploy migrations.

**Next step:** an authorized Production deploy applies `0095 → … → 0101` in
order; then verify the Production `django_migrations` ledger, the raw
`temples_shrine` count (expected 104), the absence of ids 101/103/104/105,
id 49's coordinate (`35.6717809, 139.799519`), and that the two audited
`ShrineInteractionLog` rows now sit on ids 22 / 21 — at which point
`P8_PRODUCTION_STATUS` becomes `FULLY_APPLIED` and `P8_CLOSEOUT_STATUS`
becomes `COMPLETE`.

## 22. Production Migration Apply Preflight — `temples` 0095 → 0101 (2026-08-30)

READ-ONLY preflight for the authorized deployment of the full pending
`temples` chain. **No migration was executed. No Production write.** All
Production facts below come from the sanctioned read-only bridge
(`scripts/migration_safety/readonly_query.sh`).

### 22.1 Fresh state

| Fact | Value |
|---|---|
| Fresh `origin/develop` SHA | `eacc53e4aef9fefe8bf0bcf01547a82ccc079ef5` |
| PR #2643 (Closeout) | **MERGED** 2026-08-30T03:12:34Z, merge commit `eacc53e4…`, in `origin/develop` |
| Worktree | `audit/p8-production-migration-preflight`, clean |
| `PRODUCTION_MIGRATION_HEAD` (`temples`) | **`0094_fix_shrine_70_coordinates`** — applied 2026-08-23 03:57:18 UTC |
| `REPOSITORY_MIGRATION_HEAD` (`temples`) | `0101_p8b_remove_non_shrine_artifact_id105` |
| Pending chain | `0094 ← 0095 ← 0096 ← 0097 ← 0098 ← 0099 ← 0100 ← 0101` (strictly linear; each `dependencies` names only its immediate predecessor) |
| Ledger rows for 0095–0101 | **none** — all seven `NOT_APPLIED` |
| Other apps (Production vs repo) | `users` 0006 = 0006, `favorites` 0002 = 0002 — **current**; only `temples` has pending migrations. `manage.py migrate` will apply **exactly** `temples` 0095–0101 and nothing else. |
| Raw `temples_shrine` row count (now) | **108** (`min(id)=1`, `max(id)=108`) |

Production has **not** advanced beyond 0094 → applicability of every audited
PRE is unchanged; no STOP.

### 22.2 Deployment execution mechanism

`DEPLOYMENT_EXECUTION_PATH = RESOLVED` (repo-supported, no Render Shell
required, no deployment-config change required).

- **What starts the backend service:** `backend/start.sh` (the Render Web
  Service start command — it prints `=== Render startup ===`, reads
  `RENDER_EXTERNAL_HOSTNAME`, and ends with
  `exec gunicorn shrine_project.wsgi:application`). `backend/Dockerfile.web`'s
  `CMD` (`python manage.py migrate && runserver`) is the local /
  docker-compose default and is **not** the Render path.
- **Is `manage.py migrate` run automatically?** **No.** `start.sh` runs
  `python manage.py migrate --noinput` **only** when the environment variable
  `RUN_MIGRATIONS_ON_START=1`. For normal deploys it is unset / `0` and
  `start.sh` prints "Skipping migrations." (documented in
  `docs/infra/render-startup.md`). A read-only "migration divergence
  diagnostics" block runs earlier in `start.sh` but is `showmigrations` /
  `shell` only, wrapped so it cannot mutate or abort startup.
- **Stage, when enabled:** container startup — after the read-only
  diagnostics block, before gunicorn binds the port.
- **Repo-supported paths without Render Shell (two, both documented):**
  1. **Render env-var toggle** — `docs/infra/render-startup.md` §"Migration
     deploy": set `RUN_MIGRATIONS_ON_START=1` → trigger a manual deploy →
     wait for logs to show migrations complete + gunicorn started → set the
     variable back to `0` → trigger a normal deploy.
  2. **Local direct execution** — `docs/audit/production-migration-local-execution-runbook.md`
     (marked 正本 / canonical): an operator runs `python manage.py migrate`
     from `backend/` with `USE_GIS=1` and the Production `DATABASE_URL`. This
     is the method actually used for the last real Production migrations
     (`users 0006`, `temples 0090`–`0093`; `0094` under the same gate).
- **Every-restart hazard:** leaving `RUN_MIGRATIONS_ON_START=1` set makes
  every subsequent restart run `migrate` before port binding — the toggle
  MUST be returned to `0` after the deploy (both runbooks require this).
- **One-shot / guarded path already in the repo:** yes — the
  `RUN_MIGRATIONS_ON_START` gate in `start.sh` is exactly that (the
  `RUN_*_REPAIR` / `RUN_BOOTSTRAP_ON_START` gates are separate and not used
  here).

### 22.3 Migration-by-migration PRE verdict (Production, read-only)

| Migration | Contract | Forward PRE — Production observation | Verdict |
|---|---|---|---|
| **0095** batch17 evidence activation (ids 107, 108) | best-effort, self-guarded no-op on drift (never raises) | 107 建部大社 / `滋賀県大津市神領1-16-1` / `goriyaku` empty / 0 tags; 108 波上宮 / `沖縄県那覇市若狭1-25-11` / `goriyaku` empty / 0 tags; all 16 label names present in the clean **39-row** `GoriyakuTag` master | **PASS** — will activate both (write `goriyaku` + 8 M2M links each) |
| **0096** P4 source backfill (ids 10, 22) | best-effort, self-guarded no-op on drift (never raises) | 10 鶴岡八幡宮 / `place_ref_id IS NULL`; 22 給田六所神社 / `place_ref_id IS NULL`; target `ShrineHistory` present — 10:`(founding, 由比若宮の勧請)`+`(historical_event, 現在地への遷座)`, 22:`(founding, 武蔵総社六所宮よりの分霊勧請)`; neither source URL exists yet | **PASS** — creates 2 `ShrineKnowledgeSource` rows + 3 history↔source links + note lines |
| **0097** P5 tag reconciliation (ids 21, 22) | **FAIL-CLOSED** (`PreconditionViolation`, all-or-nothing) | 21 長太稲荷神社 / `place_ref_id IS NULL`, tags = `{商売繁盛, 五穀豊穣}` (both required relations present); 22 給田六所神社 / `place_ref_id IS NULL`, tags = `{家内安全}` (required relation present); optional `地域安泰` **absent from the Production master** → 3-state contract = skip (no violation) | **PASS** — removes 21↔`商売繁盛`, 21↔`五穀豊穣`, 22↔`家内安全` (21 and 22 each end with 0 `goriyaku_tags`; this is the approved P5-DATA effect, not a P8 change) |
| **0098** remove stray `user_observation` source (id 1) | **FAIL-CLOSED** (`RuntimeError` PRESTATE_MISMATCH) | Shrine 1 明治神宮 / `place_ref_id IS NULL`; **exactly one** matching `ShrineKnowledgeSource` (Production pk **2**); `ShrineDeity` on shrine 1 = exactly `明治天皇` + `昭憲皇太后`; both cite source 2; source 2 cited by **exactly** those 2 deity relations, 0 history relations; the genuine `shrine_official` source (pk 1) is independently on both deities | **PASS** — removes the 2 relations + deletes source pk 2; genuine source pk 1 untouched |
| **0099** P8-C id 49 coordinate | **FAIL-CLOSED** (`PreconditionViolation`) | Shrine 49 富岡八幡宮 / `東京都江東区富岡1-20-3` / `latitude = 35.6733` / `longitude = 139.7967` (exact pre-P8-C values) | **PASS** — writes `(35.6717809, 139.799519)` + `updated_at` |
| **0100** P8-A shadow cleanup (101→22, 103→21, 104→49) | **FAIL-CLOSED** (`PreconditionViolation`, one atomic unit) — *evaluated against the projected post-0099 state* | all three shadows present with exact audited `name_jp` / `address` / `latitude` / `longitude` / `place_ref_id`; primaries 21 / 22 / 49 present with exact `name_jp` / `address`; **id 49 coordinate = the P8-C-corrected `(35.6717809, 139.799519)` *after* 0099 runs** (currently the pre-P8-C value — 0100's own guard names this and requires 0099 first); every shadow zero-payload check = 0 (`goriyaku_tags`, `ShrineDeity`, `ShrineHistory`, legacy `temples_shrine_deities`, `Favorite`, `Visit`, `ShrineReflection`, `Goshuin`, `ActionEvent`, `ConciergeThread`); counters 0 / `goriyaku` / `history_theme` blank; shadow 101 → exactly one `ShrineInteractionLog` (pk 2, `user_id=1`, `detail_view`, `ctx=map`, `2026-06-11T07:18:05.580624+00:00`); shadow 103 → exactly one (pk 4, …`08:00:22.085501+00:00`); shadow 104 → 0; each audited predicate has **exactly one global match** (both currently on their shadow); all three shadow `place_ref` rows present | **PASS (projected post-0099)** — moves il pk 2 → shrine 22, il pk 4 → shrine 21, raw-`DELETE` shrine rows 101 / 103 / 104; shadow `place_ref` rows kept (orphaned, `DROP_SHADOW_ONLY`) |
| **0101** P8-B remove artefact id 105 | **FAIL-CLOSED** (`PreconditionViolation`) — *evaluated against the projected post-0100 state* | Shrine 105 `kind=shrine` / `name_jp=広島市` / `address=日本、広島県広島市` / `latitude=34.3852894` / `longitude=132.4553055` / `place_ref_id=ChIJu0_z7giZWjURcvfBz1DO5Ac`; `goriyaku` / `history_theme` / `sajin` / `description` all blank; all counters 0; `owner_id` NULL; `place_ref` `snapshot_json` is a dict, `types` is a list = `["locality","political"]` (contains `locality`, not `place_of_worship`); no other Shrine claims that `place_ref`; **0 rows** in every relation table; migrations 0095–0100 touch none of id 105's fields or relations | **PASS (projected post-0100)** — raw-`DELETE` shrine row 105; `place_ref` row kept (`DROP_SHRINE_LINK_ONLY`) |

`temples_shrine.location` is a legacy **`text`** column in Production (the
historical model declares a PostGIS `PointField`) — confirmed; every migration
in the chain uses the `.only(...)` guard, so no `GEOSException`.
`latitude` / `longitude` are `double precision`; the fail-closed float
equality checks in 0099 / 0100 / 0101 compare against the exact stored seed
literals and are safe.

### 22.4 Sequential logical state simulation (read-only reasoning)

| After | `temples_shrine` rows | Notable state | Feeds next |
|---|---|---|---|
| **0094 (now)** | 108 | id49 `(35.6733,139.7967)`; shadows 101/103/104 present; artefact 105 present; stray source pk 2 on shrine-1 deities; 21 tags `{商売繁盛,五穀豊穣}`, 22 tags `{家内安全}`; 107/108 no `goriyaku` | 0095 |
| after **0095** | 108 | 107, 108 gain `goriyaku` + 8 tags each | 0096 |
| after **0096** | 108 | +2 `ShrineKnowledgeSource`; id10/id22 history↔source links added | 0097 |
| after **0097** | 108 | 21 tags → `{}`, 22 tags → `{}` (P5-DATA) | 0098 |
| after **0098** | 108 | stray source pk 2 deleted; 明治天皇 / 昭憲皇太后 keep only genuine source pk 1 | 0099 |
| after **0099** | 108 | **id49 `(35.6717809,139.799519)`** | 0100 (needs corrected id49) |
| after **0100** | **105** | rows 101/103/104 deleted; il pk 2 → shrine 22, il pk 4 → shrine 21; 3 shadow `place_ref` rows now orphaned | 0101 |
| after **0101** | **104** | row 105 deleted; `place_ref` `ChIJu0_z7giZWjURcvfBz1DO5Ac` retained, attached to no Shrine | — |

### 22.5 Expected post-deploy verification contract

Run **after** an authorized apply, all read-only:

- **Ledger:** `temples` latest applied = `0101_p8b_remove_non_shrine_artifact_id105`; rows exist for 0095–0101.
- **Raw `temples_shrine` count = 104** (108 − 101 − 103 − 104 − 105). *(Not the canonical denominator.)*
- **Canonical denominator = 103** (104 − QA fixture id 102 `テスト確認神社 20260611`).
- **Removed — must be absent:** ids 101, 103, 104, 105.
- **Canonical — must remain:** ids 21, 22, 49 with unchanged `name_jp` / `address`.
- **id 49 coordinate = `35.6717809, 139.799519`**; `place_ref_id` still `NULL`.
- **Interaction logs:** `ShrineInteractionLog` pk 2 → `shrine_id = 22`; pk 4 → `shrine_id = 21`; each audited predicate (`user_id=1` + `detail_view` + `ctx=map` + exact `created_at`) has **exactly one** global match, on its expected primary.
- **P8-B `PlaceRef`:** `place_ref` `ChIJu0_z7giZWjURcvfBz1DO5Ac` present; **no** Shrine has `place_ref_id = ChIJu0_z7giZWjURcvfBz1DO5Ac`.
- **Shadow `place_ref` rows** (`ChIJl-MEep…`, `ChIJX19mq8…`, `ChIJK11I4B…`) present and orphaned; primary 49 `place_ref_id` still `NULL`.
- **Recommendation evidence intact for canonical rows:** 22 keeps 2 `ShrineDeity` + 4 `ShrineHistory`; 49 keeps 1 `ShrineDeity` + 2 `ShrineHistory` + 2 `goriyaku_tags`. (21 / 22 `goriyaku_tags` → 0 is the separately-approved **0097 / P5-DATA** effect, *not* a P8 change; P8's own migrations 0099 / 0100 / 0101 remove no recommendation evidence.)

### 22.6 Rollback / partial-apply semantics

`manage.py migrate` applies the seven pending migrations **one at a time**;
each is a single `RunPython` with `Migration.atomic` at its Django default
`True`, so on PostgreSQL **each migration commits in its own transaction**.
There is **no** enclosing transaction spanning 0095→0101.

- If migration *N* raises: *N*'s transaction rolls back fully and *N* is
  **not** recorded in `django_migrations`; migrations 0095…*N*−1 that already
  succeeded **remain applied and recorded**.
- `manage.py migrate` exits non-zero. Under the Render-toggle path,
  `start.sh` (`set -e`) then aborts before `exec gunicorn`, so the deploy
  fails and Render keeps the previous instance; under the local-direct path
  the operator sees the traceback. Either way the ledger is left at
  0095…*N*−1.
- Example: 0099 applied, 0100 raises → Production sits at **0099**
  (id 49 corrected, shadows still present). Recoverable: fix the cause and
  re-run — every fail-closed migration re-validates its full PRE on the
  retry; 0095/0096 are also independently reversible, 0097–0101 reverse
  under their own fail-closed guards.

### 22.7 Readiness

```text
P8_DEPLOY_READINESS = READY_FOR_AUTHORIZED_APPLY
BLOCKERS            = (none)
```

All readiness conditions hold: Production ledger at the expected `0094`;
every 0095–0101 forward PRE satisfied by the current (and, for 0100/0101,
projected) Production state; sequential state compatible; execution path
known, repo-supported, Shell-free; post-deploy verification contract defined;
rollback / partial-apply behaviour understood. **The write decision remains
Mother Ship's** — this preflight authorizes nothing.

The §21 Closeout verdict is unchanged: `P8_REPOSITORY_STATUS = COMPLETE`,
`P8_PRODUCTION_STATUS = PENDING_MIGRATION_APPLY`,
`P8_CLOSEOUT_STATUS = REPOSITORY_COMPLETE_DEPLOYMENT_PENDING`.

## 23. Production Applied — Post-Deploy Verification (2026-08-30)

The pending `temples` chain **was applied to Production** on **2026-08-30**
(ledger timestamps 04:46:32–04:46:34 UTC) via the canonical **LOCAL_DIRECT**
path (`docs/audit/production-migration-local-execution-runbook.md`). The
authorized single mutation was `manage.py migrate temples 0101 --noinput`
(app + target explicit; not bare `migrate`), run from `backend/` with
`DEBUG=0 USE_GIS=1`, the Production `DATABASE_URL` sourced from
`~/.config/kami-musubi/production-db.env` inside the command subshell (never
in argv / logs / history). It was run **once** and exited **0**. §21 / §22
are unchanged; this section records the applied result.

### 23.1 Execution facts

| Fact | Value |
|---|---|
| `EXECUTION_DEVELOP_SHA` | `57c0a94af1f4f7f9cb45ac74eb93ef98ac5da572` (PR #2644 merge commit, = `origin/develop`) |
| Execution path | `LOCAL_DIRECT` (canonical runbook; Render `RUN_MIGRATIONS_ON_START` toggle **not** used) |
| Migration command shape | `( set -a; source <prod-env>; set +a; DEBUG=0 USE_GIS=1 SECRET_KEY=<any> .venv/bin/python3 manage.py migrate temples 0101 --noinput )` |
| Execution-time Production head (before) | `0094_fix_shrine_70_coordinates` (0095–0101 = 0 ledger rows) |
| `EXECUTION_GATE` | **PASS** — every mutable fail-closed PRE (0097 tags, 0098 stray source + deity ownership, 0099 exact OLD id 49 coord, 0100 shadow/primary identity + zero-payload + audited-log global uniqueness, 0101 id 105 identity + coord + strict `PlaceRef` types + zero relations) re-verified read-only immediately before the write and matched exactly |
| `migrate` exit status | `0` |
| Applied (in order) | `0095` OK · `0096` OK · `0097` OK · `0098` OK · `0099` OK · `0100` OK · `0101` OK — no warning, no traceback, no `PreconditionViolation` |
| Manual Production repair | **none** — no `UPDATE` / `DELETE` / `INSERT` / `django_migrations` edit; the only write was the `migrate` command |

### 23.2 Post-deploy verification (all read-only, sanctioned bridge)

| Check | Result | Verdict |
|---|---|---|
| **Ledger** | `temples` latest = `0101_p8b_remove_non_shrine_artifact_id105`; exactly one applied row each for 0095–0101 | `MIGRATION_LEDGER_POSTCHECK = PASS` |
| **Raw `temples_shrine` count** | **104** (`min(id)=1`, `max(id)=108`) | matches `RAW_SHRINE_COUNT = 104` |
| **Canonical denominator** | 104 − QA fixture id 102 (`テスト確認神社 20260611`, present) = **103** | `POST_P8_CANONICAL_DENOMINATOR = 103` |
| **Removed rows** | ids **101, 103, 104, 105** all ABSENT | PASS |
| **Canonical rows** | ids **21, 22, 49** PRESENT, `name_jp` unchanged | PASS |
| **id 49 coordinate** | `富岡八幡宮` / `latitude = 35.6717809` / `longitude = 139.799519` / `place_ref_id = NULL`; `address` / `goriyaku` / `history_theme` / `sajin` / `description` unchanged | `P8_ID49_COORDINATE_POSTCHECK = PASS` |
| **Interaction logs** | former-shadow-101 event (`user_id=1` + `detail_view` + `ctx=map` + `2026-06-11T07:18:05.580624+00:00`) → **exactly one** global match, `shrine_id = 22`; former-shadow-103 event (…`08:00:22.085501+00:00`) → **exactly one** global match, `shrine_id = 21` | `P8_INTERACTION_LOG_POSTCHECK = PASS` (`INTERACTION_101_OWNER = 22`, `INTERACTION_103_OWNER = 21`) |
| **Shadow `PlaceRef`** | `ChIJl-MEepfxGGAR1Eo44p__GaE`, `ChIJX19mq8nxGGARsA2kP4gX90M`, `ChIJK11I4BGJGGAR5mZswigcu58` all present, **claimed by no Shrine** (orphaned, `DROP_SHADOW_ONLY`) | PASS |
| **id 105 `PlaceRef`** | `ChIJu0_z7giZWjURcvfBz1DO5Ac` present; Shrine id 105 absent; `PlaceRef` attached to no Shrine (`DROP_SHRINE_LINK_ONLY`) | `P8_PLACE_REF_POSTCHECK = PASS` |
| **0095** (P3) | id 107 `goriyaku` = `開運・厄除け・出世運・勝運・縁結び・商売繁盛・家内安全・病気平癒` + 8 `goriyaku_tags`; id 108 `goriyaku` = `海上安全・家内安全・商売繁盛・厄除け・安産・交通安全・合格祈願・心願成就` + 8 `goriyaku_tags` | PASS |
| **0096** (P4) | 2 new `ShrineKnowledgeSource` (id 115 `cultural_property` bunka.go.jp/160978; id 116 `government` dentou-hasshin/158), each carrying `[temples.0096:auto-created]` + `[temples.0096:added-histories]`; **3** history↔source links (id 10 `founding` + `historical_event` → src 115; id 22 `founding` → src 116) | PASS |
| **0097** (P5-DATA) | id 21 `goriyaku_tags` → 0 (`商売繁盛`, `五穀豊穣` removed); id 22 `goriyaku_tags` → 0 (`家内安全` removed); nothing else removed | PASS |
| **0098** (P6-DATA) | stray `user_observation` source (`テスト神社 境内案内板`) rows = **0**; `明治天皇` and `昭憲皇太后` now cite **only** the genuine `shrine_official` source (id 1, `明治神宮 公式サイト「明治神宮とは」`) | PASS |
| **Recommendation data** | canonical 21 / 22 / 49 all remain; 22 keeps 2 `ShrineDeity` + 4 `ShrineHistory`; 49 keeps 2 `goriyaku_tags` + 1 `ShrineDeity` + 2 `ShrineHistory`; **no P8 migration (0099/0100/0101) removed any Knowledge fact or recommendation evidence** — id 21 `goriyaku_tags = 0` is solely the separately-approved 0097 / P5-DATA effect | `P8_RECOMMENDATION_DATA_POSTCHECK = PASS` |

### 23.3 Final status

```text
PRODUCTION_TEMPLES_HEAD       = 0101_p8b_remove_non_shrine_artifact_id105
RAW_SHRINE_COUNT              = 104
POST_P8_CANONICAL_DENOMINATOR = 103
REMOVED_IDS                   = 101, 103, 104, 105
ID49_COORDINATE              = 35.6717809, 139.799519
INTERACTION_101_OWNER         = 22
INTERACTION_103_OWNER         = 21

P8_REPOSITORY_STATUS = COMPLETE
P8_PRODUCTION_STATUS = FULLY_APPLIED
P8_DEPLOYMENT_STATE  = FULLY_APPLIED
P8_CLOSEOUT_STATUS   = COMPLETE
```

P8 Identity / Coordinate Remediation is **complete in both the repository and
Production**. The §21 verdict line
`P8_CLOSEOUT_STATUS = REPOSITORY_COMPLETE_DEPLOYMENT_PENDING` was the
correct state at Closeout time and is now superseded by this section:
deployment is applied and verified.
