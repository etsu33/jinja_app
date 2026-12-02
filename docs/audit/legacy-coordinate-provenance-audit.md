# Legacy Coordinate Provenance Audit — 本番131社

## Status

```text
STATUS                     = ASSESSMENT_ONLY
RECORDED_AT                = 2026-12-02
BASE                       = develop 4c0925282edefa0027b42f6b4b5251409aa2e789
PRODUCTION_SNAPSHOT        = 2026-12-02 13:40 JST 頃（read-only SELECT、131行）
PRODUCTION_WRITE           = NONE
BASE_SEED_WRITE            = NONE
CANDIDATE_MASTER_WRITE     = NONE
POSITION_STATUS_CHANGE     = NONE（正式PASS・HOLDの変更なし）
COORDINATE_ACQUISITION     = NONE（新規取得・Google由来の新規収集なし）
SOURCE_RELABEL             = NONE（既存座標の出典名だけを変えていない）
GSI_RESPONSE_STATUS        = PENDING
OSMF_INDIVIDUAL_RESPONSE   = PENDING
```

本書は監査記録である。Position Contract（`docs/knowledge/shrine-position-contract.md`）と、
母艦承認待ちの改定案 v2（Design Freeze 中）のどちらも変更しない。
「利用条件が未確認」であることを、規約違反が確定したこととして扱わない。

## 1. 目的と範囲

本番の `temples_shrine` 131行について、座標（`latitude` / `longitude`）の
取得元・取得方法・根拠記録・利用条件の確認状況を神社ごとに整理する。
国土地理院（GSI）と OpenStreetMap Foundation（OSMF）の回答が届いた後に、
神社ごとに必要な対応を判断できる状態を作る。

リスク分類は、Position Evidence Contract 改定案 v2 §7.1 の優先順位をそのまま使う。

| 分類 | 内容 |
| --- | --- |
| 0 | 明確な利用条件違反・重大な位置誤り（別の神社・道路・隣接施設を指していると確認できたもの） |
| 1 | Google由来の値 |
| 2 | 取得元不明の値（UNKNOWN） |
| 3 | 他の地図サービス由来の値（Mapion・MapFan・Yahoo!マップ等） |
| 4 | 公的・学術データ由来の値（國學院大學・CODH／GeoShape 等） |

分類は監査の優先順位であり、座標の品質の点数ではない。

## 2. 確認した状態

### 2.1 develop

- `develop` = `4c0925282edefa0027b42f6b4b5251409aa2e789`（2026-12-02 に fetch。shallow clone を unshallow して全履歴 4,774 commit を対象にした）

### 2.2 Base Seed と本番131社の照合

| 項目 | 値 |
| --- | --- |
| Base Seed | `backend/temples/data/shrines_seed_clean.json`（133行、sha256 `2a1bdf82…df1a74`） |
| 本番 | 131行（id 1–20, 23–100, 106–138）。全行に座標あり |
| 照合方法 | `name_jp` と `address` の完全一致で突合し、座標を比較 |
| 本番にあってSeedにない行 | 0 |
| Seedにあって本番にない行 | 2（長太稲荷神社・給田六所神社。2026-11-12 に本番から削除済み。取り込みで作り直さない処理は #3468） |
| 座標の差 | 0（札幌諏訪神社 id117 のみ、本番 `43.0760350525805, 141.354097969312` と Seed `43.07603505258046, 141.3540979693115` の表記差。1e-13度未満） |

既存の照合記録：

- #3468（2026-11-13）：`created=131 skipped=2 total_seed=133` を前提にテストを更新
- `docs/audit/position-audit-v2/non-exact-production-identity-population-audit.md`（2026-09-21、`MEASURED_PASS`）

本番の生スナップショットは repository に commit しない（既存監査と同じ扱い）。
作業用の控えの sha256：`1594c2f0fe2dd9d84bc24ef49c406d1d29e1b80656fd61b28fe31950d6802407`。

### 2.3 本番の座標が更新された行

最初の投入後に座標が修正された行、または修正済みの値で投入された行は次の8行で、どれも記録がある。残りの123行は、最初に投入された値のまま。

| id | 神社 | 更新 | 記録 |
| ---: | --- | --- | --- |
| 2 | 伏見稲荷大社 | 2026-09-21 | #2913（migration 0110） |
| 4 | 出雲大社 | 2026-09-21 | #2908（migration 0109） |
| 5 | 春日大社 | 2026-09-22 | #2919（migration 0111） |
| 7 | 熱田神宮 | 2026-09-22 | #2924（migration 0112） |
| 8 | 宇佐神宮 | 2026-09-22 | #2928（migration 0113） |
| 49 | 富岡八幡宮 | 2026-08-30 | `p8-identity-coordinate-remediation.md`、Seed同期 #2906 |
| 70 | 多摩川浅間神社 | 2026-08-23 | `shrine-70-coordinate-correction.md`、48dff5bb |
| 117 | 札幌諏訪神社 | 投入時点（2026-09-15）で修正値 | `shrine-position/sapporo-suwa-jinja-position-resolution.md`、#2855 |

ほかに、Google PlaceRef（`place_ref` テーブル、5行）と座標が一致する本番の神社は富岡八幡宮（id49）だけだった。

## 3. 既存の監査文書との関係（重複を避けるための整理）

