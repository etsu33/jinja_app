# 最小体験データ契約の適合性検証（EC-01〜EC-06）

> **Status: Audit / Historical**
>
> 2026-12-02 時点の読み取り専用監査の記録である。現在有効な仕様の正本ではない。プロダクト思想の正本はGoogleドライブ「KAMI MUSUBI — Product Philosophy v2」（写し：`docs/core/product-philosophy.md`）。
>
> 本書は、既存のデータ・API・画面で Experience Contract EC-01〜EC-06 をどこまで満たせるかを記録する。新しいモデルの採否、MVP範囲、実装の優先順位は決めない。分類（EXISTING / PARTIAL / MISSING / UNVERIFIED）は実装の承認ではない。

## 1. 結論

1. **既存資産だけで「理解」と「現地体験（基本）」は成立する。** 131社のうち115社（87.8%）が、出典つきの確認済み祭神か由緒を持ち、神社詳細APIがEvidence Gateを通して返す。131社すべてに座標があり、経路は Google マップへのリンクで出せる。
2. **「発見」と「関係性」は、データの一部はあるが、取り出す道が無い。** 特徴語から神社を引くAPI、祭神から神社を横断して引くAPIは存在しない。神社一覧の検索対象は名称・ローマ字・住所・ご利益だけである。
3. **「関係性」のうち「出典で確認された神社どうしの歴史的関係」は、保存する構造そのものが無い（MISSING）。** 共通の祭神名は66社に見つかるが、名称の一致であって同一の神であることの確認ではない。
4. **「蓄積」は Backend 側の記録が揃っている。** お気に入り・参拝・振り返り・御朱印は、本人の認証で保護された API がある。ただし参拝と振り返りには削除の API が無い。Mobile の参拝回数（閲覧回数を数えている）と、Mobile の御朱印（端末内保存）は別々の問題として残る。
5. **「再探索」は、お気に入りから詳細へは戻れるが、参拝記録から詳細へは戻れない。** Mobile の参拝履歴・Journey画面には詳細への遷移が無い。Web には参拝履歴の画面自体が無い。
6. 分類件数（表Aの論理項目26件）：EXISTING 13 / PARTIAL 7 / MISSING 5 / UNVERIFIED 1。

---

## 2. 基準と範囲

| 項目 | 内容 |
| --- | --- |
| 監査日 | 2026-12-02 |
| 基準コミット | `6bb837757dde0ed0ebe9942ec19e38f921e1e730`（origin/develop、PR #3567 マージ後） |
| 作業ブランチ | `audit/minimum-experience-data-contract`（新規。既存の作業は上書きしていない） |
| 作業ツリー | 開始時クリーン |
| 参照 | `CLAUDE.md`、Product Philosophy v2（`docs/core/product-philosophy.md`）、`docs/audit/experience-architecture-v2-existing-assets-audit.md`、`docs/audit/domestic-inbound-parity-audit.md`、`docs/knowledge/shrine-knowledge-contract.md`、Evidence Gate（`backend/temples/services/evidence_gate.py`）、見どころの公開判定 |
| 本番の読み取り | Supabase `kami-musubi-db` に集計 SELECT のみ（2026-12-02 12:25:59 UTC、12:27:12 UTC） |
| ランタイム確認 | 実施していない |
| 再利用した既存結果 | Phase C（`domestic-inbound-parity-audit.md`）の P-11（Mobile の参拝回数）、P-19（御朱印の保存先）、P-13（見どころの英訳）、§13（G-25） |
| 変更 | 本書1ファイルの追加のみ |

### 2.1 承認状態

MD-06 = SCOPED、MD-11 = HISTORICAL_ONLY、MD-12 = DUAL_MOTIVATION を前提とする。それ以外の MD と MD-15（追加提案）は PENDING のままで、本書で承認しない。

### 2.2 判定の物差し

