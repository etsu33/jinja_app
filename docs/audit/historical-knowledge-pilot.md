# Historical Knowledge Pilot — Consolidated Audit

> Status: PASS_WITH_LIMITATIONS — Codex独立レビュー済み（2026-12-09 JST）。設計方向・文書専用PRは母艦承認済み。監査記録であり正本契約・データ修正・実装・公開の承認ではない。

## 1. 管理情報・範囲

- 調査日: 2026-12-09 JST
- Repository: `etsu33/jinja_app`
- 静的確認基準: `f5ecec8d25e9161ef44ea8d292464d9bf03c72b8`
- Track: Knowledge Governance Phase 2 / B06
- 対象: P01–P05 最大5社。新規Import Batchではない。
- 担当: ChatGPT（調査・設計）、Codex（独立レビュー・承認後の文書PR）、Claude Code（必要時の限定監査のみ）。
- 入力は過去のチャット内調査結果の統合文書。Codexが固定SHAのSeed・コードを直接読み、§5の16件と§7を独立照合した。公開資料の再取得範囲と制限は§13に記録する。本文の候補・草案や過去調査を、独立検証済みの事実へ一括昇格しない。
- 本番DB、実行時の設定・公開状態、ブラウザQAは UNVERIFIED / NOT_RUN。既存pre-pushチェックの実行結果は§14.1。コード、DB、Drive、Registry、正本、既存stashへの変更なし。実装、Import、公開、Merge、Mobile再開は未承認。

## 2. 正本・承認境界