| 既存文書 | 扱っていること | 本書との関係 |
| --- | --- | --- |
| `docs/audit/shrine-coordinate-data-flow.md` | 座標の流入経路、Base Seed 113行時点の provenance 分類（Legacy 100／Batch17 3／Wave0 10）、`LEGACY_UNTRACED` 98社の凍結 | 本書は131行時点に更新し、**利用条件**の軸を足した。分類の考え方はこの文書に従う |
| `docs/audit/position-audit-v2/legacy-position-provenance-batch01.md` | 旧来10社の Position 判定（PASS 8／HOLD 2）と採用値 | 判定は変えない。採用値の取得元（Mapion・MapFan）を本書の利用条件の軸に載せた |
| `docs/audit/shrine-position-evidence-pilot.md` | 20社の位置証拠の収集（判定なし） | 旧来の神社の観察差を「既知の懸念」として引用した（判定基準にはしない） |
| `docs/audit/shrine-position/*.md`、Wave0 の Source Packet freeze 各文書、`niigata-*-position-review.md` | 個別の Position 判定と採用元 | 取得元・取得方法の根拠として参照した |
| Position Evidence Contract 改定案 v2 §7（Project 内ドキュメント） | 131社の監査計画とリスク順 | 本書はその監査計画の最初の棚卸し |

**追記先の提案**：本書を新規に置く。重複を避けるため、承認後に次の1行ずつを追記することを提案する（本PRでは追記しない）。

- `shrine-coordinate-data-flow.md` §3.4 の後に「131行時点の取得元と利用条件は `legacy-coordinate-provenance-audit.md` を参照」
- `legacy-position-provenance-batch01.md` §15 の後に「採用値の利用条件の確認状況は `legacy-coordinate-provenance-audit.md` を参照」

## 4. 取得元の追跡方法

1. 本番131行を read-only で取得し、Base Seed と突合した（§2.2）
2. 各座標の値が repository に初めて現れた commit を、Base Seed と旧データファイル（`temples/fixtures/shrines.json`、`fixtures/shrines_representative.json`、`seed/representative_shrines.yaml`、`seed_data/shrines_initial.json`）の全版から機械的に探した（一覧の「repo初出」）
3. 初出 commit・その後の修正 commit・PR本文と、座標に関する監査文書を照らし合わせた
4. 取得元が記録で確認できないものは **UNKNOWN** とした。repository には Google Geocoding・Nominatim などの座標取得経路が過去に存在したが、どれが使われたかの記録はなく、推測していない

旧来の初期データ（2026-03-18 の 60f6c0e4「神社シード100件を追加」）とそれ以前の fixtures には、出典の記録がない（commit 本文も空）。

## 5. 集計

### 5.1 取得元別

| 取得元 | 件数 | Shrine ID |
| --- | ---: | --- |
| UNKNOWN（旧来の初期データ） | 91 | 1, 3, 6, 9–20, 23–48, 50–69, 71–100（2, 4, 5, 7, 8, 49, 70 を除く） |
| UNKNOWN（repo内 yaml の転記、原出典不明） | 2 | 106, 108 |
| UNKNOWN（種別のみ記録、URLなし） | 1 | 114 |
| Google Maps／Places | 12 | 49, 70, 117, 129–135, 137, 138 |
| Mapion | 8 | 4, 7, 8, 111, 115, 118, 126, 127 |
| MapFan | 7 | 2, 5, 109, 116, 121, 123, 125 |
| Yahoo!マップ | 1 | 128 |
| 國學院大學（神社DB・デジタル・ミュージアム等） | 6 | 107, 110, 119, 120, 122, 124 |
| CODH／GeoShape『日本歴史地名大系』 | 3 | 112, 113, 136 |
| 国土地理院・OSM・Wikidata・独自GPS | 0 | —（照合に使った記録はあるが、保存値の取得元になっているものはない） |
| **合計** | **131** | |

### 5.2 取得元不明の件数

**94件**（旧来の初期データ91、yaml転記2、URL未記録1）。

旧来の初期データのうち、Position 監査で採用値が決まっているのに本番・Seed に反映されていないものが3件ある（明治神宮 Mapion、伊勢神宮 MapFan、日光東照宮 Mapion）。反映すると地図サービス由来の値を新たに保存することになるため、反映の前に規約の確認が要る。

### 5.3 利用条件の確認が必要な件数

利用条件を確認済みの行は **0件**。131件すべてで何らかの確認が要る。

| 状況 | 件数 | 内容 |
| --- | ---: | --- |
| 取得元は分かるが利用条件が未確認 | 37 | Google 12（取得・保存・新規採用を停止した取得元。保存済みの値の扱いが未確定）、地図サービス 16、公的・学術データ 9 |
| 取得元が分からず、利用条件を確認できない | 94 | 利用条件の確認ではなく、位置の確認と取得元の付け替え（または再測定）が要る |

### 5.4 リスク別

| 分類 | 件数 | 備考 |
| --- | ---: | --- |
| 0 明確な違反・重大な位置誤り | 0 | 確認できたものはない。下の5社は観察差が大きく、0に当たるかを先に確かめる |
| 1 Google由来 | 12 | |
| 2 取得元不明 | 94 | うち HOLD_POSITION_REVIEW 3（太宰府天満宮・鶴岡八幡宮・射水神社） |
| 3 他の地図サービス由来 | 16 | |
| 4 公的・学術データ由来 | 9 | |
| **合計** | **131** | |

観察差が大きい旧来の神社（Position Evidence Pilot、2026-09-19 収集。並べ替えのためだけに使い、判定基準にはしない）：
金刀比羅宮（13）約1166m、住吉神社（博多）（57）約491m、三峯神社（17）約466m、鹿島神宮（14）約434m、彌彦神社（30）約328m。
いずれも広い境内・山上の社で、参拝点の取り方の違いでも差は出る。誤りとは断定しない。