- 「公開できる知識」は Evidence Gate の判定に合うもの：知識の確認状態が `source_confirmed` か `reviewed` で、かつ同じ確認状態の出典が1件以上つながっている（`evidence_gate.py:53-90`、`models.py:427`）。
- 「DB登録済みの知識」は、確認状態を問わず行があるものを指す。本書の数値は、特に断りがない限り「公開できる知識」で数えた。

---

## 3. EC別の検証

### 3.1 EC-01 Discovery（発見）

| 確認対象 | 結果 | 根拠 |
| --- | --- | --- |
| `ShrineFeatureWordEn` | 本番288行・38社・41語。全行に出典URLと根拠の引用文（`evidence_quote`）あり | 本番集計 12:27:12 UTC |
| `FEATURE_WORDS` | 41語（Story 11、Feel 11、Sight 10、Craft 9）。`id` は言語に依存しない（例 `ST_MYTH`） | `backend/temples/domain/feature_words_en.py:18-32` |
| 興味6分類 | 英語の相談の入力専用 | `backend/temples/domain/travel_inputs.py:32` |
| 神社の検索・絞り込み | `GET /api/shrines/?search=` の対象は `name_jp`・`name_romaji`・`address`・`goriyaku`。`name`・`kind` の絞り込みもある。祭神・特徴語・歴史での絞り込みは無い | `backend/temples/api/views/shrine.py:275-276,303-318` |
| 神社IDから特徴語を取る | `GET /api/shrines/<id>/feature-words-en/` | `backend/temples/api/urls.py:126` |
| 特徴語から神社を逆引きする | **無い**。`ShrineFeatureWordEn` を `word_id` で引く処理は、API・サービスのどこにも無い（呼び出しは神社IDからだけ） | `services/shrine_features_en.py:30`、`services/travel_ranking.py:55`、`api/views/shrine_feature_words_en.py:46` |
| 日本語表示の条件 | `meaning_ja` は意味の説明文で、表示名として承認されていない。API は `meaning_ja`・`evidence_quote` を返さない | Phase C §13 |
| 出典・根拠の性質・公開条件 | 出典は「神社公式」のみ。史実か伝承か（根拠の性質）はドライブのシートにしかなく、DB・API に無い。英語詳細の公開は、APIで季節の語を除くだけ | Phase C §13、`shrine_feature_words_en.py:43-68` |

41語の再利用は承認していない（G-25 と MD-02 は PENDING）。

### 3.2 EC-02 Understanding（理解）

| 確認対象 | 結果 | 根拠 |
| --- | --- | --- |
| `ShrineDeity` | `display_name`・`canonical_name`・`role`・`sources`・`verification_status`・`confidence` | `backend/temples/models.py:497-540` |
| `ShrineHistory` | `history_type`（6種）・`title`・`content`・`period_text`・`event_date`・`sources`・`verification_status` | `models.py:749-790` |
| `ShrineKnowledgeSource` | `source_type`・`title`・`publisher`・`url`・`accessed_at`・`verification_status` | `models.py:449-496` |
| `ShrineDetailSerializer` | `deities`・`histories`・`highlights`・`deity_collectives` を Evidence Gate の判定つきで返す。新しい項目を足さない方針が docstring にある | `backend/temples/api/serializers/shrine.py:304-385` |
| Evidence Gate | 祭神・由緒は確認済み＋確認済みの出典で `full`、それ以外は `hidden` | `services/evidence_gate.py:53-90` |
| Web 詳細 | 祭神・由緒・見どころ・出典を表示 | `apps/web/src/components/shrine/detail/ShrineDetailArticle.tsx` |
| Mobile 詳細 | 祭神・由緒を表示。見どころは無い（Mobile 保留） | `apps/mobile/app/shrines/[id].tsx` |
| テスト | `test_shrine_detail_knowledge_api.py`、`test_evidence_gate*.py`、`test_shrine_detail_deity_collectives_api.py` | `backend/temples/tests/` |

### 3.3 EC-03 Cultural Connection（関係性）

4つの関係は別々に検証した。

