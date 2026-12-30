# W0-DB04 Unified Gate Preflight

> **2026-12-02 追記（Decision 95）：**
> 本監査記録には、Google Maps由来と確認された座標および関連する距離計算結果が含まれる。
> 当該データの取得方法・適用規約・商用利用・永続保存・保持条件については確認中である。
> 新規Seedへの転用および新規採用の根拠としての使用を停止する。
> 本注記は利用許可または規約適合性を証明するものではない。保持・削除・既存利用に関する対応は、適用条件の確認および母艦承認後に実施する。

## Status

- Status: `W0_DB04_G1_G3_MOTHER_SHIP_VERIFIED_3_TO_G4_1_POSITION_HOLD_1_MODEL_HOLD`
- Recorded at: `2026-10-03`
- Branch: `audit/shrine-expansion-wave0-db04-unified-gate-preflight`
- Base: `develop@9bc1e50a5f42e2721e9fa854803f01a249f1e10d`
  （初回記録 PR #3069 は `develop@ed39ebf3d5ba50814b149c2c60bd9bc8140275d5`）
- Revision 2026-10-03 (2): Mother Ship verified G1〜G3 results を反映。
  初回の `W0_DB04_G1_VERIFICATION_BLOCKED_5_OF_5` は本revisionでsupersede（§Revision record）
- Revision 2026-10-03 (3): Mother Ship frozen G2 position values と G3 classification を反映
- Batch: `W0-DB04`
- Scope: 建勲神社 / 水堂須佐男神社 / 大阪天満宮 / 毛谷黒龍神社 / 大崎八幡宮
- Production write: なし
- Base Seed / Knowledge Seed change: なし
- Candidate Master write: なし
- Recommendation / Ranking / Concierge / Compass change: なし
- Schema / Migration change: なし

## 目的

`docs/knowledge/shrine-expansion-gate-contract.md` を、frozen W0-DB04 member set に
適用し、各CandidateがG1〜G4をどこまで通過できるかを候補ごとに判定する。

W0-DB03の記録（`shrine-expansion-wave0-db03-unified-gate-preflight.md` /
`shrine-expansion-wave0-db03-source-packet-freeze.md`）は構造の先例としてのみ参照した。
W0-DB03の事実結論はW0-DB04へ持ち込まない。

## Governing contracts

| 領域 | Authority |
|---|---|
| Unified Gate | `docs/knowledge/shrine-expansion-gate-contract.md` |
| Candidate lifecycle | `docs/knowledge/shrine-expansion-candidate-master-contract.md` |
| Position | `docs/knowledge/shrine-position-contract.md` |
| Knowledge Fact / Source | `docs/knowledge/shrine-knowledge-contract.md` |
| Model Risk / HOLD release | `docs/audit/model-risk-release-contract.md` |
| Wave0 operational flow | `docs/audit/shrine-expansion-wave0-data-build-plan.md` |

## 対象5社（frozen member set）

Candidate Master（`backend/temples/data/shrine_expansion_candidate_master.json`）の現値。
本監査はこのmember setを変更しない。

| candidate_id | Shrine | prefecture | candidate_status | build_batch | duplicate_status |
|---|---|---|---|---|---|
| wave0-019 | 建勲神社 | 京都府 | BUILD_READY | W0-DB04 | NEW |
| wave0-020 | 水堂須佐男神社 | 兵庫県 | BUILD_READY | W0-DB04 | NEW |
| wave0-021 | 大阪天満宮 | 大阪府 | BUILD_READY | W0-DB04 | NEW |
| wave0-022 | 毛谷黒龍神社 | 福井県 | BUILD_READY | W0-DB04 | NEW |
| wave0-025 | 大崎八幡宮 | 宮城県 | BUILD_READY | W0-DB04 | NEW |

5社とも `status_reason_code = WAVE0_CORE_READY_CANDIDATE`。hydration fieldは持たない。

---

## Direct verification environment

