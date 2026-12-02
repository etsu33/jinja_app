# KAMI MUSUBI

AI参拝ナビ MVP 統合ドキュメント

## プロダクト導線

サービス全体は、ユーザーの利用動機（個人的な関心と文化的な好奇心の両方）を起点とします。相談・参拝・記録は、他の体験を使うための必須条件ではありません。プロダクト思想は docs/core/product-philosophy.md（正本は Google ドライブ「KAMI MUSUBI — Product Philosophy v2」、2026-12-02 母艦承認）を参照してください。

Concierge First は、コンシェルジュにおける相談体験の設計原則として維持しています。詳細は docs/product/concierge-first-final-spec.md を参照してください。文化探索（Cultural Discovery）は承認済みの体験領域ですが、入口はまだ実装されていません。

相談体験の主導線は以下です。

相談テーマ → コンシェルジュ → 神社詳細 → 経路案内

1. コンシェルジュで相談
2. 推薦された神社の詳細を見る
3. 経路案内で参拝する

```markdown
### Concierge First

Concierge First では、トップ画面とコンシェルジュ画面を統合し、相談テーマを主入力として扱います。

- 主入力: 相談テーマ
- 条件追加: 参拝スタイル / ご利益タグ（生年月日はコンシェルジュの推薦順位に使わない。コンシェルジュとコンパスの役割の線引き 2026-11-25、Product Philosophy v2 §5.1）
- 占星術・九星気学・風水: 補助シグナル
- 吉方位・相性: 詳細ページの補足情報
- 神社一覧・地図: サブ導線

詳細仕様は `docs/product/concierge-first-final-spec.md` を参照してください。
```

### 体験設計の責務分離

- 検索結果カードは、神社を比較するための**軽い判断補助**に留めます。
- 神社詳細ページは、由緒・所在地・ご利益・公開御朱印などを確認する**神社の情報理解**を担います。
- コンシェルジュは、ユーザーの相談内容と神社を結びつける**今の自分との意味づけ**を担います。
- Premium は、Map/Search の高機能化ではなく、パーソナル理由・相性・継続分析・保存/記録拡張を担います。

検索画面で過度な解釈や長い理由付けは行わず、深い意味づけはコンシェルジュ側に集約します。

## 目次