| 関係 | 構造 | 横断取得 | 本番の数値 | 判定 |
| --- | --- | --- | --- | --- |
| 共通祭神（名称の一致） | `ShrineDeity.display_name`・`canonical_name` は文字列。祭神マスター `Deity`（`models.py:1614`）は `ShrineDeity` とつながっていない | ORM で名称の一致を集計することはできる。API は無い | 公開できる祭神301行。`display_name` が2社以上で一致する名称は38種、該当66社。`canonical_name` では32種・54社（`canonical_name` が入っているのは301行中246行） | PARTIAL |
| 共通祭神（同一の神であることの確認） | 同一性を表す ID・確認状態が無い | — | — | MISSING |
| 共通特徴語 | `ShrineFeatureWordEn.word_id` | ORM では引ける。API は無い | 41語すべてが2社以上に付いている。38社すべてが、他の神社と1語以上を共有 | PARTIAL |
| 共通歴史分類 | `ShrineHistory.history_type` は記録の種類（創建、出来事、伝承など）で、文化テーマではない。文化テーマの割り当て `HistoryThemeAssignment` は0行 | ORM のみ | 公開できる由緒の種類ごとの社数：historical_event 79、tradition 67、founding 23、regional_context 9、official_origin 7 | PARTIAL（記録の種類）／MISSING（文化テーマ） |
| 出典で確認された歴史的関係 | 神社どうしの関係を保存する構造が無い。`EvidenceLink`（`models.py:1144`）は意味づけと事実の根拠の結びつきで、神社どうしの関係ではない | — | 0 | MISSING |

名称の一致は同じ神であることの確認ではない。例として「八幡神」と「応神天皇」のように別名で書かれた同じ神は一致として数えられず、同名の別の神は一致として数えられる可能性がある。共通祭神は歴史的関係として扱っていない。

### 3.4 EC-04 Physical Experience（現地体験）

| 区分 | 項目 | 結果 | 根拠 |
| --- | --- | --- | --- |
| 基本 | 神社情報 | 詳細APIで取得 | `api/urls.py:123-124` |
| 基本 | 確認済み祭神または由緒 | 115社 | 本番集計 |
| 基本 | 位置情報・経路 | 131社すべてに座標。Web・Mobile の詳細から Google マップの経路へリンク。Backend に `shrines/<pk>/route/` もある | `apps/web/src/components/shrine/GoogleMapRouteLink.tsx`、`api/urls.py:118-119`、テスト `test_route_*.py` |
| 発展 | 公開済みの見どころ | 2社（全12件、公開5条件で判定） | `models_highlights.py`、`test_highlights_publication_gate.py`、本番集計 |
| 発展 | 周辺歴史スポット | 未実装（`ShrineNearbySpot` モデル・テーブル無し） | `backend/temples` に該当なし、本番のテーブル一覧 |
| 発展 | 関連する出典 | 祭神・由緒・見どころの出典は詳細APIで返る | `serializers/shrine.py` |
| ゲート | Publication Gate | 見どころで稼働 | `highlight_publication.py` |
| ゲート | Position Gate | コードに無い。仕様案だけ（Project 文書「position-evidence-contract-revision-proposal」） | `backend/temples` に該当なし |

### 3.5 EC-05 Personal Archive（蓄積）