本監査の実行環境から、公式・Authority・位置Sourceへの直接アクセスを試行した。

| 試行時刻 | 対象 | 結果 |
|---|---|---|
| `2026-10-03T07:52:27+00:00` | `kenkun-jinja.org` / `www.m-susanoo.net` / `osakatemmangu.or.jp` / `www.kurotatu-jinja.jp` / `www.oosaki-hachiman.or.jp` / `miyagi-jinjacho.or.jp` / `www.hyogo-jinjacho.com` / `www.city.kyoto.lg.jp` / `maps.gsi.go.jp` / `geoshape.ex.nii.ac.jp` | すべて実行環境のegress proxyがCONNECTを `403` で拒否。Source本文は取得していない |

```text
DIRECT_VERIFICATION (this execution environment) = BLOCKED (egress policy)
```

この制約は初回記録時点のものである。G1〜G3の現在の結果はMother Ship verification
（§Mother Ship verification）に基づく。本実行環境は引き続きSource本文へ到達していない。

- これは実行環境の制約であり、各神社のidentity・Source・Factに関する所見ではない。
- アクセス不能をidentity ambiguity、Source不足、P1 FAIL、EXCLUDE等へ変換しない。
- Discovery Source（Omairi ranking）はprovenanceのみであり、Official Fact Sourceへ昇格させない。

---

## G0 Discovery / Registry

### Result

`PASS = 5 / 5`

5社ともCandidate Masterに登録済みで、`build_batch = W0-DB04` が固定されている。
Discovery provenance（Omairi 全国神社人気ランキング2026、captured_at `2026-08-27`）を保持している。

G0 PASSはIdentity / Position / Knowledge / Recommendation eligibilityを意味しない。

---

## Mother Ship verification（2026-10-03）

G1〜G3はMother Shipが本実行環境の外で検証し、audit値を確定した。本監査はその値を記録する。
本実行環境はSource本文・位置Sourceへ到達していない。値の再導出・補完はしていない。

### Recording boundary

| 区分 | 状態 |
|---|---|
| G1 Identity result | Mother Ship verified / recorded |
| G2 Position audit values（下表） | Mother Ship frozen / recorded |
| G3 Model Fit classification | Mother Ship verified / recorded |
| G4 Source Packet（Deity / History / goriyaku のsource-backed fact payload） | **未freeze** |

---

## G1 Identity / Duplicate Gate

### Result

`PASS = 5 / 5`（Mother Ship verified result）

| candidate_id | Shrine | G1 |
|---|---|---|
| wave0-019 | 建勲神社 | PASS |
| wave0-020 | 水堂須佐男神社 | PASS |
| wave0-021 | 大阪天満宮 | PASS |
| wave0-022 | 毛谷黒龍神社 | PASS |
| wave0-025 | 大崎八幡宮 | PASS |

Repository evidence（2026-09-09 Wave0 audits）とも矛盾しない（duplicate = NEW、未解決collision記載なし。
Repository内のBase Seed / Knowledge Seedに同名Shrine rowなし）。

```text
G1_IDENTITY = PASS (5 / 5)
DUPLICATE_AMBIGUITY = 0
```

---

## G2 Position / Navigation Anchor Gate

### Result

`PASS = 4 / 5`、`HOLD = 1 / 5`（Mother Ship frozen audit values）

### PASS

