# AGENTS.md

Codex がこのリポジトリで作業するときの入口。ルールの中身はここに複製しない。

## 参照するもの

1. AI共通の参照ルール：Googleドライブ「KAMI MUSUBI — Data Governance Contract v1」§8（同期された写し：`docs/core/data-governance-contract.md`）
2. 横断の固定ルール：`docs/core/fixed-rules.md`
3. ドライブ側の正本の一覧：Googleドライブ「KAMI MUSUBI ルールの目次（神社の選定・推薦・データ）」と「判断台帳」タブ
4. AIごとの役割・実装の承認範囲・危険度ごとの確認：`docs/core/desktop-development-contract.md` §14

## 停止条件

- 作業に必要な正本にアクセスできない場合は、その正本に依存する作業を止め、その旨を報告して必要な内容をもらう。リポジトリ内で完結し、ドライブの判断に依存しない作業は止めない。
- 正本と写しが食い違い、新旧が分からない場合は、推測で決めずに確認する。
- 承認されていない本番DBへの書き込み、取り込みの実行、ドライブの変更は行わない。