| 記録 | 保存対象ID | 所有者・アクセス制御 | 作成 | 一覧・再閲覧 | 削除 | 根拠 |
| --- | --- | --- | --- | --- | --- | --- |
| Favorite | `shrine`（FK）または `place_id` | `user` FK。`IsAuthenticated`、本人分だけ | あり | あり | あり（`DestroyModelMixin`） | `models.py:1289`、`api_views.py:21-32`、`test_favorites_api*.py` |
| Visit | `shrine`（FK）、相談スレッド（任意） | `user` FK。`IsAuthenticated`、本人分だけ | あり（`POST /shrines/<id>/visit/`。Web 詳細の本人の操作から呼ぶ） | `GET /visits/`、`journeys/timeline/` | **API 無し**（`status="removed"` の値はあるが、それを設定する API は見当たらない） | `models.py:1404`、`api/views/visit.py`、`ShrineDetailArticle.tsx:932`、`test_visit_api.py` |
| Reflection | `shrine`（FK）、`history_theme` | `user` FK。`IsAuthenticated`、本人分だけ | あり | `GET /reflections/`（Mobile が使用） | **API 無し** | `models.py:1429`、`api/views/reflection.py`、`test_shrine_reflection_api.py` |
| Goshuin | `shrine`（FK） | `user` FK。本人用 API は `IsAuthenticated`。`is_public` のものだけ公開 API に出る | あり | あり | あり | `models.py:1573`、`api/views/goshuin.py:60-130`、`test_goshuin_api.py` |

閲覧と参拝の区別：Backend の `Visit` は本人の操作でだけ作られる（閲覧ログは別の `ShrineInteractionLog`）。Mobile のマイページの「参拝回数」が閲覧回数を数えているのは、画面側の問題として別に記録する（Phase C P-11）。Mobile の御朱印が端末内に保存されているのは、これとは別の問題である（Phase C P-19）。

### 3.6 EC-06 Rediscovery（再探索）

| 遷移・操作 | Web | Mobile | 根拠 |
| --- | --- | --- | --- |
| お気に入り → 神社詳細 | あり（`buildShrineHref`） | あり（`router.push('/shrines/${id}')`） | `apps/web/src/features/mypage/components/FavoriteShrineCard.tsx:41`、`apps/mobile/app/favorites/index.tsx:92` |
| 参拝記録 → 神社詳細 | 参拝履歴の画面が無い | 参拝履歴・Journey 画面に詳細への遷移が無い | `apps/mobile/app/visit-history/index.tsx`（ナビゲーションの呼び出しなし）、`apps/mobile/app/journey/index.tsx:389`（閉じる操作のみ） |
| 保存IDで現在の公開情報を取る | 保存は神社FK。詳細APIはリクエストのたびに Evidence Gate を判定するため、保存後に公開状態が変わっても反映される | 同じ | `serializers/shrine.py:353-370` |
| 既存の関連情報への遷移 | 詳細内に関連する神社への導線は無い（関係データの API が無い。EC-03） | 同じ | — |
| 本人の選択による記録の再利用 | 参拝記録は相談スレッドと結びつき、次の相談で前回の行動として振り返れる（画面の文言） | 振り返りの一覧 | `ShrineDetailArticle.tsx:895-901` |

新しいパーソナライズ機能は前提にしていない。

---

## 4. Table A — Minimum Data Mapping