| 参照 | 状態・適用 |
|---|---|
| [Product Philosophy v2](https://docs.google.com/document/d/1rXkJmnU5XkNKLoAlXpUp4e5YR2oEZhit76WWIRramOg/edit) | Codexが正本を再取得。MD-06 SCOPED、MD-12 DUAL_MOTIVATION、MD-11 HISTORICAL_ONLY。相談・方位・文化探索・詳細・記録を分離 |
| [Data Governance Contract v1](https://docs.google.com/document/d/1EDuQo3m2lxWdS2nv4KsiIFl6FxR_42-z76-frRFNAU4/edit) | Codexが正本を再取得。§8、Identity、既存Gate、最大5社Batch、独立承認、根拠に基づく変換を維持 |
| [ルール目次](https://docs.google.com/spreadsheets/d/1Om1otUhX-iqYt_k5J53wb6eRh45hspSAtiGTVSwJjmg/edit#gid=0) / [判断台帳](https://docs.google.com/spreadsheets/d/1Om1otUhX-iqYt_k5J53wb6eRh45hspSAtiGTVSwJjmg/edit#gid=3) | Codexが再取得。判断台帳50行のB06承認と、既存Phase2調査方針・PENDING項目を区別 |
| `docs/audit/knowledge-governance-reconciliation.md` | #3583、B06調査範囲の記録 |
| `docs/audit/knowledge-cultural-experience-coverage-audit.md` | #3582、既存資産と不足の監査 |
| `docs/knowledge/shrine-knowledge-contract.md` / `fact-source-citation-contract.md` | 技術契約。Factの合成禁止、既存出典関係の維持 |
| `docs/knowledge/evidence-foundation-shared-contract.md` / `recommendation-eligibility-contract.md` | Evidence Foundationと推薦適格性は別責務 |
| `docs/core/recommendation-reason-contract.md` / `docs/core/meaning-layer.md` / `docs/core/meaning-layer-connection.md` / `docs/product/meaning-translation-mapping.md` | Reason・Meaningの責務を直接確認。Payload v2文書はReferenceであり、field-level authorityはComposer・API実装 |

MD-02（文化分類）、MD-03（関連神社）、MD-14（審査）、MD-15（英語提供範囲）および英語Knowledge公開条件はPENDINGのまま。2026-12-09の[B06母艦承認原文](https://docs.google.com/document/d/1Lk_DAv56KQF18rwHrUubNPbc9BUuQE09qOLRS_ZDLF8/edit)と判断台帳50行を直接確認した。HK-P01〜05、EXECUTION=DOCS_PR_ONLY、RECORD=DRIVE_APPROVAL_RECORDの7項目がAPPROVED。今回の作業は独立レビューと文書1ファイルのdevelop向けPRまでで、Driveへの追加書き込みは含まない。J-4に従いP/H/HKラベルは文書内の整理用とし、既存のProduction ID・Candidate ID・Fact IDの代わりにしない。

## 3. Evidenceの読み方

- STATIC_CONFIRMED: 固定SHAの実装・Seedを直接読んだ結果。
- SOURCE_CHECKED: Codexが公開ページを直接取得し、記載の存在を照合した範囲（画像代替テキストを使った箇所は明記）。神社の説明・伝承を史実として認定した意味ではない。
- PRIOR_SOURCE_MATCH: 過去の個別調査での照合報告。今回直接確認していない部分。
- REVIEW_REQUIRED / PARTIAL / HOLD: 資料差、アクセス不能、意味・分類・Identity未確定。採用しない。
- UNVERIFIED: 現在の本番、未確認の根拠・経路。
- 調査上の一致はDBの `source_confirmed` や公開承認に変換しない。伝承の出典確認は史実の証明ではない。

## 4. Pilot inventory

Seed base path: `backend/temples/data/knowledge_seeds/`。名称・住所はSeed上の照合材料であり現在のProduction Linkage確定ではない。

| Pilot | Seed / blob SHA | 住所 | History | 過去ID（現在未確認） |
|---|---|---|---:|---|
| P01 乃木神社 | batch_1_7_seed.json / 81308d6845df9b4fba587cc6014e123466161aea | 東京都港区赤坂8-11-27 | 3 | 59 |
| P02 大國魂神社 | batch_10_seed.json / e7aa2820dfa99ea630f1261b16571f65f8443e47 | 東京都府中市宮町3-1 | 2 | UNVERIFIED |
| P03 神田神社（神田明神） | batch_1_7_seed.json / 同上 | 東京都千代田区外神田2-16-2 | 5 | UNVERIFIED |
| P04 富岡八幡宮 | batch_13_seed.json / 3cf00e4a42aa57e762ec677d16dd12134dc996fe | 東京都江東区富岡1-20-3 | 2 | canonical 49 / 重複104（過去記録） |
| P05 明治神宮 | batch_1_7_seed.json + meiji_jingu_2026_11_26_seed.json / b5a953db24e13cd791172797b7d4bab35e529ccc | 東京都渋谷区代々木神園町1-1 | 4 | 1 |

合計16 History（Seed上 source_confirmed 13、draft 3）。本番件数ではない。明治神宮の追加3件は後日の公開記録あり。出典キー数はSeed間の重複の数え方に依存するため、以前のチャットの集計を正式KPIにしない。P05のblob SHA欄は追加SeedのSHAであり、旧batch_1_7のSHAはP01と同じ`81308d6845df9b4fba587cc6014e123466161aea`。

## 5. 個別監査

各表のSeed値・出典キーは固定SHAと直接照合済み。表外の祭神・神徳・Base Seed・文化候補・Meaning草案は先行調査または提案であり、§13で今回の直接確認を明記した範囲以外はPRIOR_SOURCE_MATCH / UNVERIFIED（採用HOLD）とする。候補列挙は登録・表示・推薦根拠への採用ではない。

### P01 乃木神社

| Fact | period_text の要旨 / event_date | 調査結果・対応候補 |
|---|---|---|
| H01 中央乃木会の発足と神社設立許可 | 1913–1919 / null | SOURCE_CHECKED、公式沿革の1913年・1919年。複数出来事 |
| H02 鎮座祭 | 1923 / 1923-11-01 | SOURCE_CHECKED、11月1日鎮座祭と11月3日皇族参拝を公式沿革で区別 |
| H03 戦災焼失と復興 | 1945–1962 / 1962-09-13 | SOURCE_CHECKED、公式本文は1945-05-25焼失・1962-09-13復興。event_dateは後者。Seed noteの「月のみ判明」は現在の公式本文と不一致（Seed変更なし） |

- 既存祭神: 乃木希典命 primary、乃木静子命 secondary。正式表記・役割の一部はWikipedia依存。公式資料での根拠強化候補。
- 神徳: 学問・夫婦和合の公式説明。祈願案内には学業成就、入試合格、家内安全、商売繁昌等。祭神との個別因果は明示された範囲のみ。夫妻の殉死を美化・行動推奨しない。
- Base Seed: 仕事運・勝運・家内安全。勝運の直接根拠は未確認。仕事運と商売繁昌を自動同義化しない。
- 文化候補: 旧乃木邸（周辺歴史スポット、境内社ではない）、戦後仮本殿と正松神社、1962年復興社殿。公式沿革に1948年仮本殿復興（現摂社正松神社本殿）と記載。改変・新規登録は別審査。
- Meaning草案: 学びたいという関心と学問の神としての信仰を接続する。効果保証なし。
- Sources: [公式由緒](https://nogijinja.or.jp/history.html)（src-999013）、[神徳](https://nogijinja.or.jp/gosintoku.html)、[祈願](https://nogijinja.or.jp/kigan.html)、[港区文化財・旧乃木邸](https://www.minato-rekishi.com/museum/2009/10/78.html)、[港区史](https://adeac.jp/minato-city/texthtml/d110050/mp100010-110050/ht000660)（全文取得失敗、確定根拠にしない）。

### P02 大國魂神社

| Fact | period_text / event_date | 調査結果・対応候補 |
|---|---|---|
| H01 景行天皇41年の創建 | 景行天皇41年（西暦111年） / null | SOURCE_CHECKED、公式は5月5日まで述べるが社伝上の年代。tradition・null維持、確定日化しない |
| H02 武蔵国府設置に伴う武蔵総社の確立 | 孝徳天皇の御代（596-654年） / null | PARTIAL / HOLD。公式の596–654は生没年相当の表記であり、御代の期間として採用しない（生年自体にも資料差、§13）。国府・総社・後の六所奉祀を一時点にまとめたSeed本文も再審査対象（§13） |

- 公式由緒は大化改新後の国府設置と総社の起源、後の六所奉祀を段階的に説明する。[文化遺産オンライン「武蔵国府跡」](https://online.bunka.go.jp/heritages/detail/212270)の国府中心施設造営は8世紀前半頃。両ページ本文を直接確認したが、施設の造営時期を国府制度・総社の初成立年へ置換しない。先行報告の「7世紀末〜8世紀初頭」は原資料未精査のためPRIOR_SOURCE_MATCH、年代差の解消はHOLD。
- 既存祭神7柱: 大國魂大神、小野大神、小河大神、氷川大神、秩父大神、金佐奈大神、杉山大神。集合的表記の御霊大神・国内諸神は既存Seed範囲外。補完しない。
- Base Seed: 厄除け・縁結び・開運。公式祈願の八方除、良縁祈願、安産等は別のEvidence。八方除を九星計算の根拠・判定の免除に使用しない。
- 1182年の源頼朝による北条政子の安産祈願は公式由緒に帰属する歴史的祈願候補。宮乃咩神社と本社を混同しない。
- 文化候補: 武蔵国府跡、1667年再建本殿、くらやみ祭。六所の関係はB02候補、個別Identity・Relation登録はHOLD。
- Meaning草案: 新生活と地域守護・方災厄除の信仰。方位計算とは独立。
- Sources: [公式由緒](https://www.ookunitamajinja.or.jp/yuisho/)（batch10-okunitama-official）、[公式祈祷](https://www.ookunitamajinja.or.jp/kito/)、府中市・府中市郷土の森博物館・文化遺産オンライン（個別資料URLは再取得時記録）。

### P03 神田明神

| Fact | period_text / event_date | 調査結果・対応候補 |
|---|---|---|
| H01 大己貴命ご鎮座 | 730 / null | SOURCE_CHECKED / PARTIAL。公式は社伝と明示。Seed本文は無帰属の断定形であり、本文の帰属強化は別のデータ修正候補 |
| H02 平将門命ご奉祀 | 1309 / null | SOURCE_CHECKED、公式profile・年表は1309年奉祀。年表の1307年慰霊等と区別 |
| H03 少彦名命奉斎と平将門命摂社遷座 | 1874 / null | PARTIAL / HOLD。公式profileの1874年摂社遷座と、公式年表の同年大国主神祠内への仮遷座・1878年将門神社竣工を直接確認。相違を解消したとしない |
| H04 平将門命本殿奉祀復帰 | 1984 / null | SOURCE_CHECKED、公式profile・年表で1984年復帰を確認。既存Wikipedia出典は保持 |
| H05 将門塚の神威伝承 | 伝承（年代不詳） / null | SOURCE_CHECKED / PARTIAL。公式profileに神威の説明が存在することを確認。超自然的因果の史実確認ではなく、Seed本文の帰属・伝承表現は修正候補 |

- H03/H04のSeed出典はWikipedia（src-999010）、その他は公式（src-999009）。今回[公式1300年事業年表](https://1300th.kandamyoujin.or.jp/history/)を直接取得した。1874年・1878年の表現差は未解消のまま記録し、単純な出典置換は禁止。H03/H04のSeed noteにある「profile本文に直接記載がない」は少なくとも現在のprofileの将門遷座・復帰記述と一致しない。少彦名命の奉斎経路は年表で確認できるが、既存Source関係は変更しない。
- 公式神徳: 大己貴命（縁結び・夫婦和合）、少彦名命（商売繁昌・医薬健康等）、平将門命（除災厄除）。祭神別の関係を公式が直接説明する事例。公式祈願は別記録。
- 江戸商業の発展が神徳の成立原因とは証明されていない。平将門公の史実、神社の人物評価、伝承を区別。
- 文化候補: 1616年遷座、1923年震災と1934年再建、神田祭、獅子山、2002年IT情報安全守護（出典再確認）。
- Meaning草案: 仕事・人間関係・節目で異なる神徳との接点。既存推薦適格性・順位の確認なし。
- Sources: [公式由緒・祭神](https://www.kandamyoujin.or.jp/profile/)、[既存二次資料](https://ja.wikipedia.org/wiki/%E7%A5%9E%E7%94%B0%E6%98%8E%E7%A5%9E)、公式1300年事業年表、公式祈願案内、千代田区・文化庁の文化財資料（個別URL未記録）。

### P04 富岡八幡宮

| Fact | period_text / event_date | 調査結果・対応候補 |
|---|---|---|
| H01 寛永4年の創建 | 1627 / null | PARTIAL。江東区本文で1627年・埋立・60,508坪等の記載を直接照合。既存公式Sourceは取得不能、御神託は伝承として帰属（§13） |
| H02 准勅祭社宣下と徳川将軍家の崇敬 | 江戸時代〜明治維新期 / null | PARTIAL。江東区本文に徳川家の保護・准勅祭社・勅使等の記載を確認。公式原文と当時の原史料の独立確認は未完了。機械分割しない |

- 公式URLへのアクセス失敗。ご利益の公式原文はHOLD。勝運・厄除・商売繁盛等の外部候補を自動採用しない。
- 主祭神: 応神天皇（誉田別命）。外8柱の個別名称はHOLD。横浜市の同名神社の資料を除外。過去のcanonical 49 / noncanonical 104は現在のIdentityとは区別。
- 武家の崇敬と八幡信仰の歴史を、勝運の直接根拠に変換しない。
- 文化候補: 1684年勧進相撲、横綱力士碑、深川八幡祭り、伊能忠敬像、深川富士。自治体・国会図書館資料の個別URLを再取得するまで登録候補止まり。
- Meaning草案: 相撲・江戸文化への興味と歴史を接続。文化的接点は推薦適格性の証明ではない。
- Sources: [既存公式由緒](http://www.tomiokahachimangu.or.jp/annai/goyuisho/goyuisho.html)（batch13-tomioka-official、ACCESS_FAILED）、江東区、国立国会図書館、日本交通公社観光資源台帳（個別URL未記録）。`docs/audit/knowledge-batch13-seed-preflight.md`（過去Identity・preflight、Import完了証明ではない）。

### P05 明治神宮

| Fact | period_text / event_date | 調査結果・対応候補 |
|---|---|---|
| H01 明治神宮の創建 | 1920 / null | SOURCE_CHECKED、公式概要で1920年創建。11月1日は公式概要の画像代替テキストで確認（Seedは年精度のまま） |
| H02 人工の杜の造営 | 大正時代（創建時） / null | SOURCE_CHECKED、公式概要の本文に約70万㎡・献木約10万本・人工林の説明 |
| H03 戦災と復興 | 昭和20〜33年 / null | SOURCE_CHECKED、公式歴史DB「本殿遷座祭」と境内地図で1945焼失・1946仮殿・1953奉賛会・1958復興等を照合。複数出来事 |
| H04 御本殿以下36棟の重要文化財指定 | 平成23年・令和2年 / null | PARTIAL。文化庁DBは本殿1棟の2020-12-23指定を確認。公式歴史DB id=215は36棟全体と同日告示、公式宝物殿ページは2011年6月指定を記載。36棟すべての公的個票照合・官報原本は未確認 |

- 11月26日追加Seed H02–H04はdraft。`docs/audit/meiji-jingu-knowledge-import-2026-11-26.md` の11月27日記録では3件source_confirmed、H01本文・出典更新、見どころ6件公開。現行本番は未確認。Seedと公開データを同一視しない。
- 御祭神: 明治天皇・昭憲皇太后。女子教育・福祉・昭憲皇太后基金は文化的背景候補。これらの功績を願意の成立原因と断定しない。
- 公式願意: [主な願意](https://www.meijijingu.or.jp/sanpai/5.php)の本文で良縁祈願、交通安全、学業成就、商売繁昌等の記載を今回直接確認。11/1監査の縁結び・交通安全のunsupported判定は再評価候補。良縁祈願と縁結びのMappingは未承認。Policy Cを維持し既存タグに直接投影しない。
- 文化候補: 人工の杜、本殿、御苑、宝物殿、ミュージアム。既存見どころとの重複を確認し、見学可否は文化的価値と分離。
- Sources: [公式概要](https://www.meijijingu.or.jp/about/)、[境内地図](https://www.meijijingu.or.jp/guide/)、[歴史DB 本殿遷座祭](https://www.rekishidb.meijijingu.or.jp/glossary/detail.php?id=87)、[2020年12月年表](https://www.rekishidb.meijijingu.or.jp/chronology/era_detail.php?year=2020&month=12)、[宝物殿](https://www.meijijingu.or.jp/museum/houmotsuden/)、[文化庁 本殿](https://kunishitei.bunka.go.jp/bsys/maindetails/102/00005235)、[文化審議会議事要旨](https://www.bunka.go.jp/seisaku/bunkashingikai/bunkazai/20/pdf/92788501_06.pdf)（全36棟の独立照合未完了）、[公式主な願意](https://www.meijijingu.or.jp/sanpai/5.php)、[歴史DB 36棟指定告知](https://www.rekishidb.meijijingu.or.jp/glossary/detail.php?id=215)。日本赤十字社の個別資料はUNVERIFIED。

## 6. 横断比較・年代設計

| Pilot | 特徴 | 優先課題 |
|---|---|---|
| P01 | 複数出来事、確定日、祭神の神徳 | event_dateの意味、出典強化 |
| P02 | 古代伝承と地域史、八方除 | 年代差、社伝と史実の分離 |
| P03 | 祭神別神徳、歴史上の人物 | 1874年遷座・伝承表現 |
| P04 | 八幡信仰、地域文化 | 同名Identity、公式出典アクセス |
| P05 | 近代史、自然・福祉、公式願意 | 過去公開状態とSeed差、Evidence再評価 |

先行調査報告上の公式願意確認は4/5社（富岡HOLD）。現在の本番充足率でも、全タグ検証率でもない。

年代の論理的管理軸: Temporal Precision（日・年・時代・範囲・不明）、Temporal Scope（どの出来事の日付か）、Historical Certainty（伝承・推定・史実）、Source Attribution（誰が述べたか）。新規DB列の提案ではない。

`period_text` を維持し、`event_date` の一律表示・ソートを保留。既存Factを機械的に合成・分割しない。歴史カードの分類別表示、出典、個別Fact ID、確認状態、sort_orderを保持する。sort_orderは現在推薦理由にも使われるため、単純なEDITORIAL_ORDER専用への再定義も保留。構造化年表はDEFER。

## 7. Runtime Compatibility — STATIC_CONFIRMED

下記パスはすべてCodexが上記固定SHAで直接読んだもの。STATIC_CONFIRMEDは静的経路の確認であり、runtime実行確認ではない。行番号は確認時点のもの。コメントより実際の読み出し経路を優先し、古い監査記述を現在の挙動と混同しない。

| Finding | 根拠 | 設計上の制約 |
|---|---|---|
| RT-01 Meaning Composer入力は主に既存属性 | `backend/temples/services/shrine_meaning_composer.py:433–463`、`concierge_chat_candidates.py:365–437` | 構造化Knowledge追加だけで全Meaningが改善するとは限らない |
| RT-02 Reason v4用歴史選択 | `backend/temples/services/concierge_chat.py:399–534` | usableかつ本文非空のHistoryからsort_order最小1件。本文・confidence・history_typeは同じFact。同値は入力順（selectorはsort_order,id順）を保持。並び替えは理由に影響し得る |
| RT-03 Channel B既存経路 | `backend/temples/services/channel_b_typed_need_match.py:68–155` | SourceFact・Sourceの確認状態→stable_key registry→TypedNeedMatch。MappingなしNO_SIGNAL |
| RT-04 Channel B順位影響 | `backend/temples/services/concierge_chat_ranking.py:273–274,1342–1347,1786–1846,1908–1935,2130–2138` | prefilter、加点、多様化、理由文。実稼働はUNVERIFIED。Registry追加は推薦変更として個別承認 |
| RT-05 Policy C | `docs/audit/shrine-expansion-wave0-db04-f1-goriyaku-mapping-boundary.md` §12.7–12.15、`backend/temples/services/channel_b_reason_copy.py` | 祈願・現行案内を既存goriyaku、tags、Assignmentへ直接投影禁止。原文とcanonical conceptを区別 |
| RT-06 Detail表示 | `backend/temples/api/serializers/shrine.py:85–109,232–242,304–380`、`apps/web/src/lib/shrine/buildShrineFactSection.ts`、`apps/web/src/components/shrine/detail/ShrineFactSection.tsx` | 歴史の個別出典・disputed・見どころ接続あり。祭神出典はAPIにあるが当該Web ViewModelで保持されず、御祭神UIで表示済みとは言えない。event_dateもViewModelでは未使用。SourceFact独立表示経路は当該Serializerにない |
| RT-07 既存F05 | `apps/web/src/app/shrines/[id]/page.tsx:428–451` | ctx=concierge、tidなしの互換fallbackが生年月日相性を組み立てる。既存Engine Foundation Auditで管理、B06で重複修正しない |

### 7.1 既存経路

- `ShrineDeity` / `ShrineHistory` → `shrine_knowledge_selector.py` → `evidence_gate.decide_fact_usability()` → Candidate Profile → Reason v4。Knowledge優先、欠損時は既存Legacy fallback。利用可能Factを新規に登録すると適格性・説明に影響する可能性がある。
- 同じFact → Detail Serializer → `decide_detail_display_state()` → FactSection。full/disputedを返しhiddenは除外。disputedは推薦利用不可。Gateを変更しない。
- `ShrineSourceFact` → Channel B verification → `source_fact_mapping_registry_v1.py` → TypedNeedMatch → ranking/reason。既存registryは大阪天満宮5、大崎八幡宮11、計16 record。対象5社は0 record。これはコード上の登録数で本番稼働件数ではない。
- `ShrineGoriyakuAssignment` の18 canonical keyと1 aliasはEvidence Foundationの別契約。Channel Bの16 mapping recordと同一視しない。`EvidenceLink` はHistory/Deityに接続しSourceFactへの直接FKなし。新規FKを提案・実装しない。
- `ShrineSourceFact` のmodel docstringにはRuntime非接続の旧記述が残るが、後続Channel Bの直接readを実装で確認。Foundationコメントを現在の全経路の証拠にしない。
- `ShrineMeaningPayload v2`（Reference）とComposer実装はsource/generated/displayを区別。Backendの生成・Access shapingを維持。Frontendで個人のご縁を推測生成しない。既存fallbackの全経路、Compassの全経路、Feature flag・本番有効状態は未確認。

## 8. Knowledge-to-Product設計草案

| 情報の性質（論理分類のみ） | 既存資産候補 | 制約 |
|---|---|---|
| 歴史・伝承・地域史 | ShrineHistory | 既存6分類、原文と出典、複数説維持 |
| 御祭神 | ShrineDeity | 神格と役割・同定。神徳を無理に格納しない |
| DEITY_VIRTUE（神徳） | 保存契約の適合確認 | 公式が明示する関係のみ。未決 |
| SHRINE_PRAYER（公式願意） | ShrineSourceFact / Channel B | 収集・保存・表示・Mapping承認を分離 |
| HISTORICAL_DEVOTION（歴史的信仰） | ShrineHistoryの適合する分類 | 現在のご利益を自動導出しない |
| CULTURAL_CONTEXT | 既存History / Highlight | MD-02/03/14に依存する新分類・関係は保留 |
| 個人的なご縁 | Meaning / Reason | 実際の相談文脈と承認済み根拠。AI解釈はFact化しない |

商品価値: 知る→自分との接点→新しい発見→現地体験→記録。必須順序ではない。相談・方位・文化的好奇心は独立した入口。既存Shrine Detailを共通ハブとする。日本語Webの既存画面で先行検証する案。独立Discovery画面・Relation Model・英語公開拡張・Mobileは承認外。

### 8.1 表示契約案

| 内容 | 表示候補 |
|---|---|
| 御祭神・歴史 | 現行FactSectionを再利用。歴史の既存分類・period_text・個別出典を維持。御祭神の出典表示拡張は未実装の別候補 |
| 既存ご利益 | 現行契約を維持。今回の調査だけで削除・追加しない |
| 公式願意 | 独立見出しと原文・出典。公開条件/APIの設計は別承認 |
| 信仰・神徳 | 誰が何を述べているか明示。適切な保存・審査条件は未決 |
| あなたとのご縁 | 相談の答え・推薦理由の表示枠に限定。一般の歴史カードに混在させない。有効な相談・推薦文脈と実際に一致した根拠があるときのみ。欠損時は捏造しない |
| Compass | 実際の方位判定と信仰・文化を独立表示。八方除による判定免除なし |
| 見どころ | 既存Highlight・Publication Gate、歴史Factリンクを再利用 |

相談回答・推薦理由枠だけの表示草案（神田明神）: 「公式資料では少彦名命を商売繁昌の神として説明しています。事業について考えるという今回の関心との接点です。」実際の推薦出力ではない。神徳、公式祈願、個人解釈を別々の根拠として示す。富岡八幡宮は公式願意未確認のため同種の断定説明を作らない。

## 9. 優先順位と検証計画

| 順序 | 候補 | 承認条件 |
|---|---|---|
| A | 既存Knowledge品質改善 | 最新Identity・Fact確認、原出典・個別修正承認。既存Eligibility/Reasonへの影響確認 |
| B | 公式願意独立表示 | 既存Policy Cと公開契約照合、API/表示範囲承認 |
| C | 神徳の表現 | 保存契約・審査の不足を確認し最小設計 |
| D | Meaning Composer接続改善 | 既存Reasonとの重複・Access・根拠の伝播・fallbackを確認 |
| E | Channel B対象拡張 | 別の推薦変更承認、既存registry/Need/順位/理由回帰検証 |

Aは即時DB変更の承認ではない。1,500社Data Growthは独立。構造化年表、新規Engine、関係モデル、Mobile再開は保留。

検証案（未実行）: Fact表示の出典追跡、伝承の帰属、disputed/hiddenの区別、異なる神社の混入防止、複数出来事の日付、sort_orderとReason選択、SourceFact未Mapping時のNO_SIGNAL、Registry変更なしの回帰、直接訪問/相談文脈欠損時のご縁非生成、既存Free/Premium境界。実装時には別途承認されたfixtureとテストを用いる。

KPI案: 表示対象Fact出典追跡100%、5人の定性検証で4人以上が情報の種類を区別・価値を理解・再探索意向を示す（各指標別）。実績ではない。7/30日再訪、CVRは基準値取得後に目標設定。既存Data Governance §11のKnowledge充足・出典確認済みFact等を重複定義しない。月商5万円の例は500円×100人、980円×52人（控除前）。価格・課金変更は対象外、需要・支払意思の証明ではない。

## 10. 母艦承認済みの方向と未決事項

| 仮ラベル | 推奨値 | 状態 |
|---|---|---|
| HK-P01 | KNOWLEDGE_FIRST | APPROVED（2026-12-09、設計方向のみ） |
| HK-P02 | REUSE_EXISTING | APPROVED（2026-12-09、設計方向のみ） |
| HK-P03 | SEPARATE_EVIDENCE | APPROVED（2026-12-09、設計方向のみ） |
| HK-P04 | SHRINE_DETAIL_HUB | APPROVED（2026-12-09、設計方向のみ） |
| HK-P05 | WEB_PILOT_FIRST | APPROVED（2026-12-09、設計方向のみ） |

上記は調査設計の方向であり、Schema・API・推薦・公開・価格を承認しない。旧HK-D02のEDITORIAL_ORDER案はRT-02により再定義を保留。他の旧候補は既存表示再利用、精度保持、年表保留、Knowledge Pilot優先として本文に統合。正式IDは未採番。B06の7項目は判断台帳50行に登録済み（今回read-only確認）。

後続のデータ確定・実装・公開のHOLD項目: 最新Production Identity/Fact、富岡公式原文、神田1874年の公式資料間の表現差、大國魂の年代原資料、明治神宮36棟の公的個票全件照合、神徳の保存・審査条件。神田年表URLとDrive表現ルール原本は今回取得済み。これらの未解決内容を確定値として採用せず、保留を記録する文書PRは承認範囲内と判定する。新たなルール間の重大矛盾を解消する作業は含まない。

## 11. 独立レビューの結果と範囲

- Review verdict: **PASS_WITH_LIMITATIONS（文書PRに限る）**。5社・16件のSeed記録と出典キー、4 blob SHA、RT-01〜07、Channel Bの16 mappingを直接照合した。歴史の真偽や本番状態を16件すべてVERIFIEDと判定した意味ではない。
- 入力: `~/Desktop/kami_musubi_ops/historical-knowledge-pilot/historical-knowledge-pilot.md`。同ディレクトリの`SHA256SUMS`を用い`shasum -a 256 -c SHA256SUMS`を再実行しOK。SHA-256: `b3aa13affe630405dad4c4013a1fcbff58d3c28d2b07526a23423a9d3db5e3b9`。レビュー後の本文はこの入力から修正したもので、入力ハッシュと同一とは主張しない。
- Repository開始状態: branch `develop`、HEAD / local develop / origin/developはいずれも`f5ecec8d25e9161ef44ea8d292464d9bf03c72b8`。tracked変更・staged変更なし、未追跡`claude/`（8ファイル）、stash29件。既存stashは一覧とOIDを読み取っただけで、適用・削除・作成・変更しない。
- リモート確認: 通常sandboxではGitHub DNS解決に失敗。許可されたネットワーク経路で`git ls-remote origin refs/heads/develop`を実行し、同じSHAを直接確認した。baselineから確認時点のdevelopまでのcommit差分は0で、関連実装の差分も0。
- Branch: `docs/historical-knowledge-pilot`。変更許可は`docs/audit/historical-knowledge-pilot.md`のみ。アプリ・Schema・Seed・Registry・契約・Driveを変更しない。PR作成後STOP、マージ禁止。

## 12. 正本・表示設計の独立確認

今回直接読んだ正本・参照資料と、その適用範囲を記録する。

| Authority | 照合結果 |
|---|---|
| `AGENTS.md`、`docs/core/fixed-rules.md`、Data Governance正本§8 | 正本の責務・停止条件・承認境界を確認。監査は契約を書き換えない |
| Product Philosophy正本§3〜§10 | 相談と好奇心は独立入口。Detailは共通ハブ。Knowledge・推薦・公開・個人文脈は分離。Mobile保留維持 |
| [文章と見どころの選定・表現ルール v1.0（案）](https://docs.google.com/document/d/1yE1ly-6Pt1BLTLNIiXsxc2n1nN1SC7eOMaXLGegATDk/edit) | 原本を取得。§3はご縁を相談の答えに限定、§4は出典のない神徳の因果を作らない、§6⑤は歴史カード別の折りたたみ出典。文の型・言い切り等の未決を承認済みにしない |
| [DB登録候補判定ルール v1.3](https://docs.google.com/document/d/1i0YD1fI-_btMQHusmvFzQDnFT4_3PfkwwJnif53QHU4/edit) | 原本§2〜§6・§9を取得。OK≠出典確認≠登録≠公開。未解決の相違を保持。Publication / Positionの独立性を維持 |
| [インバウンド向けルール v1.1](https://docs.google.com/spreadsheets/d/1Yqu91rqOB90i-lTOA7TuV-pj2uTo0L3YxAPTNVdMQJg/edit) | 原本の2026-12-04追記は共通Eligibilityと言語別説明品質を分離。英語公開条件の新設・travel順位変更は対象外 |
| `docs/knowledge/shrine-expansion-gate-contract.md`、Candidate Master / Production Candidate Linkage契約 | Seed上の名称・住所や旧IDでProduction Linkageを確定しない。G0〜G8 / C4〜C7、最大5社Batch、個別承認維持 |
| `shrine-knowledge-contract.md`、`fact-source-citation-contract.md` | Fact独立性、Source M2M、citation locatorの非代替性を保持。既存Sourceの置換やFactの合成をしない。非disputedのcanonical type完全一致による表示整理だけが許容範囲 |
| `recommendation-eligibility-contract.md`、`evidence-foundation-shared-contract.md` | usable Deity OR Historyが候補条件。Qualified Evidence・Assignment・rankingと別。18 canonical key / 1 aliasとChannel B 16 recordを区別 |
| Reason契約、Meaning Layer / Connection / Translation Mapping | 意味解釈は新しい神社Fact・推薦順位を決めない。Reasonの意味生成はBackend。Payload v2文書のStatusはReference |
| `docs/core/roadmap.md` | Mobile新規開発・配布保留を保持。既存の個別例外をB06の再開承認に流用しない |

Shrine Detailの再利用案は、既存の`buildShrineFactSection`、`groupShrineHistoryFacts`、`ShrineFactSection`、`CollapsibleSourceList`、History↔Highlightリンクに照らして確認した。1 Fact = 1 card、個別id・本文・Sourceを保持し、disputedはgroupから分離する。`period_text`を表示し、`event_date`から独自の年表・年代順を生成しない。御祭神は当該Web ViewModelにid・Sourceを保持せず、出典拡張は未実装の別候補。SourceFactの独立見出しも既存Detail API/UIで実装済みとは扱わない。ブラウザでの描画・操作・Access shapingの全経路QAはNOT_RUN。

既存F-05はコードと`docs/audit/engine-foundation-audit.md`の管理記録を直接確認した。方針承認と実装承認を分離し、B06では修正・解決・再承認をしない。既存コードにこの経路があることを、新規設計での根拠なしの個人解釈の許可としない。

## 13. 公開資料の独立照合と制限

取得日: 2026-12-09 JST。公開ページを閲覧して記載を照合した。これは本番API・DBへの確認ではない。以下の主張の範囲だけをSOURCE_CHECKEDとし、それ以外の先行報告は昇格させない。

| 対象 | 今回の直接確認・残る制限 |
|---|---|
| P01 H01〜H03 | [公式由緒](https://nogijinja.or.jp/history.html)の本文と沿革。1913/1919、1923-11-01/11-03、1945-05-25/1962-09-13を照合。H03は出来事2件と復興日のevent_dateを区別。1948年仮本殿と現正松神社本殿の記載も確認。旧乃木邸・港区史の本文は今回未取得でUNVERIFIED |
| P02 H01 | [公式由緒](https://www.ookunitamajinja.or.jp/yuisho/)の創建説明を確認。古代の確定年代ではなく社伝。既存traditionを維持 |
| P02 H02 | 同公式本文と[武蔵国府跡](https://online.bunka.go.jp/heritages/detail/212270)を直接照合。596–654を御代の期間にしない。後者は中心施設の造営時期の推定であり、制度成立・総社成立と同一視しない。公式の国内諸神配祀と「後に」六所奉祀をSeedが圧縮している点はHOLD。[山川日本史小辞典の公開項目](https://www.historist.jp/word_j_ko/entry/032899/)を直接取得し、生没596?〜654・在位645〜654の区別を確認した。一方[NDL典拠](https://id.ndl.go.jp/auth/ndlna/00622966)は生年597を記録している。生年は確定しない。原史料・発掘報告書全文は未検証 |
| P03 H01/H02/H05 | [公式profile](https://www.kandamyoujin.or.jp/profile/)本文を確認。730は社伝、1309奉祀は1307の慰霊等と別。神威による天変地異は神社の伝承説明であり因果の検証ではない。H01/H05のSeed本文は帰属不足を記録 |
| P03 H03/H04 | [公式profile](https://www.kandamyoujin.or.jp/profile/)と[公式1300年事業年表](https://1300th.kandamyoujin.or.jp/history/)を直接確認。1874年の説明差はHOLD。1984年復帰の記載は双方にある。既存Wikipedia Source関係を置換しない。年表の他の項目すべての正確性を検証したものではない |
| P04 H01/H02 | [江東区「富岡八幡宮」](https://www.city.koto.lg.jp/promotion/spot/tomioka.html)と[江東区「1627年創建」](https://www.city.koto.lg.jp/promotion/kotocity/tomioka.html)の本文を直接取得。創建・埋立・面積・徳川家の保護・准勅祭社の記載を照合。ただし自治体の紹介文は一次史料の独立証明ではない。[既存公式Source](http://www.tomiokahachimangu.or.jp/annai/goyuisho/goyuisho.html)は取得不能。原文再確認・御神託の帰属・公式願意はHOLD。同名の横浜の神社資料を対象の証拠に使わない |
| P05 H01/H02 | [公式概要](https://www.meijijingu.or.jp/about/)本文は1920年創建と人工林・面積・献木本数を記載。11月1日は同ページの画像代替テキストで確認。日精度へSeedを更新しない |
| P05 H03 | [歴史DB「本殿遷座祭」](https://www.rekishidb.meijijingu.or.jp/glossary/detail.php?id=87)本文と[境内地図「本殿」](https://www.meijijingu.or.jp/guide/)本文を照合。1945年焼失・1946年仮殿・1953年奉賛会・木造決定・1958年復興を確認。複数出来事を新たな日付1個へ圧縮しない |
| P05 H04 | [文化庁 本殿個票](https://kunishitei.bunka.go.jp/bsys/maindetails/102/00005235)は1棟の指定日。[公式歴史DB id=215](https://www.rekishidb.meijijingu.or.jp/glossary/detail.php?id=215)は36棟全体・同日告示を記載。[公式宝物殿](https://www.meijijingu.or.jp/museum/houmotsuden/)は2011年6月指定を記載。36棟の各公的個票・官報原本・宝物殿の公的指定日・既存の文化審議会PDFは今回直接照合しておらず、全件検証はPARTIAL。既存2020年12月年表URLは今回の取得テキストで該当記事を確認できず、存在否定も出典置換もしない |

補助的な神徳・祈願根拠の確認:

- 乃木の[神徳](https://nogijinja.or.jp/gosintoku.html)本文に学問・夫婦和合の説明、[祈願](https://nogijinja.or.jp/kigan.html)に商売繁昌・家内安全・入試合格・学業成就の案内（画像代替テキストを含む）を確認。信仰の説明と効果保証は別。先行報告のBase Seed値・勝運の根拠を再検証した意味ではない。
- 大國魂の[公式祈祷](https://www.ookunitamajinja.or.jp/kito/)本文に八方除・良縁祈願・安産祈願等を確認。1182年の祈願は公式由緒への帰属までで、祈願の実効や宮乃咩神社への個別帰属は未検証。
- 神田の[公式profile](https://www.kandamyoujin.or.jp/profile/)本文に祭神別の神徳を確認。神社による説明としてのみ扱い、歴史人物への評価を公的史実へ昇格しない。
- 明治の[主な願意](https://www.meijijingu.or.jp/sanpai/5.php)本文に良縁祈願・交通安全・学業成就・商売繁昌等を確認。PRIOR_SOURCE_MATCHからこの記載の存在だけをSOURCE_CHECKEDとした。良縁祈願→縁結びのMappingや既存unsupported判定のDB反映は承認・実行しない。
- 富岡の公式願意、外8柱の個別名、全社の文化候補・周辺スポット・神徳成立の因果・個人的な意味の実証はHOLD / UNVERIFIED。先行調査の「公式願意4/5社」は再集計KPIとして使わない。

## 14. Seed・Registryの文書レベル検証

4 SeedファイルをJSONとして読み、対象の`shrine_ref`、全16件のtitle/content/history_type/period_text/event_date/sort_order/verification_status/confidence/source_keysを直接確認した。本文表のHラベルはこの順の照合用でありDBのFact IDではない。13件source_confirmed、3件draft。Factが参照する全source keyが各Seed内で定義されていることも確認した。これはSource metadataの保存値と参照整合性の検査で、そこにある過去のverified_atを今回の確認日時へ更新したものではない。

| Pilot | Seed内の歴史のsort_order順とsource_keys |
|---|---|
| P01 | H01=1、H02=2、H03=3。すべて`src-999013` |
| P02 | H01=0、H02=1。双方`batch10-okunitama-official` |
| P03 | H01=1、H02=2、H03=3、H04=4、H05=5。H01/H02/H05=`src-999009`、H03/H04=`src-999010` |
| P04 | H01=0、H02=1。双方`batch13-tomioka-official` |
| P05 | H01=0（`src-999005`）、H02=1（`meiji-about`）、H03=2（`meiji-rekishidb-87`, `meiji-guide`）、H04=3（`meiji-rekishidb-2020-12`, `meiji-houmotsuden`, `bunka-kunishitei-meiji-honden`, `bunka-shingikai-218-gijiyoshi`） |

明治の追加SeedはH02〜H04だけを含み、H01は旧Seedのまま。11月27日のH01本文・Source追加と3件確認済み化・見どころ6件公開は、`docs/audit/meiji-jingu-knowledge-import-2026-11-26.md` §5の**過去実行報告を読んだ結果**である。今回本番を独立再確認しておらず、Seed16件がそのまま現在公開されているとは言えない。旧IDも現在のProduction Linkageの証明に使わない。

Registryは`source_fact_mapping_registry_v1.py`をASTで読み、16 record（EXACT 10 / SAFE_NORMALIZATION 6）を確認。`wave0_batch_04_source_facts_seed.json`のstable_keyと全件一致し、大阪天満宮5・大崎八幡宮11、Pilot5社は0。1 record = 1推薦候補 / 1Needではない。方除けのrecordもNeed到達を保証しない。Evidence Foundationの18 canonical keyと1 aliasは別ファイルの定数を直接照合した。DB整合チェックは未実行。

`ShrineSourceFact`とregistryのFoundation docstringには現在のruntime readを反映していない記述がある。RT-03/04の実コードを優先し、古い「読まれない」を全経路の現状と解釈しない。同様にPolicy C監査§16.6のMS-5未実装は過去時点の記録であり、固定SHAの`channel_b_reason_copy.py`には型別claimの実装がある。既存記録自体は変更しない。

文書の検証項目: 入力チェックサム、5社/16件/4 blob SHA、Source key参照、RT-01〜07の静的経路、Registry件数とSeed対応、参照パスの存在、Git差分の1ファイル限定、`git diff --check`、既存stash OIDと未追跡ファイルのSHA-256保持。DB操作・Import・runtime・ブラウザ・本番検証は実行していない。既存pre-pushフックが要求するローカルチェックのみ§14.1で別記する。PR作成後のbase/head SHAとURLはGitHubのPR記録および最終報告を参照する。

### 14.1 検証結果

| 文書レベル検証 | 結果 |
|---|---|
| 入力SHA-256とSHA256SUMS | PASS。入力ファイルを変更せず再照合 |
| 5社・16 History・4 blob SHA | PASS。13 source_confirmed / 3 draftはSeed保存値 |
| 対象Deity / HistoryのSource key参照 | PASS。37参照が各Seed内に存在 |
| RT-01〜RT-07 | PASS（固定SHAの静的経路確認のみ） |
| Channel B registry | PASS。16件、2社、Pilot5社0件。DB整合はNOT_RUN |
| 文書の16 Fact行・7 RT行・5承認方向・参照パス・Markdown表 | PASS |
| 差分範囲・空白検査 | PASS。指定文書1ファイルのみ、staged diffの空白エラーなし |
| 既存作業保護 | PASS。stash29件のOIDとclaude/8ファイルのSHA-256が開始時と一致 |
| 既存pre-pushチェック | PASS。`sh .husky/pre-push`を実行。OpenAPI lintはerrorなし、Web契約テストは271ファイルPASS、2637 passed / 10 expected fail（計2647）。これはローカルの既存テストであり本番・runtime QAではない |
| 実行環境の制限 | Node 20.19.5 / pnpm 9.12.3で実行。リポジトリ指定Node >=22.13.0へのengine warningあり。jsdomのscrollTo/navigation未実装メッセージあり。チェックはexit 0で完了 |
| ブラウザ・DB・Import・本番・runtime QA | NOT_RUN（今回の文書PRの検証対象外） |