| candidate_id | Shrine | latitude | longitude | primary | corroboration | corroboration_coordinate | coordinate_delta_m | verified_at | status |
|---|---|---|---|---|---|---|---|---|---|
| wave0-019 | 建勲神社 | 35.0386537 | 135.7431512 | MapFan | Mapion | 35.03867354, 135.74317924 | 3.37 | `2026-10-03T18:04:26+09:00` | PASS |
| wave0-021 | 大阪天満宮 | 34.6958917 | 135.5126472 | 國學院大學デジタル・ミュージアム（34.6958916667, 135.5126472222） | CODH / 『日本歴史地名大系』施設・地点項目データセット | 34.695530, 135.512634 | 未算出（注記参照） | `2026-10-03T17:43:00+09:00` | PASS |
| wave0-022 | 毛谷黒龍神社 | 36.056836 | 136.211886 | Wikidata（36.056836, 136.211886） | hiharada 神社訪問記録 | 36.056838, 136.211897 | 1.01 | `2026-10-03T17:22:51+09:00` | PASS |
| wave0-025 | 大崎八幡宮 | 38.2725678 | 140.8449622 | MapFan | NAVITIME | 38.272586, 140.844978 | 2.45 | `2026-10-03T17:59:08+09:00` | PASS |

- 座標値・Source・corroboration座標・delta・verified_atはMother Ship frozen値である。
- wave0-021 大阪天満宮:
  - adopted coordinate `34.6958917, 135.5126472` は、國學院大學デジタル・ミュージアムの座標
    `34.6958916667, 135.5126472222` を丸めた値である。
  - 以前記録した `0.0042` mは、adopted coordinateと國學院大學座標の**丸め差**であり、
    独立Source間のdeltaではなかった。`coordinate_delta_m` 欄から外した。
  - 独立した地理的corroborationはCODH / 『日本歴史地名大系』施設・地点項目データセット
    （`34.695530, 135.512634`）である。國學院大學座標とのdeltaは、repositoryに
    audit用の正本計算方法がない（haversine実装が複数散在し、Position Contractも計算方法を定めない）ため、
    本監査では算出しない。値を推測で記録しない。
  - official identity / addressのcorroborationは座標Sourceとは別に記録する:
    大阪天満宮公式、住所 `大阪市北区天神橋2丁目1番8号`。
- wave0-022 毛谷黒龍神社:
  - adopted coordinateのSourceはWikidata、独立した座標corroborationはhiharada 神社訪問記録である。
  - 両Sourceはfrozen coordinateの追跡可能なprovenanceを与える。ただしPosition Contract上の
    preferred authoritative primary source（神社公式・自治体等）ではない。
    いずれもofficial / authoritative primary sourceとは扱わない。
  - G2 PASSはMother Ship frozen resultとして維持する。本revisionはprovenanceの記録であり、
    G2を再判定するものではない。
- `coordinate_delta_m` はSource間差分の観測値であり、自動PASS閾値ではない（Position Contract §Audit Record）。
- `verified_at` はPositionのMother Ship verification時刻である。Knowledge Factの `verified_at` には流用しない。

### HOLD

wave0-020 水堂須佐男神社:

```text
status                     = HOLD_POSITION_REVIEW
rejected_coordinate        = 34.7401273, 135.3923467
google_maps_at_coordinate  = 34.740161, 135.3897786
hold_reason                = No independently traceable second coordinate-bearing
                             map-provider coordinate could be obtained for the
                             identity-matched shrine POI.
release_condition          = Re-evaluate G2 only after a traceable coordinate-bearing
                             source for the same shrine POI becomes available.
```

- `rejected_coordinate` は採用しない。
- Google Maps URLの `@` 座標はPOI座標ではない（地図表示中心）。adopted / candidate coordinateとして扱わない。
- owning GateはG2。座標を推測せずSeed / Productionへ投入しない。`build_batch = W0-DB04` を保持し、G3以降へ進めない。

---

## G3 Source + Knowledge Model Fit Gate

### Result

`PASS = 3 / 4`、`HOLD = 1 / 4`（Mother Ship verified。G2 HOLDのwave0-020は対象外）

| candidate_id | Shrine | Model Fit classification | G3 |
|---|---|---|---|
| wave0-019 | 建勲神社 | `NORMAL_MODEL_FIT` | PASS |
| wave0-020 | 水堂須佐男神社 | — | NOT EVALUATED（G2 HOLD） |
| wave0-021 | 大阪天満宮 | `NORMAL_MODEL_FIT` | PASS |
| wave0-022 | 毛谷黒龍神社 | `MODEL_REVIEW_REMAINS` | **HOLD** |
| wave0-025 | 大崎八幡宮 | `NORMAL_MODEL_FIT` | PASS |