| EC ID | Logical Field | Required / Optional | Existing Model | Existing Field | Evidence | Status |
| --- | --- | --- | --- | --- | --- | --- |
| EC-01 | 発見の軸の識別子 | Required | ShrineFeatureWordEn | `word_id`（言語非依存） | `models_feature_words_en.py`、`feature_words_en.py` | EXISTING |
| EC-01 | 発見の軸の日本語表示名 | Required | — | `meaning_ja` は説明文で表示名ではない | `feature_words_en.py:28` | PARTIAL |
| EC-01 | 根拠の性質（史実・伝承） | Required | — | 無し（ドライブのみ） | Phase C §13 | MISSING |
| EC-01 | 特徴語の出典 | Required | ShrineFeatureWordEn | `source_url`・`checked_on`・`source_type`・`evidence_quote` | 本番：288行すべて出典あり | EXISTING |
| EC-01 | 国内向けの公開判定 | Required | — | 英語詳細の季節語の除外のみ。国内向けの判定ルールは無い | `shrine_feature_words_en.py:43-68` | MISSING |
| EC-02 | 確認済み祭神 | Required | ShrineDeity | `display_name`・`verification_status`・`sources` | `serializers/shrine.py`、`evidence_gate.py` | EXISTING |
| EC-02 | 確認済み由緒 | Required | ShrineHistory | `title`・`content`・`history_type`・`verification_status`・`sources` | 同上 | EXISTING |
| EC-02 | 出典 | Required | ShrineKnowledgeSource | `title`・`url`・`publisher`・`verification_status` | `models.py:449-496` | EXISTING |
| EC-02 | 公開可否 | Required | （判定） | Evidence Gate の `display_mode` | `evidence_gate.py:53-90` | EXISTING |
| EC-03 | 祭神の名称 | Required | ShrineDeity | `display_name`・`canonical_name`（246/301行に値あり） | 本番集計 | PARTIAL |
| EC-03 | 祭神の同一性 | Required | — | 無し（`Deity` マスターは未接続） | `models.py:1614` | MISSING |
| EC-03 | 共通特徴語 | Optional | ShrineFeatureWordEn | `word_id` | 本番集計 | EXISTING |
| EC-03 | 歴史の分類 | Optional | ShrineHistory／HistoryThemeAssignment | `history_type`（記録の種類）／割り当て0行 | 本番集計 | PARTIAL |
| EC-03 | 歴史的関係（出典つき） | Optional | — | 無し | テーブル一覧 | MISSING |
| EC-04 | 位置 | Required | Shrine | `latitude`・`longitude`（131/131） | 本番集計 | EXISTING |
| EC-04 | 経路 | Required | （外部） | Google マップへのリンク、`shrines/<pk>/route/` | `GoogleMapRouteLink.tsx` | EXISTING |
| EC-04 | 公開済みの見どころ | Optional | ShrineHighlight・ShrineHighlightTranslation | `publication_status`、翻訳の `review_status` | 2社 | PARTIAL |
| EC-04 | 周辺歴史スポット | Optional | — | 無し | — | MISSING |
| EC-04 | 位置の根拠（Position Gate） | Optional | — | 無し（仕様案のみ） | — | UNVERIFIED |
| EC-05 | お気に入り | Required | Favorite | `user`・`shrine`・`place_id` | `test_favorites_api.py` | EXISTING |
| EC-05 | 参拝 | Required | Visit | `user`・`shrine`・`visited_at`・`thread`・`status` | `test_visit_api.py` | EXISTING |
| EC-05 | 記録の削除 | Required | Visit・ShrineReflection | 削除 API 無し（Favorite・Goshuin はあり） | `api/views/visit.py`、`api/views/reflection.py` | PARTIAL |
| EC-05 | 振り返り | Optional | ShrineReflection | `user`・`shrine`・`answer`・`history_theme` | `test_shrine_reflection_api.py` | EXISTING |
| EC-05 | 御朱印 | Optional | Goshuin | `user`・`shrine`・`is_public`（Mobile は端末内） | `test_goshuin_api.py`、Phase C P-19 | PARTIAL |
| EC-06 | 保存IDから現在の公開情報 | Required | Favorite／Visit → Shrine | 神社FK＋詳細APIの判定 | `serializers/shrine.py` | EXISTING |
| EC-06 | 記録から詳細への遷移 | Required | Favorite／Visit | お気に入りはあり、参拝はなし（表E E-08） | §3.6 | PARTIAL |

件数：EXISTING 13 / PARTIAL 7 / MISSING 5 / UNVERIFIED 1（計26）。

---

## 5. Table B — API Reuse