## 6. リスク別の対応候補

| 分類 | 対応候補 | 母艦に出すもの |
| --- | --- | --- |
| 0 | 該当なし。観察差の大きい5社について、現在値が別の神社・道路・施設を指していないかを先に確かめる（公式の案内・公的資料・独自GPSで。Googleは使わない） | 確認の結果、0に当たる行があれば個別の修正案 |
| 1（12） | 値は自動で消さない・置き換えない。Google の規約で、保存済みの値と監査記録の保持・削除の条件を確認する。代替の取得元（独自GPS、公的データ、GSI・OSMの回答次第でそれらの値）を神社ごとに探す | 神社ごとの「現状維持／取得元の付け替え／再測定／HOLD」の案 |
| 2（94） | 原出典は再構成できない。まず位置の誤りがないかを確かめ、取得元の付け替え（公的データ・独自GPS）を検討する。Batch Review Profile 01 は利用条件の確認を条件にするので、今は適用できない | 位置確認の結果と、付け替え候補のある神社の一覧 |
| 3（16） | Mapion・MapFan・Yahoo!マップの規約を確認する（座標の保存・商用アプリでの利用）。明治・伊勢・日光の採用値の反映も、この確認の後にする | 地図サービスごとの確認結果と、それに基づく束ねた対応案（同じ型なら一括レビュー） |
| 4（9） | 國學院大學と CODH／GeoShape のデータの利用条件を確認する。建部大社（107）は取得元の値を小数4桁に丸めて保存しているので、その旨も記録する | 利用条件の確認結果 |

どの分類でも、反映は母艦承認の後に別PRで行う。

### 6.1 監査記録に残る Google 由来の値（改定案 v2 §7.2 の対象）

本番の保存値ではないが、次の監査記録には Google Maps／Places の座標や距離計算が残っている。新規採用の根拠にはしない。注記を入れるのは母艦承認の後とし、本書では記録を変えていない。

- `shrine-position-evidence-pilot.md`：神田神社・住吉神社（博多）・伏見稲荷大社・多摩川浅間神社・富岡八幡宮・射水神社・札幌諏訪神社の各記録
- `legacy-position-provenance-batch01.md` §10.4：熱田神宮の Google Plus Code との照合
- `shrine-position/imizu-jinja-position-resolution.md`：射水神社の未採用の Google Maps 候補
- `shrine-position/niigata-h002-akagi-sha-position-resolution.md`：赤城社（128）の Google Maps 照合
- `niigata-h003-position-hold-resolution.md`：採用されなかった nsrc（上杉川）の Google マーカー座標

## 7. 外部回答後の対応手順案

131社のうち、国土地理院・OSM を保存値の取得元にしている行はない。回答で直接変わる行はないが、**分類1・2の付け替え先の候補**が増えるか減るかが決まる。

1. 回答を受け取ったら、原文・日付・回答者を正本に記録し、STATUS を RECEIVED にする（改定案 v2 §3.2.3 と同じ）
2. 回答が「保存・商用利用可」の場合：分類1（12社）と分類2（94社）について、国土地理院の注記データ・OSM に同じ神社の点があるかを確かめる（取得は回答と母艦の承認の後。本書では取得していない）。点があれば、位置品質（参拝導線を説明できるか）と出典表示の条件を記録し、付け替え候補として神社ごとに提出する
3. 回答が「不可」「承認が必要」「影響が独自データに及ぶ」場合：その取得元を付け替え先から外し、独自GPS測定（附属A）と公的・学術データを候補にする
4. OSM は、Collective Database のガイドライン上、地域ごと・項目ごとに OSM 由来とそれ以外を揃える必要がありうる。付け替えを提案するときは、神社単位ではなく地域単位で揃えられるかも示す
5. 神社ごとの対応案を母艦へ提出する。正式PASS・Seed・本番の変更は、承認の後に別PRで行う
6. OSMF の個別回答が来ないまま 2027-01-30 ごろを過ぎた場合は、再問い合わせか、OSMを付け替え先に使わない方針の継続かを母艦が判断する

## 8. 母艦判断事項

1. **Google由来の12社**：保存済みの値をどう扱うか（現状維持して代替を探す／HOLDにする等）。Decision 75 は新規の取得・保存・採用を停止したが、既存の値の扱いは決まっていない
2. **地図サービス（Mapion・MapFan・Yahoo!マップ）**：改定案 v2 の Decision 75 は Google・OSM を扱い、これらは扱っていない。規約確認をどこまで行うか、確認が済むまで現状の値をどう扱うか
3. **明治神宮・伊勢神宮・日光東照宮の未反映の採用値**：地図サービスの規約確認の前に反映するか、確認まで保留するか
4. **取得元不明の94社**：位置確認の進め方（観察差の大きい5社から始めるか、地域ごとに独自GPSとまとめるか）
5. **建部大社**：取得元の値を丸めて保存した扱いを、記録上どう表すか
6. **監査記録に残る Google 由来の値**（§6.1）：注記の時期と、保持・削除の条件の確認
7. **赤城社（id130）の記録の食い違い**：採用値（37.089683, 138.748108）と、同じ記録の「Adopted technical candidate」欄の値（37.0853302, 138.7523173）が違う。本番・Seed は前者。記録の訂正を別PRで行うか

## 9. README・Architecture・Roadmap の更新要否