### wave0-022 毛谷黒龍神社: MODEL_REVIEW_REMAINS

Mother Ship verified reason:

- 記名の主祭神は現行Modelで表現可能。
- 聖徳太子は記名の相殿神である。
- 「兼務社二十三社分霊」は集合構造（collective structure）である。
- `ShrineDeityCollective` はこの構造を表現できる。
- ただし現行のCollective modelはModel Foundationのみであり、Runtimeから読まれていない。

したがって:

```text
NORMAL_MODEL_FIT        -> 現時点で分類しない（collective structureを通常Seedへ押し込まない）
MODEL_CHANGE_REQUIRED   -> 現時点で分類しない（表現可能なmodelは既に存在する）
MODEL_REVIEW_REMAINS    -> 現在の分類（Model Risk Release Contract §5.3）
```

owning GateはG3。G4へ進めない。

wave0-020のG3はG2 HOLD解除後に再判定する。

---

## Source Packet Freeze

### Result

```text
G1 / G2 / G3 audit values               RECORDED (Mother Ship verified / frozen)
G4 Source Packet
  (Deity / History / goriyaku
   source-backed fact payload)          NOT YET FROZEN (0 / 3 G4-eligible)
```

G4 eligibleの3社について、Deity / History / goriyakuのsource-backed fact payload
（Source本文の抜粋・位置・Fact `verified_at`・approved goriyaku wording・goriyaku_tags）は
未freezeである。W0-DB03と同様、G4（Knowledge Seed / Evidence）着手前に別途freezeする。

---

## G4 Knowledge Fact + Evidence Gate

### Result

`NOT EXECUTED`

```text
G4 eligible = wave0-019 建勲神社 / wave0-021 大阪天満宮 / wave0-025 大崎八幡宮
```

G4の実処理は本監査のscope外である。Source availabilityをFact verificationへ変換しない。

---

## Gate Summary

| Gate | 建勲神社 | 水堂須佐男神社 | 大阪天満宮 | 毛谷黒龍神社 | 大崎八幡宮 |
|---|---|---|---|---|---|
| G0 Registry | PASS | PASS | PASS | PASS | PASS |
| G1 Identity | PASS | PASS | PASS | PASS | PASS |
| G2 Position | PASS | **HOLD_POSITION_REVIEW** | PASS | PASS | PASS |
| G3 Model Fit | NORMAL_MODEL_FIT | NOT EVALUATED | NORMAL_MODEL_FIT | **MODEL_REVIEW_REMAINS** | NORMAL_MODEL_FIT |
| G4 Source Packet | NOT YET FROZEN | — | NOT YET FROZEN | — | NOT YET FROZEN |
| G4 Evidence | ELIGIBLE / NOT EXECUTED | — | ELIGIBLE / NOT EXECUTED | — | ELIGIBLE / NOT EXECUTED |
| G5–G8 | out of scope | out of scope | out of scope | out of scope | out of scope |

```text
G1 = 5 PASS / 0 HOLD
G2 = 4 PASS / 1 HOLD
G3 = 3 PASS / 1 HOLD   (1 not evaluated: G2 HOLD)
G4 eligible = 3
```

### Blockers

| candidate_id | Shrine | Owning Gate | Blocker |
|---|---|---|---|
| wave0-020 | 水堂須佐男神社 | G2 | `HOLD_POSITION_REVIEW`: identity-matched shrine POIについて、独立して追跡可能な2つ目の座標付きmap-provider座標が得られない |
| wave0-022 | 毛谷黒龍神社 | G3 | `MODEL_REVIEW_REMAINS`: 兼務社二十三社分霊のcollective structure。`ShrineDeityCollective` はModel Foundationのみで、Runtime未接続 |