| EC ID | Required Operation | Existing Endpoint | Existing Contract | Missing Requirement | Status |
| --- | --- | --- | --- | --- | --- |
| EC-01 | 神社の特徴語を取る | `GET /api/shrines/<id>/feature-words-en/` | `word_id`・`label_en`・`category`・`slot`・出典 | 日本語の表示名、根拠の性質 | PARTIAL |
| EC-01 | 特徴語から神社を引く | なし | — | 逆引きの操作 | MISSING |
| EC-01 | 名称・住所・ご利益で探す | `GET /api/shrines/?search=` | `SearchFilter` | 祭神・特徴語・歴史での検索 | PARTIAL |
| EC-02 | 確認済み祭神・由緒・出典を取る | `GET /api/shrines/<id>/` | `ShrineDetailSerializer`＋Evidence Gate | — | EXISTING |
| EC-02 | 意味の表示 | `GET /api/shrines/<id>/meaning/` | 有料判定は Backend | — | EXISTING |
| EC-03 | 共通祭神の神社を引く | なし | — | 横断の操作と同一性の確認 | MISSING |
| EC-03 | 歴史的関係を引く | なし | — | 関係データ自体 | MISSING |
| EC-04 | 位置・経路 | 詳細API、`GET /api/shrines/<pk>/route/` | 座標、経路 | — | EXISTING |
| EC-04 | 見どころ | 詳細API の `highlights` | 公開5条件 | データ（2社） | EXISTING（契約）／データ不足 |
| EC-05 | お気に入りの作成・一覧・削除 | `/api/favorites/` | 本人のみ | — | EXISTING |
| EC-05 | 参拝の作成・一覧 | `POST /api/shrines/<id>/visit/`、`GET /api/visits/`、`GET /api/journeys/timeline/` | 本人のみ | 削除 | PARTIAL |
| EC-05 | 振り返りの作成・一覧 | `POST /api/shrines/<pk>/reflection/`、`GET /api/reflections/` | 本人のみ | 削除 | PARTIAL |
| EC-05 | 御朱印 | `/api/my/goshuins/` | 本人のみ、作成・削除あり | Mobile が使っていない | EXISTING（API） |
| EC-06 | 保存IDから詳細へ | 詳細API | 神社FK | — | EXISTING |

---

## 6. Table C — Experience Readiness

| EC ID | Data Ready | API Ready | UI Available | Runtime Verification | Value Validation |
| --- | --- | --- | --- | --- | --- |
| EC-01 Discovery | PARTIAL（38社の英語特徴語。日本語表示名・根拠の性質なし） | PARTIAL（神社→語のみ） | 英語詳細のみ。国内版に無し | 未実施 | 未検証 |
| EC-02 Understanding | EXISTING（115/131社） | EXISTING | Web・Mobile の詳細 | 未実施 | 未検証 |
| EC-03 Cultural Connection | PARTIAL（名称一致・共通語）／MISSING（同一性・関係） | MISSING | 無し | 未実施 | 未検証 |
| EC-04 Physical（基本） | EXISTING（座標131、確認済み知識115） | EXISTING | Web・Mobile の詳細と経路リンク | 未実施 | 未検証 |
| EC-04 Physical（発展） | PARTIAL（見どころ2社）／MISSING（周辺スポット） | 見どころは EXISTING | Web 詳細のみ（見どころ） | 未実施 | 未検証 |
| EC-05 Personal Archive | EXISTING（Backend） | PARTIAL（参拝・振り返りの削除なし） | Web：お気に入り・御朱印・参拝ボタン。Mobile：お気に入り・参拝履歴・振り返り・端末内御朱印 | 未実施 | 未検証 |
| EC-06 Rediscovery | EXISTING | EXISTING | お気に入り→詳細のみ | 未実施 | 未検証 |

利用者にとっての価値（「世界の見え方が少し広がるか」）は、本書の方法では測れない。すべて未検証とする。

---

## 7. Table D — Coverage & Overlap