1. [概要](#概要)
2. [主な機能](#主な機能)
3. [技術スタック](#技術スタック)
4. [セットアップ手順](#セットアップ手順)
5. [プロジェクト構成](#プロジェクト構成)
6. [重要ルール](#重要ルール)
7. [アーキテクチャ設計](#アーキテクチャ設計)
8. [公開御朱印の設計方針](#公開御朱印の設計方針)
9. [Mobile（WIP--休眠運用）](#mobilewip--休眠運用)
10. [CI/Branch運用](#cibranch運用)
11. [ドキュメント参照](#ドキュメント参照)
12. [主要画面説明](#主要画面説明)
13. [開発Tips](#開発tips)
14. [Rate limit（DRF throttle）](#rate-limitdrf-throttle)
15. [まとめ](#まとめ)

---

## 現行開発スコープ（2026-10-25）

現在の開発・ユーザー検証対象は **Web MVP** とし、次の4領域に集中する。

1. AIコンシェルジュ（相談から推薦まで）
2. 神社情報・推薦理由（由緒・出典・データ品質）
3. Webマップ・経路案内（参拝の検討につなぐ）
4. ユーザー獲得・行動分析（利用開始、詳細閲覧、経路遷移、再訪の観測）

Mobile（Expo / Android / iOS）、御朱印画像登録等の画像機能拡張、課金機能の拡張は**新規開発を保留**する。既存コードや導線は直ちに削除しない。ただし**UIの保留はAPI停止を意味しない**。公開中のエンドポイントはセキュリティ上の管理対象に含め、停止または保護の実装・検証は別PRで行う。再開条件と優先順位は母艦判断とする。

**Mobile保留の限定例外（2026-11-24 母艦判断）：** `ShrineNearbySpot` の神社周辺歴史スポット機能に限り、Webと同一のデータ・Publication Gate・Position Gate・カテゴリー3分類・同一神社性・出典／翻訳承認・未確認座標非表示ルールをMobile（Expo / React Native）にも適用する。公開可否の判定はBackendを唯一の正本とし、WebとMobileに重複実装しない。Mobile UIはPR-5の対象とするが、PR開始・マージ・配布には個別の母艦判断が必要。Mobile全体の新規開発保留、ストア公開保留、既存APIの安全性管理は変更しない。正本：`docs/product/shrine-nearby-spot-spec.md`。

技術責務の正本は `docs/core/architecture.md`、開発順序の正本は `docs/core/roadmap.md`。セキュリティ監査の所見は `docs/audit/` で管理し、Critical/High修正が完了したとは扱わない。

---

## 概要

**KAMI MUSUBI**は、ユーザーの悩みや願いごとに応じて神社を提案し、神社詳細の確認から経路案内までつなぐ**神社コンシェルジュアプリ**です。Webを中心に開発し、将来的にMobile（Expo）へ展開予定です。

### AIの役割

- **自由会話は行いません**
- 相談文を1回解析し、意図（ご利益など）をJSONとして抽出します
- 神社の選定・距離計算・フォールバックはサーバー側で行います

### 御朱印機能

- 御朱印画像の保存
- 公開・非公開の切り替え
- 個人利用を主目的としています

---

## 主な機能

- AIコンシェルジュ（悩みや願いごとに応じた神社提案。失敗時は距離順 top3 フォールバック）
- 神社詳細の確認（推薦理由、基本情報、公開御朱印を確認）
  - 神社周辺の歴史スポット（境内の見どころとは別に表示する。仕様は承認済み・実装は未着手。正本：`docs/product/shrine-nearby-spot-spec.md`）
- 経路案内（神社詳細から参拝導線をつなぐ）
- 地図ページ `/map` による周辺探索（補助機能）
- お気に入り・御朱印（補助機能）

---

## 技術スタック

### Backend

- Django 5 + Django REST Framework
- PostgreSQL + PostGIS

### Web

- Next.js（App Router）
- React
- shadcn/ui + Tailwind CSS

### Mobile

- Expo（WIP / 休眠運用あり）

### AI

- OpenAI Responses API（任意。意図抽出用途のみ）
- デフォルトでは LLM は無効（`CONCIERGE_USE_LLM=0`）

---

## セットアップ手順

### Backend

```bash
cd backend
source ../.venv/bin/activate
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver 127.0.0.1:8000

BILLING_STUB_PLAN=free BILLING_STUB_ACTIVE=0 python manage.py runserver 127.0.0.1:8000 --noreload

BILLING_STUB_PLAN=premium BILLING_STUB_ACTIVE=1 python manage.py runserver 127.0.0.1:8000 --noreload
```

```bash
export BILLING_STUB_PLAN=premium
python manage.py runserver
```

**Places API 新ルートを使う場合**

```bash
PLACES_API_NEW=1 python manage.py runserver 8000
```

cd /Users/morietsu/Desktop/jinja_app/backend && BILLING_STUB_PLAN=premium BILLING_STUB_ACTIVE=1 DISABLE_THROTTLE=1 python manage.py runserver 127.0.0.1:8000

### 起動時（プロジェクトルート）

```bash
make dev
```

### Web

```bash
cd apps/web
pnpm install
pnpm dev
```

### アクセスURL

- Web: http://localhost:3000
- API: http://127.0.0.1:8000

> **注意**: WebからはAPIに `/api/...` 経由でアクセスします
> 

---

## プロジェクト構成

```
jinja_app/
├── backend/        # Django + DRF
├── apps/
│   ├── web/        # Next.js
│   └── mobile/     # Expo（WIP / 休眠運用あり）
└── docs/           # 設計・運用ドキュメント
```

### 主要ファイル構成（Web）

```
apps/web/src/app/
├── api/                    # BFF（Backend for Frontend）
│   ├── auth/              # 認証関連API
│   ├── concierge/         # コンシェルジュAPI
│   ├── favorites/         # お気に入りAPI
│   ├── goshuins/          # 御朱印API
│   ├── shrines/           # 神社API
│   └── users/             # ユーザーAPI
├── concierge/             # コンシェルジュページ
├── favorites/             # お気に入りページ
├── login/                 # ログインページ
├── map/                   # 地図ページ
├── mypage/                # マイページ
├── shrines/               # 神社詳細ページ
├── signup/                # サインアップページ
├── globals.css            # グローバルCSS
├── layout.tsx             # ルートレイアウト
└── page.tsx               # トップページ
```

---

## 重要ルール

### 通信・認証ルール

1. **WebからのAPI呼び出し**
    - 必ず `/api`（Next Route Handler / BFF）経由でAPIを叩く
    - バックエンド直URL禁止
2. **axios設定**

```jsx
{
  baseURL: "/api",
  withCredentials: true
}
```

1. **Django REST Framework**
    - trailing slash 必須（例：`/users/me/`）
2. **認証**
    - Authorizationヘッダは手動で付けない
    - BFFがCookieから自動付与

### ファイル命名規則

- **クライアントコンポーネント**: `"use client"` を先頭に記述
- **サーバーコンポーネント**: デフォルト（指定不要）
- **API Route**: `route.ts` ファイル

---

## アーキテクチャ設計


### 認証フロー

```
ブラウザ → Next.js BFF → Django API
        ↓
Cookie (HttpOnly)
- access_token
- refresh_token
```

1. ユーザーがログイン
2. BFFがDjangoからJWTトークンを取得
3. HttpOnly Cookieに保存
4. 以降のリクエストでBFFが自動でトークンをヘッダーに付与

### 認証の正本（2026-06時点）

#### Frontend

- ログイン入口は `/api/auth/login`
- AuthProvider は `/api/auth/login` を利用
- `lib/api/auth.ts` も `/api/auth/login` を利用
- ブラウザは JWT を直接保持しない
- access_token / refresh_token は HttpOnly Cookie で管理する

#### BFF

- 認証付き通信は Next.js Route Handler（BFF）を経由する
- `bffFetchWithAuthFromReq` を認証転送の正本とする
- Cookie → Authorization Header の変換は BFF が行う
- access token のリフレッシュも BFF が担当する

#### Backend

- Django API は JWTAuthentication を正本とする
- Billing / Favorite / User / Concierge は JWT ベースで認証する
- SessionAuthentication は監査対象であり、段階的な整理候補とする

#### 廃止済み

- `/api/auth/jwt/create`（frontend route）は削除済み
- JWT 発行は backend `/api/auth/jwt/create/` を利用し、frontend は `/api/auth/login` のみを利用する

### BFFパターン

Next.jsのRoute Handlerを使用して、以下を実現します。

- **セキュリティ**: トークンをブラウザに露出しない
- **自動トークン管理**: 401エラー時の自動リフレッシュ
- **統一インターフェース**: フロントエンドは `/api/*` だけを意識

### 主要なBFF実装例

```tsx
// apps/web/src/app/api/favorites/route.ts
export async function GET(req: NextRequest) {
  return bffFetchWithAuthFromReq(req, "/api/favorites/", {
    method: "GET"
  });
}
```

---

## 公開御朱印の設計方針

### 基本方針

- 御朱印は**必ず神社に紐づくデータ**として扱う
- 「みんなの公開御朱印」一覧ページは**廃止**
- 他人の御朱印を閲覧できる場所は**神社詳細ページのみ**
- 公開・非公開は「表示範囲」の属性に留め、データ構造は共通
- 一覧性が必要なのは**自分用（マイページ）のみ**

### 設計判断の理由

- 御朱印は単体コンテンツではなく**神社体験の記録**である
- 横断的な公開一覧は文脈を失いやすく、設計負債になりやすい
- UI・APIが「神社単位」と「横断一覧」で二重化していたため、責務が曖昧だった

### 採用した構造

- `/api/public/goshuins` は **shrine 指定必須**
- トップページ・公開御朱印一覧ページを削除
- from-place 画面は **神社詳細ページへの踏み台**としてのみ使用

### 効果

- 情報構造が **神社 → 御朱印** に統一された
- UI/APIの責務が明確になった
- 将来の機能追加（評価、履歴、整理機能など）に耐えやすい構造になった

---

## Mobile

`apps/mobile/` はpnpm workspaceの正式メンバーで、CI・EAS Buildの構成は維持している。Android APKのビルド実績はあるが、**Expo / Android / iOSの新規開発と実機QAは当面保留**とする。依存関係はルートの `pnpm-lock.yaml` で管理し、再開時には互換性と安全性を改めて確認する。

---

## CI/Branch運用

### 保護ブランチ

- `main`
- `develop`

### マージルール

- PR経由でのみマージ
- CI（backend / web）がすべて green であることが前提

### CI構成

- バックエンド: Django テスト
- フロントエンド: Next.js ビルド・テスト

詳細は `docs/40_infra_deploy.md` を参照してください。

---

## ドキュメント参照

詳細設計・運用ルールは `docs/` 配下に集約しています。

- **Concierge First**: docs/product/concierge-first-final-spec.md
- **Concierge Modes**: docs/product/concierge-modes.md
- **アーキテクチャ・認証**: `docs/10_arch_auth_proxy.md`
- **ローカル動作確認**: `docs/20_smoke_checks.md`
- **API概要**: `docs/30_api_overview.md`
- **インフラ・デプロイ**: `docs/40_infra_deploy.md`
- **TODO・ロードマップ**: `docs/core/roadmap.md`
- **Premium 価値境界**: `docs/product/pricing.md`, `docs/product/premium-experience.md`
- **神社詳細レイヤ**: `docs/product/shrine-detail-layer.md`

---

## 主要画面説明

### トップページ（`/`）

- アプリの入り口
- コンシェルジュへの導線

### 地図ページ（`/map`）

- 探索用の補助機能
- 近くの神社を地図で確認するためのページ
- 主導線ではなく、補助的に利用する

### 神社詳細ページ（`/shrines/[id]`）

- 神社の詳細情報
- 公開御朱印の表示
- お気に入り保存機能

### コンシェルジュページ（`/concierge`）

- AIによる神社提案
- 相談フォーム形式での入力（自由会話なし）
- フィルター機能（生年月日、ご利益タグ）

### マイページ（`/mypage`）

- プロフィール設定
- お気に入り神社一覧
- 自分の御朱印管理

### お気に入りページ（`/favorites`）

- 保存した神社の一覧
- お気に入り解除機能

## 神社登録（Shrine Submission）の責務境界
	•	神社登録は shrine 本体への直接追加ではない
	•	submission を別責務として扱う
	•	投稿主体はログインユーザーのみ
	•	状態は pending / approved / rejected
	•	approved 後に shrine 本体へ反映
	•	画像アップロード、即公開、御朱印同時実装はスコープ外
	•	duplication detection は name + address を基本に扱う

## 神社マスタ（Shrine）の書き込み権限
	•	神社マスタの作成・更新・削除は staff（`is_staff`）だけが行える。権限は backend で判定する
	•	`/api/shrines/` の create / update / partial_update / destroy は staff 限定（default-deny）。一般ユーザーと未ログインは 401 / 403
	•	`POST /api/shrines/ingest/`（place_id から取り込み）は誰でも呼べるが、未登録の Place から神社マスタを新規作成できるのは staff だけ。staff 以外は登録済みの神社を返すか、未登録なら作らずに 404（`shrine_not_registered`）を返す
	•	`POST /api/places/resolve/` は神社マスタを作らない。登録済みなら神社 id を、未登録なら `registered: false` と Place の表示用情報を返し、Web（`/shrines/resolve`）は場所の情報だけを表示する
	•	Django Admin は staff ログインが前提で、モデル権限（または superuser）で操作範囲が決まる
	•	一般ユーザーの神社追加は Shrine Submission（審査後に staff が承認）を通す
	•	公開の閲覧・検索・推薦と、ユーザー所有のお気に入り・御朱印・参拝記録は対象外（従来どおり）


## Billing State と Premium UI 制御
	•	premium 判定の正本は backend billing state
	•	フロントは billing 状態を表示・再取得するだけ
	•	checkout 後は success / cancel / refetch を必須にする
	•	premium UI の対象は `docs/product/premium-experience.md` に従う
	•	投稿機能は現時点では premium 条件と結びつけない

---

## 開発Tips

### デバッグ

1. **バックエンドログ確認**

```bash
# Django開発サーバーのコンソール出力を確認
```

1. **フロントエンドログ確認**

```bash
# ブラウザのDevToolsコンソール
# Next.jsのターミナル出力
```

### LLMを有効にする場合（任意）

デフォルトではLLMは無効です（`CONCIERGE_USE_LLM=0`）。有効化する場合のみ、以下を設定してください。

```bash
CONCIERGE_USE_LLM=1
OPENAI_API_KEY=...

# 任意
LLM_MODEL=...
LLM_MAX_TOKENS=...
LLM_BASE_URL=...
```

### よくある問題

**問題**: 401エラーが頻発する  

- **原因**: トークンの期限切れ
- **解決**: BFFの自動リフレッシュロジックを確認

**問題**: CORSエラー  

- **原因**: バックエンド直接呼び出し
- **解決**: 必ず `/api` 経由にする

**問題**: Cookie が送信されない  

- **原因**: `withCredentials: true` が設定されていない
- **解決**: axios設定を確認

---

## Rate limit（DRF throttle）

Concierge API（`/api/concierge/chat/`）は `throttle_scope="concierge"` を使用します。デフォルトのレートは **8/min** です。

`POST /api/places/resolve/` は専用 scope `places-resolve`（デフォルト **10/min**）を使用します。GET（候補検索）は対象外で、global の匿名制限（`anon` 100/min）は GET / POST の両方に従来どおり掛かります。識別子は WS-04 の client identity（`shrine_project/throttling.py`）をそのまま使い、制限を超えたリクエストは 429 を返し、Google 呼び出しも DB 書き込みも行いません。
`GET /api/places/nearby/` と legacy alias（`/api/places/nearby_search/`, `/api/places/nearby-search/`）は共通 view で専用 scope `places-nearby`（デフォルト **30/min**、`THROTTLE_PLACES_NEARBY` で上書き）を使い、3 URL で同じ bucket を共有します。識別子は同じ WS-04 client identity、global の匿名/ユーザー制限も掛かり、429 のときは Google を呼びません（WS-13）。

Web の `/shrines/resolve`（server component）は Django を `djFetch` で直接呼び、利用者リクエストの `x-forwarded-for` で client identity を署名します（Next.js サーバー自身が送信元として全利用者で bucket を共有しないため）。

### 上書き（必要なときだけ）

環境変数で変更できます。

- 推奨: `THROTTLE_CONCIERGE`
- 互換: `CONCIERGE_THROTTLE`（旧名称。設定されていれば上書き）
- `THROTTLE_PLACES_RESOLVE`（`places-resolve` の上書き。例: `30/min`）

例:

```bash
export THROTTLE_CONCIERGE=1/min

# ローカルでほぼ無効化（shrines_ingest と places-resolve は除外。外部APIとDB書き込みを伴うため）
export DISABLE_THROTTLE=1
```

---

## まとめ

このアプリは以下の特徴を持ちます。

1. **セキュア**: トークンをブラウザに露出しないBFFパターン
2. **シンプル**: 神社中心の情報設計
3. **拡張性**: 明確な責務分離による保守性の高さ