2社のHOLDは候補ごとの判定であり、他3社のG4進行を止めない（Gate Contractにbatch-level failureの規定はない）。

### Candidate Master boundary

- 本監査はCandidate Masterを変更しない。5社とも `candidate_status = BUILD_READY`、
  `build_batch = W0-DB04` のまま。wave0-020 / wave0-022のlifecycle statusも変更しない。
- Post-batch HOLDへの遷移（`docs/knowledge/shrine-expansion-candidate-master-contract.md`
  §Post-batch HOLD Boundary）は「遷移できる」規定であり、本Gate段階で必須とはされていない。
- wave0-022について `docs/audit/shrine-model-risk/` のCurrent Model Risk Resolution Recordは作成しない。
  作成すると `candidate_status = HOLD` が要求されるため、Candidate Masterのlifecycle変更と
  合わせてMother Ship判断で別途行う。
- いずれのHOLD Candidateも次Gateへ昇格させない。

---

## Re-entry

| candidate_id | Re-entry |
|---|---|
| wave0-019 / 021 / 025 | G4 Source Packet freeze（Deity / History / goriyaku）→ G4 |
| wave0-020 | 同一shrine POIについて追跡可能な座標付きSourceが得られた後にのみG2を再判定 → PASS後にG3から |
| wave0-022 | G3 focused review（Model Risk Release Contract §5.3）。Collective modelのRuntime接続状況を含めて再判定 |

HOLD解除は自動ではない。問題を所有するGateの再判定が先である。

---

## Files / Data Changed

```text
Production DB                                  NONE
backend/temples/data/shrines_seed_clean.json   NONE
Knowledge Seed                                 NONE
Candidate Master JSON                          NONE
Model Risk Resolution Record                   NONE
Recommendation / Ranking / Concierge / Compass NONE
Model / Schema / Migration / Runtime           NONE
A-5b records                                   NONE
```

変更は本Audit文書のみ。

---

## Revision record