| Experience | Candidate Count | Eligible Count | Numerator | Denominator | Condition | Timestamp |
| --- | --- | --- | --- | --- | --- | --- |
| 全体 | 131 | — | — | — | 本番の `temples_shrine`（すべて kind=shrine） | 2026-12-02 12:25:59 UTC |
| EC-02 理解 | 131 | 115 | 115 | 131（87.8%） | 確認済みの祭神か由緒（確認済みの出典つき）が1件以上 | 同上 |
| EC-02 祭神 | 131 | 110 | 110 | 131 | 同上（祭神のみ） | 同上 |
| EC-02 由緒 | 131 | 112 | 112 | 131 | 同上（由緒のみ） | 同上 |
| EC-01 発見（英語特徴語） | 131 | 38 | 38 | 131（29.0%） | 特徴語が1件以上 | 12:27:12 UTC |
| EC-01×EC-02 両方 | 38 | 36 | 36 | 131（27.5%） | 特徴語あり かつ 確認済み知識あり | 12:25:59 UTC |
| 確認済み知識のみ | — | 79 | 79 | 131 | 特徴語なし | 同上 |
| 特徴語のみ | — | 2 | 2 | 131 | 確認済み知識なし（推薦候補にならない） | 同上 |
| どちらもなし | — | 14 | 14 | 131 | — | 同上 |
| EC-03 共通祭神（名称一致・display_name） | 115 | 66 | 66 | 115 | 公開できる祭神の名称が他社と一致 | 12:25:59 UTC 以降の同日集計 |
| EC-03 共通祭神（canonical_name） | 115 | 54 | 54 | 115 | 同上（canonical_name が空の行は除外） | 同上 |
| EC-03 共通特徴語 | 38 | 38 | 38 | 38 | 2社以上に付いた語を1語以上持つ | 同上 |
| EC-03 文化テーマ | 131 | 0 | 0 | 131 | `HistoryThemeAssignment` | 同上 |
| EC-03 歴史的関係 | — | 0 | — | — | 構造なし | — |
| EC-04 基本 | 131 | 115 | 115 | 131 | 座標あり（131）かつ確認済み知識あり | 12:25:59 UTC |
| EC-04 見どころ | 12件 | 2社 | 2 | 131（1.5%） | 公開済み | 同日 |
| EC-04 周辺スポット | — | — | — | — | 未実装 | — |

候補数（DBに行がある）と、公開条件を満たした数は分けて記載した。個人の記録（お気に入り・参拝など）の件数は集計していない。

---

## 8. Table E — Missing Requirements

| EC ID | Gap | Data / API / UI / Rule | Existing Asset | Possible Reuse | Related MD | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| E-01 EC-01 | 特徴語から神社を引く操作が無い | API | `ShrineFeatureWordEn`（`word_id` に索引の有無は未確認） | 既存テーブルを読む操作の追加で足りる可能性 | MD-02 | §3.1 |
| E-02 EC-01 | 日本語の表示名が無い | Data / Rule | `meaning_ja` | 説明文を表示名の下書きに使える可能性。監修が必要 | MD-02、MD-09 | §3.1 |
| E-03 EC-01 | 根拠の性質（史実・伝承）が DB に無い | Data | ドライブのシート | 既存テーブルへの項目追加か、ドライブ参照か（未決） | MD-14 | Phase C §13 |
| E-04 EC-01 | 国内向けの特徴語の公開判定が無い | Rule | 英語詳細の季節語除外、Evidence Gate の考え方 | Evidence Gate の物差しを当てる案 | MD-14 | §3.1 |
| E-05 EC-03 | 祭神の同一性を確認する手段が無い | Data / Rule | `canonical_name`、`Deity` マスター（未接続） | `canonical_name` の整備、マスターの接続 | MD-09、MD-14 | §3.3 |
| E-06 EC-03 | 神社を横断する関係データ・API が無い | Data / API | 無し | — | MD-02、MD-14 | §3.3 |
| E-07 EC-05 | 参拝・振り返りを本人が削除できない | API | `Visit.status`（removed） | 既存の status を使う案 | MD-07 | §3.5 |
| E-08 EC-06 | 参拝記録から詳細へ戻れない | UI | 参拝一覧 API、`buildShrineHref` | 既存のリンク生成の再利用 | MD-05、MD-07 | §3.6 |
| E-09 EC-05 | Mobile の参拝回数が閲覧回数 | UI | Backend の `Visit` | `GET /visits/` の件数 | MD-07 | Phase C P-11 |
| E-10 EC-05 | Mobile の御朱印が端末内 | UI / Data | `/api/my/goshuins/` | 既存 API | MD-05、MD-07 | Phase C P-19 |
| E-11 EC-04 | 周辺歴史スポットが未実装 | Data / API / UI | 仕様（`docs/product/shrine-nearby-spot-spec.md`） | — | MD-09 | §3.4 |
| E-12 EC-04 | Position Gate がコードに無い | Rule | 仕様案 | — | MD-14 | §3.4 |