| 文書 | 要否 | 理由 |
| --- | --- | --- |
| `README.md` | 不要 | 監査の所見は `docs/audit/` で管理する方針（README 73行目）のとおり |
| `docs/core/architecture.md` | 不要 | 座標の保存構造・責務は変えていない |
| `docs/core/roadmap.md` | 本PRでは不要 | 位置情報の項（351行目）は Split Anchor の進捗を書いている。承認後に「131社の Coordinate Provenance 監査に着手」を追記するかは母艦判断 |

## 10. 神社ごとの Coordinate Provenance 一覧

- 「repo初出」は、その座標の値が repository に最初に現れた日付・ファイル・commit。出典を意味しない
- 「観察差」は Position Evidence Pilot の値で、判定基準ではない
- 利用条件の確認状況は、本書の時点で確認できたもののみを書く

| Shrine ID | 神社名 | 取得元 | 取得方法 | 根拠（ファイル・commit・PR） | 利用条件の確認状況 | 既知の位置品質上の懸念 | リスク分類案 | 次に必要な確認 |
| ---: | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 明治神宮 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4）。position-audit-v2/legacy-position-provenance-batch01.mdでPASS・採用値あり（Mapion）だが本番・Seedは未反映。repo初出：2025-08-20 旧fixtures/shrines.json（27f0c394） | 確認不能（取得元不明） | 監査の採用値（Mapion）が本番に未反映。採用値を反映するとMapion由来の値を新たに保存することになる | 2 | 採用値の反映前にMapionの規約確認（母艦判断） |
| 2 | 伏見稲荷大社 | MapFan（地図サービスPOI） | MapFanの徒歩経路URLに出ている伏見稲荷大社の点。精度は取得元のまま | position-audit-v2/legacy-position-provenance-batch01.md（PASS）。本番／Seed：#2913（migration 0110）／#2915。repo初出：2026-09-21 Base Seed（00253367） | 未確認（地図サービスの規約確認が必要） | 旧座標は取得元不明だった（監査で置き換え済み） | 3 | 地図サービスの規約確認。可否により現状維持・取得元の付け替え・再測定 |
| 3 | 伊勢神宮（内宮） | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4）。position-audit-v2/legacy-position-provenance-batch01.mdでPASS・採用値あり（MapFan）だが本番・Seedは未反映。repo初出：2026-01-30 fixtures/shrines_representative.json（8b2d715c） | 確認不能（取得元不明） | 監査の採用値（MapFan）が本番に未反映。採用値を反映するとMapFan由来の値を新たに保存することになる | 2 | 採用値の反映前にMapFanの規約確認（母艦判断） |
| 4 | 出雲大社 | Mapion（地図サービスPOI） | MapionのPOIページの地図中心。精度は取得元のまま | position-audit-v2/legacy-position-provenance-batch01.md（PASS）。本番／Seed：#2908（migration 0109）／#2909。repo初出：2026-09-21 Base Seed（ea0e6c56） | 未確認（地図サービスの規約確認が必要） | 旧座標は取得元不明だった（監査で置き換え済み） | 3 | 地図サービスの規約確認。可否により現状維持・取得元の付け替え・再測定 |
| 5 | 春日大社 | MapFan（地図サービスPOI） | MapFanのスポットページ。精度は取得元のまま | position-audit-v2/legacy-position-provenance-batch01.md（PASS）。本番／Seed：#2919（migration 0111）／#2920。repo初出：2026-09-22 Base Seed（f9e7cf83） | 未確認（地図サービスの規約確認が必要） | 旧座標は取得元不明だった（監査で置き換え済み） | 3 | 地図サービスの規約確認。可否により現状維持・取得元の付け替え・再測定 |
| 6 | 太宰府天満宮 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入。position-audit-v2/legacy-position-provenance-batch01.mdでHOLD_POSITION_REVIEW。repo初出：2026-01-30 fixtures/shrines_representative.json（8b2d715c） | 確認不能（取得元不明） | HOLD_POSITION_REVIEW（参拝点の競合が未解決） | 2 | HOLDの解除条件（batch01 §9.8）に従う |
| 7 | 熱田神宮 | Mapion（地図サービスPOI） | Mapionの「大きな地図」URLの座標。精度は取得元のまま | position-audit-v2/legacy-position-provenance-batch01.md（PASS）。本番／Seed：#2924（migration 0112）／#2925。repo初出：2026-09-22 Base Seed（da6f102d） | 未確認（地図サービスの規約確認が必要） | 旧座標は取得元不明だった（監査で置き換え済み） | 3 | 地図サービスの規約確認。可否により現状維持・取得元の付け替え・再測定 |
| 8 | 宇佐神宮 | Mapion（地図サービスPOI） | MapionのPOIページ。精度は取得元のまま | position-audit-v2/legacy-position-provenance-batch01.md（PASS）。本番／Seed：#2928（migration 0113）／#2929。repo初出：2026-09-22 Base Seed（e1500fdf） | 未確認（地図サービスの規約確認が必要） | 旧座標は取得元不明だった（監査で置き換え済み） | 3 | 地図サービスの規約確認。可否により現状維持・取得元の付け替え・再測定 |
| 9 | 日光東照宮 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4）。position-audit-v2/legacy-position-provenance-batch01.mdでPASS・採用値あり（Mapion）だが本番・Seedは未反映。repo初出：2026-01-30 fixtures/shrines_representative.json（8b2d715c） | 確認不能（取得元不明） | 監査の採用値（Mapion）が本番に未反映。採用値を反映するとMapion由来の値を新たに保存することになる | 2 | 採用値の反映前にMapionの規約確認（母艦判断） |
| 10 | 鶴岡八幡宮 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入。position-audit-v2/legacy-position-provenance-batch01.mdでHOLD_POSITION_REVIEW。repo初出：2026-01-30 fixtures/shrines_representative.json（8b2d715c） | 確認不能（取得元不明） | HOLD_POSITION_REVIEW | 2 | HOLDの解除条件に従う |
| 11 | 住吉大社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-01-30 fixtures/shrines_representative.json（8b2d715c） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 12 | 石清水八幡宮 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-01-30 fixtures/shrines_representative.json（8b2d715c） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 13 | 金刀比羅宮 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-01-30 fixtures/shrines_representative.json（8b2d715c） | 確認不能（取得元不明） | Position Evidence Pilotで、MapFanの点と約1166m差（観察値。判定基準ではない） | 2 | 位置誤りの有無を優先確認（リスク0に当たるか）。取得元の付け替え候補の調査 |
| 14 | 鹿島神宮 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-01-30 fixtures/shrines_representative.json（8b2d715c） | 確認不能（取得元不明） | Position Evidence Pilotで、MapFanの点と約434m差（観察値。判定基準ではない） | 2 | 位置誤りの有無を優先確認（リスク0に当たるか）。取得元の付け替え候補の調査 |
| 15 | 香取神宮 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-01-30 fixtures/shrines_representative.json（8b2d715c） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 16 | 氷川神社（大宮） | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-01-30 fixtures/shrines_representative.json（8b2d715c） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 17 | 三峯神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-01-30 fixtures/shrines_representative.json（8b2d715c） | 確認不能（取得元不明） | Position Evidence Pilotで、MapFanの点と約466m差（観察値。判定基準ではない） | 2 | 位置誤りの有無を優先確認（リスク0に当たるか）。取得元の付け替え候補の調査 |
| 18 | 箱根神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-01-30 fixtures/shrines_representative.json（8b2d715c） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 19 | 富士山本宮浅間大社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-01-30 fixtures/shrines_representative.json（8b2d715c） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 20 | 諏訪大社（上社本宮） | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-01-30 fixtures/shrines_representative.json（8b2d715c） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 23 | 神田神社（神田明神） | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-09 seed/representative_shrines.yaml（54a28210） | 確認不能（取得元不明） | Position Evidence Pilotで、Google Mapsの点と約40m差（観察値。判定基準ではない） | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 24 | 浅草神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-09 seed/representative_shrines.yaml（54a28210） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 25 | 大國魂神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-09 seed/representative_shrines.yaml（54a28210） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 26 | 寒川神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-09 seed/representative_shrines.yaml（54a28210） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 27 | 榛名神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-09 seed/representative_shrines.yaml（54a28210） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 28 | 筑波山神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-09 seed/representative_shrines.yaml（54a28210） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 29 | 阿佐ヶ谷神明宮 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-09 seed/representative_shrines.yaml（54a28210） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 30 | 彌彦神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-09 seed/representative_shrines.yaml（54a28210） | 確認不能（取得元不明） | Position Evidence Pilotで、MapFanの点と約328m差（観察値。判定基準ではない） | 2 | 位置誤りの有無を優先確認（リスク0に当たるか）。取得元の付け替え候補の調査 |
| 31 | 氣多大社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-09 seed/representative_shrines.yaml（54a28210） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 32 | 越中一宮 高瀬神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-09 seed/representative_shrines.yaml（54a28210） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 33 | 椿大神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-09 seed/representative_shrines.yaml（54a28210） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 34 | 賀茂御祖神社（下鴨神社） | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-09 seed/representative_shrines.yaml（54a28210） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 35 | 賀茂別雷神社（上賀茂神社） | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-09 seed/representative_shrines.yaml（54a28210） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 36 | 生田神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-09 seed/representative_shrines.yaml（54a28210） | 確認不能（取得元不明） | Position Evidence Pilotで、MapFanの点と約174m差（観察値。判定基準ではない） | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 37 | 吉備津神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-09 seed/representative_shrines.yaml（54a28210） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 38 | 厳島神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-09 seed/representative_shrines.yaml（54a28210） | 確認不能（取得元不明） | Position Evidence Pilotで、MapFanの点と約8m差（観察値。判定基準ではない） | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 39 | 宮地嶽神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-09 seed/representative_shrines.yaml（54a28210） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 40 | 川越氷川神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-09 seed/representative_shrines.yaml（54a28210） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 41 | 白山比咩神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-09 seed/representative_shrines.yaml（54a28210） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 42 | 高千穂神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-09 seed/representative_shrines.yaml（54a28210） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 43 | 日枝神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 44 | 東京大神宮 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 45 | 芝大神宮 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 46 | 愛宕神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 47 | 亀戸天神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 48 | 根津神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 49 | 富岡八幡宮 | Google Places（place_of_worship のPlaceRef） | 本番 id104（重複行）に付いていたGoogle PlaceRefの geometry.location をそのまま採用。place_ref_id も Google の Place ID | tomioka-hachimangu-identity-resolution.md、p8-identity-coordinate-remediation.md §10、Seed #2906。repo初出：2026-09-21 Base Seed（232b2566） | Google由来。利用条件未確定（Decision 75で取得・保存・新規採用を停止した取得元） | 旧座標は約306mずれていた（修正済み）。現在値は公式住所の境内にある | 1 | Google由来値の扱いを個別に母艦判断。代替取得元（独自GPS・公的データ）を検討 |
| 50 | 品川神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 51 | 大宮八幡宮 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 52 | 江島神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | Position Evidence Pilotで、MapFanの点と約135m差（観察値。判定基準ではない） | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 53 | 水戸東照宮 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 54 | 二荒山神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 55 | 貴船神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | Position Evidence Pilotで、MapFanの点と約81m差（観察値。判定基準ではない） | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 56 | 八坂神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 57 | 住吉神社（博多） | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | Position Evidence Pilotで、Google Mapsの点と約491m差（観察値。判定基準ではない） | 2 | 位置誤りの有無を優先確認（リスク0に当たるか）。取得元の付け替え候補の調査 |
| 58 | 靖國神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 59 | 乃木神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 60 | 赤坂氷川神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 61 | 花園神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 62 | 小網神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 63 | 鳥越神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 64 | 湯島天満宮 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 65 | 白山神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 66 | 王子神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 67 | 千住神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 68 | 葛西神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 69 | 穴守稲荷神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 70 | 多摩川浅間神社 | Google Maps（場所検索） | Google Mapsで神社名を検索し、場所カードの座標を採用 | shrine-70-coordinate-correction.md、48dff5bb（2026-08-22）。repo初出：2026-08-22 Base Seed（48dff5bb） | Google由来。利用条件未確定 | 旧座標はパン屋付近を指していた（修正済み） | 1 | 同上 |
| 71 | 武蔵御嶽神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 72 | 武蔵一宮 氷川女體神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 73 | 調神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 74 | 秩父神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 75 | 鷲宮神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 76 | 箭弓稲荷神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 77 | 安房神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 78 | 千葉神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | Position Evidence Pilotで、MapFanの点と約94m差（観察値。判定基準ではない） | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 79 | 玉前神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 80 | 櫻木神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 81 | 大洗磯前神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 82 | 笠間稲荷神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 83 | 酒列磯前神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 84 | 宇都宮二荒山神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 85 | 足利織姫神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 86 | 古峯神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 87 | 冠稲荷神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 88 | 妙義神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 89 | 赤城神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 90 | 鶴嶺八幡宮 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 91 | 森戸大明神 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 92 | 報徳二宮神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 93 | 九頭龍神社 新宮 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | 箱根神社（18）と同じ住所（境内社のため） | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 94 | 平塚八幡宮 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 95 | 忌宮神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 96 | 高良大社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 97 | 寳登山神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | 初期データで唯一、小数7桁（他は4桁）。取得経路が違う可能性があるが推測しない | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 98 | 枚岡神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 99 | 護王神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 100 | 阿蘇神社 | UNKNOWN（旧来の初期データ） | 記録なし | Base Seed初期投入（60f6c0e4、2026-03-18）。repo初出：2026-03-18 Base Seed（60f6c0e4） | 確認不能（取得元不明） | — | 2 | 位置の確認（別の神社・道路を指していないか）。取得元の付け替え候補の調査 |
| 106 | 北海道神宮 | UNKNOWN（repo内の representative_shrines.yaml） | yamlの値を転記（af0a1ec3）。yaml自体の出典記録なし | shrine-base-batch17-production-seed-preflight.md、af0a1ec3。repo初出：2026-03-11 seed/representative_shrines.yaml（0ef0cdb9） | 確認不能（原出典不明） | — | 2 | 位置の確認と取得元の付け替え候補の調査 |
| 107 | 建部大社 | 國學院大學デジタル・ミュージアム／古典文化学事業（2資料の照合） | 母艦承認の外部資料を、Seedの精度（小数4桁）に丸めて採用 | af0a1ec3、shrine-base-batch17-production-seed-preflight.md。repo初出：2026-08-23 Base Seed（af0a1ec3） | 未確認（学術データの利用条件） | 丸めのため保存値は取得元の値と一致しない | 4 | 國學院の利用条件確認。丸めの扱いを記録 |
| 108 | 波上宮 | UNKNOWN（repo内の representative_shrines.yaml） | yamlの値を転記（af0a1ec3）。yaml自体の出典記録なし | shrine-base-batch17-production-seed-preflight.md、af0a1ec3。repo初出：2026-03-11 seed/representative_shrines.yaml（0ef0cdb9） | 確認不能（原出典不明） | — | 2 | 位置の確認と取得元の付け替え候補の調査 |
| 109 | 三輪神社 | MapFan（地図サービスPOI） | `https://mapfan.com/spots/SAYC%2CJ%2CBBZPY` | shrine-expansion-wave0-db01-source-packet-freeze.md §1。repo初出：2026-09-12 Base Seed（cef765fc） | 未確認（地図サービスの規約確認が必要） | — | 3 | 地図サービスの規約確認 |
| 110 | 大鳥大社 | 國學院大學 神社DB | 國學院大學 神社DB `https://kojiki.kokugakuin.ac.jp/jinjya/otoritaisha/` | db01-source-packet-freeze §2。repo初出：2026-09-12 Base Seed（cef765fc） | 未確認（公的・学術データの利用条件） | — | 4 | 利用条件の確認 |
| 111 | 御岩神社 | Mapion（地図サービスPOI） | `https://www.mapion.co.jp/phonebook/M06005/08202/ILSP0061135259_ipclm/` | db01-source-packet-freeze §3、db01-g1-visitor-position-anchor.md。repo初出：2026-09-12 Base Seed（cef765fc） | 未確認（地図サービスの規約確認が必要） | — | 3 | 地図サービスの規約確認 |
| 112 | 烏森神社 | GeoShape | GeoShape（日本歴史地名大系）`https://geoshape.ex.nii.ac.jp/nrct-poi/resource/13/130000118800.html` | db01-source-packet-freeze §4。repo初出：2026-09-12 Base Seed（cef765fc） | 未確認（公的・学術データの利用条件） | — | 4 | 利用条件の確認 |
| 113 | 榴岡天満宮 | GeoShape | GeoShape（日本歴史地名大系）`https://geoshape.ex.nii.ac.jp/nrct-poi/resource/04/040000096500.html` | db01-source-packet-freeze §5。repo初出：2026-09-12 Base Seed（cef765fc） | 未確認（公的・学術データの利用条件） | — | 4 | 利用条件の確認 |
| 114 | 射水神社 | UNKNOWN（種別 map_provider_poi のみ記録、URLなし） | 旧Source Packetに採用元URLの記録なし | shrine-position/imizu-jinja-position-resolution.md。repo初出：2026-09-15 Base Seed（51db9357） | 確認不能（直接取得元が特定できない） | HOLD_POSITION_REVIEW（旧採用点の出典が未解決）。監査記録にGoogle Mapsの候補値がある（未採用） | 2 | HOLDの解消。記録内のGoogle値は新規採用の根拠にしない |
| 115 | 別小江神社 | Mapion（地図サービスPOI） | `https://www.mapion.co.jp/phonebook/M06005/23103/L0734620/` | shrine-expansion-wave0-db02-source-packet-freeze.md。repo初出：2026-09-15 Base Seed（51db9357） | 未確認（地図サービスの規約確認が必要） | — | 3 | 地図サービスの規約確認 |
| 116 | 戸隠神社 中社 | MapFan（地図サービスPOI） | `https://mapfan.com/spots/SC3W3%2CJ%2CUA` | db02-source-packet-freeze。repo初出：2026-09-15 Base Seed（51db9357） | 未確認（地図サービスの規約確認が必要） | — | 3 | 地図サービスの規約確認 |
| 117 | 札幌諏訪神社 | Google Maps（北海道神社庁札幌支部ページの埋め込み地図） | 北海道神社庁札幌支部（jinjasapporo.net）の神社案内ページに埋め込まれたGoogle Maps iframe のクエリ座標 | shrine-position/sapporo-suwa-jinja-position-resolution.md、#2855。repo初出：2026-09-16 Base Seed（6c94cdb5） | Google由来。利用条件未確定（埋め込み地図の座標） | 旧値はMapion由来だった（置き換え済み）。本番とSeedで1e-13度未満の表記差 | 1 | Google由来値の扱いを母艦判断 |
| 118 | 少彦名神社 | Mapion（地図サービスPOI） | `https://www.mapion.co.jp/phonebook/M06005/27128/L0710542/` | db02-source-packet-freeze。repo初出：2026-09-15 Base Seed（51db9357） | 未確認（地図サービスの規約確認が必要） | — | 3 | 地図サービスの規約確認 |
| 119 | 大神神社 | 國學院大學 現代神社資料 | 國學院大學 現代神社資料（academic_authority） | shrine-expansion-wave0-position-anchor-qa.md、db03-source-packet-freeze。repo初出：2026-09-25 Base Seed（f58b1840） | 未確認（公的・学術データの利用条件） | — | 4 | 利用条件の確認 |
| 120 | 北野天満宮 | 國學院大學デジタル・ミュージアム | 國學院大學デジタル・ミュージアム（度分秒を10進に変換） | db03-source-packet-freeze。repo初出：2026-09-25 Base Seed（f58b1840） | 未確認（公的・学術データの利用条件） | — | 4 | 利用条件の確認 |
| 121 | 平安神宮 | MapFan（地図サービスPOI） | （URLは記録なし。MapFanのPOI） | shrine-expansion-wave0-db03-source-packet-freeze.md。repo初出：2026-09-25 Base Seed（f58b1840） | 未確認（地図サービスの規約確認が必要） | — | 3 | 地図サービスの規約確認 |
| 122 | 岡田宮 | 國學院大學 神社データベース | 國學院大學 神社データベース（度分秒を10進に変換） | db03-source-packet-freeze。repo初出：2026-09-25 Base Seed（f58b1840） | 未確認（公的・学術データの利用条件） | — | 4 | 利用条件の確認 |
| 123 | 建勲神社 | MapFan（地図サービスPOI） | （照合：Mapion） | shrine-expansion-wave0-db04-unified-gate-preflight.md §G2。repo初出：2026-10-04 Base Seed（ac8d1b43） | 未確認（地図サービスの規約確認が必要） | — | 3 | 地図サービスの規約確認 |
| 124 | 大阪天満宮 | 國學院大學デジタル・ミュージアム | 國學院大學デジタル・ミュージアム（照合：CODH） | db04-unified-gate-preflight §G2。repo初出：2026-10-04 Base Seed（ac8d1b43） | 未確認（公的・学術データの利用条件） | — | 4 | 利用条件の確認 |
| 125 | 大崎八幡宮 | MapFan（地図サービスPOI） | （照合：NAVITIME） | db04-unified-gate-preflight §G2。repo初出：2026-10-04 Base Seed（ac8d1b43） | 未確認（地図サービスの規約確認が必要） | — | 3 | 地図サービスの規約確認 |
| 126 | 青海神社 | Mapion（地図サービスPOI） | `https://www.mapion.co.jp/phonebook/M06005/15209/ILSP0061134757_ipclm/` | shrine-position/niigata-h001-aomi-jinja-position-resolution.md。repo初出：2026-10-10 Base Seed（d3dcf186） | 未確認（地図サービスの規約確認が必要） | — | 3 | 地図サービスの規約確認 |
| 127 | 青澤神社 | Mapion（地図サービスPOI） | `https://www.mapion.co.jp/phonebook/M51020/15216/120399442_ipcbl/` | shrine-position/niigata-h001-aosawa-jinja-position-resolution.md。repo初出：2026-10-10 Base Seed（f19cd670） | 未確認（地図サービスの規約確認が必要） | — | 3 | 地図サービスの規約確認 |
| 128 | 赤城社 | Yahoo!マップ（地図サービスPOI） | `https://map.yahoo.co.jp/v3/place/zVHf--ztrmw`（Google Mapsは照合のみで採用せず） | shrine-position/niigata-h002-akagi-sha-position-resolution.md。repo初出：2026-10-13 Base Seed（9ad55dc3） | 未確認（地図サービスの規約確認が必要） | 監査記録にGoogle Mapsの照合値が残る | 3 | 規約確認。記録内のGoogle値は新規採用の根拠にしない |
| 129 | 赤井神社 | Google Maps（nsrc-000006） | Google MapsのPlace IDつき検索URL（google_maps_coordinate_target） | shrine-position/niigata-h002-akai-jinja-position-resolution.md。repo初出：2026-10-14 Base Seed（116c2563） | Google由来。利用条件未確定 | — | 1 | Google由来値の扱いを母艦判断。代替取得元を検討 |
| 130 | 赤城社 | Google Maps（nsrc-000009） | 母艦提供のGoogle Mapsスクリーンショットで神社マーカーを右クリックした座標 | shrine-position/niigata-h002-nsrc-000009-akagi-sha-position-review.md。repo初出：2026-10-16 Base Seed（0ac224b6） | Google由来。利用条件未確定 | 記録内で採用値（37.089683, 138.748108）と「Adopted technical candidate」欄の値（37.0853302, 138.7523173）が食い違う | 1 | Google由来値の扱いを母艦判断。代替取得元を検討 |
| 131 | 赤城神社 | Google Maps（nsrc-000011） | Google Maps POIの右クリック座標（母艦の手動QA） | niigata-h003-position-hold-resolution.md。repo初出：2026-10-18 Base Seed（9f3a5e54） | Google由来。利用条件未確定 | — | 1 | Google由来値の扱いを母艦判断。代替取得元を検討 |
| 132 | 赤城神社 | Google Maps（nsrc-000012） | 同上 | niigata-h003-position-hold-resolution.md。repo初出：2026-10-18 Base Seed（9f3a5e54） | Google由来。利用条件未確定 | — | 1 | Google由来値の扱いを母艦判断。代替取得元を検討 |
| 133 | 赤城神社 | Google Maps（nsrc-000013） | 同上 | niigata-h003-position-hold-resolution.md。repo初出：2026-10-18 Base Seed（9f3a5e54） | Google由来。利用条件未確定 | — | 1 | Google由来値の扱いを母艦判断。代替取得元を検討 |
| 134 | 赤城神社 | Google Maps（nsrc-000015） | 同上 | niigata-h003-position-hold-resolution.md。repo初出：2026-10-18 Base Seed（9f3a5e54） | Google由来。利用条件未確定 | — | 1 | Google由来値の扱いを母艦判断。代替取得元を検討 |
| 135 | 荒川神社 | Google Maps（nsrc-000021） | Google Maps POIのURL（feature id 付き） | shrine-position/niigata-vpg001-nsrc-000021-position-review.md。repo初出：2026-10-19 Base Seed（4219c2f5） | Google由来。利用条件未確定 | — | 1 | Google由来値の扱いを母艦判断。代替取得元を検討 |
| 136 | 五十嵐神社 | CODH『日本歴史地名大系』施設・地点項目 | CODH『日本歴史地名大系』施設・地点項目 `https://geoshape.ex.nii.ac.jp/nrct-poi/resource/15/150000311900.html` | shrine-position/niigata-vpg001-nsrc-000022-position-review.md。repo初出：2026-10-19 Base Seed（4219c2f5） | 未確認（公的・学術データの利用条件） | — | 4 | 利用条件の確認 |
| 137 | 秋葉神社 | Google Maps（nsrc-000024） | 公式サイトがリンクするGoogle Mapsの案内先 | shrine-position/niigata-vpg001-nsrc-000024-position-review.md。repo初出：2026-10-19 Base Seed（4219c2f5） | Google由来。利用条件未確定 | — | 1 | Google由来値の扱いを母艦判断。代替取得元を検討 |
| 138 | 天津神社 | Google Maps（nsrc-000025） | 公式の交通案内と、共有境内のGoogle Mapsエンティティ | shrine-position/niigata-vpg001-nsrc-000025-position-review.md。repo初出：2026-10-19 Base Seed（4219c2f5） | Google由来。利用条件未確定 | 天津神社・奴奈川神社の共有エンティティ | 1 | Google由来値の扱いを母艦判断。代替取得元を検討 |

## 11. STOP

本書は棚卸しと対応候補の整理までとする。座標・Seed・Candidate Master・本番DB・Position status・推薦ロジック・スキーマは変更していない。GSI・OSMFの回答、または母艦の判断を受けてから、神社ごとの対応案を別に作る。
