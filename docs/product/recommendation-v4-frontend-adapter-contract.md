> **Status: Active**
>
> 本ドキュメントは、`recommendation_reason_v4_detail`をWeb/Mobileの画面へ表示変換する際のFrontend Adapter契約を管理する正本文書である。
>
> 正確な実装は、関連するWeb/Mobile実装およびテストを最終的な正本とする。本書は契約と実装の既知の差異を追跡する目的も兼ねる。

# Recommendation V4 Frontend Adapter Contract

## 目的

`docs/core/recommendation-reason-contract.md`が定義する`recommendation_reason_v4_detail`（Backend出力）を、Web/Mobileの画面へどう変換して表示するかを定義する。

Fact本文をどのFactキーから組み立てるか、structured表示と旧表示をどう切り替えるかを、Web/Mobileで同一の契約にすることを目的とする。

## 対象範囲

### 対象

- `recommendation_reason_v4_detail.fact`から表示用テキストを組み立てる優先順位
- structured表示（Fact/Interpretation/Action）と旧表示の切り替え条件
- fallback順序

### 対象外

- Backend側の`recommendation_reason_v4_detail`生成ロジック（`docs/core/recommendation-reason-contract.md`を参照）
- UIレイアウト・見出し文言そのもの
- ranking / Score

## Fact本文の組み立て契約

Fact本文は、以下の優先順位で最初に見つかった非空値を採用する。

```text
deity > shrine_history > goriyaku > history_theme
```

`place_context`（住所）と`label`（`place_context`へ落ちうる互換field）は、Fact本文の組み立て候補に含めない。住所は神社固有の由緒・祭神・意味的根拠ではなく、これを本文に使うと「神社の特徴」として誤って提示することになるため（詳細な経緯は`docs/audit/recommendation-reason-v4-quality-report.md`を参照）。

いずれのFactキーも空の場合、Fact本文は表示しない（住所や神社名だけで固有情報があるように見せない）。

## 由緒の補助情報（history_note）の表示

`recommendation_reason_v4_detail.history_note`（`docs/core/recommendation-reason-contract.md`）は、Fact本文の優先順位とは別に、Webの1位カード（Hero）の「参考情報」で祭神と由緒を並べるために使う（2026-12-20 決定）。

- `history_note`があるとき: 祭神（Fact本文に`deity`が採用された場合）と由緒を並べる。由緒には`history_type`の表示ラベル（「伝承」「創始」など、神社詳細・Compassと同じ対応表）を付ける。未知の`history_type`はラベルを出さない。
- `history_note`が無い、または`null`のとき: 従来どおり、Fact本文の優先順位で選ばれた1件だけを出す。追加前に保存された相談結果を補わない。
- `text`は書き換えない。由緒は3行まで表示し、ラベルは省略されない位置に置く。全文は神社詳細で読む。
- 結論（推薦理由）と`hasStructured`の判定には使わない。
- 2位以下のカード（Compact）、神社詳細、相談履歴、Mobileは対象外とし、従来の表示を保つ。

## structured表示 / 旧表示の切り替え

`hasStructured`は、Fact本文・Interpretation本文・Action本文のいずれか1つ以上が非空の場合に`true`とする。

- `hasStructured === true`: structured表示（Fact/Interpretation/Action）を使う。旧表示（reasonFacts、consultationSummary以外の旧Detail文言）とは重複表示しない。
- `hasStructured === false`: 旧表示（`recommendation_reason_v4`文字列、`reasonFacts`、`recommendationReasonDetail`）へfallbackする。

## fallback順序

structured表示が成立しない場合のfallback順序は以下とする。

```text
1. recommendation_reason_v4_detail.reason_text
2. recommendation_reason_v4（文字列）
3. reasonFacts由来の解決済み理由
4. reason（旧文字列）
5. 固定fallback文言
```

## 実装状況（監査時点）

| Platform | 実装箇所 | Fact優先順位 | 状態 |
| --- | --- | --- | --- |
| Mobile | `apps/mobile/lib/recommendationReasonV4.ts`（`buildReasonV4Sections`） | `deity > shrine_history > goriyaku > history_theme` | 契約準拠（#2207で修正済み） |
| Web (Hero card) | `apps/web/src/features/concierge/buildHeroReasonV4Sections.ts`（`buildHeroReasonV4Sections`） | `deity > shrine_history > goriyaku > history_theme` | 契約準拠（#2208で修正済み） |
| Web (Shrine Detail page) | `apps/web/src/lib/shrine/buildShrineDetailReasonV4Sections.ts`（`buildShrineDetailReasonV4Sections`） | `deity > shrine_history > goriyaku > history_theme` | 契約準拠（#2210で対応済み） |
| Web (Candidate/Compact card) | `ConciergeSectionsRenderer.tsx`（`ShrineCardCompact`経路） | 該当実装なし | 設計上structured表示の対象外（Heroのみ） |

Web (Hero card)はPR #2208、Web (Shrine Detail page)はPR #2210でそれぞれ契約準拠済みである。Fact優先順位ロジックの実体は`apps/web/src/features/concierge/reasonV4FactPriority.ts`（`pickReasonV4FactText`）に集約されており、Hero AdapterとShrine Detail Adapterの両方から利用する。既知の差異は解消済み。