| Revision | Date | Change |
|---|---|---|
| 1 (PR #3069) | 2026-10-03 | 初回Preflight。実行環境から公式Sourceへ到達できず、G1 `NOT_PASSED` 5/5（`IDENTITY_VERIFICATION_BLOCKED`）、G2〜G4未実施として記録 |
| 2 (PR #3070) | 2026-10-03 | Mother Ship verified G1〜G3 Gate results（G1 5 PASS、G2 4 PASS / 1 HOLD、G3 3 PASS / 1 HOLD、G4 eligible 3社）を反映 |
| 3 (PR #3070) | 2026-10-03 | G1をMother Ship verified resultとして記録。G2 frozen position values（PASS 4社、wave0-020のrejected coordinate / hold reason / release condition）とG3 classification（wave0-022の理由を含む）を反映。G4 Source Packetのみ未freezeと明記 |

Revision 1の `IDENTITY_VERIFICATION_BLOCKED` は実行環境の到達性に関する記録であり、
神社identityに関する所見ではなかった。

## Final Classification

```text
W0_DB04_G1_G3_MOTHER_SHIP_VERIFIED_3_TO_G4_1_POSITION_HOLD_1_MODEL_HOLD
```

---

## Addendum 2026-12-30: wave0-022 毛谷黒龍神社 admission route decision（TRACK A-06）

本節は追記のみである。上記のGate結果・座標・分類・Revision recordは記録時点のまま変更しない。
本節はGateの再判定ではなく、登録・公開・座標採用・取り込みを承認するものでもない。

### Mother Ship decisions

決定日は2026-12-30。根拠は、同日にMother ShipがClaude Codeへ出した指示文
「Mother Ship Decision — TRACK A-06」である。

```text
D1 = APPROVED_SELECT_CATALOG_ONLY_ROUTE_FOR_WAVE0_022
D2 = APPROVED_PRESERVE_HOLD_FOR_WAVE0_014
D3 = APPROVED_PRESERVE_HISTORICAL_G2_PASS_AND_BLOCK_ADMISSION_UNTIL_CURRENT_POSITION_REQUIREMENTS_ARE_MET
```

- D1〜D3は指示文の付け札であり、正式なDecision IDではない。
- D1は、`docs/knowledge/shrine-expansion-gate-contract.md` §6 のProduct Surface Decisionとして記録する
  （`PRODUCT_SURFACE = CATALOG_ONLY`）。経路の選択であり、登録や公開の許可ではない。
- D2の対象はwave0-014 宮城縣護國神社である。現在の状態の正本は
  `docs/audit/shrine-model-risk/wave0-014-model-risk-resolution.md` であり、本節では変更しない。
- ドライブ「判断台帳」への登録は未実施である。ドライブの変更は別の承認を必要とする。

### State after the decision

```text
candidate_id              = wave0-022
PRODUCT_SURFACE_DECISION  = CATALOG_ONLY（記録のみ）
G1                        = PASS（2026-10-03の記録のまま）
G2                        = PASS（2026-10-03の記録のまま。現在の登録への適格性は未確認）
G3                        = HOLD / MODEL_REVIEW_REMAINS（変更なし）
G3_GATE_CLOSURE           = NOT_EXECUTED
G5                        = NOT_APPLICABLE（Gate Contract §6）
C4 / C5 / C6 / C7         = NOT_EXECUTED
ADMISSION                 = BLOCKED
Candidate Master          = 変更なし（BUILD_READY / WAVE0_CORE_READY_CANDIDATE / W0-DB04）
```

### Deity evidence（2026-12-30確認）

| Source | 記載 |
| --- | --- |
| 神社公式 `https://www.kurotatu-jinja.jp/about/` | ご祭神は高龗神・闇龗神・男大迹天皇。相殿神は「聖徳太子　兼務社二十三社分霊」 |
| 福井県神社庁 `https://www.jinja-fukui.jp/detail/index.php?ID=20161227_134038` | 御祭神は闇龗神・高龗神・男大迹天皇。相殿神の記載なし |

- 記名の主祭神3柱は、2つのSourceで一致する。聖徳太子は神社公式だけが相殿神として示す。
- 境内社（西宮恵比須神社・石渡八幡神社等）の祭神は、本社の祭神に含めない。
- 本節は確認結果の記録であり、`ShrineDeity` / `ShrineHistory` のFactを作成しない。

### Unresolved: 兼務社二十三社分霊

- 23社の社名・祭神名の一覧は、確認した神社公式・福井県神社庁のページに無い。
- 「二十三」は兼務社の数であり、祭神の柱数ではない。
- 分霊を祀った時期、および「二十三」がどの時点の数かは不明である。
- 社名から祭神名を推測しない。過去の兼務社の一覧が見つかっても、23社と同一とはみなさない。
- 歴史資料だけで現在の相殿神の構成を確定しない。

### Position evidence

- 2026-10-03のG2 PASSは、履歴として維持する。
- 採用元はWikidata、corroborationは個人の神社訪問記録である。
- `docs/knowledge/shrine-position-contract.md` はWikidataをcorroborationとして扱い、
  「OSM / Wikidataを唯一のprimary sourceにしない」と定める。現行の条件を満たすprimary sourceは未確認である。
- 両Sourceの利用条件は未確認である。
- D3により、現行の位置の条件を満たすまで登録を止める。座標の取得・差し替え・採用は行っていない。

### Remaining Catalog-only Gates

| Gate | 必要なこと | 状態 |
| --- | --- | --- |
| G2（D3） | 現行Position Contractを満たすprimary sourceと、利用条件の確認 | 未解決 |
| G3 closure | Product Surface Decisionを踏まえた、Mother ShipによるG3の扱いの確認。本節ではPASSと読み替えない | NOT_EXECUTED |
| C4 Catalog Evidence | 識別・位置・Source provenanceの追跡、正式名称と住所の固定 | NOT_EXECUTED |
| C5 Catalog Runtime QA | 詳細・一覧・地図の表示確認。Concierge / Compassへの推薦参加がないこと | NOT_EXECUTED |
| C6 Catalog Production Import | C4・C5 PASS、本番の重複確認、isolated preflight、Mother Shipの明示承認 | NOT_EXECUTED |
| C7 CATALOG_READY | C6後の照合とclosure | NOT_EXECUTED |

登録を検討できるのは、上記のG2・G3 closure・C4・C5とC6の前提条件がすべて満たされ、
Mother ShipがC6を明示的に承認した後だけである。

Catalog-onlyの間は、usableな祭神・由緒のFactを登録しない。1件でもあると
Shared Recommendation Eligibilityが成立し、推薦に参加しないという要件に反するためである。

### Future G3 re-entry

Catalog-onlyは固定ではない。次がそろった場合に、Gate Contract §11A / §14に従ってG3へ再入場できる。

- 現在の相殿神の構成を示す、神社または現行の公的なSource
- G3の明示的な再判定
- Mother ShipによるProduct Surface Decision（`RECOMMENDATION`）

### Historical-source inventory（未読・将来の知識拡充の候補）

TRACK A-05H（2026-12-30）で書誌だけを確認した資料である。**内容は未読であり、証拠として扱わない。**
23社の記載があるかは不明である。追加の調査は保留（`HISTORICAL_RESEARCH_EXPANSION = DEFERRED`）。

| 資料 | 年 | 所在 | 公開条件 |
| --- | --- | --- | --- |
| 越前国福井市神社明細帳　全（福井県文書館 A0300-00002） | 1879 | `https://www.digital-archives.pref.fukui.lg.jp/s/fukui/item/1443937` | パブリックドメイン |
| 越前国足羽郡神社明細帳　全（福井県文書館） | 1879 | `https://www.digital-archives.pref.fukui.lg.jp/s/fukui/item/1444076` | パブリックドメイン |
| 越前国神社明細帳追加（福井県文書館） | 不明 | `https://www.digital-archives.pref.fukui.lg.jp/s/fukui/item/1458521` | パブリックドメイン |
| 国文学研究資料館 明細帳データ（IDコード 36T25191） | 不明 | ジャパンサーチ `nij13-WVMqIDooBbtJdRHKB6HZZW36T25191` | 項目情報だけ（画像なし） |
| 毛谷黒龍神社文書（東京大学史料編纂所） | 不明 | `https://doi.org/10.57459/hi.01.610_6171.44_54` | 未確認 |
| 福井県神社誌 | 1936 | `http://dl.ndl.go.jp/info:ndljp/pid/1222714` | 閲覧制限あり |
| 御大典記念福井県神社誌（福井県神社庁編） | 1994 | `http://dl.ndl.go.jp/info:ndljp/pid/13276718` | 閲覧制限あり |
| 福井名勝記（横山順） | 1893 | `https://dl.ndl.go.jp/pid/764751` | 閲覧制限あり |
| 稿本福井市史 上巻・下巻 | 1973 | `http://dl.ndl.go.jp/info:ndljp/pid/9536554` / `9536555` | 閲覧制限あり |
| 福井市史 資料編 10〜12（近現代） | 1991〜1998 | `http://dl.ndl.go.jp/info:ndljp/pid/9540846` / `9540996` / `9541147` | 閲覧制限あり |

国文学研究資料館のデータには、福井県内の別の「黒龍神社」が2件ある（36T25129 / 36T24803）。取り違えに注意する。

### Not executed

```text
Gate change              NONE
Candidate Master / Seed  NONE
Model Risk record        NONE
Coordinate adoption      NONE
Runtime / API / UI       NONE
Production / Import      NONE
Drive                    NONE
```