不足があることは、新しいモデルが必要であることを意味しない。E-01・E-07・E-08・E-09・E-10 は既存のテーブル・API の範囲で対応できる可能性があり、E-03・E-05・E-06 は構造の判断が必要である。どちらも採否は決めない。

---

## 9. G-25 の再利用可能性に関する証拠

| 観点 | 証拠 | 状態 |
| --- | --- | --- |
| 語彙数・登録社数（最新） | 語彙41（Story 11 / Feel 11 / Sight 10 / Craft 9）、本番41語・288行・38社 | 確認済み（2026-12-02 12:27:12 UTC） |
| 言語非依存の識別子 | `word_id` | 確認済み |
| 祭神・由緒との関係 | 特徴語のある38社のうち36社が確認済み知識を持つ。Story の語と由緒の本文が同じ事実を別の形で持つ可能性（Phase C 表C） | 重なりは未検証 |
| 日本語表示 | 承認された日本語表示名なし | 不足 |
| 出典・公開条件 | 出典は神社公式のみ、根拠の引用文あり。国内向けの公開判定なし | 一部不足 |
| 横断の利用 | 41語すべてが2社以上で共有。逆引き API なし | データはあり、API なし |
| 運用負担 | 38社以外への付与、日本語表示名の監修 | 未見積り |
| 新規モデルの必要性 | 逆引き・表示は既存テーブルで足りる可能性。根拠の性質の保存は項目追加かドライブ参照かが未決 | 未決（採否は決めない） |

41語と6分類は別の物として扱った。Sight / Craft / Story / Feel を国内版の文化テーマとして採用していない。

---

## 10. 未検証事項

| 項目 | 状態 |
| --- | --- |
| すべての EC の画面上の動作と価値 | ランタイム確認・利用者検証なし |
| `ShrineFeatureWordEn.word_id` の索引 | 未確認 |
| Web の参拝ボタンの表示条件の詳細 | 一部のみ確認 |
| 共通祭神の名称一致のうち、本当に同じ神であるもの | 確認手段がない |
| Position Gate の実装時期 | 仕様案のみ |

## 11. 関連する母艦判断

| MD | 本書で関係した事実 | Status |
| --- | --- | --- |
| MD-02 文化テーマ分類 | 特徴語の再利用には逆引き・日本語表示名・公開判定が要る | PENDING |
| MD-05 Mobile 開発範囲 | E-08・E-10 は Mobile の画面 | PENDING |
| MD-07 Mobile 記録の不整合 | E-07・E-09・E-10 | PENDING |
| MD-09 文化データ整備計画 | 日本語表示名、祭神の同一性、周辺スポット | PENDING |
| MD-14 文化データの公開判定 | 特徴語の国内公開判定、関係データ、Position Gate | PENDING |
| MD-15（追加提案） | 本書では扱わない | PENDING |

## 12. 検証結果

| 手順 | 結果 |
| --- | --- |
| 変更ファイル | 本書1ファイルのみ |
| アプリコード・テスト・DB・API・UI・推薦・課金・計測・依存 | 変更なし |
| markdownlint-cli 0.47.0（`.markdownlint.json`） | エラー0件 |
| 本番DB | 集計 SELECT のみ |
| ドライブ | 変更なし |

## 13. STOP

本書の作成と、監査文書だけのPRの作成で停止する。新しいモデル・API・画面の採否、MVP範囲、優先順位は決めない。
